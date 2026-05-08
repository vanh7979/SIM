import logging
import re
import subprocess
import threading
import time
from pathlib import Path

logger = logging.getLogger(__name__)

_PROC_ROOT = Path("/host/proc") if Path("/host/proc").exists() else Path("/proc")

_NSENTER = ["nsenter", "-t", "1", "-m", "--"]


def _nvidia_smi(args: list[str], timeout: int = 5) -> subprocess.CompletedProcess:
    return subprocess.run(
        _NSENTER + ["nvidia-smi"] + args,
        capture_output=True, text=True, timeout=timeout,
    )


class GpuService:
    def __init__(self):
        self._gpu_available = False
        self._gpu_cache: list[dict] = []
        self._process_cache: list[dict] = []
        self._lock = threading.Lock()

        try:
            result = _nvidia_smi(["--query-gpu=index", "--format=csv,noheader,nounits"])
            if result.returncode == 0:
                self._gpu_available = True
                logger.info("GPU detected via nsenter + nvidia-smi")
                t = threading.Thread(target=self._collect_loop, daemon=True)
                t.start()
            else:
                logger.info("nvidia-smi returned non-zero: %s", result.stderr.strip())
        except (FileNotFoundError, subprocess.TimeoutExpired, Exception) as e:
            logger.info("No GPU detected: %s", e)

    def _collect_loop(self):
        while True:
            try:
                self._collect_gpu_info()
                self._collect_gpu_processes()
            except Exception as e:
                logger.warning("GPU collection failed: %s", e)
            time.sleep(15)

    def _collect_gpu_info(self):
        proc = _nvidia_smi([
            "--query-gpu=index,name,utilization.gpu,memory.total,memory.used,memory.free,temperature.gpu,power.draw,power.limit,fan.speed",
            "--format=csv,noheader,nounits",
        ])
        if proc.returncode != 0:
            return

        gpus = []
        for line in proc.stdout.strip().splitlines():
            parts = [p.strip() for p in line.split(",")]
            if len(parts) < 10:
                continue
            gpus.append({
                "index": int(parts[0]),
                "name": parts[1],
                "utilization_percent": _safe_float(parts[2]),
                "memory_total_mb": _safe_float(parts[3]),
                "memory_used_mb": _safe_float(parts[4]),
                "memory_free_mb": _safe_float(parts[5]),
                "temperature_celsius": _safe_float(parts[6]),
                "power_draw_watts": _safe_float(parts[7]),
                "power_limit_watts": _safe_float(parts[8]),
                "fan_speed_percent": _safe_float(parts[9]),
            })

        with self._lock:
            self._gpu_cache = gpus

    def _collect_gpu_processes(self):
        seen: dict[int, dict] = {}
        for query in ("--query-compute-apps", "--query-graphics-apps"):
            proc = _nvidia_smi([
                f"{query}=pid,used_gpu_memory",
                "--format=csv,noheader,nounits",
            ])
            if proc.returncode != 0 or not proc.stdout.strip():
                continue
            for line in proc.stdout.strip().splitlines():
                parts = [p.strip() for p in line.split(",")]
                if len(parts) < 2:
                    continue
                pid = int(parts[0])
                mem_mb = _safe_float(parts[1])
                if pid in seen:
                    seen[pid]["gpu_memory_used_mb"] = max(seen[pid]["gpu_memory_used_mb"], mem_mb)
                    continue
                seen[pid] = {
                    "pid": pid,
                    "gpu_memory_used_mb": mem_mb,
                    "container_id": _pid_to_container_id(pid),
                    "process_name": _get_process_name(pid),
                }

        with self._lock:
            self._process_cache = list(seen.values())

    def is_available(self) -> bool:
        return self._gpu_available

    def get_gpu_info(self) -> list[dict]:
        with self._lock:
            return list(self._gpu_cache)

    def get_gpu_processes(self) -> list[dict]:
        with self._lock:
            return list(self._process_cache)

    def get_gpu_container_usage(self, container_id_to_name: dict[str, str] | None = None) -> list[dict]:
        with self._lock:
            processes = list(self._process_cache)

        agg: dict[str, dict] = {}
        for p in processes:
            cid = p["container_id"]
            if cid:
                key = cid
                name = (container_id_to_name or {}).get(cid, cid)
            else:
                key = f"host:{p['process_name']}"
                name = p["process_name"]

            if key not in agg:
                agg[key] = {"container_id": cid or "host", "container_name": name, "gpu_memory_used_mb": 0.0, "gpu_count": 0}
            agg[key]["gpu_memory_used_mb"] += p["gpu_memory_used_mb"]
            agg[key]["gpu_count"] = max(agg[key]["gpu_count"], 1)

        return list(agg.values())


def _safe_float(s: str) -> float:
    try:
        return float(s)
    except (ValueError, TypeError):
        return 0.0


def _pid_to_container_id(pid: int) -> str | None:
    try:
        cgroup_text = (_PROC_ROOT / str(pid) / "cgroup").read_text()
        for line in cgroup_text.splitlines():
            for pattern in [r"docker[/-]([a-f0-9]{64})", r"containerd[/-]([a-f0-9]{64})"]:
                m = re.search(pattern, line)
                if m:
                    return m.group(1)[:12]
    except (FileNotFoundError, PermissionError):
        pass
    return None


def _get_process_name(pid: int) -> str:
    try:
        return (_PROC_ROOT / str(pid) / "comm").read_text().strip()
    except (FileNotFoundError, PermissionError):
        return f"pid-{pid}"

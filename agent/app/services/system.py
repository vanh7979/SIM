import os
import re
import subprocess
import time
from collections import Counter, defaultdict
from pathlib import Path
from typing import Optional

import psutil


# ============================================================================
# PROCESS METRICS
# ============================================================================

def get_processes() -> list[dict]:
    """
    Parse active processes with CPU/memory/state.
    Uses comm= (short name) — avoids parsing issues with args that contain spaces.
    Returns processes sorted by CPU descending.
    """
    try:
        result = subprocess.run(
            ["ps", "-eo", "pid=,user=,comm=,%cpu=,%mem=,stat="],
            capture_output=True, text=True, timeout=3,
        )
        processes = []
        for line in result.stdout.strip().split("\n"):
            if not line.strip():
                continue
            parts = line.split(None, 5)
            if len(parts) < 6:
                continue
            try:
                processes.append({
                    "pid":     int(parts[0]),
                    "user":    parts[1],
                    "command": parts[2],
                    "cpu":     float(parts[3]),
                    "memory":  float(parts[4]),
                    "state":   parts[5].strip(),
                })
            except ValueError:
                continue
        return sorted(processes, key=lambda p: p["cpu"], reverse=True)
    except Exception as e:
        print(f"get_processes error: {e}")
        return []


def get_top_processes(processes: list[dict], metric_type: str = "cpu", limit: int = 5) -> list[dict]:
    key = "cpu" if metric_type == "cpu" else "memory"
    return sorted(processes, key=lambda p: p[key], reverse=True)[:limit]


def get_zombie_processes_count(processes: list[dict]) -> int:
    return sum(1 for p in processes if p["state"].startswith("Z"))


def extract_process_name(command: str) -> str:
    """
    Normalise process name for use as a Prometheus label.
    comm= is already the short name; this handles edge cases like 'nginx: worker'.
    """
    try:
        if "nginx:" in command:
            return "nginx"
        name = Path(command.split()[0]).name
        return (name or command)[:20]
    except Exception:
        return command[:20]


# ============================================================================
# CPU
# ============================================================================

def get_system_load() -> dict[str, float]:
    """1/5/15 minute load averages from /proc/loadavg."""
    try:
        parts = Path("/proc/loadavg").read_text().split()
        return {"load1": float(parts[0]), "load5": float(parts[1]), "load15": float(parts[2])}
    except Exception:
        return {"load1": 0.0, "load5": 0.0, "load15": 0.0}


def get_cpu_count() -> int:
    try:
        return sum(1 for l in Path("/proc/cpuinfo").read_text().splitlines() if l.startswith("processor"))
    except Exception:
        return 1


def get_cpu_percent() -> float:
    """Total CPU utilisation % across all cores via psutil (non-blocking)."""
    try:
        return psutil.cpu_percent(interval=None)
    except Exception:
        return 0.0


def get_cpu_stats() -> dict[str, float]:
    """
    Cumulative CPU time counters from /proc/stat, converted to seconds (÷ 100 USER_HZ).
    Use rate() in Prometheus to get real-time CPU utilisation per mode.
    """
    try:
        first_line = Path("/proc/stat").read_text().splitlines()[0]
        parts = first_line.split()
        if parts[0] != "cpu":
            return {}
        modes = ["user", "nice", "system", "idle", "iowait", "irq", "softirq", "steal"]
        return {mode: int(parts[i + 1]) / 100.0 for i, mode in enumerate(modes) if i + 1 < len(parts)}
    except Exception:
        return {}


# ============================================================================
# MEMORY
# ============================================================================

def get_memory_stats() -> dict[str, int]:
    """
    Key fields from /proc/meminfo in bytes.
    MemAvailable (not MemFree) is the right signal — it includes reclaimable cache.
    """
    fields = {"MemTotal", "MemAvailable", "SwapTotal", "SwapFree"}
    stats: dict[str, int] = {}
    try:
        for line in Path("/proc/meminfo").read_text().splitlines():
            parts = line.split()
            if not parts:
                continue
            key = parts[0].rstrip(":")
            if key in fields:
                stats[key] = int(parts[1]) * 1024  # kB → bytes
    except Exception:
        pass
    return stats


# ============================================================================
# NETWORK
# ============================================================================

def get_network_stats() -> dict[str, dict]:
    """
    Per-interface I/O stats including errors and drops from /proc/net/dev.
    Columns (RX): bytes packets errs drop fifo frame compressed multicast
    Columns (TX): bytes packets errs drop fifo colls  carrier  compressed
    """
    stats: dict[str, dict] = {}
    try:
        lines = Path("/proc/net/dev").read_text().splitlines()
        for line in lines[2:]:
            if ":" not in line:
                continue
            iface, data = line.split(":", 1)
            parts = data.split()
            if len(parts) < 16:
                continue
            stats[iface.strip()] = {
                "rx_bytes":   int(parts[0]),
                "rx_packets": int(parts[1]),
                "rx_errors":  int(parts[2]),
                "rx_drops":   int(parts[3]),
                "tx_bytes":   int(parts[8]),
                "tx_packets": int(parts[9]),
                "tx_errors":  int(parts[10]),
                "tx_drops":   int(parts[11]),
            }
    except Exception as e:
        print(f"get_network_stats error: {e}")
    return stats


def get_tcp_connection_states() -> dict[str, int]:
    """
    Count TCP connections by state from /proc/net/tcp and /proc/net/tcp6.
    time_wait explosion = connection leak; close_wait = app not closing sockets.
    """
    state_map = {
        "01": "established", "02": "syn_sent",  "03": "syn_recv",
        "04": "fin_wait1",   "05": "fin_wait2", "06": "time_wait",
        "07": "close",       "08": "close_wait","09": "last_ack",
        "0A": "listen",      "0B": "closing",
    }
    counts: Counter = Counter()
    for tcp_file in ["/proc/net/tcp", "/proc/net/tcp6"]:
        try:
            for line in Path(tcp_file).read_text().splitlines()[1:]:
                parts = line.split()
                if len(parts) < 4:
                    continue
                state = state_map.get(parts[3].upper(), "unknown")
                counts[state] += 1
        except Exception:
            continue
    return dict(counts)


# ============================================================================
# DISK
# ============================================================================

def get_disk_usage() -> dict[str, dict]:
    """Disk usage per mountpoint from df -B1 (bytes)."""
    stats: dict[str, dict] = {}
    try:
        result = subprocess.run(["df", "-B1"], capture_output=True, text=True, timeout=3)
        for line in result.stdout.splitlines()[1:]:
            parts = line.split()
            if len(parts) < 6:
                continue
            try:
                total = int(parts[1])
                used  = int(parts[2])
                avail = int(parts[3])
                mp    = parts[5]
                stats[mp] = {
                    "total_gb":     round(total / 1e9, 2),
                    "used_gb":      round(used  / 1e9, 2),
                    "available_gb": round(avail / 1e9, 2),
                    "percent":      round(used / total * 100, 2) if total else 0.0,
                }
            except (ValueError, ZeroDivisionError):
                continue
    except Exception as e:
        print(f"get_disk_usage error: {e}")
    return stats


def get_disk_inode_usage() -> dict[str, dict]:
    """
    Inode usage per mountpoint from df -i.
    A filesystem can be 30% full on bytes but 100% on inodes — no new files can be created.
    """
    stats: dict[str, dict] = {}
    try:
        result = subprocess.run(
            ["df", "-i", "--output=target,iused,iavail,ipcent"],
            capture_output=True, text=True, timeout=3,
        )
        for line in result.stdout.splitlines()[1:]:
            parts = line.split()
            if len(parts) < 4:
                continue
            try:
                mp    = parts[0]
                used  = int(parts[1])
                avail = int(parts[2])
                pct   = float(parts[3].replace("%", "")) if parts[3] != "-" else 0.0
                stats[mp] = {"used": used, "available": avail, "percent": pct}
            except (ValueError, IndexError):
                continue
    except Exception as e:
        print(f"get_disk_inode_usage error: {e}")
    return stats


def get_disk_io() -> dict[str, dict]:
    """
    Disk I/O stats from /proc/diskstats — major block devices only (minor == 0).
    Skips loop, ramdisk, and optical devices.
    """
    io: dict[str, dict] = {}
    try:
        for line in Path("/proc/diskstats").read_text().splitlines():
            parts = line.split()
            if len(parts) < 14:
                continue
            major, minor, device = int(parts[0]), int(parts[1]), parts[2]
            if major in {1, 7, 11} or device.startswith(("loop", "ram")):
                continue
            if minor != 0:
                continue
            io[device] = {
                "read_sectors":  int(parts[5]),
                "write_sectors": int(parts[9]),
                "io_time_ms":    int(parts[12]),
            }
    except Exception as e:
        print(f"get_disk_io error: {e}")
    return io


# ============================================================================
# FILE DESCRIPTORS
# ============================================================================

def get_fd_stats() -> dict[str, int]:
    """
    System-wide file descriptor usage from /proc/sys/fs/file-nr.
    Format: allocated  0  maximum  (middle field is always 0 in modern kernels)
    FD exhaustion causes silent 'Too many open files' failures.
    """
    try:
        parts = Path("/proc/sys/fs/file-nr").read_text().split()
        return {"allocated": int(parts[0]), "maximum": int(parts[2])}
    except Exception:
        return {"allocated": 0, "maximum": 0}


# ============================================================================
# UPTIME
# ============================================================================

def get_uptime_seconds() -> float:
    try:
        return float(Path("/proc/uptime").read_text().split()[0])
    except Exception:
        return 0.0


# ============================================================================
# SSH / SESSION TRACKING
# ============================================================================

def get_active_sessions_by_user() -> dict[str, list[dict]]:
    """
    Per-session metadata via `w -h` (includes remote IP, login time).
    Each session is a separate time series — not aggregated by user.
    """
    sessions: dict = defaultdict(list)
    current_time = time.time()
    try:
        result = subprocess.run(["who"], capture_output=True, text=True, timeout=3)
        for line in result.stdout.splitlines():
            parts = line.split()
            if len(parts) < 4:
                continue
            username    = parts[0]
            tty         = parts[1]
            remote_info = parts[2]
            ip          = remote_info if re.match(r"^\d+\.\d+\.", remote_info) else "local"
            login_ts    = _parse_login_time(parts[3] if len(parts) > 3 else "", current_time)
            sessions[username].append({
                "session_id":       tty,
                "ip":               ip,
                "login_time":       login_ts,
                "duration_seconds": max(0, int(current_time - login_ts)),
            })
    except Exception as e:
        print(f"get_active_sessions_by_user error: {e}")
    return dict(sessions)


def _parse_login_time(time_str: str, current_time: float) -> float:
    """Parse login time from `w` output ('14:23' = same day, 'Jan15' = date)."""
    import datetime
    try:
        if ":" in time_str:
            dt = datetime.datetime.strptime(time_str, "%H:%M")
            dt = datetime.datetime.combine(datetime.date.today(), dt.time())
            return dt.timestamp()
        dt = datetime.datetime.strptime(time_str + str(datetime.date.today().year), "%b%d%Y")
        return dt.timestamp()
    except Exception:
        return current_time


def count_ssh_login_failures() -> int:
    """Count 'Failed password' entries in the last 10 KB of auth logs."""
    for log_path in ["/var/log/auth.log", "/var/log/secure"]:
        p = Path(log_path)
        if not p.exists():
            continue
        try:
            with p.open() as f:
                try:
                    f.seek(-10_000, 2)
                except OSError:
                    pass
                return f.read().count("Failed password")
        except Exception:
            continue
    return 0


def get_ssh_login_failures_by_ip(limit: int = 5) -> dict[str, int]:
    """Top IPs with failed SSH attempts from auth logs (last 50 KB)."""
    ip_failures: Counter = Counter()
    ip_pattern = re.compile(r"from\s+(\d+\.\d+\.\d+\.\d+)")
    for log_path in ["/var/log/auth.log", "/var/log/secure"]:
        p = Path(log_path)
        if not p.exists():
            continue
        try:
            with p.open() as f:
                try:
                    f.seek(-50_000, 2)
                except OSError:
                    pass
                for line in f:
                    if "Failed password" in line or "Invalid user" in line:
                        m = ip_pattern.search(line)
                        if m:
                            ip_failures[m.group(1)] += 1
            break
        except Exception:
            continue
    return dict(ip_failures.most_common(limit))


# ============================================================================
# SERVICES
# ============================================================================

def is_service_active(service_name: str, processes: list[dict]) -> bool:
    svc = service_name.lower()
    keyword = {
        "grafana-server": "grafana",
        "postgresql":     "postgres",
        "mssql-server":   "sqlservr",
        "sim-agent":      "uvicorn",
        "nginx":          "nginx",
        "apache":         r"apache|httpd",
    }
    if svc not in keyword and "actions.runner" in svc:
        keyword[svc] = "runner.listener"
    return any(re.search(keyword.get(svc, svc), p["command"].lower()) for p in processes)


def get_service_restart_count(service_name: str) -> int:
    """NRestarts from systemd (heuristic — only works with systemd)."""
    try:
        result = subprocess.run(
            ["systemctl", "show", service_name, "-p", "NRestarts"],
            capture_output=True, text=True, timeout=2,
        )
        for line in result.stdout.splitlines():
            if line.startswith("NRestarts="):
                return int(line.split("=", 1)[1])
    except Exception:
        pass
    return 0


def get_systemd_failed_units() -> int:
    """
    Count systemd units in 'failed' state.
    Safety net: catches any crashed service not in the explicit watch list.
    """
    try:
        result = subprocess.run(
            ["systemctl", "list-units", "--state=failed", "--no-legend", "--no-pager"],
            capture_output=True, text=True, timeout=3,
        )
        return sum(1 for l in result.stdout.splitlines() if l.strip())
    except Exception:
        return 0


def run_systemctl(action: str, service_name: str) -> bool:
    if action not in {"start", "stop", "restart"}:
        return False
    try:
        env = {
            "SYSTEMD_IGNORE_CHROOT": "1",
            "DBUS_SYSTEM_BUS_ADDRESS": "unix:path=/run/dbus/system_bus_socket",
        }
        subprocess.run(
            ["systemctl", action, service_name],
            capture_output=True, text=True, check=True, env=env,
        )
        return True
    except subprocess.CalledProcessError as e:
        print(f"systemctl {action} {service_name}: {e.stderr}")
        return False
    except FileNotFoundError:
        print("systemctl not found")
        return False


# ============================================================================
# PROCESS MANAGEMENT
# ============================================================================

class ProcessService:
    CORE_SERVICE_BLACKLIST = {"systemd", "sshd", "dockerd", "containerd", "bash", "cron"}

    @staticmethod
    def kill_process(pid: int) -> dict:
        if pid == os.getpid():
            return {"success": False, "message": "Cannot terminate the current agent process."}
        if pid <= 100:
            return {"success": False, "message": "Refusing to terminate system-critical process (pid <= 100)."}
        try:
            proc = psutil.Process(pid)
            name = proc.name().lower()
            if name in ProcessService.CORE_SERVICE_BLACKLIST:
                return {"success": False, "message": f"Process '{name}' is protected."}
            proc.terminate()
            proc.wait(timeout=3)
            return {"success": True, "message": f"Process {pid} terminated."}
        except psutil.NoSuchProcess:
            return {"success": False, "message": f"No process with PID {pid}."}
        except psutil.AccessDenied:
            return {"success": False, "message": f"Access denied for PID {pid}."}
        except psutil.TimeoutExpired:
            try:
                proc.kill()
                proc.wait(timeout=3)
                return {"success": True, "message": f"Process {pid} killed (SIGKILL after SIGTERM timeout)."}
            except Exception as e:
                return {"success": False, "message": f"Kill failed: {e}"}
        except Exception as e:
            return {"success": False, "message": f"Unexpected error: {e}"}

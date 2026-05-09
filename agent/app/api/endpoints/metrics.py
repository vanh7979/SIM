import time

from fastapi import APIRouter, Response

from app.core.config import CONFIG
from app.services.system import (
    count_ssh_login_failures,
    extract_process_name,
    get_cpu_count,
    get_cpu_percent,
    get_cpu_stats,
    get_disk_io,
    get_disk_inode_usage,
    get_disk_usage,
    get_fd_stats,
    get_memory_stats,
    get_network_stats,
    get_processes,
    get_service_restart_count,
    get_system_load,
    get_active_sessions_by_user,
    get_systemd_failed_units,
    get_tcp_connection_states,
    get_top_processes,
    get_uptime_seconds,
    get_zombie_processes_count,
    is_service_active,
)

router = APIRouter()

from app.services.singletons import docker_svc as _docker_svc, gpu_svc as _gpu_svc

_cache = {
    "data": "",
    "ts": 0.0,
}


# ── helpers ──────────────────────────────────────────────────────────────────

def _m(name: str, labels: dict | None = None, value: float = 1) -> str:
    """Format one Prometheus exposition line."""
    if labels:
        lstr = ",".join(f'{k}="{v}"' for k, v in labels.items())
        return f"{name}{{{lstr}}} {value}"
    return f"{name} {value}"


# ── metric builder ────────────────────────────────────────────────────────────

def generate_metrics() -> list[str]:
    lines: list[str] = []
    t0 = time.time()

    node_cfg  = CONFIG.get("node", {})
    node_name = node_cfg.get("name", "unknown")
    node_role = node_cfg.get("role", "unknown")

    # ── 1. AGENT IDENTITY & UPTIME ────────────────────────────────────────────
    lines += [
        "# HELP agent_up Agent liveness indicator",
        "# TYPE agent_up gauge",
        "agent_up 1",

        "# HELP agent_node_info Static node metadata",
        "# TYPE agent_node_info gauge",
        f'agent_node_info{{node="{node_name}",role="{node_role}"}} 1',

        # counter: uptime only goes up
        "# HELP agent_uptime_seconds System uptime in seconds",
        "# TYPE agent_uptime_seconds counter",
        f"agent_uptime_seconds {get_uptime_seconds():.1f}",
    ]

    # ── 2. CPU ────────────────────────────────────────────────────────────────
    cpu_stats = get_cpu_stats()
    if cpu_stats:
        lines += [
            "# HELP agent_cpu_seconds_total Cumulative CPU time by mode — use rate() in Prometheus",
            "# TYPE agent_cpu_seconds_total counter",
        ]
        for mode, seconds in cpu_stats.items():
            lines.append(f'agent_cpu_seconds_total{{mode="{mode}"}} {seconds:.2f}')

    load = get_system_load()
    lines += [
        "# HELP agent_system_load System load average",
        "# TYPE agent_system_load gauge",
        f'agent_system_load{{interval="1m"}} {load["load1"]}',
        f'agent_system_load{{interval="5m"}} {load["load5"]}',
        f'agent_system_load{{interval="15m"}} {load["load15"]}',

        "# HELP agent_system_cpu_cores Total CPU cores",
        "# TYPE agent_system_cpu_cores gauge",
        f"agent_system_cpu_cores {get_cpu_count()}",

        "# HELP agent_system_cpu_percent Total CPU utilisation percent across all cores",
        "# TYPE agent_system_cpu_percent gauge",
        f"agent_system_cpu_percent {get_cpu_percent():.1f}",
    ]

    # ── 3. MEMORY ─────────────────────────────────────────────────────────────
    mem = get_memory_stats()
    if mem:
        total      = mem.get("MemTotal", 0)
        available  = mem.get("MemAvailable", 0)
        swap_total = mem.get("SwapTotal", 0)
        swap_free  = mem.get("SwapFree", 0)
        lines += [
            "# HELP agent_memory_total_bytes Total physical RAM",
            "# TYPE agent_memory_total_bytes gauge",
            f"agent_memory_total_bytes {total}",

            "# HELP agent_memory_available_bytes Available RAM (free + reclaimable page cache)",
            "# TYPE agent_memory_available_bytes gauge",
            f"agent_memory_available_bytes {available}",

            # used = total - available (not total - free) — reflects real pressure
            "# HELP agent_memory_used_bytes Used RAM",
            "# TYPE agent_memory_used_bytes gauge",
            f"agent_memory_used_bytes {total - available}",

            "# HELP agent_swap_total_bytes Total swap space",
            "# TYPE agent_swap_total_bytes gauge",
            f"agent_swap_total_bytes {swap_total}",

            "# HELP agent_swap_used_bytes Used swap — growing swap is an OOM early warning",
            "# TYPE agent_swap_used_bytes gauge",
            f"agent_swap_used_bytes {swap_total - swap_free}",
        ]

    # ── 4. PROCESSES ──────────────────────────────────────────────────────────
    processes = get_processes()
    lines += [
        "# HELP agent_process_running_total Total running processes",
        "# TYPE agent_process_running_total gauge",
        f"agent_process_running_total {len(processes)}",

        "# HELP agent_process_cpu_high Processes with CPU usage > 80%",
        "# TYPE agent_process_cpu_high gauge",
        f"agent_process_cpu_high {sum(1 for p in processes if p['cpu'] > 80)}",

        "# HELP agent_process_memory_high Processes with memory usage > 30%",
        "# TYPE agent_process_memory_high gauge",
        f"agent_process_memory_high {sum(1 for p in processes if p['memory'] > 30)}",

        "# HELP agent_process_zombie_total Zombie (defunct) processes",
        "# TYPE agent_process_zombie_total gauge",
        f"agent_process_zombie_total {get_zombie_processes_count(processes)}",
    ]

    top_cpu = get_top_processes(processes, "cpu", limit=5)
    if top_cpu:
        lines += ["# HELP agent_process_cpu_top CPU% of top 5 processes", "# TYPE agent_process_cpu_top gauge"]
        for i, p in enumerate(top_cpu):
            lines.append(f'agent_process_cpu_top{{rank="{i+1}"}} {p["cpu"]}')
        lines += ["# HELP agent_process_cpu_top_info Process/user metadata for top CPU processes (join on rank)", "# TYPE agent_process_cpu_top_info gauge"]
        for i, p in enumerate(top_cpu):
            name = extract_process_name(p["command"])
            user = p["user"][:15]
            lines.append(f'agent_process_cpu_top_info{{rank="{i+1}",process="{name}",user="{user}"}} 1')

    top_mem = get_top_processes(processes, "memory", limit=5)
    if top_mem:
        lines += ["# HELP agent_process_memory_top Memory% of top 5 processes", "# TYPE agent_process_memory_top gauge"]
        for i, p in enumerate(top_mem):
            lines.append(f'agent_process_memory_top{{rank="{i+1}"}} {p["memory"]}')
        lines += ["# HELP agent_process_memory_top_info Process/user metadata for top memory processes (join on rank)", "# TYPE agent_process_memory_top_info gauge"]
        for i, p in enumerate(top_mem):
            name = extract_process_name(p["command"])
            user = p["user"][:15]
            lines.append(f'agent_process_memory_top_info{{rank="{i+1}",process="{name}",user="{user}"}} 1')

    # ── 5. FILE DESCRIPTORS ───────────────────────────────────────────────────
    fd = get_fd_stats()
    if fd:
        lines += [
            "# HELP agent_fd_allocated System-wide allocated file descriptors",
            "# TYPE agent_fd_allocated gauge",
            f"agent_fd_allocated {fd['allocated']}",

            "# HELP agent_fd_maximum System-wide maximum file descriptors allowed",
            "# TYPE agent_fd_maximum gauge",
            f"agent_fd_maximum {fd['maximum']}",
        ]

    # ── 6. NETWORK ────────────────────────────────────────────────────────────
    net = get_network_stats()
    if net:
        ifaces = [
            i for i in net
            if i != "lo"
            and not i.startswith("veth")
            and not i.startswith("br-")
            and (i == "docker0" or i.startswith(("eth", "ens", "eno", "enp", "bond", "wlan")))
        ]

        for metric, field, help_txt in [
            ("agent_network_receive_bytes_total",   "rx_bytes",  "Bytes received per interface"),
            ("agent_network_transmit_bytes_total",  "tx_bytes",  "Bytes transmitted per interface"),
            ("agent_network_receive_errors_total",  "rx_errors", "Receive errors per interface"),
            ("agent_network_transmit_drops_total",  "tx_drops",  "Transmit drops per interface"),
        ]:
            lines += [f"# HELP {metric} {help_txt}", f"# TYPE {metric} counter"]
            for iface in ifaces:
                lines.append(f'{metric}{{interface="{iface}"}} {net[iface][field]}')

    tcp = get_tcp_connection_states()
    if tcp:
        lines += ["# HELP agent_tcp_connections TCP connections by state", "# TYPE agent_tcp_connections gauge"]
        for state, count in sorted(tcp.items()):
            lines.append(f'agent_tcp_connections{{state="{state}"}} {count}')

    # ── 7. DISK ───────────────────────────────────────────────────────────────
    disk = get_disk_usage()
    if disk:
        lines += ["# HELP agent_disk_usage_percent Disk space usage %", "# TYPE agent_disk_usage_percent gauge"]
        for mp, s in disk.items():
            lines.append(f'agent_disk_usage_percent{{mountpoint="{mp}"}} {s["percent"]}')

        lines += ["# HELP agent_disk_available_gb Available disk space in GB", "# TYPE agent_disk_available_gb gauge"]
        for mp, s in disk.items():
            lines.append(f'agent_disk_available_gb{{mountpoint="{mp}"}} {s["available_gb"]}')

    inodes = get_disk_inode_usage()
    if inodes:
        lines += ["# HELP agent_disk_inodes_used_percent Inode usage % — can reach 100% before disk is full", "# TYPE agent_disk_inodes_used_percent gauge"]
        for mp, s in inodes.items():
            lines.append(f'agent_disk_inodes_used_percent{{mountpoint="{mp}"}} {s["percent"]}')

    disk_io = get_disk_io()
    if disk_io:
        for metric, field, help_txt, typ in [
            ("agent_disk_io_time_seconds",    None,            "Total I/O time in seconds",  "counter"),
            ("agent_disk_read_sectors_total", "read_sectors",  "Sectors read from disk",     "counter"),
            ("agent_disk_write_sectors_total","write_sectors", "Sectors written to disk",    "counter"),
        ]:
            lines += [f"# HELP {metric} {help_txt}", f"# TYPE {metric} {typ}"]
            for dev, s in disk_io.items():
                if field is None:
                    val = s["io_time_ms"] / 1000.0
                else:
                    val = s[field]
                lines.append(f'{metric}{{device="{dev}"}} {val}')

    # ── 8. SSH / SESSION SECURITY ─────────────────────────────────────────────
    sessions = get_active_sessions_by_user()
    if sessions:
        lines += [
            "# HELP agent_user_session_info Number of active sessions per user",
            "# TYPE agent_user_session_info gauge",
        ]
        for user, sess_list in sessions.items():
            lines.append(f'agent_user_session_info{{user="{user}"}} {len(sess_list)}')

        lines += [
            "# HELP agent_user_session_login_timestamp Unix timestamp of earliest active session login per user",
            "# TYPE agent_user_session_login_timestamp gauge",
        ]
        for user, sess_list in sessions.items():
            earliest = min(s["login_time"] for s in sess_list)
            lines.append(f'agent_user_session_login_timestamp{{user="{user}"}} {earliest:.0f}')

        lines += [
            "# HELP agent_user_session_duration_seconds Longest active session duration in seconds per user",
            "# TYPE agent_user_session_duration_seconds gauge",
        ]
        for user, sess_list in sessions.items():
            longest = max(s["duration_seconds"] for s in sess_list)
            lines.append(f'agent_user_session_duration_seconds{{user="{user}"}} {longest}')

    lines += [
        "# HELP agent_ssh_login_failure_total Failed SSH login attempts (last 10 KB of auth log)",
        "# TYPE agent_ssh_login_failure_total counter",
        f"agent_ssh_login_failure_total {count_ssh_login_failures()}",
    ]

    # ── 9. SERVICES ───────────────────────────────────────────────────────────
    svc_cfg = CONFIG.get("features", {}).get("services", {})
    if svc_cfg.get("enabled"):
        watch = svc_cfg.get("watch", [])

        lines += ["# HELP agent_service_running Service running status (1=up, 0=down)", "# TYPE agent_service_running gauge"]
        for svc in watch:
            svc_label = svc.replace(" ", "_").replace(".", "_")
            val = 1 if is_service_active(svc, processes) else 0
            lines.append(f'agent_service_running{{service="{svc_label}"}} {val}')

        lines += ["# HELP agent_service_restart_total Service restart count from systemd NRestarts", "# TYPE agent_service_restart_total counter"]
        for svc in watch:
            svc_label = svc.replace(" ", "_").replace(".", "_")
            lines.append(f'agent_service_restart_total{{service="{svc_label}"}} {get_service_restart_count(svc)}')

    # ── 10. SYSTEMD HEALTH ────────────────────────────────────────────────────
    lines += [
        "# HELP agent_systemd_failed_units_total Units in systemd 'failed' state — catches anything not in watch list",
        "# TYPE agent_systemd_failed_units_total gauge",
        f"agent_systemd_failed_units_total {get_systemd_failed_units()}",
    ]

    # ── 11. GPU METRICS ────────────────────────────────────────────────────────
    if _gpu_svc.is_available():
        gpu_info = _gpu_svc.get_gpu_info()
        id_to_name = {}
        if _docker_svc:
            try:
                for c in _docker_svc.get_containers():
                    id_to_name[c["id"]] = c["name"]
            except Exception:
                pass
        gpu_containers = _gpu_svc.get_gpu_container_usage(id_to_name or None)

        lines += [
            "# HELP agent_gpu_count Number of GPUs detected",
            "# TYPE agent_gpu_count gauge",
            f"agent_gpu_count {len(gpu_info)}",
        ]

        lines += [
            "# HELP agent_gpu_utilization_percent GPU utilization percentage",
            "# TYPE agent_gpu_utilization_percent gauge",
        ]
        for g in gpu_info:
            lines.append(_m("agent_gpu_utilization_percent", {"gpu": str(g["index"]), "gpu_name": g["name"]}, g["utilization_percent"]))

        lines += [
            "# HELP agent_gpu_memory_total_mb GPU total memory in MB",
            "# TYPE agent_gpu_memory_total_mb gauge",
        ]
        for g in gpu_info:
            lines.append(_m("agent_gpu_memory_total_mb", {"gpu": str(g["index"]), "gpu_name": g["name"]}, g["memory_total_mb"]))

        lines += [
            "# HELP agent_gpu_memory_used_mb GPU used memory in MB",
            "# TYPE agent_gpu_memory_used_mb gauge",
        ]
        for g in gpu_info:
            lines.append(_m("agent_gpu_memory_used_mb", {"gpu": str(g["index"]), "gpu_name": g["name"]}, g["memory_used_mb"]))

        lines += [
            "# HELP agent_gpu_temperature_celsius GPU temperature in Celsius",
            "# TYPE agent_gpu_temperature_celsius gauge",
        ]
        for g in gpu_info:
            lines.append(_m("agent_gpu_temperature_celsius", {"gpu": str(g["index"]), "gpu_name": g["name"]}, g["temperature_celsius"]))

        lines += [
            "# HELP agent_gpu_power_draw_watts GPU power draw in watts",
            "# TYPE agent_gpu_power_draw_watts gauge",
        ]
        for g in gpu_info:
            lines.append(_m("agent_gpu_power_draw_watts", {"gpu": str(g["index"]), "gpu_name": g["name"]}, g["power_draw_watts"]))

        lines += [
            "# HELP agent_gpu_power_limit_watts GPU power limit in watts",
            "# TYPE agent_gpu_power_limit_watts gauge",
        ]
        for g in gpu_info:
            lines.append(_m("agent_gpu_power_limit_watts", {"gpu": str(g["index"]), "gpu_name": g["name"]}, g["power_limit_watts"]))

        lines += [
            "# HELP agent_gpu_fan_speed_percent GPU fan speed percentage",
            "# TYPE agent_gpu_fan_speed_percent gauge",
        ]
        for g in gpu_info:
            lines.append(_m("agent_gpu_fan_speed_percent", {"gpu": str(g["index"]), "gpu_name": g["name"]}, g["fan_speed_percent"]))

        if gpu_containers:
            lines += [
                "# HELP agent_gpu_container_memory_used_mb GPU memory used by container in MB",
                "# TYPE agent_gpu_container_memory_used_mb gauge",
            ]
            for c in gpu_containers:
                lines.append(_m("agent_gpu_container_memory_used_mb", {"container_id": c["container_id"], "container_name": c["container_name"]}, c["gpu_memory_used_mb"]))

    # ── 12. DOCKER CONTAINER CPU / MEMORY ────────────────────────────────────
    if _docker_svc:
        try:
            containers_with_stats = _docker_svc.get_containers_with_stats()
            active = [
                c for c in containers_with_stats
                if c.get("cpu_percent") is not None and c.get("status") == "running"
            ]
            if active:
                lines += [
                    "# HELP agent_container_cpu_percent Container CPU usage percent",
                    "# TYPE agent_container_cpu_percent gauge",
                ]
                for c in active:
                    lines.append(_m("agent_container_cpu_percent", {"container_name": c["name"], "container_id": c["id"]}, c["cpu_percent"]))

                lines += [
                    "# HELP agent_container_memory_percent Container memory usage percent",
                    "# TYPE agent_container_memory_percent gauge",
                ]
                for c in active:
                    if c.get("memory_percent") is not None:
                        lines.append(_m("agent_container_memory_percent", {"container_name": c["name"], "container_id": c["id"]}, c["memory_percent"]))

                lines += [
                    "# HELP agent_container_memory_used_mb Container memory used in MB",
                    "# TYPE agent_container_memory_used_mb gauge",
                ]
                for c in active:
                    if c.get("memory_used_mb") is not None:
                        lines.append(_m("agent_container_memory_used_mb", {"container_name": c["name"], "container_id": c["id"]}, c["memory_used_mb"]))
        except Exception:
            pass

    # ── 13. SELF-TELEMETRY ────────────────────────────────────────────────────
    lines += [
        "# HELP agent_metrics_collection_duration_seconds Time to scrape all metrics",
        "# TYPE agent_metrics_collection_duration_seconds gauge",
        f"agent_metrics_collection_duration_seconds {time.time() - t0:.4f}",
    ]

    return lines


# ── endpoints ─────────────────────────────────────────────────────────────────

@router.get("/health")
def health():
    return {"status": "ok"}


@router.get("/metrics")
def metrics():
    now = time.time()
    if _cache["data"] and now - _cache["ts"] < 15:
        return Response(_cache["data"], media_type="text/plain")
    lines = generate_metrics()
    body = "\n".join(lines) + "\n"
    _cache["data"] = body
    _cache["ts"] = now
    return Response(body, media_type="text/plain")

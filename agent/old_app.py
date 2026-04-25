from fastapi import FastAPI, Response
import json
from pathlib import Path

from old_core import (
    get_processes,
    ssh_sessions_by_user,
    is_service_active,
)

app = FastAPI()

# ====================
# Load config (runtime)
# ====================
CONFIG_PATH = Path("/app/config.json")

def load_config():
    if CONFIG_PATH.exists():
        with open(CONFIG_PATH) as f:
            return json.load(f)
    return {}

CONFIG = load_config()

# ====================
# Health
# ====================
@app.get("/health")
def health():
    return {"status": "ok"}

# ====================
# RAW DATA
# Backend alert dùng
# ====================
@app.get("/api/internal/processes")
def processes():
    return get_processes()

# ====================
# Metrics
# Prometheus scrape
# ====================
@app.get("/metrics")
def metrics():
    lines: list[str] = []

    # ====================
    # Agent health
    # ====================
    lines += [
        "# HELP agent_up Agent liveness",
        "# TYPE agent_up gauge",
        "agent_up 1",
    ]

    # ====================
    # Node identity
    # ====================
    node_cfg = CONFIG.get("node", {})
    node_name = node_cfg.get("name", "unknown")
    node_role = node_cfg.get("role", "unknown")

    lines += [
        "# HELP agent_node_info Node identity",
        "# TYPE agent_node_info gauge",
        f'agent_node_info{{node="{node_name}",role="{node_role}"}} 1',
    ]

    # ====================
    # User sessions
    # ====================
    users = ssh_sessions_by_user()
    lines += [
        "# HELP agent_user_sessions Active SSH sessions per user",
        "# TYPE agent_user_sessions gauge",
    ]
    for user, count in users.items():
        lines.append(
            f'agent_user_sessions{{user="{user}"}} {count}'
        )

    # ====================
    # Process overview
    # ====================
    processes = get_processes()
    total = len(processes)
    cpu_high = sum(1 for p in processes if p["cpu"] > 80)
    mem_high = sum(1 for p in processes if p["memory"] > 30)

    lines += [
        "# HELP agent_process_total Total running processes",
        "# TYPE agent_process_total gauge",
        f"agent_process_total {total}",

        "# HELP agent_process_cpu_high Processes with high CPU",
        "# TYPE agent_process_cpu_high gauge",
        f"agent_process_cpu_high {cpu_high}",

        "# HELP agent_process_mem_high Processes with high memory",
        "# TYPE agent_process_mem_high gauge",
        f"agent_process_mem_high {mem_high}",
    ]

    # ====================
    # Service state
    # ====================
    svc_cfg = CONFIG.get("features", {}).get("services", {})
    if svc_cfg.get("enabled"):
        lines += [
            "# HELP agent_service_up Service running state",
            "# TYPE agent_service_up gauge",
        ]
        for svc in svc_cfg.get("watch", []):
            val = 1 if is_service_active(svc, processes) else 0
            lines.append(
                f'agent_service_up{{service="{svc}"}} {val}'
            )

    return Response(
        "\n".join(lines),
        media_type="text/plain"
    )
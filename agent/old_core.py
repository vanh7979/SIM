import subprocess
from collections import Counter

# ====================
# Processes
# ====================
def get_processes():
    cmd = ["ps", "-eo", "pid=,user=,comm=,%cpu=,%mem="]
    result = subprocess.run(
        cmd,
        capture_output=True,
        text=True
    )

    processes = []
    for line in result.stdout.strip().split("\n"):
        parts = line.split(None, 4)
        if len(parts) < 5:
            continue
        try:
            processes.append({
                "pid": int(parts[0]),
                "user": parts[1],
                "command": parts[2],
                "cpu": float(parts[3]),
                "memory": float(parts[4]),
            })
        except ValueError:
            continue

    return processes

# ====================
# SSH sessions
# ====================
def ssh_sessions_by_user():
    """
    Detect SSH users by scanning sshd processes.
    Works in container with --pid host.
    """
    try:
        cmd = ["ps", "-eo", "comm,args"]
        result = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            timeout=2
        )

        users = []

        for line in result.stdout.splitlines():
            # Example:
            # sshd sshd: vietanh79@pts/0
            if line.startswith("sshd") and "@" in line:
                parts = line.split()
                for p in parts:
                    if "@" in p and ":" not in p:
                        user = p.split("@")[0]
                        users.append(user)

        return Counter(users)

    except Exception:
        return {}

# ====================
# Systemd services
# ====================
def is_service_active(service_name: str, processes: list[dict]) -> bool:
    """
    Generic service detection by keyword matching in process command.
    """
    svc = service_name.lower()
    special_cases = {
        "grafana-server": "grafana",
        "postgresql": "postgres",
        "mssql-server": "sqlservr",
        "sim-agent": "uvicorn",
    }

    keyword = special_cases.get(svc, svc)

    for p in processes:
        if keyword in p["command"].lower():
            return True

    return False



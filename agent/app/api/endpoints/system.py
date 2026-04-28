from fastapi import APIRouter, Response, HTTPException, Depends
from pydantic import BaseModel
import subprocess
from app.core.config import verify_api_key
from app.services.system import get_processes, run_systemctl, ProcessService

router = APIRouter()


class KillProcessRequest(BaseModel):
    pid: int

@router.get("/processes", dependencies=[Depends(verify_api_key)])
def list_processes():
    return get_processes()

@router.post("/processes/kill", dependencies=[Depends(verify_api_key)])
def kill_process(request: KillProcessRequest):
    result = ProcessService.kill_process(request.pid)
    return result


@router.post("/services/{service_name}/start", dependencies=[Depends(verify_api_key)])
def start_system_service(service_name: str):
    if run_systemctl("start", service_name):
        return {"message": f"Service '{service_name}' started successfully"}
    raise HTTPException(status_code=500, detail=f"Failed to start service {service_name}. Check if it exists.")

@router.post("/services/{service_name}/stop", dependencies=[Depends(verify_api_key)])
def stop_system_service(service_name: str):
    if run_systemctl("stop", service_name):
        return {"message": f"Service '{service_name}' stopped successfully"}
    raise HTTPException(status_code=500, detail=f"Failed to stop service {service_name}.")

@router.post("/services/{service_name}/restart", dependencies=[Depends(verify_api_key)])
def restart_system_service(service_name: str):
    if run_systemctl("restart", service_name):
        return {"message": f"Service '{service_name}' restarted successfully"}
    raise HTTPException(status_code=500, detail=f"Failed to restart service {service_name}.")

@router.get("/services/{service_name}/logs", dependencies=[Depends(verify_api_key)])
def get_service_logs(service_name: str, tail: int = 50):
    try:
        cmd = [
            "journalctl", "-u", service_name, "-n", str(tail), "--no-pager"
        ]
        env = {"SYSTEMD_IGNORE_CHROOT": "1", "DBUS_SYSTEM_BUS_ADDRESS": "unix:path=/run/dbus/system_bus_socket"}
        result = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            check=True,
            env=env
        )
        return Response(content=result.stdout, media_type="text/plain")
    except subprocess.CalledProcessError as e:
        error_msg = e.stderr if e.stderr else str(e)
        raise HTTPException(status_code=500, detail=f"Systemd error: {error_msg}")
    except FileNotFoundError:
        raise HTTPException(status_code=500, detail="journalctl not found.")

@router.get("/services", dependencies=[Depends(verify_api_key)])
def list_system_services():
    try:
        cmd = [
            "systemctl", "list-units", "--type=service", "--all", "--no-pager", "--no-legend"
        ]
        env = {"SYSTEMD_IGNORE_CHROOT": "1", "DBUS_SYSTEM_BUS_ADDRESS": "unix:path=/run/dbus/system_bus_socket"}
        result = subprocess.run(cmd, capture_output=True, text=True, check=True, env=env)

        services = []
        for line in result.stdout.strip().split("\n"):
            line = line.strip().lstrip("●").strip()
            if not line:
                continue
            parts = line.split(None, 4)
            if len(parts) >= 4 and parts[1] == "loaded":
                services.append({
                    "name": parts[0].replace(".service", ""),
                    "load": parts[1],
                    "active": parts[2],
                    "status": parts[3],
                    "description": parts[4].strip() if len(parts) > 4 else ""
                })
        return services
    except subprocess.CalledProcessError as e:
        if "Permission denied" in e.stderr or "Access denied" in e.stderr:
            raise HTTPException(status_code=403, detail="Permission denied: Agent needs higher privileges to query systemd")
        raise HTTPException(status_code=500, detail=f"systemctl error: {e.stderr or str(e)}")
    except FileNotFoundError:
        raise HTTPException(status_code=500, detail="systemctl not found (not running in systemd environment?)")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
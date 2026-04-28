import asyncio
import json
import uuid

from fastapi import APIRouter, BackgroundTasks, HTTPException, Response, WebSocket, WebSocketDisconnect
from pydantic import BaseModel, Field

from app.services.docker_service import DockerService

try:
    docker_svc = DockerService()
except RuntimeError as e:
    print(f"Warning: {e}")
    docker_svc = None

router = APIRouter()

# Per-container locks — prevents concurrent redeploys on the same container (A3)
_redeploy_locks: dict[str, asyncio.Lock] = {}

# Global semaphore — max 2 concurrent redeployments to avoid Docker IO/network overload
_redeploy_semaphore = asyncio.Semaphore(2)

# Job results store — client polls this to know outcome of background redeploy
_job_results: dict[str, dict] = {}


def _get_redeploy_lock(container_name: str) -> asyncio.Lock:
    if container_name not in _redeploy_locks:
        _redeploy_locks[container_name] = asyncio.Lock()
    return _redeploy_locks[container_name]


class PullImageRequest(BaseModel):
    image_name: str = Field(..., examples=["nginx:latest"])


class RedeployRequest(BaseModel):
    container_name: str = Field(..., examples=["my-api"])
    image_name: str = Field(..., examples=["my-api:2.1.0"])


class CreateVolumeRequest(BaseModel):
    name: str = Field(..., examples=["my-volume"])


class CreateNetworkRequest(BaseModel):
    name: str = Field(..., examples=["my-network"])
    driver: str = Field("bridge", examples=["bridge", "overlay"])


class ComposeRunRequest(BaseModel):
    file_path: str = Field(..., examples=["/opt/projects/my-app/docker-compose.yml"])
    service_name: str | None = Field(None, examples=["web"])




# ── Images ──────────────────────────────────────────────────────────────────

@router.get("/images")
def list_images():
    if not docker_svc:
        raise HTTPException(status_code=503, detail="Docker service is not available")
    return docker_svc.list_images()


@router.post("/images/pull")
def pull_image(body: PullImageRequest):
    if not docker_svc:
        raise HTTPException(status_code=503, detail="Docker service is not available")
    return docker_svc.pull_image(body.image_name)


@router.delete("/images/{image_id}")
def remove_image(image_id: str, force: bool = False):
    if not docker_svc:
        raise HTTPException(status_code=503, detail="Docker service is not available")
    docker_svc.remove_image(image_id, force=force)
    return {"message": f"Image {image_id} removed"}


# ── Containers ───────────────────────────────────────────────────────────────

@router.get("/containers")
def list_containers():
    if not docker_svc:
        raise HTTPException(status_code=503, detail="Docker service is not available")
    return docker_svc.get_containers()


@router.get("/containers/stats/all")
def list_containers_with_stats():
    """Get all containers with their real-time CPU/Memory stats in one call."""
    if not docker_svc:
        raise HTTPException(status_code=503, detail="Docker service is not available")
    return docker_svc.get_containers_with_stats()


@router.post("/containers/{container_id}/start")
def start_container(container_id: str):
    if not docker_svc:
        raise HTTPException(status_code=503, detail="Docker service unavailable")
    docker_svc.start_container(container_id)
    return {"message": f"Container {container_id} started"}


@router.post("/containers/{container_id}/stop")
def stop_container(container_id: str):
    if not docker_svc:
        raise HTTPException(status_code=503, detail="Docker service unavailable")
    docker_svc.stop_container(container_id)
    return {"message": f"Container {container_id} stopped"}


@router.post("/containers/{container_id}/restart")
def restart_container(container_id: str):
    if not docker_svc:
        raise HTTPException(status_code=503, detail="Docker service unavailable")
    docker_svc.restart_container(container_id)
    return {"message": f"Container {container_id} restarted"}


@router.post("/containers/{container_id}/kill")
def kill_container(container_id: str):
    if not docker_svc:
        raise HTTPException(status_code=503, detail="Docker service unavailable")
    docker_svc.kill_container(container_id)
    return {"message": f"Container {container_id} killed"}


@router.get("/containers/{container_id}/logs")
def container_logs(container_id: str, tail: int = 50):
    if not docker_svc:
        raise HTTPException(status_code=503, detail="Docker service is not available")
    logs = docker_svc.get_container_logs(container_id, tail)
    return Response(content=logs, media_type="text/plain")


@router.post("/containers/redeploy")
async def redeploy_container(body: RedeployRequest, background_tasks: BackgroundTasks):
    if not docker_svc:
        raise HTTPException(status_code=503, detail="Docker service is not available")

    lock = _get_redeploy_lock(body.container_name)
    if lock.locked():
        raise HTTPException(
            status_code=409,
            detail=f"Redeploy of '{body.container_name}' is already in progress",
        )

    job_id = str(uuid.uuid4())
    _job_results[job_id] = {"status": "running", "container_name": body.container_name, "result": None, "error": None}

    async def _run():
        async with _redeploy_semaphore:
            async with lock:
                loop = asyncio.get_running_loop()
                try:
                    result = await loop.run_in_executor(
                        None, docker_svc.redeploy_container, body.container_name, body.image_name
                    )
                    _job_results[job_id] = {"status": "done", "container_name": body.container_name, "result": result, "error": None}
                except Exception as e:
                    _job_results[job_id] = {"status": "failed", "container_name": body.container_name, "result": None, "error": str(e)}
            _redeploy_locks.pop(body.container_name, None)

    background_tasks.add_task(_run)
    return {"status": "started", "job_id": job_id, "container_name": body.container_name}


@router.get("/jobs/{job_id}")
def get_job(job_id: str):
    result = _job_results.get(job_id)
    if result is None:
        raise HTTPException(status_code=404, detail=f"Job '{job_id}' not found")
    return result


@router.delete("/containers/{container_id}")
def remove_container(container_id: str, force: bool = False):
    if not docker_svc:
        raise HTTPException(status_code=503, detail="Docker service unavailable")
    docker_svc.remove_container(container_id, force=force)
    return {"message": f"Container {container_id} removed"}


@router.get("/containers/{container_id}/status")
def container_status(container_id: str):
    if not docker_svc:
        raise HTTPException(status_code=503, detail="Docker service is not available")
    return docker_svc.get_container_status(container_id)


@router.get("/containers/{container_id}/inspect")
def inspect_container(container_id: str):
    if not docker_svc:
        raise HTTPException(status_code=503, detail="Docker service is not available")
    return docker_svc.inspect_container(container_id)


@router.get("/containers/{container_id}/stats")
def container_stats(container_id: str):
    if not docker_svc:
        raise HTTPException(status_code=503, detail="Docker service is not available")
    return docker_svc.get_container_stats(container_id)


# ── Volumes ──────────────────────────────────────────────────────────────────

@router.get("/volumes")
def list_volumes():
    if not docker_svc:
        raise HTTPException(status_code=503, detail="Docker service is not available")
    return docker_svc.list_volumes()


@router.post("/volumes")
def create_volume(body: CreateVolumeRequest):
    if not docker_svc:
        raise HTTPException(status_code=503, detail="Docker service is not available")
    return docker_svc.create_volume(body.name)


@router.delete("/volumes/{name}")
def remove_volume(name: str):
    if not docker_svc:
        raise HTTPException(status_code=503, detail="Docker service is not available")
    docker_svc.remove_volume(name)
    return {"message": f"Volume {name} removed"}


# ── Networks ─────────────────────────────────────────────────────────────────

@router.get("/networks")
def list_networks():
    if not docker_svc:
        raise HTTPException(status_code=503, detail="Docker service is not available")
    return docker_svc.list_networks()


@router.post("/networks")
def create_network(body: CreateNetworkRequest):
    if not docker_svc:
        raise HTTPException(status_code=503, detail="Docker service is not available")
    return docker_svc.create_network(body.name, body.driver)


@router.delete("/networks/{network_id}")
def remove_network(network_id: str):
    if not docker_svc:
        raise HTTPException(status_code=503, detail="Docker service is not available")
    docker_svc.remove_network(network_id)
    return {"message": f"Network {network_id} removed"}


# ── Docker Compose ────────────────────────────────────────────────────────────

@router.get("/compose/services")
def compose_services(file_path: str):
    if not docker_svc:
        raise HTTPException(status_code=503, detail="Docker service is not available")
    return docker_svc.get_compose_services(file_path)


@router.post("/compose/run")
def compose_run(body: ComposeRunRequest):
    if not docker_svc:
        raise HTTPException(status_code=503, detail="Docker service is not available")
    return docker_svc.run_compose(body.file_path, body.service_name)




@router.websocket("/compose/stream")
async def compose_stream(websocket: WebSocket):
    await websocket.accept()

    try:
        raw = await websocket.receive_text()
        params = json.loads(raw)
    except WebSocketDisconnect:
        return
    except json.JSONDecodeError:
        await websocket.send_text(json.dumps({"type": "error", "message": "Invalid JSON"}))
        await websocket.close(code=1003)
        return

    compose_file = params.get("compose_file", "")
    action = params.get("action", "")
    flags = params.get("flags", [])

    stream = docker_svc.stream_compose(compose_file, action, flags)
    try:
        async for msg in stream:
            await websocket.send_text(json.dumps(msg))
            if msg["type"] in ("done", "error", "self_deploy"):
                break
    except WebSocketDisconnect:
        await stream.aclose()
        return

    try:
        await websocket.close()
    except WebSocketDisconnect:
        pass

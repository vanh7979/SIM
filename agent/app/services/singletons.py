from app.services.docker_service import DockerService
from app.services.gpu_service import GpuService

try:
    docker_svc = DockerService()
except RuntimeError as e:
    print(f"Warning: DockerService unavailable: {e}")
    docker_svc = None

gpu_svc = GpuService()

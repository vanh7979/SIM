from fastapi import APIRouter
from .metrics import router as metrics_router
from .docker import router as docker_router
from .system import router as system_router
from .files import router as files_router
from .terminal import router as terminal_router

router = APIRouter()

router.include_router(metrics_router)
router.include_router(docker_router, prefix="/api/internal/docker", tags=["Docker"])
router.include_router(system_router, prefix="/api/internal", tags=["System"])
router.include_router(files_router, prefix="/api/internal/files", tags=["Files"])
router.include_router(terminal_router, prefix="/api/internal", tags=["Terminal"])
import asyncio
import logging
import os
import shlex
import subprocess
import threading
import time
from collections.abc import AsyncIterator
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

import docker
from docker.errors import DockerException, ImageNotFound, NotFound, APIError
from fastapi import HTTPException

logger = logging.getLogger(__name__)

SELF_CONTAINER_NAME = os.getenv("AGENT_CONTAINER_NAME", "")


class DockerService:
    def __init__(self):
        try:
            self.client = docker.DockerClient(base_url="unix://var/run/docker.sock", timeout=60)
        except DockerException as e:
            raise RuntimeError(
                f"Could not connect to Docker Daemon. Is docker.sock mounted? Error: {e}"
            )

        self._stats_cache: dict[str, dict] = {}
        self._stats_lock = threading.Lock()
        t = threading.Thread(target=self._stats_loop, daemon=True)
        t.start()

    def _fetch_one_stats(self, container) -> tuple[str, dict] | None:
        try:
            s = container.stats(stream=False)
            cid = container.short_id

            cpu_delta = (
                s["cpu_stats"]["cpu_usage"]["total_usage"]
                - s["precpu_stats"]["cpu_usage"]["total_usage"]
            )
            sys_delta = (
                s["cpu_stats"].get("system_cpu_usage", 0)
                - s["precpu_stats"].get("system_cpu_usage", 0)
            )
            num_cpus = s["cpu_stats"].get("online_cpus") or len(
                s["cpu_stats"]["cpu_usage"].get("percpu_usage") or [1]
            )
            cpu_pct = (cpu_delta / sys_delta * num_cpus * 100.0) if sys_delta > 0 else 0.0

            mem = s.get("memory_stats", {})
            mem_usage = mem.get("usage", 0)
            mem_limit = mem.get("limit", 1)
            mem_pct = (mem_usage / mem_limit * 100.0) if mem_limit else 0.0
            mem_mb = mem_usage / (1024 * 1024)

            return cid, {
                "cpu_percent": round(cpu_pct, 2),
                "memory_percent": round(mem_pct, 2),
                "memory_used_mb": round(mem_mb, 2),
            }
        except Exception:
            return None

    def _stats_loop(self):
        while True:
            try:
                containers = self.client.containers.list()
                new_cache: dict[str, dict] = {}
                with ThreadPoolExecutor(max_workers=min(8, max(1, len(containers)))) as pool:
                    for result in as_completed(
                        pool.submit(self._fetch_one_stats, c) for c in containers
                    ):
                        entry = result.result()
                        if entry:
                            cid, data = entry
                            new_cache[cid] = data
                with self._stats_lock:
                    self._stats_cache = new_cache
            except Exception as e:
                logger.warning("Background stats collection failed: %s", e)
            time.sleep(15)

    # ------------------------------------------------------------------
    # Containers
    # ------------------------------------------------------------------

    def get_container_status(self, container_name: str) -> dict:
        """Return a concise status snapshot for a single container."""
        try:
            c = self.client.containers.get(container_name)
            state = c.attrs.get("State", {})
            health_info = state.get("Health") or {}
            health = health_info.get("Status", "unknown") if health_info else "unknown"
            return {
                "name": c.name,
                "status": c.status,
                "health": health,
                "exit_code": state.get("ExitCode", 0),
                "error": state.get("Error") or None,
                "started_at": state.get("StartedAt"),
                "image": c.attrs.get("Config", {}).get("Image", ""),
            }
        except NotFound:
            return {
                "name": container_name,
                "status": "not_found",
                "health": "unknown",
                "exit_code": None,
                "error": None,
                "started_at": None,
                "image": None,
            }
        except DockerException as e:
            raise HTTPException(status_code=500, detail=f"Failed to get status for '{container_name}': {e}")

    def get_containers(self) -> list[dict]:
        try:
            containers = self.client.containers.list(all=True)
            result = []
            for c in containers:
                try:
                    image_name = c.image.tags[0] if c.image.tags else "unknown"
                except Exception:
                    image_name = "unknown"
                result.append(
                    {
                        "id": c.short_id,
                        "name": c.name,
                        "status": c.status,
                        "image": image_name,
                        "cpu_percent": None,
                        "memory_percent": None,
                        "memory_used_mb": None,
                        "memory_limit_mb": None,
                    }
                )
            return result
        except DockerException as e:
            raise HTTPException(status_code=500, detail=f"Failed to list containers: {e}")

    def get_containers_with_stats(self) -> list[dict]:
        """Return all containers with cached real-time stats."""
        try:
            containers = self.client.containers.list(all=True)
        except DockerException as e:
            raise HTTPException(status_code=500, detail=f"Failed to list containers: {e}")

        with self._stats_lock:
            stats_map = self._stats_cache.copy()

        result = []
        for c in containers:
            try:
                image_name = c.image.tags[0] if c.image.tags else "unknown"
            except Exception:
                image_name = "unknown"

            s = stats_map.get(c.short_id, {})
            result.append({
                "id": c.short_id,
                "name": c.name,
                "status": c.status,
                "image": image_name,
                "cpu_percent": s.get("cpu_percent"),
                "memory_percent": s.get("memory_percent"),
                "memory_used_mb": s.get("memory_used_mb"),
                "memory_limit_mb": None,
            })
        result.sort(key=lambda x: x["name"])
        return result

    def start_container(self, container_id: str) -> bool:
        try:
            self.client.containers.get(container_id).start()
            return True
        except NotFound:
            raise HTTPException(status_code=404, detail=f"Container '{container_id}' not found")
        except DockerException as e:
            raise HTTPException(status_code=500, detail=f"Failed to start container: {e}")

    def stop_container(self, container_id: str) -> bool:
        try:
            self.client.containers.get(container_id).stop()
            return True
        except NotFound:
            raise HTTPException(status_code=404, detail=f"Container '{container_id}' not found")
        except DockerException as e:
            raise HTTPException(status_code=500, detail=f"Failed to stop container: {e}")

    def restart_container(self, container_id: str) -> bool:
        try:
            self.client.containers.get(container_id).restart()
            return True
        except NotFound:
            raise HTTPException(status_code=404, detail=f"Container '{container_id}' not found")
        except DockerException as e:
            raise HTTPException(status_code=500, detail=f"Failed to restart container: {e}")

    def kill_container(self, container_id: str) -> bool:
        try:
            self.client.containers.get(container_id).kill()
            return True
        except NotFound:
            raise HTTPException(status_code=404, detail=f"Container '{container_id}' not found")
        except DockerException as e:
            raise HTTPException(status_code=500, detail=f"Failed to kill container: {e}")

    def get_container_logs(self, container_id: str, tail: int = 50) -> str:
        try:
            container = self.client.containers.get(container_id)
            logs = container.logs(tail=tail, stdout=True, stderr=True)
            return logs.decode("utf-8", errors="ignore")
        except NotFound:
            raise HTTPException(status_code=404, detail=f"Container '{container_id}' not found")
        except DockerException as e:
            raise HTTPException(status_code=500, detail=f"Failed to fetch logs: {e}")

    # ------------------------------------------------------------------
    # Images
    # ------------------------------------------------------------------

    def list_images(self) -> list[dict]:
        """Return a list of local Docker images with ID, Tags, Size, Created."""
        try:
            images = self.client.images.list(all=False)
            result = []
            for img in images:
                result.append(
                    {
                        "id": img.short_id.replace("sha256:", ""),
                        "full_id": img.id,
                        "tags": img.tags,
                        "size": img.attrs.get("Size", 0),
                        "created": img.attrs.get("Created", ""),
                    }
                )
            return result
        except DockerException as e:
            raise HTTPException(status_code=500, detail=f"Failed to list images: {e}")

    def pull_image(self, image_name: str) -> dict:
        """Pull a Docker image from the registry."""
        try:
            image = self.client.images.pull(image_name)
            tags = image.tags if image.tags else [image_name]
            return {
                "id": image.short_id.replace("sha256:", ""),
                "tags": tags,
                "size": image.attrs.get("Size", 0),
            }
        except APIError as e:
            raise HTTPException(
                status_code=502,
                detail=f"Registry error while pulling '{image_name}': {e.explanation}",
            )
        except DockerException as e:
            raise HTTPException(status_code=500, detail=f"Failed to pull image '{image_name}': {e}")

    def remove_image(self, image_id: str, force: bool = False) -> bool:
        """Remove a local Docker image by ID or tag."""
        try:
            self.client.images.remove(image=image_id, force=force)
            return True
        except ImageNotFound:
            raise HTTPException(status_code=404, detail=f"Image '{image_id}' not found")
        except APIError as e:
            # Image in use by a container
            raise HTTPException(status_code=409, detail=f"Cannot remove image '{image_id}': {e.explanation}")
        except DockerException as e:
            raise HTTPException(status_code=500, detail=f"Failed to remove image '{image_id}': {e}")

    def remove_container(self, container_id: str, force: bool = False) -> bool:
        """Remove a Docker container by ID or name."""
        try:
            c = self.client.containers.get(container_id)
            c.remove(force=force)
            return True
        except NotFound:
            raise HTTPException(status_code=404, detail=f"Container '{container_id}' not found")
        except APIError as e:
            raise HTTPException(status_code=409, detail=f"Cannot remove container '{container_id}': {e.explanation}")
        except DockerException as e:
            raise HTTPException(status_code=500, detail=f"Failed to remove container '{container_id}': {e}")

    # ------------------------------------------------------------------
    # Inspect
    # ------------------------------------------------------------------

    def inspect_container(self, container_id: str) -> dict:
        try:
            c = self.client.containers.get(container_id)
            attrs = c.attrs
            cfg = attrs.get("Config", {})
            host_cfg = attrs.get("HostConfig", {})
            net = attrs.get("NetworkSettings", {})

            # Ports: flatten PortBindings into a readable list
            port_bindings = host_cfg.get("PortBindings") or {}
            ports = []
            for container_port, mappings in port_bindings.items():
                if mappings:
                    for m in mappings:
                        ports.append({
                            "container_port": container_port,
                            "host_ip": m.get("HostIp", ""),
                            "host_port": m.get("HostPort", ""),
                        })
                else:
                    ports.append({"container_port": container_port, "host_ip": "", "host_port": ""})

            # Mounts
            mounts = [
                {
                    "type": m.get("Type"),
                    "source": m.get("Source"),
                    "destination": m.get("Destination"),
                    "mode": m.get("Mode"),
                    "rw": m.get("RW"),
                }
                for m in attrs.get("Mounts", [])
            ]

            return {
                "id": attrs.get("Id", "")[:12],
                "name": attrs.get("Name", "").lstrip("/"),
                "image": cfg.get("Image", ""),
                "state": attrs.get("State", {}),
                "env": cfg.get("Env") or [],
                "ports": ports,
                "mounts": mounts,
                "restart_policy": host_cfg.get("RestartPolicy", {}),
                "network_mode": host_cfg.get("NetworkMode", ""),
                "networks": list(net.get("Networks", {}).keys()),
            }
        except NotFound:
            raise HTTPException(status_code=404, detail=f"Container '{container_id}' not found")
        except DockerException as e:
            raise HTTPException(status_code=500, detail=f"Failed to inspect container: {e}")

    # ------------------------------------------------------------------
    # Stats (CPU / RAM)
    # ------------------------------------------------------------------

    @staticmethod
    def _calc_cpu_percent(stats: dict) -> float:
        cpu = stats.get("cpu_stats", {})
        precpu = stats.get("precpu_stats", {})
        cpu_delta = (
            cpu.get("cpu_usage", {}).get("total_usage", 0)
            - precpu.get("cpu_usage", {}).get("total_usage", 0)
        )
        system_delta = (
            cpu.get("system_cpu_usage", 0) - precpu.get("system_cpu_usage", 0)
        )
        num_cpus = cpu.get("online_cpus") or len(
            cpu.get("cpu_usage", {}).get("percpu_usage", [1])
        )
        if system_delta <= 0 or num_cpus == 0:
            return 0.0
        return round((cpu_delta / system_delta) * num_cpus * 100.0, 2)

    @staticmethod
    def _calc_mem(stats: dict) -> dict:
        mem = stats.get("memory_stats", {})
        usage = mem.get("usage", 0)
        limit = mem.get("limit", 0)
        # Subtract cache so we get RSS (actual usage)
        cache = mem.get("stats", {}).get("cache", 0)
        actual = usage - cache
        percent = round((actual / limit) * 100.0, 2) if limit > 0 else 0.0
        return {
            "usage_mb": round(actual / 1024 / 1024, 2),
            "limit_mb": round(limit / 1024 / 1024, 2),
            "percent": percent,
        }

    def get_container_stats(self, container_id: str) -> dict:
        try:
            container = self.client.containers.get(container_id)
            raw = container.stats(stream=False)
            mem = self._calc_mem(raw)
            return {
                "container_id": container.short_id,
                "container_name": container.name,
                "cpu_percent": self._calc_cpu_percent(raw),
                "memory_usage_mb": mem["usage_mb"],
                "memory_limit_mb": mem["limit_mb"],
                "memory_percent": mem["percent"],
            }
        except NotFound:
            raise HTTPException(status_code=404, detail=f"Container '{container_id}' not found")
        except DockerException as e:
            raise HTTPException(status_code=500, detail=f"Failed to get stats: {e}")

    # ------------------------------------------------------------------
    # Volumes
    # ------------------------------------------------------------------

    def list_volumes(self) -> list[dict]:
        try:
            volumes = self.client.volumes.list()
            return [
                {
                    "name": v.name,
                    "driver": v.attrs.get("Driver", ""),
                    "mountpoint": v.attrs.get("Mountpoint", ""),
                    "created": v.attrs.get("CreatedAt", ""),
                    "scope": v.attrs.get("Scope", ""),
                }
                for v in volumes
            ]
        except DockerException as e:
            raise HTTPException(status_code=500, detail=f"Failed to list volumes: {e}")

    def create_volume(self, name: str) -> dict:
        try:
            v = self.client.volumes.create(name=name)
            return {
                "name": v.name,
                "driver": v.attrs.get("Driver", ""),
                "mountpoint": v.attrs.get("Mountpoint", ""),
            }
        except APIError as e:
            raise HTTPException(status_code=500, detail=f"Failed to create volume '{name}': {e.explanation}")

    def remove_volume(self, name: str) -> bool:
        try:
            v = self.client.volumes.get(name)
            v.remove(force=False)
            return True
        except NotFound:
            raise HTTPException(status_code=404, detail=f"Volume '{name}' not found")
        except APIError as e:
            raise HTTPException(status_code=409, detail=f"Cannot remove volume '{name}': {e.explanation}")

    # ------------------------------------------------------------------
    # Networks
    # ------------------------------------------------------------------

    def list_networks(self) -> list[dict]:
        try:
            networks = self.client.networks.list()
            return [
                {
                    "id": n.short_id,
                    "name": n.name,
                    "driver": n.attrs.get("Driver", ""),
                    "scope": n.attrs.get("Scope", ""),
                    "internal": n.attrs.get("Internal", False),
                    "created": n.attrs.get("Created", ""),
                }
                for n in networks
            ]
        except DockerException as e:
            raise HTTPException(status_code=500, detail=f"Failed to list networks: {e}")

    def create_network(self, name: str, driver: str = "bridge") -> dict:
        try:
            n = self.client.networks.create(name=name, driver=driver)
            return {
                "id": n.short_id,
                "name": n.name,
                "driver": n.attrs.get("Driver", driver),
            }
        except APIError as e:
            raise HTTPException(status_code=500, detail=f"Failed to create network '{name}': {e.explanation}")

    def remove_network(self, network_id: str) -> bool:
        try:
            n = self.client.networks.get(network_id)
            n.remove()
            return True
        except NotFound:
            raise HTTPException(status_code=404, detail=f"Network '{network_id}' not found")
        except APIError as e:
            raise HTTPException(status_code=409, detail=f"Cannot remove network '{network_id}': {e.explanation}")

    # ------------------------------------------------------------------
    # Docker Compose
    # ------------------------------------------------------------------

    def get_compose_services(self, file_path: str) -> list[str]:
        target_file = Path(file_path).resolve()

        if not target_file.is_file():
            raise HTTPException(
                status_code=404,
                detail=f"Compose file not found: {target_file}",
            )

        try:
            result = subprocess.run(
                ["docker", "compose", "-f", target_file.name, "config", "--services"],
                cwd=str(target_file.parent),
                capture_output=True,
                text=True,
                timeout=30,
            )
            if result.returncode != 0:
                raise HTTPException(
                    status_code=422,
                    detail=f"Failed to parse compose file: {result.stderr.strip()}",
                )
            return [line for line in result.stdout.splitlines() if line.strip()]
        except subprocess.TimeoutExpired:
            raise HTTPException(status_code=504, detail="docker compose config timed out")
        except FileNotFoundError:
            raise HTTPException(status_code=500, detail="'docker' CLI not found in PATH")

    ALLOWED_COMPOSE_ACTIONS = frozenset({"up"})

    async def stream_compose(
        self, compose_file: str, action: str, flags: list[str]
    ) -> AsyncIterator[dict]:
        """
        Async generator that validates inputs, spawns the docker compose
        subprocess, and yields message dicts line-by-line.

        Yields:
            {"type": "output", "line": str}  — for each output line
            {"type": "done",   "exit_code": int}  — when the process exits
            {"type": "error",  "message": str}    — on validation failure
        """
        if action not in self.ALLOWED_COMPOSE_ACTIONS:
            yield {"type": "error", "message": f"Invalid action: {action!r}"}
            return

        if not isinstance(flags, list) or not all(isinstance(f, str) for f in flags):
            yield {"type": "error", "message": "flags must be a list of strings"}
            return

        target_file = Path(compose_file).resolve()
        if not target_file.is_file():
            yield {"type": "error", "message": f"Compose file not found: {target_file}"}
            return

        if SELF_CONTAINER_NAME:
            try:
                cfg_proc = await asyncio.create_subprocess_exec(
                    "docker", "compose", "-f", target_file.name, "config",
                    cwd=str(target_file.parent),
                    stdout=asyncio.subprocess.PIPE,
                    stderr=asyncio.subprocess.PIPE,
                )
                cfg_stdout, _ = await asyncio.wait_for(cfg_proc.communicate(), timeout=10)
                cfg_text = cfg_stdout.decode("utf-8", errors="replace")
                if cfg_proc.returncode == 0 and f"container_name: {SELF_CONTAINER_NAME}" in cfg_text:
                    result = self.run_compose(str(target_file))
                    yield {
                        "type": "self_deploy",
                        "message": f"This compose file contains the agent's own container ({SELF_CONTAINER_NAME}). "
                                   f"Switched to safe redeploy mode. The agent will restart shortly.",
                        "command": result.get("command_executed", ""),
                    }
                    return
            except Exception as e:
                logger.warning("Self-container check failed, proceeding normally: %s", e)

        cmd = ["docker", "compose", "-f", str(target_file), action, *flags]
        process = await asyncio.create_subprocess_exec(
            *cmd,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.STDOUT,
        )

        try:
            async for raw_line in process.stdout:
                line = raw_line.decode("utf-8", errors="replace").rstrip("\n")
                yield {"type": "output", "line": line}
        except GeneratorExit:
            process.kill()
            await process.wait()
            return

        exit_code = await process.wait()
        yield {"type": "done", "exit_code": exit_code}

    def run_compose(self, file_path: str, service_name: str | None = None) -> dict:
        target_file = Path(file_path).resolve()

        if not target_file.is_file():
            raise HTTPException(
                status_code=404,
                detail=f"Compose file not found: {target_file}",
            )

        work_dir = target_file.parent
        cmd_parts = ["docker", "compose", "-f", shlex.quote(target_file.name), "up", "-d", "--remove-orphans", "--pull", "always"]

        if service_name:
            cmd_parts.append(shlex.quote(service_name))

        inner = f"sleep 3 && cd {shlex.quote(str(work_dir))} && {' '.join(cmd_parts)}"
        subprocess.Popen(
            [
                "docker", "run", "--rm",
                "-v", "/var/run/docker.sock:/var/run/docker.sock",
                "-v", f"{work_dir}:{work_dir}",
                "docker:27-cli",
                "sh", "-c", inner,
            ],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        return {
            "success": True,
            "status": "scheduled",
            "command_executed": " ".join(cmd_parts),
        }

    
    # ------------------------------------------------------------------
    # Redeploy
    # ------------------------------------------------------------------

    def redeploy_container(self, container_name: str, image_name: str) -> dict:
        """
        Redeploy strategy depends on whether the container has port bindings:
        - Port-bound: stop old → remove old → start new (ports must be freed first)
        - No ports:   start new under temp name → verify → swap → remove old (zero-downtime)
        """
        if SELF_CONTAINER_NAME and container_name == SELF_CONTAINER_NAME:
            return self._self_redeploy(container_name, image_name)

        # Step 1 — Pull (fail fast before touching running container)
        pulled = self.pull_image(image_name)

        # Step 2 — Snapshot old container config
        run_kwargs: dict = {"detach": True}
        old_container = None
        has_port_bindings = False

        try:
            old_container = self.client.containers.get(container_name)
            attrs = old_container.attrs
            host_cfg = attrs.get("HostConfig", {})
            cfg = attrs.get("Config", {})

            env_list: list[str] = cfg.get("Env") or []
            if env_list:
                run_kwargs["environment"] = env_list

            port_bindings: dict = host_cfg.get("PortBindings") or {}
            if port_bindings:
                has_port_bindings = True
                ports: dict = {}
                for container_port, host_mappings in port_bindings.items():
                    if host_mappings:
                        host_port = host_mappings[0].get("HostPort")
                        ports[container_port] = int(host_port) if host_port else None
                    else:
                        ports[container_port] = None
                run_kwargs["ports"] = ports

            binds: list[str] = host_cfg.get("Binds") or []
            if binds:
                run_kwargs["volumes"] = binds

            restart_policy: dict = host_cfg.get("RestartPolicy") or {}
            if restart_policy.get("Name"):
                run_kwargs["restart_policy"] = restart_policy

            network_mode: str = host_cfg.get("NetworkMode", "default")
            if network_mode and network_mode not in ("default", "bridge"):
                run_kwargs["network"] = network_mode

            if port_bindings or network_mode == "host":
                has_port_bindings = True

            cmd = cfg.get("Cmd")
            if cmd:
                run_kwargs["command"] = cmd

        except NotFound:
            pass
        except DockerException as e:
            raise HTTPException(
                status_code=500,
                detail=f"Failed to read config of container '{container_name}': {e}",
            )

        run_kwargs["name"] = container_name

        if old_container is not None and has_port_bindings:
            # Port-bound: must free ports before starting new container
            try:
                if old_container.status == "running":
                    old_container.stop(timeout=10)
                old_container.remove(force=True)
            except DockerException as e:
                raise HTTPException(
                    status_code=500,
                    detail=f"Failed to remove old container '{container_name}' before redeploy: {e}",
                )

            last_exc = None
            for attempt in range(3):
                try:
                    new_container = self.client.containers.run(image_name, **run_kwargs)
                    last_exc = None
                    break
                except DockerException as e:
                    if "port is already allocated" in str(e) and attempt < 2:
                        time.sleep(1)
                        continue
                    last_exc = e
                    break
            if last_exc:
                raise HTTPException(
                    status_code=500,
                    detail=f"Failed to start new container '{container_name}': {last_exc}",
                )

            for _ in range(3):
                time.sleep(1)
                new_container.reload()
                if new_container.status not in ("running", "created"):
                    break

            if new_container.status not in ("running", "created"):
                state = new_container.attrs.get("State", {})
                try:
                    new_container.remove(force=True)
                except DockerException:
                    pass
                raise HTTPException(
                    status_code=500,
                    detail=(
                        f"New container crashed within 3s "
                        f"(exit_code={state.get('ExitCode')}, error={state.get('Error') or 'none'}). "
                        f"Old container has been removed."
                    ),
                )

        elif old_container is not None:
            # No port bindings: zero-downtime swap via temp name
            temp_name = f"{container_name}_new_{int(time.time())}"
            run_kwargs["name"] = temp_name

            try:
                new_container = self.client.containers.run(image_name, **run_kwargs)
            except DockerException as e:
                raise HTTPException(
                    status_code=500,
                    detail=f"Failed to start new container '{container_name}': {e}",
                )

            for _ in range(3):
                time.sleep(1)
                new_container.reload()
                if new_container.status not in ("running", "created"):
                    break

            if new_container.status not in ("running", "created"):
                state = new_container.attrs.get("State", {})
                try:
                    new_container.remove(force=True)
                except DockerException:
                    pass
                raise HTTPException(
                    status_code=500,
                    detail=(
                        f"New container crashed within 3s "
                        f"(exit_code={state.get('ExitCode')}, error={state.get('Error') or 'none'}). "
                        f"Old container '{container_name}' still running."
                    ),
                )

            try:
                if old_container.status == "running":
                    old_container.stop(timeout=10)
                old_container.remove(force=True)
            except DockerException as e:
                logger.error("Failed to remove old container '%s': %s", container_name, e)

            try:
                new_container.rename(container_name)
                new_container.reload()
            except DockerException as e:
                logger.error(
                    "Container running as '%s' but rename to '%s' failed: %s — manual rename required",
                    temp_name, container_name, e,
                )

        else:
            # No old container — start fresh
            try:
                new_container = self.client.containers.run(image_name, **run_kwargs)
            except DockerException as e:
                raise HTTPException(
                    status_code=500,
                    detail=f"Failed to start new container '{container_name}': {e}",
                )

        return {
            "container_id": new_container.short_id,
            "container_name": new_container.name,
            "image": image_name,
            "status": new_container.status,
            "image_pulled": pulled,
        }

    def _self_redeploy(self, container_name: str, image_name: str) -> dict:
        """
        Safe redeploy when the target container is the agent itself.
        Schedules stop/remove/recreate via a detached sidecar container so the
        agent process is not killed before the new container is started.
        """
        # Step 1 — Pull new image (fail fast if registry unreachable)
        pulled = self.pull_image(image_name)

        # Step 2 — Snapshot old container config
        run_parts: list[str] = ["docker", "run", "-d", "--name", shlex.quote(container_name)]

        try:
            old_container = self.client.containers.get(container_name)
            attrs = old_container.attrs
            host_cfg = attrs.get("HostConfig", {})
            cfg = attrs.get("Config", {})

            # Environment variables
            env_list: list[str] = cfg.get("Env") or []
            for env_var in env_list:
                run_parts += ["-e", shlex.quote(env_var)]

            # Port bindings
            port_bindings: dict = host_cfg.get("PortBindings") or {}
            for container_port, host_mappings in port_bindings.items():
                if host_mappings:
                    host_port = host_mappings[0].get("HostPort", "")
                    host_ip = host_mappings[0].get("HostIp", "")
                    if host_ip:
                        run_parts += ["-p", shlex.quote(f"{host_ip}:{host_port}:{container_port}")]
                    else:
                        run_parts += ["-p", shlex.quote(f"{host_port}:{container_port}")]
                else:
                    run_parts += ["-p", shlex.quote(container_port)]

            # Volume bindings
            binds: list[str] = host_cfg.get("Binds") or []
            for bind in binds:
                run_parts += ["-v", shlex.quote(bind)]

            # Restart policy
            restart_policy: dict = host_cfg.get("RestartPolicy") or {}
            if restart_policy.get("Name"):
                run_parts += ["--restart", shlex.quote(restart_policy["Name"])]

            # Network mode
            network_mode: str = host_cfg.get("NetworkMode", "default")
            if network_mode and network_mode not in ("default", "bridge"):
                run_parts += ["--network", shlex.quote(network_mode)]

            # Command override
            cmd = cfg.get("Cmd")
            if cmd:
                run_parts.append(shlex.quote(image_name))
                run_parts += [shlex.quote(c) for c in cmd]
            else:
                run_parts.append(shlex.quote(image_name))

        except NotFound:
            run_parts.append(shlex.quote(image_name))
        except DockerException as e:
            raise HTTPException(
                status_code=500,
                detail=f"Failed to read config of container '{container_name}': {e}",
            )

        # Step 3 — Build docker run command string
        docker_run_cmd = " ".join(run_parts)

        # Step 4 — Build inner shell script that outlives the agent process
        name_q = shlex.quote(container_name)
        inner = f"sleep 3 && docker stop {name_q} && docker rm {name_q} && {docker_run_cmd}"

        # Step 5 — Spawn the script in a detached sidecar container via the Docker socket
        subprocess.Popen(
            [
                "docker", "run", "--rm",
                "-v", "/var/run/docker.sock:/var/run/docker.sock",
                "docker:27-cli",
                "sh", "-c", inner,
            ],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )

        # Step 6 — Return immediately
        return {
            "container_name": container_name,
            "image": image_name,
            "status": "restarting",
            "image_pulled": pulled,
        }

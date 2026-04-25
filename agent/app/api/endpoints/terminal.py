import asyncio
import json
import os
import signal
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from app.services.terminal_service import TerminalService
from app.core.config import CONFIG

router = APIRouter()

BLACKLIST_COMMANDS = ["rm ", "mkfs", "reboot", "shutdown", "passwd", "chmod 777", "halt", "poweroff"]

@router.websocket("/terminal")
async def terminal_endpoint(websocket: WebSocket, api_key: str = ""):
    expected_key = CONFIG.get("security", {}).get("api_key") or os.getenv("AGENT_API_KEY")
    if not expected_key or api_key != expected_key:
        await websocket.close(code=1008, reason="Unauthorized")
        return

    await websocket.accept()
    
    term_svc = TerminalService()
    await term_svc.start()

    async def read_from_pty():
        while True:
            try:
                data = await term_svc.read_output()
                if data is None:
                    await asyncio.sleep(0.01)
                    continue
                await websocket.send_text(data)
            except Exception:
                break

    stdout_task = asyncio.create_task(read_from_pty())

    try:
        while True:
            message = await websocket.receive_text()
            try:
                payload = json.loads(message)
                action_type = payload.get("type")
                
                if action_type == "input":
                    user_input = payload.get("data", "")

                    if "\x03" in user_input:
                        try:
                            os.killpg(os.getpgid(term_svc.process.pid), signal.SIGINT)
                        except Exception as e:
                            print(f"SIGINT error: {e}")
                        continue

                    is_blocked = any(bad_word in user_input for bad_word in BLACKLIST_COMMANDS)

                    if is_blocked:
                        warning_msg = "\r\n\x1b[31;1m[SECURITY ALERT] Forbidden command detected!\x1b[0m\r\n"
                        await websocket.send_text(warning_msg)
                        continue

                    term_svc.write_input(user_input)
                    
                elif action_type == "resize":
                    term_svc.resize(payload.get("rows", 24), payload.get("cols", 80))
                    
            except json.JSONDecodeError:
                pass
                
    except WebSocketDisconnect:
        pass 
    finally:
        stdout_task.cancel()
        term_svc.cleanup()
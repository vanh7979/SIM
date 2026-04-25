import asyncio
import os
import pty
import fcntl
import termios
import struct
import signal

class TerminalService:
    def __init__(self):
        self.master_fd = None
        self.process = None
        self._loop = None

    async def start(self):
        self._loop = asyncio.get_running_loop()
        master_fd, slave_fd = pty.openpty()
        self.master_fd = master_fd

        env = os.environ.copy()
        env["TERM"] = "xterm"

        self.process = await asyncio.create_subprocess_exec(
            "chroot", "/proc/1/root", "/bin/bash", "-l",
            stdin=slave_fd, stdout=slave_fd, stderr=slave_fd,
            preexec_fn=os.setsid,
            env=env
        )
        os.close(slave_fd)

    async def read_output(self, chunk_size=4096):
        loop = asyncio.get_running_loop()
        future: asyncio.Future = loop.create_future()
        reader_added = True

        def _on_readable():
            nonlocal reader_added
            reader_added = False
            loop.remove_reader(self.master_fd)
            try:
                data = os.read(self.master_fd, chunk_size)
                if not future.done():
                    future.set_result(data)
            except OSError:
                if not future.done():
                    future.set_result(b"")

        loop.add_reader(self.master_fd, _on_readable)
        try:
            data = await future
            return data.decode("utf-8", errors="replace") if data else None
        finally:
            if reader_added:
                try:
                    loop.remove_reader(self.master_fd)
                except Exception:
                    pass

    def write_input(self, data: str):
        if self.master_fd:
            os.write(self.master_fd, data.encode('utf-8'))

    def resize(self, rows: int, cols: int):
        if self.master_fd:
            try:
                size = struct.pack("HHHH", rows, cols, 0, 0)
                fcntl.ioctl(self.master_fd, termios.TIOCSWINSZ, size)
            except Exception:
                pass

    def cleanup(self):
        if self.process:
            try:
                os.killpg(os.getpgid(self.process.pid), signal.SIGTERM)
            except ProcessLookupError:
                pass
        if self.master_fd:
            if self._loop and not self._loop.is_closed():
                try:
                    self._loop.remove_reader(self.master_fd)
                except Exception:
                    pass
            try:
                os.close(self.master_fd)
            except OSError:
                pass

"""UTF-8 subprocess protocol and diagnostics that never retain output text."""
import os
import subprocess
import tempfile

MAX_RESPONSE = 1024 * 1024
TEMPORARY_FAILURE = 75


class WorkerFailure(ValueError):
    def __init__(self, reason, diagnostics, *, transient=False):
        super().__init__(reason)
        self.diagnostics = {"reason": reason, **diagnostics}
        self.transient = transient


def utf8_environment():
    return {**os.environ, "PYTHONUTF8": "1", "PYTHONIOENCODING": "utf-8"}


def configure_stdio():
    import sys
    for stream in (sys.stdin, sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8")


def invoke(command, *, payload, cwd, timeout):
    with tempfile.TemporaryFile() as stdout, tempfile.TemporaryFile() as stderr:
        try:
            result = subprocess.run(
                command, input=payload.encode("utf-8"),
                stdout=stdout, stderr=stderr, cwd=cwd, timeout=timeout,
                env=utf8_environment(), check=False, shell=False,
            )
        except subprocess.TimeoutExpired:
            raise WorkerFailure(
                "timeout", {"stdout_bytes": stdout.tell(), "stderr_bytes": stderr.tell()},
                transient=True,
            ) from None
        details = {"returncode": result.returncode, "stdout_bytes": stdout.tell(),
                   "stderr_bytes": stderr.tell()}
        if result.returncode:
            raise WorkerFailure("worker_exit", details, transient=result.returncode == TEMPORARY_FAILURE)
        if details["stdout_bytes"] > MAX_RESPONSE:
            raise WorkerFailure("response_too_large", details)
        stdout.seek(0)
        try:
            return stdout.read(MAX_RESPONSE).decode("utf-8-sig")
        except UnicodeError:
            raise WorkerFailure("invalid_utf8", details) from None

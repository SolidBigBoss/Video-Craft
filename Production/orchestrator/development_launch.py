"""Coordinator entry point for a local Codex development agent.

Run from the source repository root. Only safe projected events are persisted;
the diagnostic log records counts and exit status, not raw stderr or prompts.
"""
import argparse
from contextlib import contextmanager
from datetime import datetime
import json
import os
from pathlib import Path
import re
import subprocess
import threading

from Dashboard.activity import project_activity

PREFIX = {"backend": "codex-development", "audio": "codex-audio", "dashboard": "codex-dashboard"}
BATCH = re.compile(r"(?!0+$)[0-9]{3,6}", re.ASCII)
BRANCH = re.compile(r"(?:(?:feature|fix|release|hotfix|chore)/)?[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}")
SECRET = re.compile(r"token|secret|password|credential|api[-_]?key|(?:gh[pousr]|sk)[_-]", re.I)

def log_paths(root, agent, batch):
    if agent not in PREFIX or not isinstance(batch, str) or not BATCH.fullmatch(batch) or batch != str(int(batch)).zfill(3):
        raise ValueError("Invalid agent or batch")
    base = root / "Production" / "logs"
    name = f"{PREFIX[agent]}-{batch}.log"
    return base / "development" / agent / name, base / "diagnostics" / f"{PREFIX[agent]}-{batch}-stderr.log", base / "development" / "development-runs.jsonl"

def safe_directory(root, directory):
    directory.mkdir(parents=True, exist_ok=True)
    if not directory.resolve().is_relative_to(root):
        raise ValueError("Log path escapes source root")

@contextmanager
def registry_lock(registry):
    lock = registry.with_suffix(".lock")
    with lock.open("a+b") as stream:
        if stream.tell() == 0:
            stream.write(b"\0")
            stream.flush()
        stream.seek(0)
        if os.name == "nt":
            import msvcrt
            msvcrt.locking(stream.fileno(), msvcrt.LK_LOCK, 1)
            try:
                yield
            finally:
                stream.seek(0)
                msvcrt.locking(stream.fileno(), msvcrt.LK_UNLCK, 1)
        else:
            import fcntl
            fcntl.flock(stream, fcntl.LOCK_EX)
            try:
                yield
            finally:
                fcntl.flock(stream, fcntl.LOCK_UN)

def append_record(registry, record):
    line = (json.dumps(record, ensure_ascii=False, separators=(",", ":")) + "\n").encode("utf-8")
    with registry_lock(registry):
        if registry.exists():
            with registry.open("rb") as src:
                for raw in src:
                    try:
                        row = json.loads(raw)
                    except (ValueError, UnicodeError):
                        continue
                    if isinstance(row, dict) and (row.get("batch"), row.get("agent")) == (record["batch"], record["agent"]):
                        raise ValueError("Agent already registered in this batch")
        with registry.open("ab") as out:
            out.write(line)
            out.flush()
            os.fsync(out.fileno())

def write_events(log, raw):
    for row in project_activity(raw):
        line = {"type": "video_craft.activity", **row}
        log.write((json.dumps(line, ensure_ascii=False) + "\n").encode("utf-8"))
    log.flush()

def stream_stdout(source, log):
    while raw := source.readline(65537):
        if len(raw) > 65536 or not raw.endswith(b"\n"):
            while raw and not raw.endswith(b"\n"):
                raw = source.readline(65537)
            continue
        # The Codex JSONL stream is the only event source for new runs.
        if raw.lstrip().startswith(b"{"):
            write_events(log, raw)

def main():
    started = datetime.now().astimezone().isoformat()
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-root", type=Path, default=Path.cwd())
    parser.add_argument("--worktree", type=Path, required=True)
    parser.add_argument("--agent", choices=tuple(PREFIX), required=True)
    parser.add_argument("--batch", required=True)
    parser.add_argument("--task", required=True)
    parser.add_argument("--task-id")
    parser.add_argument("--codex", type=Path)
    args = parser.parse_args()
    root = args.source_root.resolve(strict=True)
    work = args.worktree.resolve(strict=True)
    task = (work / args.task).resolve(strict=True)
    if (not task.is_file() or task.suffix.lower() != ".md"
            or not task.is_relative_to((work / "docs/development/tasks").resolve())):
        parser.error("Task must be inside docs/development/tasks of the worktree")
    if args.task_id and not re.fullmatch(r"VC-(?:00[1-9]|010)", args.task_id):
        parser.error("Invalid task ID")
    branch = subprocess.check_output(["git", "-C", str(work), "branch", "--show-current"], encoding="utf-8").strip()
    if not BRANCH.fullmatch(branch) or SECRET.search(branch):
        parser.error("Unsupported branch")
    codex = args.codex or root / "tools/codex-cli/node_modules/@openai/codex-win32-x64/vendor/x86_64-pc-windows-msvc/bin/codex.exe"
    codex = codex.resolve(strict=True)
    log, diagnostic, registry = log_paths(root, args.agent, args.batch)
    for path in (log, diagnostic, registry):
        safe_directory(root, path.parent)
    record = {"agent": args.agent, "batch": args.batch, "branch": branch, "pid": os.getpid(),
              "started_at": started, "log_name": log.name}
    if args.task_id:
        record["task_id"] = args.task_id
    prompt = ("Implemente o escopo aprovado em " + task.relative_to(work).as_posix() +
              ". Emita feedback público conciso durante o trabalho. Execute testes reais, registre evidências, respeite o isolamento e não publique.")
    code = 1
    count = [0]
    with log.open("xb") as out, diagnostic.open("x", encoding="utf-8") as diag:
        out.write(b"Agent started\n")
        out.flush()
        try:
            append_record(registry, record)
            command = [str(codex), "exec", "--approve-for-me", "--json", "--color", "never", "-C", str(work), prompt]
            with subprocess.Popen(command, cwd=work, stdin=subprocess.DEVNULL,
                                  stdout=subprocess.PIPE, stderr=subprocess.PIPE) as child:
                def drain():
                    while chunk := child.stderr.read(65536):
                        count[0] += len(chunk)
                thread = threading.Thread(target=drain, daemon=True)
                thread.start()
                try:
                    stream_stdout(child.stdout, out)
                    code = child.wait()
                except BaseException:
                    child.terminate()
                    try:
                        child.wait(timeout=5)
                    except subprocess.TimeoutExpired:
                        child.kill()
                        child.wait()
                    raise
                finally:
                    thread.join(timeout=5)
        except (OSError, ValueError, subprocess.SubprocessError, KeyboardInterrupt) as exc:
            diag.write("launcher_failure=" + type(exc).__name__ + "\n")
        finally:
            out.write(f"\nCODEX_EXIT={code}\n".encode("ascii"))
            out.flush()
            diag.write(f"stderr_bytes={count[0]}\nexit_code={code}\n")
    return code

if __name__ == "__main__":
    raise SystemExit(main())

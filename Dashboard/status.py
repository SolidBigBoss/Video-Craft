"""Read-only collectors for the local Video Craft dashboard."""
import hashlib
import json
import os
import re
import shutil
import stat
import subprocess
from datetime import datetime, timezone
from pathlib import Path
from threading import Thread

from Production.orchestrator.agent_registry import STAGES
from Dashboard.manifests import MEDIA_LIMIT, validate

MANIFEST_LIMIT = 1024 * 1024
TAIL_LIMIT = 64 * 1024
GIT_LIMIT = 512 * 1024
STATUSES = ("draft", "ready", "needs-repair", "blocked")
EVENTS = ("episode_created", "agent_started", "agent_finished", "agent_failed", "stage_submitted")
SLUG = re.compile(r"[a-z0-9][a-z0-9-]{0,63}", re.ASCII)
BRANCH = re.compile(r"(?:(?:feature|fix|release|hotfix|chore)/)?[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}")
SECRET_HINT = re.compile(r"token|secret|password|credential|api[-_]?key|(?:gh[pousr]|sk)[_-]", re.I)
LOG_LEVEL = re.compile(r"^(?:\[[^\]\r\n]{1,80}\]\s*|\d{4}-\d\d-\d\d[T ][0-9:.+Z-]+\s+)?\[?(TRACE|DEBUG|INFO|WARN(?:ING)?|ERROR|CRITICAL|FATAL)\b", re.I)
RUNS = {
    "backend": ("feature/production-stabilization", "codex-development-002.log", "codex-development.log"),
    "audio": ("feature/multilingual-audio", "codex-audio-002.log", None),
    "dashboard": ("feature/local-dashboard", "codex-dashboard-002.log", "codex-dashboard.log"),
}
EXIT = re.compile(r"CODEX_EXIT=(0|-?[1-9][0-9]{0,9})", re.ASCII)
ISO_TIME = re.compile(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,7})?"
                      r"(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)", re.ASCII)
WORKTREE = Path(__file__).resolve().parent.parent


def timestamp(value):
    return datetime.fromtimestamp(value, timezone.utc).isoformat()


def safe_file(root, parts):
    """Reject links, junctions and non-regular files below the configured root."""
    path = root
    for index, part in enumerate(parts):
        path = path / part
        info = path.lstat()
        if stat.S_ISLNK(info.st_mode) or getattr(info, "st_file_attributes", 0) & 0x400:
            raise ValueError("Linked path")
        expected = stat.S_ISREG if index == len(parts) - 1 else stat.S_ISDIR
        if not expected(info.st_mode):
            raise ValueError("Unexpected file type")
    return path


def read_source(root, parts, limit, *, tail=False):
    path = safe_file(root, parts)
    with path.open("rb") as stream:
        info = os.fstat(stream.fileno())
        if not stat.S_ISREG(info.st_mode):
            raise ValueError("Unexpected file type")
        offset = max(0, info.st_size - limit) if tail else 0
        stream.seek(offset)
        raw = stream.read(limit if tail else limit + 1)
    if not tail and len(raw) > limit:
        raise ValueError("File exceeds read limit")
    if offset:
        raw = raw.partition(b"\n")[2]
    return raw, info.st_mtime


def json_source(root, parts):
    raw, modified = read_source(root, parts, MANIFEST_LIMIT)
    data = json.loads(raw.decode("utf-8-sig"), object_pairs_hook=unique_fields)
    return data, hashlib.sha256(raw).hexdigest(), timestamp(modified)


def unique_fields(pairs):
    fields = dict(pairs)
    if len(fields) != len(pairs):
        raise ValueError("Duplicate JSON field")
    return fields


def episode_status(root, parts, channel, episode):
    try:
        brief, brief_hash, brief_time = json_source(root, (*parts, "brief.json"))
        if not isinstance(brief, dict) or (brief.get("channel_id"), brief.get("episode_id")) != (channel, episode):
            raise ValueError("Brief identity")
    except FileNotFoundError:
        return {"state": "missing", "stages": {}}
    except (OSError, ValueError, RecursionError):
        return {"state": "unknown", "stages": {}}

    stages, hashes, manifests, times = {}, {}, {}, {}
    remaining = MEDIA_LIMIT

    def asset_file(asset_parts):
        nonlocal remaining
        try:
            path = safe_file(root, (*parts, *asset_parts))
            remaining -= path.stat().st_size
        except FileNotFoundError as exc:
            raise ValueError("Missing asset") from exc
        if remaining < 0:
            raise ValueError("Episode exceeds verification limit")
        return path

    for stage, (name, dependencies) in STAGES.items():
        if any(stages[dep] != "ready" for dep in dependencies):
            stages[stage] = "waiting"
            continue
        try:
            manifest, file_hash, times[stage] = json_source(root, (*parts, name))
            expected = {"brief.json": brief_hash}
            expected.update({STAGES[dep][0]: hashes[dep] for dep in dependencies})
            validate(manifest, stage, episode, asset_file, manifests)
            stages[stage] = manifest["status"] if manifest.get("dependency_hashes") == expected else "stale"
            hashes[stage] = file_hash
            manifests[stage] = manifest
        except FileNotFoundError:
            stages[stage] = "available"
        except OSError:
            stages[stage] = "unknown"
        except (ValueError, TypeError, RecursionError):
            stages[stage] = "invalid"
    return {"state": "available", "stages": stages, "stage_times": times, "modified": brief_time}


def event_row(line):
    try:
        data = json.loads(line)
        if not isinstance(data, dict) or data.get("event") not in EVENTS:
            return None
        value = data.get("timestamp")
        if not isinstance(value, str) or len(value) > 40:
            return None
        parsed = datetime.fromisoformat(value)
        if parsed.tzinfo is None:
            return None
        row = {"time": parsed.astimezone(timezone.utc).isoformat(), "event": data["event"]}
        if isinstance(data.get("stage"), str) and data["stage"] in STAGES:
            row["stage"] = data["stage"]
        if data.get("status") in STATUSES:
            row["status"] = data["status"]
        return row
    except (ValueError, OverflowError, RecursionError):
        return None


def log_row(line):
    match = LOG_LEVEL.match(line.lstrip("\ufeff"))
    level = match[1].upper() if match else None
    return level or "Log entry (message hidden)"


def recent(root, parts, stale_after, *, events=False):
    try:
        raw, modified = read_source(root, parts, TAIL_LIMIT, tail=True)
    except FileNotFoundError:
        return {"state": "missing", "items": []}
    except (OSError, ValueError):
        return {"state": "unknown", "items": []}
    # Ignore an in-progress JSONL record. A text log can end without a newline.
    if events and not raw.endswith(b"\n"):
        raw = raw.rpartition(b"\n")[0]
    lines = raw.decode("utf-8-sig", errors="replace").splitlines()
    projector = event_row if events else log_row
    rows = [row for line in lines if line.strip() and (row := projector(line)) is not None]
    result = {
        "state": "stale" if datetime.now(timezone.utc).timestamp() - modified > stale_after else "available",
        "modified": timestamp(modified),
        "items": rows[-20:][::-1],
    }
    if not events:
        last_line = raw.rstrip(b"\r\n").rpartition(b"\n")[2].rstrip(b"\r")
        marker = EXIT.fullmatch(last_line.decode("ascii", errors="replace")) if raw.endswith(b"\n") else None
        if marker:
            result["exit_code"] = int(marker[1])
    return result


def development_runs(root, stale_after):
    try:
        raw, modified = read_source(root, ("Production", "development-runs.jsonl"), TAIL_LIMIT)
    except FileNotFoundError:
        return {"state": "missing"}, {}
    except (OSError, ValueError):
        return {"state": "unknown"}, {}
    rows, invalid, seen = {}, 0, set()
    lines = raw.split(b"\n")
    if lines.pop():
        invalid += 1
    for line in lines:
        if not line.strip():
            continue
        try:
            row = json.loads(line.decode("utf-8-sig"), object_pairs_hook=unique_fields)
            if not isinstance(row, dict) or set(row) != {"agent", "batch", "branch", "pid", "started_at", "log_name"}:
                raise ValueError("Invalid run fields")
            agent, pid, started = row["agent"], row["pid"], row["started_at"]
            if (not isinstance(agent, str) or agent not in RUNS or row["batch"] != "002"
                    or (row["branch"], row["log_name"]) != RUNS[agent][:2]
                    or type(pid) is not int or not 0 < pid <= 2**31 - 1
                    or not isinstance(started, str) or not ISO_TIME.fullmatch(started)):
                raise ValueError("Invalid run metadata")
            row["started_at"] = datetime.fromisoformat(started).astimezone(timezone.utc).isoformat()
            if agent in seen:
                rows.pop(agent, None)
                raise ValueError("Ambiguous run")
            seen.add(agent)
            rows[agent] = row
        except (ValueError, OverflowError, RecursionError):
            invalid += 1
    state = "invalid" if invalid else (
        "stale" if datetime.now(timezone.utc).timestamp() - modified > stale_after else "available"
    )
    return {"state": state, "modified": timestamp(modified), "invalid_records": invalid}, rows


def development_status(root, stale_after):
    registry, runs = development_runs(root, stale_after)
    agents = {}
    for agent, (branch, filename, previous) in RUNS.items():
        log = recent(root, ("Production", filename), stale_after)
        run = runs.get(agent)
        process = {"state": "unknown"}
        if run:
            identity = inspect_process(run["pid"])
            process = {"state": identity["state"]}
            if "started" in identity:
                difference = abs((datetime.fromisoformat(identity["started"])
                                  - datetime.fromisoformat(run["started_at"])).total_seconds())
                process["state"] = "observed" if difference <= 2 else "different process"
        exit_code = log.pop("exit_code", None)
        if exit_code is not None and (not run or log["modified"] >= run["started_at"]):
            log["exit_code"] = exit_code
        agents[agent] = {"branch": branch, "log_name": filename, "run": run, "log": log, "process": process}
        if previous:
            agents[agent]["previous_log"] = recent(root, ("Production", previous), stale_after)
    return registry, agents


def bounded_command(args, limit, *, env=None):
    """Cap pipe memory and wall time, including when the child produces no output."""
    with subprocess.Popen(args, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                          stderr=subprocess.DEVNULL, env=env) as child:
        output = []
        reader = Thread(target=lambda: output.append(child.stdout.read(limit + 1)), daemon=True)
        reader.start()
        reader.join(3)
        if reader.is_alive():
            child.kill()
            reader.join()
            raise ValueError("Command timed out")
        if not output or len(output[0]) > limit:
            child.kill()
            raise ValueError("Command output unavailable")
        try:
            exit_code = child.wait(timeout=1)
        except subprocess.TimeoutExpired:
            child.kill()
            raise
        if exit_code:
            raise ValueError("Command failed")
        return output[0]


def git_status(root):
    if not (root / ".git").exists():
        return {"state": "missing"}
    git = shutil.which("git")
    if not git:
        return {"state": "unknown"}
    env = {key: value for key, value in os.environ.items() if not key.upper().startswith("GIT_")}
    env.update(GIT_CONFIG_NOSYSTEM="1", GIT_CONFIG_GLOBAL=os.devnull, GIT_TERMINAL_PROMPT="0",
               GIT_CEILING_DIRECTORIES=str(root.parent), GIT_NO_LAZY_FETCH="1")
    command = [git, "--no-optional-locks", "-C", str(root), f"--work-tree={root}",
               "-c", "core.fsmonitor=false", "-c", "core.untrackedCache=false"]
    try:
        # Refuse locally configured external clean/process filters before status can invoke them.
        config_keys = ["--no-includes", "--name-only", "--null", "--list"]
        names = bounded_command([*command, "config", "--local", *config_keys], TAIL_LIMIT, env=env)
        unsafe = re.compile(rb"(?:^|\x00)(?:filter\.[^\x00]*\.(?:clean|process)|"
                            rb"include(?:if\.[^\x00]+)?\.path)\x00", re.I)
        if unsafe.search(names):
            return {"state": "unknown"}
        if b"extensions.worktreeconfig" in names.lower().split(b"\x00"):
            enabled = bounded_command([*command, "config", "--local", "--no-includes", "--bool",
                                       "--get", "extensions.worktreeConfig"], 64, env=env)
            if enabled.strip() == b"true":
                worktree_names = bounded_command([*command, "config", "--worktree", *config_keys],
                                                 TAIL_LIMIT, env=env)
                if unsafe.search(worktree_names):
                    return {"state": "unknown"}
        raw = bounded_command([*command, "status", "--porcelain=v2", "-z", "--branch", "--no-renames",
                               "--untracked-files=all", "--ignore-submodules=all"], GIT_LIMIT, env=env)
    except (OSError, ValueError, subprocess.SubprocessError):
        return {"state": "unknown"}
    return parse_git(raw)


def parse_git(raw):
    counts = dict(staged=0, unstaged=0, untracked=0, conflicts=0)
    branch = commit = None
    for row in raw.split(b"\x00"):
        if row.startswith(b"# branch.head "):
            value = row[len(b"# branch.head "):].decode("ascii", errors="replace")
            if value == "(detached)":
                branch = "Detached HEAD"
            elif BRANCH.fullmatch(value) and not SECRET_HINT.search(value):
                branch = value
        elif row.startswith(b"# branch.oid "):
            value = row[len(b"# branch.oid "):]
            if re.fullmatch(rb"[a-f0-9]{40}|[a-f0-9]{64}", value):
                commit = value.decode("ascii")
        elif row.startswith(b"1 ") and len(row) >= 4:
            counts["staged"] += row[2:3] != b"."
            counts["unstaged"] += row[3:4] != b"."
        elif row.startswith(b"? "):
            counts["untracked"] += 1
        elif row.startswith(b"u "):
            counts["conflicts"] += 1
    return {"state": "available", "branch": branch, "commit": commit, "changes": counts}


def inspect_process(pid):
    if os.name != "nt":
        return {"state": "unknown"}
    powershell = Path(os.environ.get("SystemRoot", r"C:\Windows")) / "System32/WindowsPowerShell/v1.0/powershell.exe"
    script = (
        "[Console]::OutputEncoding = [Text.UTF8Encoding]::new(); "
        f"try {{ $p = Get-Process -Id {pid:d} -ErrorAction Stop }} "
        "catch { if ($_.FullyQualifiedErrorId -like 'NoProcessFoundForGivenId*') "
        "{ '[null]' ; exit 0 }; exit 1 }; "
        "if (-not $p.Path) { exit 1 }; "
        "@(@{exe=$p.Path; started=$p.StartTime.ToUniversalTime().ToString('o')}) | ConvertTo-Json -Compress"
    )
    try:
        payload = bounded_command([str(powershell), "-NoProfile", "-NonInteractive", "-Command", script], 8192)
        data = json.loads(payload)
        if data == [None]:
            return {"state": "not running"}
        started = datetime.fromisoformat(data["started"]).astimezone(timezone.utc).isoformat()
        return {"state": "running", "started": started, "exe": data["exe"]}
    except (OSError, ValueError, OverflowError, LookupError, TypeError, subprocess.SubprocessError):
        return {"state": "unknown"}


def process_status(pid, expected_exe):
    if pid is None:
        return {"state": "not configured"}
    observed = inspect_process(pid)
    if observed["state"] != "running":
        return observed
    if os.path.normcase(observed["exe"]) != os.path.normcase(str(expected_exe)):
        return {"state": "different process"}
    return {"state": "running", "started": observed["started"]}


def report_status(root, name):
    try:
        raw, modified = read_source(root, (name,), TAIL_LIMIT)
        if not raw.strip():
            return {"state": "invalid"}
        return {"state": "available", "modified": timestamp(modified)}
    except FileNotFoundError:
        return {"state": "missing"}
    except (OSError, ValueError):
        return {"state": "unknown"}


def snapshot(config):
    parts = ("Production", "channels", config.channel, "episodes", config.episode)
    registry, agents = development_status(config.source_root, config.stale_after)
    return {
        "updated": datetime.now(timezone.utc).isoformat(),
        "git": git_status(config.source_root),
        "episode": {"channel": config.channel, "id": config.episode,
                    **episode_status(config.source_root, parts, config.channel, config.episode)},
        "events": recent(config.source_root, (*parts, "events.jsonl"), config.stale_after, events=True),
        "development": agents["backend"]["previous_log"],
        "agents": agents,
        "registry": registry,
        "dashboard_git": git_status(WORKTREE),
        "reports": {
            "backend": report_status(config.source_root, "DEVELOPMENT-BATCH-002-REPORT.md"),
            "dashboard": report_status(WORKTREE, "DASHBOARD-BATCH-002-REPORT.md"),
        },
        "process": process_status(config.process_pid, config.process_exe),
    }

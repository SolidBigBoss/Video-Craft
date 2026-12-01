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
from Production.quality_assurance import commercial
from Production.quality_assurance import package as pilot_review
from Dashboard.manifests import MEDIA_LIMIT, validate, validate_asset
from Dashboard.activity import project_activity
from Dashboard.deliveries import LEGACY_RENDER_BLOCKER, delivery_snapshot

MANIFEST_LIMIT = 1024 * 1024
TAIL_LIMIT = 64 * 1024
GIT_LIMIT = 512 * 1024
STATUSES = ("draft", "ready", "needs-repair", "blocked")
EVENTS = ("episode_created", "agent_started", "agent_finished", "agent_failed", "stage_submitted")
SLUG = re.compile(r"[a-z0-9][a-z0-9-]{0,63}", re.ASCII)
BRANCH = re.compile(r"(?:(?:feature|fix|release|hotfix|chore)/)?[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}")
SECRET_HINT = re.compile(r"token|secret|password|credential|api[-_]?key|(?:gh[pousr]|sk)[_-]", re.I)
LOG_LEVEL = re.compile(r"^(?:\[[^\]\r\n]{1,80}\]\s*|\d{4}-\d\d-\d\d[T ][0-9:.+Z-]+\s+)?\[?(TRACE|DEBUG|INFO|WARN(?:ING)?|ERROR|CRITICAL|FATAL)\b", re.I)
from Production.orchestrator.development_roles import ROLES as LOG_PREFIXES, REPORT_PREFIXES, TASK_ID
BATCH = re.compile(r"(?!0+$)[0-9]{3,6}", re.ASCII)
HISTORY_LIMIT = 12
RUN_FIELDS = {"agent", "batch", "branch", "pid", "started_at", "log_name"}
EXIT = re.compile(r"CODEX_EXIT=(0|-?[1-9][0-9]{0,9})", re.ASCII)
ISO_TIME = re.compile(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,7})?"
                      r"(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)", re.ASCII)
BATCH_009_TASKS = {"dashboard": "VC-009-DASH", "backend": "VC-009-ENGINE", "audio": "VC-009-SKILLS"}
WORKTREE = Path(__file__).resolve().parent.parent


def timestamp(value):
    return datetime.fromtimestamp(value, timezone.utc).isoformat()


def safe_file(root, parts):
    """Reject links, junctions and non-regular files below the configured root."""
    path = root
    for index, part in enumerate(parts):
        if not part or part in {".", ".."} or any(char in part for char in "/\\:"):
            raise ValueError("Invalid path component")
        path = path / part
        info = path.lstat()
        if stat.S_ISLNK(info.st_mode) or getattr(info, "st_file_attributes", 0) & 0x400:
            raise ValueError("Linked path")
        expected = stat.S_ISREG if index == len(parts) - 1 else stat.S_ISDIR
        if not expected(info.st_mode) or (stat.S_ISREG(info.st_mode) and info.st_nlink != 1):
            raise ValueError("Unexpected file type")
    return path


def read_source(root, parts, limit, *, tail=False):
    path = safe_file(root, parts)
    with path.open("rb") as stream:
        info = os.fstat(stream.fileno())
        if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1:
            raise ValueError("Unexpected file type")
        offset = max(0, info.st_size - limit) if tail else 0
        partial = False
        if offset:
            stream.seek(offset - 1)
            partial = stream.read(1) != b"\n"
        stream.seek(offset)
        raw = stream.read(limit if tail else limit + 1)
    if not tail and len(raw) > limit:
        raise ValueError("File exceeds read limit")
    if partial:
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
    current_hashes = {"brief.json": brief_hash}
    current_hashes.update({STAGES[stage][0]: checksum for stage, checksum in hashes.items()})
    gate = commercial.evaluate(root.joinpath(*parts), episode, stages, current_hashes)
    return {"state": "available", "stages": stages, "stage_times": times, "modified": brief_time,
            "commercial_gate": gate}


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


def recent(root, parts, stale_after, *, events=False, activity=False):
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
    if activity and not events:
        result["activity"] = project_activity(raw)
    if not events:
        last_line = raw.rstrip(b"\r\n").rpartition(b"\n")[2].rstrip(b"\r")
        marker = EXIT.fullmatch(last_line.decode("ascii", errors="replace")) if raw.endswith(b"\n") else None
        if marker:
            result["exit_code"] = int(marker[1])
    return result


def development_runs(root, stale_after):
    try:
        try:
            raw, modified = read_source(root, ("Production", "logs", "development", "development-runs.jsonl"), TAIL_LIMIT, tail=True)
        except FileNotFoundError:
            raw, modified = read_source(root, ("Production", "development-runs.jsonl"), TAIL_LIMIT, tail=True)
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
            if not isinstance(row, dict) or set(row) - {"task_id"} != RUN_FIELDS:
                raise ValueError("Invalid run fields")
            agent, batch, pid, started = (row[key] for key in ("agent", "batch", "pid", "started_at"))
            branch = row["branch"]
            task = row.get("task_id")
            if (not isinstance(agent, str) or agent not in LOG_PREFIXES
                    or not isinstance(batch, str) or not BATCH.fullmatch(batch)
                    or batch != str(int(batch)).zfill(3)
                    or row["log_name"] != f"{LOG_PREFIXES[agent]}-{batch}.log"
                    or not isinstance(branch, str) or not BRANCH.fullmatch(branch) or SECRET_HINT.search(branch)
                    or ("task_id" in row and (not isinstance(task, str) or not TASK_ID.fullmatch(task)))
                    or type(pid) is not int or not 0 < pid <= 2**31 - 1
                    or not isinstance(started, str) or not ISO_TIME.fullmatch(started)):
                raise ValueError("Invalid run metadata")
            started = datetime.fromisoformat(started).astimezone(timezone.utc).isoformat(timespec="microseconds")
            key = batch, agent
            if key in seen:
                rows[key] = None
                raise ValueError("Ambiguous run")
            seen.add(key)
            rows[key] = {"pid": pid, "started_at": started, "task_id": task}
        except (ValueError, OverflowError, RecursionError):
            invalid += 1
    state = "invalid" if invalid else (
        "stale" if datetime.now(timezone.utc).timestamp() - modified > stale_after else "available"
    )
    return {"state": state, "modified": timestamp(modified), "invalid_records": invalid}, rows


def development_status(root, stale_after, include_art_worktree=False):
    registry, runs = development_runs(root, stale_after)
    art = art_reports(root, include_art_worktree)
    numbers = sorted({batch for batch, _ in runs}, key=int, reverse=True)
    batches = []
    for number in numbers[:HISTORY_LIMIT]:
        agents = {}
        for agent, prefix in LOG_PREFIXES.items():
            key = number, agent
            if key not in runs:
                continue
            run = runs[key]
            log = {"state": "invalid", "items": []}
            process = "invalid"
            finished = None
            if run:
                log = recent(root, ("Production", "logs", "development", agent, f"{prefix}-{number}.log"), stale_after, activity=True)
                if log["state"] == "missing":
                    log = recent(root, ("Production", f"{prefix}-{number}.log"), stale_after, activity=True)
                exit_code = log.pop("exit_code", None)
                started = datetime.fromisoformat(run["started_at"])
                if exit_code is not None and datetime.fromisoformat(log["modified"]) >= started:
                    log["exit_code"] = exit_code
                    finished = log["modified"]
                process = "finished" if finished else "unknown"
                if number == numbers[0] and not finished:
                    identity = inspect_process(run["pid"])
                    process = identity["state"]
                    if "started" in identity:
                        difference = abs((datetime.fromisoformat(identity["started"]) - started).total_seconds())
                        process = "observed" if difference <= 2 else "different process"
            agents[agent] = {
                "run": run, "finished_at": finished, "process": process, "log": log,
                "report": run_report(root, agent, number, art),
                "roadmap_task": BATCH_009_TASKS.get(agent, (run or {}).get("task_id")) if number == "009" else (run or {}).get("task_id"),
            }
        batches.append({"number": number, "agents": agents})
    return {"registry": registry, "current_batch": numbers[0] if numbers else None,
            "batches": batches, "art_reports": art}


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


def report_status(root, *parts):
    try:
        raw, modified = read_source(root, parts, TAIL_LIMIT)
        if not raw.decode("utf-8-sig").strip():
            return {"state": "invalid"}
        return {"state": "available", "modified": timestamp(modified), "name": parts[-1]}
    except FileNotFoundError:
        return {"state": "missing"}
    except UnicodeError:
        return {"state": "invalid"}
    except (OSError, ValueError):
        return {"state": "unknown"}


def art_reports(root, include_art_worktree=False):
    """Project fixed report metadata even when there is no launcher record."""
    reports = {}
    for batch in ("011", "012"):
        parts = ("docs", "development", "reports", f"ART-BATCH-{batch}-REPORT.md")
        report = report_status(root, *parts)
        location = "source"
        if report["state"] == "missing" and include_art_worktree:
            report = report_status(root.parent, "Video Craft Art", *parts)
            location = "art-worktree"
        reports[batch] = {**report, "location": location}
    return reports


def run_report(root, agent, batch, art=None):
    if agent == "art" and art and batch in art and art[batch]["state"] != "missing":
        return art[batch]
    prefix = "PILOT" if agent == "backend" and batch == "003" else REPORT_PREFIXES[agent]
    name = f"{prefix}-BATCH-{batch}-REPORT.md"
    result = report_status(root, "docs", "development", "reports", name)
    if result["state"] == "missing":
        result = report_status(root, name)
    if result["state"] == "missing" and agent == "dashboard":
        result = report_status(WORKTREE, "docs", "development", "reports", name)
    if result["state"] == "missing" and agent == "dashboard":
        result = report_status(WORKTREE, name)
    if result["state"] == "missing" and agent == "audio":
        return {"state": "unavailable"}
    return result


def roadmap_status(root):
    try:
        raw, modified = read_source(root, ("Production", "roadmap-production.md"), TAIL_LIMIT)
        heading = raw.decode("utf-8-sig").partition("\n")[0]
        match = re.search(r"(\d{4}-\d{2}-\d{2})\s*$", heading, re.ASCII)
        result = {"state": "available", "modified": timestamp(modified)}
        if match:
            result["revision"] = datetime.strptime(match[1], "%Y-%m-%d").date().isoformat()
        return result
    except FileNotFoundError:
        return {"state": "missing"}
    except (OSError, ValueError):
        return {"state": "unknown"}


def sample_status(root, episode_parts):
    """Verify the fixed Batch 003 preview and project its saved probe metadata."""
    parts = (*episode_parts, "outputs", "pilot-batch-003", "review")
    filename = "wheatbelt-review.mp4"
    try:
        evidence, _, _ = json_source(root, (*parts, "evidence.json"))
        probe, _, _ = json_source(root, (*parts, "ffprobe.json"))
        asset, = [item for item in evidence["artifacts"] if item["path"] == filename]
        stream, = [item for item in probe["streams"] if item["codec_type"] == "video"]
        video = safe_file(root, (*parts, filename))
        if (evidence["status"] != "draft" or probe["format"]["size"] != str(video.stat().st_size)
                or stream["duration"] != "6.000000" or stream["r_frame_rate"] != "30/1"
                or (stream["width"], stream["height"]) != (1080, 1920)):
            raise ValueError("Unexpected sample evidence")
        record = {"role": "video", "path": f"assets/{filename}", "sha256": asset["sha256"]}
        validate_asset(record, "rendering-engine", lambda _: video)
        return {"state": "available", "seconds": 6, "width": 1080, "height": 1920, "fps": 30}
    except FileNotFoundError:
        return {"state": "missing"}
    except OSError:
        return {"state": "unknown"}
    except (ValueError, TypeError, LookupError, RecursionError):
        return {"state": "invalid"}


def pilot_review_status(source_root, report_root=WORKTREE):
    """Project fixed evidence fields and confirm the saved inventory still matches."""
    try:
        report, _, _ = json_source(report_root, pilot_review.REPORT_PARTS)
        if (type(report["schema_version"]) is not int or report["schema_version"] != 1
                or report["batch"] != "004" or report["episode_id"] != pilot_review.EPISODE[-1]
                or report["editorial"] != "pending"):
            raise ValueError("Unknown review report")
        if report["technical"] == "invalid":
            return {"state": "invalid"}
        if report["technical"] == "partial":
            return {"state": "partial"}
        if (report["technical"] != "verified" or report["issues"] != []
                or report["tools"].get("ffprobe") is not True
                or report["tools"].get("ffmpeg") is not True):
            raise ValueError("Invalid technical result")
        expected = pilot_review.inventory()
        if report["assets"].keys() != expected.keys():
            raise ValueError("Invalid inventory")
        profiles = pilot_review.media_profiles()
        if (report["measurements"].keys() != profiles.keys()
                or report["caption_counts"].keys() != pilot_review.VARIANTS.keys()
                or any(type(count) is not int or count < 1 for count in report["caption_counts"].values())):
            raise ValueError("Incomplete measurements")
        for name, (seconds, audio) in profiles.items():
            measured = report["measurements"][name]
            if (measured["decoded"] is not True or type(measured["seconds"]) not in (int, float)
                    or not abs(measured["seconds"] - seconds) <= 1 / 30
                    or (measured["width"], measured["height"], measured["fps"], measured["frames"],
                        measured["video_codec"], measured["audio_codec"])
                    != (1080, 1920, 30, seconds * 30, "h264", "aac" if audio else None)
                    or (audio and (measured["audio_hz"], measured["audio_channels"]) != (48000, 2))):
                raise ValueError("Unexpected media profile")
        for name, role in expected.items():
            record = report["assets"][name]
            if record["role"] != role or not pilot_review.HASH.fullmatch(record["sha256"]):
                raise ValueError("Invalid asset record")
            relative = "/".join((*pilot_review.EPISODE, pilot_review.BATCH, name))
            try:
                digest = pilot_review.fingerprint(pilot_review.safe_path(source_root, relative))
            except FileNotFoundError:
                return {"state": "stale"}
            if digest != record["sha256"]:
                return {"state": "stale"}
        return {"state": "verified", "seconds": 42, "width": 1080, "height": 1920, "fps": 30,
                "localized_versions": len(pilot_review.VARIANTS), "locales": ["en-US", "pt-BR"],
                "editorial": "pending"}
    except FileNotFoundError:
        return {"state": "missing"}
    except OSError:
        return {"state": "unknown"}
    except (ValueError, TypeError, LookupError, AttributeError, RecursionError):
        return {"state": "invalid"}


def snapshot(config):
    parts = ("Production", "channels", config.channel, "episodes", config.episode)
    episode = episode_status(config.source_root, parts, config.channel, config.episode)
    if (config.channel, config.episode) == ("canal-historia", "guerra-dos-emus"):
        episode["pilot_target_seconds"] = 42
        episode["pilot_treatment"] = report_status(
            config.source_root, "Production", "engines", "huashu", "emu-pilot-003.md"
        )
        episode["sample"] = sample_status(config.source_root, parts)
        episode["pilot_review"] = pilot_review_status(config.source_root)
    episode["qa"] = "ready" if episode["stages"].get("quality-assurance") == "ready" else "pending"
    episode["dependencies"] = {stage: dependencies for stage, (_, dependencies) in STAGES.items()}
    development = development_status(
        config.source_root, config.stale_after, getattr(config, "include_art_worktree", False)
    )
    return {
        "updated": datetime.now(timezone.utc).isoformat(),
        "git": git_status(config.source_root),
        "episode": {"channel": config.channel, "id": config.episode, **episode},
        "events": recent(config.source_root, (*parts, "events.jsonl"), config.stale_after, events=True),
        "development": development,
        "dashboard_git": git_status(WORKTREE),
        "deliveries": delivery_snapshot(config, WORKTREE),
        "delivery_blockers": [LEGACY_RENDER_BLOCKER],
        "roadmap": roadmap_status(config.source_root),
        "process": process_status(config.process_pid, config.process_exe),
    }

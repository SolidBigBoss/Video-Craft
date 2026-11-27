import hashlib
import json
import os
import shutil
import tempfile
from pathlib import Path

from .agent_registry import ACTIONABLE, STAGES
from .contracts import asset_path, digest, load, validate
from .state_manager import save
from .event_bus import emit


def snapshot(root, stage):
    inputs, hashes = {}, {}
    for name in ("brief.json", *(STAGES[dep][0] for dep in STAGES[stage][1])):
        raw = (root / name).read_bytes()
        inputs[name] = json.loads(raw.decode("utf-8-sig"))
        hashes[name] = hashlib.sha256(raw).hexdigest()
    return inputs, hashes


def status(root):
    load(root / "brief.json")["episode_id"]
    result = {}
    for stage, (name, deps) in STAGES.items():
        path = root / name
        if any(result[dep] != "ready" for dep in deps):
            result[stage] = "waiting"
        elif not path.exists():
            result[stage] = "available"
        else:
            try:
                data = load(path)
                inputs, expected = snapshot(root, stage)
                validate(data, stage, inputs["brief.json"]["episode_id"], root, inputs)
                result[stage] = data["status"] if data.get("dependency_hashes") == expected else "stale"
            except (ValueError, OSError, KeyError, TypeError, RuntimeError):
                result[stage] = "invalid"
    return result


def ready_tasks(root):
    return [stage for stage, state in status(root).items() if state in ACTIONABLE]


def migrate_research(root):
    """Promote the known legacy research shape without refreshing stale evidence."""
    stage = "content-research"
    source = root / STAGES[stage][0]
    data = load(source)
    inputs, hashes = snapshot(root, stage)
    validate(data, stage, inputs["brief.json"]["episode_id"], root, inputs,
             allow_legacy_ready=True)
    if data.get("dependency_hashes") != hashes or data["status"] != "ready":
        raise ValueError("Migration requires ready research tied to the current brief")
    if data["schema_version"] == "0.2":
        return data["status"]
    findings = data.get("content")
    if not isinstance(findings, str) or not findings.strip():
        raise ValueError("Legacy research has no findings to migrate")
    data.update(schema_version="0.2", deliverable={"findings": findings})
    with tempfile.TemporaryDirectory(dir=root) as directory:
        candidate = Path(directory) / "research.json"
        save(candidate, data)
        return submit(root, stage, candidate, expected=hashes)


def submit(root, stage, source, *, expected=None, worker_assets=None):
    name, deps = STAGES[stage]
    current = status(root)
    if any(current[dep] != "ready" for dep in deps):
        raise ValueError("Dependencies not ready")
    inputs, hashes = snapshot(root, stage)
    if expected is not None and hashes != expected:
        raise ValueError("Inputs changed during execution")

    data = load(source)
    episode = inputs["brief.json"]["episode_id"]
    validate(data, stage, episode, worker_assets if worker_assets is not None else root, inputs)
    if worker_assets is not None:
        if stage == "quality-assurance" and data["status"] == "ready":
            raise ValueError("Submit independent playback review through manual submission")
        if data["schema_version"] == "0.2":
            for asset in data.get("assets", []):
                original = asset_path(worker_assets, asset["path"])
                checksum = asset["sha256"]
                relative = f"assets/{stage}/{checksum}{original.suffix.lower()}"
                destination = asset_path(root, relative)
                destination.parent.mkdir(parents=True, exist_ok=True)
                with tempfile.NamedTemporaryFile(dir=destination.parent, delete=False) as temporary:
                    pending = destination.parent / os.path.basename(temporary.name)
                try:
                    shutil.copyfile(original, pending)
                    if digest(pending) != checksum:
                        raise ValueError("Worker asset changed during handoff")
                    os.replace(pending, destination)
                finally:
                    pending.unlink(missing_ok=True)
                asset["path"] = relative
            validate(data, stage, episode, root, inputs)

    data["dependency_hashes"] = hashes
    target = root / name
    if target.is_file():
        previous = target.read_bytes()
        try:
            historical = json.loads(previous.decode("utf-8-sig"))
        except ValueError:
            historical = None
        if isinstance(historical, dict) and historical.get("schema_version") == "0.1":
            checksum = hashlib.sha256(previous).hexdigest()
            archive = root / "manifest-history" / f"{target.stem}-{checksum}.json"
            if not archive.resolve().is_relative_to(root.resolve() / "manifest-history"):
                raise ValueError("Manifest archive escaped the episode history directory")
            if not archive.is_file():
                # Keep the original bytes so the filename's digest is independently verifiable.
                archive.parent.mkdir(parents=True, exist_ok=True)
                with tempfile.NamedTemporaryFile(dir=archive.parent, delete=False) as temporary:
                    pending = archive.parent / os.path.basename(temporary.name)
                    temporary.write(previous)
                try:
                    os.replace(pending, archive)
                finally:
                    pending.unlink(missing_ok=True)
    save(target, data)
    emit(root, "stage_submitted", stage=stage, status=data["status"])
    return data["status"]

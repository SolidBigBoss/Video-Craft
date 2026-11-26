import json, hashlib
from pathlib import Path

def load(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def validate(data, stage, episode):
    required = {"schema_version", "episode_id", "stage", "status", "inputs", "outputs", "blockers", "notes"}
    if not isinstance(data, dict) or not required <= data.keys():
        raise ValueError("Missing manifest fields")
    if data["episode_id"] != episode or data["stage"] != stage:
        raise ValueError("Manifest identity mismatch")
    if data["status"] not in ("draft", "ready", "needs-repair", "blocked"):
        raise ValueError("Invalid status")
    for key in ("inputs", "outputs", "blockers", "notes"):
        if not isinstance(data[key], list):
            raise ValueError(f"{key} must be a list")
    if data["status"] == "ready" and (data["blockers"] or not data["outputs"]):
        raise ValueError("Ready requires outputs and no blockers")
    if stage == "quality-assurance" and data["status"] == "ready" and data.get("verdict") != "pass":
        raise ValueError("QA ready requires explicit verdict pass")

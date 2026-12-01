"""Submit a verified visual draft using the episode's current production inputs."""

from pathlib import Path
from shutil import copyfile
import subprocess
import tempfile

from .contracts import asset_path, digest, load
from .pipeline import snapshot, status, submit
from .state_manager import save


STAGE = "rendering-engine"
ENGINE = Path(__file__).resolve().parents[1] / "engines" / "rubber-hose" / "render.mjs"


def scene_plan(inputs):
    characters = inputs["characters.json"].get("rubber_hose")
    storyboard = inputs["storyboard.json"].get("rubber_hose")
    if (not isinstance(characters, dict) or characters.get("schema_version") != 1
            or not isinstance(storyboard, dict) or storyboard.get("schema_version") != 1):
        raise ValueError("Rubber Hose requires version 1 character and storyboard contracts")
    return {
        "schema_version": 1,
        "episode_id": inputs["brief.json"]["episode_id"],
        "characters": characters.get("characters"),
        "scenes": storyboard.get("scenes"),
    }


def draft_slot(root):
    current = status(root)[STAGE]
    return current in {"available", "draft"} or (
        current == "stale" and load(root / "render.json")["status"] == "draft"
    )


def render_visual_draft(root, backend="windows"):
    if backend == "windows":
        raise RuntimeError("Legacy Windows rasterizer retired: use the supported scene-timeline static FFmpeg adapter.")
    root = root.resolve(strict=True)
    if not draft_slot(root):
        raise ValueError("Rubber Hose requires ready dependencies and an available render slot or an existing visual draft")
    inputs, hashes = snapshot(root, STAGE)
    plan = scene_plan(inputs)
    runs = root / "outputs" / "rubber-hose"
    if not runs.resolve().is_relative_to(root):
        raise ValueError("Render destination escaped episode")
    runs.mkdir(parents=True, exist_ok=True)
    run = Path(tempfile.mkdtemp(prefix="draft-", dir=runs))
    plan_file = run / "plan.json"
    save(plan_file, plan)
    output = run / "verified"
    process = subprocess.run(
        ["node", str(ENGINE), str(plan_file), str(output), backend],
        stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        check=False,
    )
    if process.returncode:
        raise RuntimeError(f"Rubber Hose render exited {process.returncode}. See {run}")
    evidence = load(output / "evidence.json")
    video = output / "visual.mp4"
    checksum = digest(video)
    if (evidence.get("status") != "draft" or evidence.get("editorial_qa") != "pending"
            or {"path": video.name, "sha256": checksum} not in evidence["artifacts"]):
        raise ValueError("Invalid render evidence")
    asset = "assets/visual.mp4"
    # The verified output stays in outputs/. Use the regular hashed worker handoff.
    path = asset_path(run, asset)
    path.parent.mkdir()
    copyfile(video, path)
    manifest = run / "render.json"
    save(manifest, {
        "schema_version": "0.2",
        "episode_id": plan["episode_id"],
        "stage": STAGE,
        "status": "draft",
        "inputs": list(hashes),
        "outputs": ["Visual draft, H.264"],
        "blockers": [],
        "notes": ["Silent visual draft. Independent playback review pending."],
        "assets": [{"role": "video", "path": asset, "sha256": checksum}],
    })
    if not draft_slot(root):
        raise ValueError("Render state changed during capture")
    submit(root, STAGE, manifest, expected=hashes, worker_assets=run)
    return output

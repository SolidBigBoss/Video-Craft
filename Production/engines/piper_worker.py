"""Produce a narration track from an explicitly supplied pt-BR script."""
import json
import sys
from pathlib import Path

BASE = Path(__file__).resolve().parents[1]
# The runner launches trusted workers in a private working directory.
sys.path.insert(0, str(BASE))
from orchestrator.contracts import digest, wav_duration
from orchestrator.process_io import WorkerFailure, configure_stdio, invoke

PIPER = BASE.parent / "tools" / "piper-venv" / "Scripts" / "piper.exe"
MODEL = BASE.parent / "tools" / "piper-vozes" / "pt_BR-faber-medium.onnx"
VOICE_CONFIG = MODEL.with_suffix(".onnx.json")


def narrate(context, workspace, piper=PIPER, model=MODEL, voice_config=VOICE_CONFIG):
    brief = context["inputs"]["brief.json"]
    manifest = {"schema_version": "0.2", "stage": "audio-engine", "episode_id": brief["episode_id"],
                "status": "blocked", "inputs": ["brief.json", "script.json"], "outputs": [],
                "blockers": [], "notes": []}
    narration = context["inputs"]["script.json"].get("deliverable", {}).get("narration", "")
    if context["stage"] != "audio-engine" or brief.get("language") != "pt-BR" or not narration.strip():
        manifest["blockers"].append("Piper requires a pt-BR narration script")
        return manifest
    if not all(path.is_file() and path.stat().st_size for path in (piper, model, voice_config)):
        manifest["blockers"].append("Local Piper executable or voice files are missing")
        return manifest

    relative = "assets/narration.wav"
    target = workspace / relative
    target.parent.mkdir()
    try:
        invoke([str(piper), "--model", str(model), "--config", str(voice_config),
                "--output-file", str(target)], payload=narration.rstrip() + "\n",
               cwd=workspace, timeout=300)
        duration = wav_duration(target)
        if duration <= 0:
            raise ValueError("Empty narration")
    except (WorkerFailure, OSError, ValueError):
        manifest["blockers"].append("Local Piper failed to produce a valid WAV")
        return manifest
    manifest.update(status="ready", outputs=["Narration WAV"], assets=[
        {"role": "narration", "path": relative, "sha256": digest(target), "duration_seconds": duration},
    ], notes=["Narration only. Music, effects, cue timing and listening review remain pending."])
    return manifest


if __name__ == "__main__":
    configure_stdio()
    print(json.dumps(narrate(json.load(sys.stdin), Path.cwd()), ensure_ascii=False))

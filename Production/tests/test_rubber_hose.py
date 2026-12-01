import os
from pathlib import Path
import shutil
import tempfile
import unittest
import wave

from orchestrator.contracts import digest, load
from orchestrator.pipeline import status, submit
from orchestrator.rubber_hose import render_visual_draft, scene_plan
from orchestrator.state_manager import save


class RubberHosePipelineTests(unittest.TestCase):
    def test_rejects_missing_contract_version(self):
        with self.assertRaisesRegex(ValueError, "version 1"):
            scene_plan({"characters.json": {}, "storyboard.json": {}})

    def test_retired_windows_backend_rejects_before_io(self):
        with self.assertRaisesRegex(RuntimeError, "Legacy Windows rasterizer retired"):
            render_visual_draft(Path("nonexistent-legacy-render"))

    @unittest.skip("Retired unsigned Windows rasterizer; see static FFmpeg integration tests")
    def test_real_render_handoff_stays_draft_and_invalidates_after_edit(self):
        logs = Path(__file__).resolve().parents[1] / "logs" / "tests"
        logs.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=logs) as temp:
            root = Path(temp)
            save(root / "brief.json", {"episode_id": "fixture"})
            (root / "assets").mkdir()
            character = root / "assets" / "host.svg"
            character.write_text('<svg xmlns="http://www.w3.org/2000/svg"/>', encoding="utf-8")
            voice = root / "assets" / "voice.wav"
            with wave.open(str(voice), "wb") as audio:
                audio.setparams((1, 2, 8000, 0, "NONE", "not compressed"))
                audio.writeframes(bytes(800))

            def stage(name, deliverable=None, **extra):
                source = root / "candidate.json"
                save(source, {
                    "schema_version": "0.2", "episode_id": "fixture", "stage": name,
                    "status": "ready", "inputs": [], "outputs": ["fixture"],
                    "blockers": [], "notes": [], "deliverable": deliverable or {}, **extra,
                })
                submit(root, name, source)

            stage("content-research", {"findings": "fixture"})
            stage("script-engine", {"narration": "fixture"})
            stage("art-direction", {"style_guide": "fixture"})
            stage("character-design", {"character_guide": "fixture"},
                  assets=[{"role": "character", "path": "assets/host.svg", "sha256": digest(character)}],
                  rubber_hose={"schema_version": 1, "characters": {"host": {"rig": "provisional-narrator-v1"}}})
            stage("audio-engine", assets=[{"role": "narration", "path": "assets/voice.wav",
                                         "sha256": digest(voice), "duration_seconds": 0.05}])

            def storyboard(frames):
                stage("storyboard-engine", {"scene_plan": "fixture"},
                      rubber_hose={"schema_version": 1, "scenes": [
                          {"id": "clearing", "narrator": "host", "frames": frames, "cues": []},
                      ]})

            storyboard(4)
            output = render_visual_draft(root)
            asset, = load(root / "render.json")["assets"]
            self.assertEqual(digest(root / asset["path"]), digest(output / "visual.mp4"))
            self.assertEqual(status(root)["rendering-engine"], "draft")
            self.assertEqual(status(root)["quality-assurance"], "waiting")
            storyboard(5)
            self.assertEqual(status(root)["rendering-engine"], "stale")
            replacement = render_visual_draft(root)
            self.assertNotEqual(replacement, output)
            self.assertEqual(load(replacement / "evidence.json")["frames"], 5)
            self.assertEqual(status(root)["rendering-engine"], "draft")

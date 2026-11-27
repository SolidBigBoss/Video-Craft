import json
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from engines.diagnostics import discover
from engines.piper_worker import PIPER
from orchestrator.agent_registry import STAGES
from orchestrator.agent_runner import context, run_stage
from orchestrator import codex_worker
from orchestrator.contracts import asset_path, digest, load, validate
from orchestrator.monitor import refresh
from orchestrator.pipeline import ready_tasks, status, submit
from orchestrator.process_io import WorkerFailure
from orchestrator.state_manager import save


class ProductionTest(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        save(self.root / "brief.json", {"episode_id": "fixture", "language": "pt-BR", "topic": "Ação"})

    def manifest(self, stage, **fields):
        return dict({"schema_version": "0.2", "episode_id": "fixture", "stage": stage,
                     "status": "ready", "inputs": [], "outputs": ["fixture"],
                     "blockers": [], "notes": []}, **fields)

    def submit(self, stage, **fields):
        source = self.root / "submitted.json"
        save(source, self.manifest(stage, **fields))
        return submit(self.root, stage, source)

    def scripts_ready(self):
        self.submit("content-research", deliverable={"findings": "Fonte verificada na fixture"})
        self.submit("script-engine", deliverable={"narration": "Olá! Esta é uma ação de teste."})

    def events(self):
        return [json.loads(line) for line in (self.root / "events.jsonl").read_text(encoding="utf-8").splitlines()]

    def test_utf8_retry_and_monitor(self):
        marker = self.root / "marker"
        worker = """import json, pathlib, sys
ctx = json.load(sys.stdin)
assert ctx["inputs"]["brief.json"]["topic"] == "Ação"
mark = pathlib.Path(sys.argv[1])
if not mark.exists():
    mark.touch()
    print("sensitive fixture", file=sys.stderr)
    sys.exit(75)
print(json.dumps({"schema_version":"0.2","stage":ctx["stage"],"episode_id":"fixture",
 "status":"ready","inputs":[],"outputs":["texto"],"blockers":[],"notes":[],
 "deliverable":{"findings":"Narração em português"}}, ensure_ascii=False))
"""
        self.assertEqual(run_stage(self.root, "content-research",
                                  [sys.executable, "-c", worker, str(marker)], retries=1), "ready")
        self.assertEqual(load(self.root / "research.json")["deliverable"]["findings"], "Narração em português")
        retry = self.events()[1]
        self.assertEqual((retry["event"], retry["returncode"]), ("agent_retry", 75))
        self.assertGreater(retry["stderr_bytes"], 0)
        self.assertNotIn("sensitive fixture", json.dumps(self.events()))
        with (self.root / "events.jsonl").open("ab") as output:
            output.write(b'{"partial": "')
        self.assertIn("Nova tentativa", refresh(self.root).read_text(encoding="utf-8"))

    def test_nontransient_exit_and_invalid_utf8(self):
        for program, reason in [
            ("import sys; print('quota fixture', file=sys.stderr); sys.exit(1)", "worker_exit"),
            ("import sys; sys.stdout.buffer.write(bytes([255]))", "invalid_utf8"),
            ("print('x' * 1048577)", "response_too_large"),
        ]:
            with self.subTest(reason=reason), self.assertRaises(WorkerFailure) as caught:
                run_stage(self.root, "content-research", [sys.executable, "-c", program], retries=3)
            self.assertEqual(caught.exception.diagnostics["reason"], reason)
        self.assertNotIn("agent_retry", [event["event"] for event in self.events()])
        self.assertEqual(status(self.root)["content-research"], "available")

    def test_timeout_retry_is_bounded(self):
        with self.assertRaises(WorkerFailure):
            run_stage(self.root, "content-research", [sys.executable, "-c", "import time; time.sleep(5)"],
                      timeout=0.1, retries=1)
        self.assertEqual([event["event"] for event in self.events()],
                         ["agent_started", "agent_retry", "agent_failed"])

    def test_changed_input_rejects_worker_result(self):
        worker = """import json, pathlib, sys
ctx = json.load(sys.stdin)
brief = pathlib.Path(ctx["episode_root"]) / "brief.json"
brief.write_text(json.dumps({"episode_id":"fixture","topic":"changed"}), encoding="utf-8")
print(json.dumps({"schema_version":"0.2","stage":ctx["stage"],"episode_id":"fixture",
 "status":"ready","inputs":[],"outputs":["text"],"blockers":[],"notes":[],
 "deliverable":{"findings":"old topic"}}))
"""
        with self.assertRaisesRegex(ValueError, "Inputs changed"):
            run_stage(self.root, "content-research", [sys.executable, "-c", worker], retries=3)
        self.assertFalse((self.root / "research.json").exists())
        self.assertEqual(status(self.root)["content-research"], "available")
        self.assertEqual([event["event"] for event in self.events()], ["agent_started", "agent_failed"])
        self.scripts_ready()
        self.assertEqual(status(self.root)["script-engine"], "ready")

    def test_codex_protocol_with_mocked_cli(self):
        import io

        ctx = context(self.root, "content-research")
        result = self.manifest("content-research", deliverable={"findings": "Ação"})

        def cli(command, *, payload, cwd, timeout):
            self.assertIn("Ação", payload)
            schema = load(Path(command[command.index("--output-schema") + 1]))
            self.assertEqual(schema["properties"]["deliverable"]["required"], ["findings"])
            save(Path(command[command.index("-o") + 1]), result)
            return ""

        stdout = io.StringIO()
        with patch.object(sys, "stdin", io.StringIO(json.dumps(ctx))), patch.object(sys, "stdout", stdout):
            with patch.object(codex_worker, "invoke", side_effect=cli):
                self.assertEqual(codex_worker.main(), 0)
        self.assertEqual(json.loads(stdout.getvalue()), result)

    def test_parallel_plan_and_direct_inputs(self):
        self.scripts_ready()
        self.assertEqual(set(ready_tasks(self.root)), {"art-direction", "audio-engine"})
        self.submit("art-direction", deliverable={"style_guide": "fixture"})
        self.assertEqual(set(context(self.root, "character-design")["inputs"]),
                         {"brief.json", "script.json", "style.json"})
        self.assertIn("rendering-engine", STAGES["publishing"][1])

    def test_reject_traversal_and_legacy_ready(self):
        for path in ("assets/../file.wav", "assets/CON.wav", "assets/C:/file.wav",
                     "assets\\file.wav", "//server/assets/file.wav", "assets//file.wav"):
            with self.subTest(path=path), self.assertRaises(ValueError):
                asset_path(self.root, path)
        original = self.manifest("content-research", schema_version="0.1")
        save(self.root / "research.json", original)
        self.assertEqual(status(self.root)["content-research"], "invalid")
        self.assertEqual(load(self.root / "research.json"), original)
        self.scripts_ready()
        archived, = (self.root / "manifest-history").glob("research-*.json")
        self.assertEqual(load(archived), original)

    def test_media_requires_real_files(self):
        self.scripts_ready()
        audio = self.manifest("audio-engine", assets=[{"role": "narration", "path": "assets/voice.wav",
                                                       "sha256": "0" * 64, "duration_seconds": 1}])
        with self.assertRaises(ValueError):
            validate(audio, "audio-engine", "fixture", self.root)
        with self.assertRaises(ValueError):
            self.submit("audio-engine")
        self.assertEqual(self.submit("audio-engine", status="draft"), "draft")

    def test_asset_change_invalidates_dependency(self):
        self.scripts_ready()
        path = self.root / "assets" / "character.png"
        path.parent.mkdir()
        path.write_bytes(b"fixture")
        self.submit("art-direction", deliverable={"style_guide": "fixture"})
        self.submit("character-design", deliverable={"character_guide": "fixture"},
                    assets=[{"role": "character", "path": "assets/character.png", "sha256": digest(path)}])
        self.assertEqual(status(self.root)["character-design"], "ready")
        path.write_bytes(b"changed")
        self.assertEqual(status(self.root)["character-design"], "invalid")
        self.assertEqual(status(self.root)["storyboard-engine"], "waiting")

    def test_playback_evidence_must_match(self):
        qa = self.manifest("quality-assurance", deliverable={"review": "fixture", "reviewer": "fixture"},
                           verdict="pass", reviewed_sha256="fixture")
        inputs = {"render.json": {"assets": [{"sha256": "fixture"}]}}
        with self.assertRaises(ValueError):
            validate(qa, "quality-assurance", "fixture", self.root, inputs)
        qa.update(playback_reviewed=True, reviewed_sha256="different")
        with self.assertRaises(ValueError):
            validate(qa, "quality-assurance", "fixture", self.root, inputs)

    def test_discovery_reports_missing_installations(self):
        reports = discover(self.root, probe=True)
        self.assertEqual(set(reports), {"stickman", "huashu"})
        self.assertTrue(all(report["doctor"] == "unavailable" and report["missing"]
                            for report in reports.values()))

    @unittest.skipUnless(os.environ.get("VIDEO_CRAFT_PIPER_SMOKE") == "1", "opt-in native smoke test")
    def test_installed_piper_handoff(self):
        self.scripts_ready()
        self.assertTrue(PIPER.is_file())
        worker = Path(__file__).resolve().parents[1] / "engines" / "piper_worker.py"
        self.assertEqual(run_stage(self.root, "audio-engine", [sys.executable, str(worker)]), "ready")
        asset = load(self.root / "audio.json")["assets"][0]
        self.assertGreater(asset["duration_seconds"], 0)
        self.assertEqual(digest(self.root / asset["path"]), asset["sha256"])
        print(f"Piper fixture WAV duration: {asset['duration_seconds']:.3f} s", flush=True)

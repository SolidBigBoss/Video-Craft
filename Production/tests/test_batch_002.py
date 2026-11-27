import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from engines.huashu_sample import EPISODE, VIDEO, verify_probe, worker
from orchestrator.agent_runner import BASE, provider_commands
from orchestrator.contracts import digest, load, validate
from orchestrator.pipeline import migrate_research, snapshot, status
from orchestrator.state_manager import save


class Batch002Test(unittest.TestCase):
    def test_research_migration_preserves_exact_archive_and_brief_binding(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            brief = root / "brief.json"
            source = root / "research.json"
            save(brief, {"episode_id": EPISODE})
            original = {"schema_version": "0.1", "episode_id": EPISODE,
                        "stage": "content-research", "status": "ready", "blockers": [],
                        "inputs": ["brief.json"], "outputs": ["Pesquisa"], "notes": ["Proveniência"],
                        "content": "Referência registrada",
                        "dependency_hashes": snapshot(root, "content-research")[1]}
            save(source, {key: value for key, value in original.items() if key != "dependency_hashes"})
            with self.assertRaisesRegex(ValueError, "current brief"):
                migrate_research(root)
            source.write_bytes(json.dumps(original, ensure_ascii=False).encode("utf-8-sig"))
            raw = source.read_bytes()
            brief.write_bytes(brief.read_bytes() + b"\n")
            with self.assertRaisesRegex(ValueError, "current brief"):
                migrate_research(root)
            self.assertEqual(source.read_bytes(), raw)
            original["dependency_hashes"] = snapshot(root, "content-research")[1]
            save(source, original)
            raw = source.read_bytes()
            checksum = digest(source)
            self.assertEqual(migrate_research(root), "ready")
            self.assertEqual(migrate_research(root), "ready")
            self.assertEqual((root / f"manifest-history/research-{checksum}.json").read_bytes(), raw)
            migrated = load(source)
            self.assertEqual(migrated["deliverable"]["findings"], original["content"])
            self.assertEqual(migrated["notes"], original["notes"])
            self.assertEqual(status(root)["script-engine"], "available")
            brief.write_bytes(brief.read_bytes() + b"\n")
            self.assertEqual(status(root)["content-research"], "stale")
            self.assertEqual(status(root)["script-engine"], "waiting")

    def test_provider_argv_and_invalid_configs(self):
        config = load(BASE / "templates/codex-provider.json")
        command = provider_commands(config)["content-research"]
        self.assertEqual(command, [sys.executable, str(BASE / "orchestrator/codex_worker.py")])
        self.assertEqual(provider_commands({"commands": {"script-engine": ["some worker"]}}),
                         {"script-engine": ["some worker"]})
        for commands in ([], {"unknown": ["python"]}, {"script-engine": "python"},
                         {"script-engine": [" "]}):
            with self.subTest(commands=commands), self.assertRaises(ValueError):
                provider_commands({"commands": commands})

    def test_probe_rejects_audio_and_missing_frames(self):
        stream = dict(codec_type="video", codec_name="h264", width=1080, height=1920,
                      avg_frame_rate="30/1", nb_read_frames="180", duration="6.000000")
        verify_probe({"streams": [stream]})
        for streams in ([stream, {"codec_type": "audio"}], [dict(stream, nb_read_frames="179")]):
            with self.assertRaises(ValueError):
                verify_probe({"streams": streams})

    def test_worker_contract_is_draft_only(self):
        context = {"stage": "rendering-engine", "inputs": {"brief.json": {"episode_id": EPISODE}}}
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)

            def encode(project):
                sample = project / VIDEO
                sample.parent.mkdir(parents=True)
                sample.write_bytes(b"handoff fixture")
                return {"path": VIDEO, "role": "video", "sha256": digest(sample)}

            with patch("engines.huashu_sample.render", side_effect=encode):
                result = worker(context, root)
            validate(result, "rendering-engine", EPISODE, root)
            self.assertEqual(result["status"], "draft")
            self.assertEqual(digest(root / VIDEO), result["assets"][0]["sha256"])
            with self.assertRaises(ValueError):
                worker(dict(context, stage="audio-engine"), root)

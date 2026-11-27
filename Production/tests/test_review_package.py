import json
import os
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

try:
    from Production.quality_assurance import package as qa
except ModuleNotFoundError:
    from quality_assurance import package as qa


class ReviewPackageTests(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        self.batch = self.root / qa.BATCH
        for name in qa.inventory():
            target = self.batch / name
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text("fixture", encoding="utf-8")
        self.cue = {"id": "emu-call-01", "onset_frame": 15, "peak_frame": 23, "end_frame_exclusive": 33}
        self.write("visual/cues.json", {
            "fps": 30, "duration_frames": 1260, "duration_seconds": 42,
            "scenes": [
                {"id": scene, "start_frame": start, "end_frame_exclusive": end}
                for scene, start, end in zip(
                    qa.SCENES, (0, 180, 360, 570, 810, 1050), (180, 360, 570, 810, 1050, 1260)
                )
            ], "opening_cut_frames": [36, 98],
            "cues": [dict(self.cue, scene_id="alert", duration_frames=18, duration_seconds=0.6)],
        })
        self.write("visual/evidence.json", {
            "status": "draft", "editorial_qa": "pending", "human_approval": "pending",
            "artifacts": [{"path": name.removeprefix("visual/"), "sha256": self.digest(name)}
                          for name in qa.VISUAL_EVIDENCE],
        })
        self.draft = {"status": "draft", "qa": "pending", "cue": self.cue}
        for stem, source in qa.EFFECTS.items():
            prefix = f"speech-lines/{stem}"
            self.write(prefix + ".speech-lines.json", dict(
                self.draft, source_sha256=self.digest(source), video_sha256=self.digest(prefix + ".mp4"),
                frames=1260 if source == qa.MASTER else 180, fps=30,
            ))
        for stem, locale in (qa.VARIANTS | qa.SAMPLES).items():
            prefix = f"integrated-review/{stem}"
            full = stem in qa.VARIANTS
            records = []
            if full:
                for suffix, text in {
                    "srt": "1\n00:00:00,000 --> 00:00:01,000\nHistória\n",
                    "vtt": "WEBVTT\n\n00:00:00.000 --> 00:00:01.000\nHistória\n",
                }.items():
                    name = f"{prefix}.{suffix}"
                    (self.batch / name).write_text(text, encoding="utf-8")
                    records.append({"file": f"{stem}.{suffix}", "sha256": self.digest(name)})
            self.write(prefix + ".json", dict(
                self.draft, locale=locale, frames=1260 if full else 180, seconds=42 if full else 6,
                output_sha256=self.digest(prefix + ".mp4"), audio_input_sha256="a" * 64,
                video_input_sha256=self.digest("speech-lines/" + (
                    "wheatbelt-visual-42s-speech-lines.mp4" if full else "opening-speech-lines.mp4"
                )), captions=records,
            ))

    def write(self, name, data):
        (self.batch / name).write_text(json.dumps(data), encoding="utf-8")

    def digest(self, name):
        return qa.fingerprint(self.batch / name)

    def test_inventory_and_editorial_status_without_tools(self):
        report = qa.validate_package(self.root)
        self.assertEqual(report["technical"], "partial", report["issues"])
        self.assertEqual(report["editorial"], "pending")
        self.assertEqual(report["caption_counts"], dict.fromkeys(qa.VARIANTS, 1))
        self.assertEqual(report["measurements"], {})

    def test_technical_success_keeps_editorial_pending(self):
        with patch.object(qa, "measure", return_value={"decoded": True}) as measure:
            report = qa.validate_package(self.root, "probe", "decode")
        self.assertEqual(report["technical"], "verified", report["issues"])
        self.assertEqual(report["editorial"], "pending")
        self.assertEqual(measure.call_count, 17)

    def test_failed_decoding_does_not_leak_tool_stderr_or_drop_inventory(self):
        failure = subprocess.CalledProcessError(1, ["ffmpeg"], stderr=b"private diagnostic")
        with patch.object(qa, "measure", side_effect=failure):
            report = qa.validate_package(self.root, "probe", "decode")
        self.assertEqual(report["technical"], "invalid")
        self.assertEqual(report["assets"].keys(), qa.inventory().keys())
        self.assertEqual({issue["code"] for issue in report["issues"]}, {"tool-failed"})
        self.assertNotIn("private diagnostic", json.dumps(report))

    def test_hash_change_and_duplicate_manifest_key(self):
        (self.batch / qa.MASTER).write_bytes(b"replacement")
        (self.batch / "visual/cues.json").write_bytes(b'{"fps": 30, "fps": 30}')
        report = qa.validate_package(self.root)
        self.assertEqual(report["technical"], "invalid")
        self.assertTrue({"hash-mismatch", "duplicate-json-key"} <= {i["code"] for i in report["issues"]})

    def test_traversal_and_hardlink_rejected(self):
        for relative in ("../outside", "/absolute", "visual/../file", "file:stream", "NUL.txt", "x."):
            with self.subTest(relative=relative), self.assertRaises(ValueError):
                qa.safe_path(self.batch, relative)
        target = self.batch / "duplicate"
        os.link(self.batch / qa.MASTER, target)
        with self.assertRaises(ValueError):
            qa.safe_path(self.batch, target.name)

    def test_caption_out_of_range_and_mismatched_pair(self):
        stem = next(iter(qa.VARIANTS))
        name = f"integrated-review/{stem}"
        manifest = qa.document(self.batch / (name + ".json"))
        target = self.batch / (name + ".vtt")
        for end, code in (("00:00:42.001", "caption-timing"), ("00:00:01.000", "caption-disagreement")):
            with self.subTest(end=end):
                target.write_text(f"WEBVTT\n\n00:00:00.000 --> {end}\nMudança\n", encoding="utf-8")
                manifest["captions"][1]["sha256"] = self.digest(name + ".vtt")
                self.write(name + ".json", manifest)
                report = qa.validate_package(self.root)
                self.assertIn(code, {i["code"] for i in report["issues"]})

    def test_manifest_cannot_add_arbitrary_read(self):
        name = "visual/evidence.json"
        data = qa.document(self.batch / name)
        data["artifacts"][0]["path"] = "../../auth.json"
        self.write(name, data)
        report = qa.validate_package(self.root)
        self.assertIn({"check": name + "#manifest", "code": "manifest-coverage"}, report["issues"])

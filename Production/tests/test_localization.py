import copy
import os
from pathlib import Path
import shutil
import tempfile
import unittest
import wave
from argparse import Namespace

from localization.__main__ import build, read, sha256, verify, voice_specs, write
from localization.audio import Audio
from localization.project import captions, parse

ROOT = Path(__file__).resolve().parents[1]
EXAMPLE = ROOT / "localization" / "example.json"
FFMPEG = os.environ.get("VIDEO_CRAFT_AUDIO_FFMPEG") or shutil.which("ffmpeg")


class ProjectTest(unittest.TestCase):
    def test_shared_timing_and_utf8(self):
        project = parse(read(EXAMPLE))
        self.assertEqual(project.duration_ms, 8000)
        self.assertIn("00:00:04,250 --> 00:00:07,750", captions(project, "pt-BR"))
        self.assertIn("Aqui está o segundo cartão.", captions(project, "pt-BR"))
        vtt = captions(project, "es-419", vtt=True)
        self.assertTrue(vtt.startswith("WEBVTT\n\n"))
        self.assertIn("00:00:04.250 --> 00:00:07.750", vtt)

    def test_structural_rejections(self):
        data = read(EXAMPLE)
        local = data["locales"]["en-US"]["scenes"]["first-card"]
        local["cues"].append({"start_ms": 3500, "end_ms": 3900, "text": "Overlap"})
        self.assertRaisesRegex(ValueError, "overlaps", parse, data)
        for bad_id in ("../escape", "second-card"):
            data = read(EXAMPLE)
            data["scenes"][0]["scene_id"] = bad_id
            self.assertRaisesRegex(ValueError, "scene ID", parse, data)
        data = read(EXAMPLE)
        data["locales"]["es-ES"] = data["locales"].pop("es-419")
        self.assertRaisesRegex(ValueError, "locale", parse, data)

    def test_protects_fact_references(self):
        data = read(EXAMPLE)
        data["facts"]["card-order"] = {"statement": "There are two cards in this test.",
                                      "source": "Example timeline"}
        data["scenes"][0]["fact_ids"] = ["card-order"]
        for locale in data["locales"].values():
            locale["scenes"]["first-card"]["fact_ids"] = ["card-order"]
        parse(copy.deepcopy(data))
        data["locales"]["pt-BR"]["scenes"]["first-card"]["fact_ids"] = []
        self.assertRaisesRegex(ValueError, "fact references", parse, data)

    def test_voice_hash_and_locale(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            model, config, spec = [root / name for name in
                                   ("model.onnx", "model.onnx.json", "voices.json")]
            model.write_bytes(b"fixture")
            write(config, {"language": {"code": "es_ES"}})
            write(spec, {"es-419": {"model": model.name, "config": config.name,
                                    "model_sha256": sha256(model), "config_sha256": sha256(config),
                                    "source": "test", "license": "test"}})
            project = parse(read(EXAMPLE))
            self.assertRaisesRegex(ValueError, "locale mismatch", voice_specs, spec, project)
            model.write_bytes(b"modified")
            self.assertRaisesRegex(ValueError, "hash mismatch", voice_specs, spec, project)
            data = read(spec)
            data["es-419"]["model"] = "../out.onnx"
            write(spec, data)
            self.assertRaisesRegex(ValueError, "escaped", voice_specs, spec, project)


@unittest.skipUnless(FFMPEG, "Set VIDEO_CRAFT_AUDIO_FFMPEG to the installed FFmpeg")
class RealAudioTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.audio = Audio(FFMPEG)

    def test_active_mixes_and_stale_or_invalid_manifest(self):
        target = self.root / "package"
        build(Namespace(project=EXAMPLE, output=target, fixture=True, voices=None,
                        piper=None, me=None), self.audio)
        verify(target, self.audio)
        manifest = read(target / "manifest.json")
        self.assertEqual(set(manifest["locales"]), {"en-US", "pt-BR"})
        self.assertFalse((target / "es-419").exists())
        self.assertEqual(manifest["qa_status"], "pending")
        self.assertEqual(len({manifest["sha256"][f"{code}/mix.wav"]
                              for code in manifest["locales"]}), 2)
        for code, record in manifest["locales"].items():
            self.assertEqual(record["voice_kind"], "fixture-tone")
            self.audio.timeline(target / code / "mix.wav", 8000)
        metadata = target / "pt-BR" / "metadata.json"
        metadata.write_text("{}", encoding="utf-8")
        self.assertRaisesRegex(ValueError, "Changed file", verify, target, self.audio)
        manifest["sha256"]["../outside.wav"] = "0" * 64
        write(target / "manifest.json", manifest)
        self.assertRaisesRegex(ValueError, "Expected fields", verify, target, self.audio)

    def test_rejects_overrun_silence_clipping_wrong_length_and_loudness(self):
        clip, scratch = self.root / "clip.wav", self.root / "scratch.wav"
        self.audio.tone(clip, 440, 500, 0)
        self.assertRaisesRegex(ValueError, "overruns", self.audio.scene_pcm, clip, scratch, 499)
        self.assertRaisesRegex(ValueError, "duration", self.audio.timeline, clip, 501)
        self.assertRaisesRegex(ValueError, "loudness", self.audio.check_mix, clip, 500)
        for raw in (b"\x00\x00", b"\xff\x7f"):
            with wave.open(str(clip), "wb") as output:
                output.setparams((1, 2, 48000, 0, "NONE", "not compressed"))
                output.writeframes(raw * 24000)
            self.assertRaisesRegex(ValueError, "clipped", self.audio.scene_pcm, clip, scratch, 500)

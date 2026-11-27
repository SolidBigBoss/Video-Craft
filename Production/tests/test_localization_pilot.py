import json
import os
from pathlib import Path
import shutil
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from localization.__main__ import read, sha256, write
from localization.audio import Audio
from localization.pilot import PROJECT, handoff, make_me, master_record
from localization.project import parse

FFMPEG = os.environ.get("VIDEO_CRAFT_AUDIO_FFMPEG") or shutil.which("ffmpeg")
PILOT = os.environ.get("VIDEO_CRAFT_AUDIO_PILOT")


class PilotTimelineTest(unittest.TestCase):
    def test_treatment_boundaries_and_early_clarification(self):
        project = parse(read(PROJECT))
        self.assertEqual(project.primary, "en-US")
        self.assertEqual(project.duration_ms, 42000)
        self.assertEqual([s.start_ms for s in project.scenes], [0, 6000, 12000, 19000, 27000, 35000])
        self.assertEqual(set(project.locales), {"en-US", "pt-BR"})
        for locale in project.locales.values():
            self.assertEqual(locale.scenes["hook"].cues[0].start_ms, 0)
            self.assertLessEqual(locale.scenes["military-control"].cues[-1].end_ms, 4000)
            self.assertLessEqual(locale.scenes["nickname"].cues[-1].end_ms, 5800)

    def test_master_rejects_broken_frame_grid_even_with_matching_stream_metadata(self):
        info = {"streams": [{"codec_type": "video", "width": 1080, "height": 1920,
                            "avg_frame_rate": "30/1", "r_frame_rate": "30/1",
                            "nb_read_frames": "1260", "start_pts": 0,
                            "time_base": "1/30000", "duration_ts": 1260000}],
                "format": {"duration": "42.000000"}}
        frames = [{"best_effort_timestamp": 1000 * i} for i in range(1260)]
        with TemporaryDirectory() as temp:
            master = Path(temp) / "master.mp4"
            master.write_bytes(b"probe protocol fixture")
            for delta in (0, 2):
                frames[10]["best_effort_timestamp"] += delta
                outputs = [SimpleNamespace(stdout=json.dumps(payload), stderr=b"")
                           for payload in (info, {"frames": frames})]
                with patch("localization.pilot.run", side_effect=outputs):
                    if delta:
                        with self.assertRaisesRegex(ValueError, "constant-rate"):
                            master_record(master, Path("ffprobe"))
                    else:
                        self.assertEqual(master_record(master, Path("ffprobe"))["sha256"],
                                         sha256(master))


@unittest.skipUnless(FFMPEG, "Set VIDEO_CRAFT_AUDIO_FFMPEG to the installed FFmpeg")
class PilotAudioTest(unittest.TestCase):
    def test_original_me_is_deterministic_and_on_timeline(self):
        audio = Audio(FFMPEG)
        with TemporaryDirectory() as temp:
            first, second = (Path(temp) / name for name in ("first.wav", "second.wav"))
            make_me(audio, first)
            make_me(audio, second)
            audio.timeline(first, 42000)
            self.assertEqual(sha256(first), sha256(second))
            self.assertLess(audio.levels(first)["true_peak_dbtp"], -1.0)

    @unittest.skipUnless(PILOT, "Build the pilot and set VIDEO_CRAFT_AUDIO_PILOT")
    def test_real_handoff_and_stale_asset(self):
        root = Path(PILOT)
        audio = Audio(FFMPEG)
        result = handoff(root, audio)
        recorded = read(root / "handoff.json")
        recorded["locales"].pop("es-419", None)
        self.assertEqual(result, recorded)
        self.assertEqual(result["status"], "draft")
        self.assertEqual(result["master"]["status"], "pending")
        self.assertEqual(set(result["locales"]), {"en-US", "pt-BR"})
        self.assertIn("Cori Samuel", result["credits"]["pt-BR"])
        for language in ("en-US", "pt-BR"):
            mix = result["locales"][language]["mix"]
            self.assertEqual(mix["sha256"], sha256(root / mix["path"]))
        with TemporaryDirectory() as temp:
            replica = Path(temp) / "pilot"
            shutil.copytree(root, replica)
            caption = replica / "pt-BR" / "captions.srt"
            caption.write_text("stale", encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "Changed file"):
                handoff(replica, audio)
            manifest = read(replica / "manifest.json")
            manifest["sha256"]["pt-BR/captions.srt"] = sha256(caption)
            write(replica / "manifest.json", manifest)
            with self.assertRaisesRegex(ValueError, "Caption differs"):
                handoff(replica, audio)

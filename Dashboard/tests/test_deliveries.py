import unittest
from pathlib import Path
from stat import S_IFREG
from tempfile import TemporaryDirectory
from types import SimpleNamespace
from unittest.mock import call, patch

from Dashboard.deliveries import availability, delivery_snapshot


class DeliveryTests(unittest.TestCase):
    def test_fixed_paths_and_opt_in(self):
        with TemporaryDirectory() as directory:
            studio = Path(directory).resolve()
            config = SimpleNamespace(source_root=studio / "Video Craft", include_studio_deliveries=False)
            dashboard = studio / "Video Craft Monitor"
            preview = studio / "Video Craft Render/tools/render-batch-013/preview-pt-BR.mp4"
            preview.parent.mkdir(parents=True)
            with patch("Dashboard.deliveries.availability", return_value="missing") as check:
                rows = delivery_snapshot(config, dashboard)
                self.assertTrue(all(row["state"] == "not configured" for row in rows if row["task"] != "QA"))
                self.assertEqual(check.call_args_list, [
                    call(dashboard / f"docs/development/reports/DASHBOARD-BATCH-{cycle}-REPORT.md")
                    for cycle in ("013", "014", "015", "016")
                ])
                self.assertEqual(len(rows), len({row["path"] for row in rows}))
                self.assertIn("Video Craft Art/tools/outputs/art-batch-014/history-candidate/manifest.json",
                              {row["path"] for row in rows if row["cycle"] == "014"})
                for locale in ("pt-BR", "en-US"):
                    self.assertIn(f"Video Craft Render/tools/render-batch-014/episode-{locale}.mp4",
                                  {row["path"] for row in rows if row["cycle"] == "014"})
                    self.assertIn(f"Video Craft Render/tools/render-batch-015/episode-{locale}.mp4",
                                  {row["path"] for row in rows if row["cycle"] == "015"})
                    paths = {row["path"]: row["label"] for row in rows if row["cycle"] == "015"}
                    review = f"Video Craft Render/tools/render-batch-015/mix-015-review/episode-{locale}"
                    self.assertEqual(paths[f"{review}.mp4"], f"Master candidato mix-015-review {locale}")
                    self.assertIn(f"{review}.qa.json", paths)
                    for artifact in ("timeline.json", "handoff.json", "captions.srt"):
                        self.assertIn(f"Video Craft/tools/episode-batch-015/{locale}-mix015-review/{artifact}", paths)
                    motion = {row["path"] for row in rows if row["cycle"] == "016"}
                    self.assertIn(f"Video Craft/tools/episode-batch-016/{locale}/motion-plan.json", motion)
                    self.assertIn(f"Video Craft Render/tools/render-batch-016/episode-{locale}.mp4", motion)
            config.include_studio_deliveries = True
            for content, state in ((None, "missing"), (b"", "invalid"), (b"fixture", "available")):
                if content is not None:
                    preview.write_bytes(content)
                row = next(row for row in delivery_snapshot(config, dashboard) if row["task"] == "RENDER")
                self.assertEqual(row["state"], state)
                self.assertEqual(row["path"], preview.relative_to(studio).as_posix())

    def test_rejects_redirected_path_before_stat(self):
        path = Path("Video Craft/preview.mp4")
        with patch.object(Path, "resolve", return_value=Path("elsewhere/preview.mp4")), patch.object(Path, "lstat") as stat:
            self.assertEqual(availability(path), "invalid")
            stat.assert_not_called()

    def test_rejects_hardlinked_files(self):
        path = Path("Video Craft/preview.mp4")
        info = SimpleNamespace(st_mode=S_IFREG, st_size=16, st_nlink=2)
        with patch.object(Path, "resolve", return_value=path), patch.object(Path, "lstat", return_value=info):
            self.assertEqual(availability(path), "invalid")

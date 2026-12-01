import unittest
from pathlib import Path
from stat import S_IFREG
from stat import S_IFREG
from tempfile import TemporaryDirectory
from types import SimpleNamespace
from unittest.mock import patch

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
                self.assertEqual(rows[-2]["state"], "not configured")
                check.assert_called_once()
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

    def test_rejects_hardlinked_files(self):
        path = Path("Video Craft/preview.mp4")
        info = SimpleNamespace(st_mode=S_IFREG, st_size=16, st_nlink=2)
        with patch.object(Path, "resolve", return_value=path), patch.object(Path, "lstat", return_value=info):
            self.assertEqual(availability(path), "invalid")

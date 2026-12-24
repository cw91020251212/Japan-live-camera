import hashlib
import json
import sys
import tempfile
import unittest
from pathlib import Path
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from mountain_photo_variants import build_variants, write_width_index


class MountainPhotoVariantsTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.source = self.root / "source"
        self.source.mkdir()
        self.metadata = self.root / "metadata.json"
        self.output = self.root / "output"
        Image.new("RGB", (900, 600), (75, 120, 98)).save(self.source / "m001-01.webp", "WEBP")
        self.record = {
            "src": "photos/mountains/research/m001-01.webp",
            "alt": "稜線與山頂",
            "caption": "稜線與山頂",
            "author": "攝影者",
            "originalTitle": "Ridge",
            "sourceUrl": "https://commons.wikimedia.org/wiki/File:Ridge.jpg",
            "license": "Public domain",
            "licenseUrl": "",
            "modification": "縮細並轉為 WebP",
        }
        self.metadata.write_text(json.dumps({"m001": {"photos": [self.record]}}), encoding="utf-8")

    def tearDown(self):
        self.temp.cleanup()

    def test_rebuild_is_byte_identical_and_manifest_keeps_source_licence(self):
        first = build_variants(self.source, self.metadata, self.output)
        first_manifest = (self.output / "manifest.json").read_bytes()
        first_files = {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in self.output.iterdir() if p.is_file() and p.name != "manifest.json"}
        second_dir = self.root / "output-second"
        second = build_variants(self.source, self.metadata, second_dir)
        second_manifest = (second_dir / "manifest.json").read_bytes()
        second_files = {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in second_dir.iterdir() if p.is_file() and p.name != "manifest.json"}

        self.assertEqual(first_manifest, second_manifest)
        self.assertEqual(first_files, second_files)
        self.assertEqual(first["photos"][0]["source"], self.record)
        self.assertEqual(first["photos"][0]["source"]["licenseUrl"], "")
        self.assertEqual({v["format"] for v in first["photos"][0]["variants"]}, {"avif", "webp", "jpeg"})
        self.assertEqual(first["totals"]["sourcePhotos"], 1)
        self.assertGreater(first["totals"]["variantBytes"], 0)

    def test_rejects_alpha_images(self):
        Image.new("RGBA", (20, 20), (1, 2, 3, 10)).save(self.source / "m001-01.webp", "WEBP")
        with self.assertRaisesRegex(ValueError, "RGB"):
            build_variants(self.source, self.metadata, self.output)

    def test_rejects_embedded_colour_profile(self):
        Image.new("RGB", (20, 20), (1, 2, 3)).save(self.source / "m001-01.webp", "WEBP", icc_profile=b"invalid-profile")
        with self.assertRaisesRegex(ValueError, "ICC"):
            build_variants(self.source, self.metadata, self.output)

    def test_rejects_embedded_exif(self):
        exif = Image.Exif()
        exif[270] = "private metadata"
        Image.new("RGB", (20, 20), (1, 2, 3)).save(self.source / "m001-01.webp", "WEBP", exif=exif)
        with self.assertRaisesRegex(ValueError, "EXIF"):
            build_variants(self.source, self.metadata, self.output)

    def test_width_index_uses_actual_available_widths(self):
        manifest = build_variants(self.source, self.metadata, self.output)
        index = self.root / "widths.json"
        write_width_index(manifest, index)
        self.assertEqual(json.loads(index.read_text(encoding="utf-8")), {"m001-01.webp": [480, 768, 900]})


if __name__ == "__main__":
    unittest.main()

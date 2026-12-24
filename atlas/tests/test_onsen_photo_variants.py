import hashlib
import json
import math
import sys
import tempfile
import unittest
from pathlib import Path
from PIL import Image, ImageChops, ImageStat

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from onsen_photo_variants import build_variants


class OnsenPhotoVariantsTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.sources = self.root / "photos"
        self.sources.mkdir()
        self.source = self.sources / "onsen-sample.webp"
        Image.effect_noise((640, 480), 64).convert("RGB").save(self.source, "WEBP", quality=96)
        self.metadata = self.root / "onsen-photos.json"
        self.record = {
            "prefecture_code": "10",
            "name_ja": "草津温泉",
            "src": "photos/onsen-sample.webp",
            "alt": "溫泉街實景",
            "caption": "溫泉街",
            "author": "攝影者",
            "source_url": "https://commons.wikimedia.org/wiki/File:Example.jpg",
            "license": "CC BY-SA 4.0",
            "license_url": "https://creativecommons.org/licenses/by-sa/4.0/",
        }
        self.metadata.write_text(json.dumps([self.record], ensure_ascii=False), encoding="utf-8")
        self.output = self.root / "photos" / "onsen-thumbnails"

    def tearDown(self):
        self.temp.cleanup()

    def test_builds_a_small_320px_thumbnail_without_changing_licensed_source(self):
        original_hash = hashlib.sha256(self.source.read_bytes()).hexdigest()
        manifest = build_variants(self.root, self.metadata, self.output)
        thumbnail = self.output / "onsen-sample-320.webp"
        self.assertTrue(thumbnail.is_file())
        with Image.open(thumbnail) as image:
            self.assertEqual(image.format, "WEBP")
            self.assertEqual(image.size, (320, 240))
            master = Image.open(self.source).convert("RGB").resize(image.size, Image.Resampling.LANCZOS)
            mse = sum(value * value for value in ImageStat.Stat(ImageChops.difference(master, image.convert("RGB"))).rms) / 3
            psnr = 99 if mse == 0 else 10 * math.log10(255 * 255 / mse)
            self.assertGreater(psnr, 30)
        self.assertLess(thumbnail.stat().st_size, self.source.stat().st_size)
        self.assertEqual(hashlib.sha256(self.source.read_bytes()).hexdigest(), original_hash)
        self.assertEqual(manifest["photos"][0]["source"], self.record)
        self.assertEqual(manifest["totals"]["sourcePhotos"], 1)
        self.assertEqual(manifest["totals"]["variantFiles"], 1)
        self.assertEqual(manifest["photos"][0]["thumbnail"]["bytes"], thumbnail.stat().st_size)


if __name__ == "__main__":
    unittest.main()

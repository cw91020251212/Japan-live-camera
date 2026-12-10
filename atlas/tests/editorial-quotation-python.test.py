#!/usr/bin/env python3
"""Run: python3 tests/editorial-quotation-python.test.py (synthetic rasters only)."""
import base64
import hashlib
import importlib.util
import io
import json
import subprocess
import unittest
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('quotation', ROOT / 'scripts/editorial-quotation.py')
q = importlib.util.module_from_spec(spec)
spec.loader.exec_module(q)
GUIDES = json.loads((ROOT / 'data/local-guides.json').read_text())


def raster(width, height):
    out = io.BytesIO()
    image = Image.new('RGB', (width, height), 'white')
    image.putpixel((0, 0), (255, 0, 0))
    image.putpixel((width - 1, height - 1), (0, 0, 255))
    image.save(out, 'PNG')
    raw = out.getvalue()
    return raw, {'originalSha256': hashlib.sha256(raw).hexdigest(), 'verifiedDimensions': {'width': width, 'height': height}}


def reviewed():
    raw, row = raster(640, 320)
    row.update(code='21', title=next(i['title'] for i in GUIDES['21']['items'] if i['category'] == 'mascot'),
               status='quotation', subjects=['ミナモ'], workTitle='ミナモ：synthetic test only', credit='測試圖，無版權素材',
               alt='ミナモ identity test only', caption='測試fixture', sourcePage='https://www.pref.gifu.lg.jp/page/9687.html',
               assetUrl='https://www.pref.gifu.lg.jp/test.png', rightsUrl='https://www.pref.gifu.lg.jp/terms.html',
               characterRightsUrl='https://www.pref.gifu.lg.jp/character.html', imageHost='www.pref.gifu.lg.jp',
               author={'status': 'not-stated', 'publisher': '測試發布者', 'owner': '測試權利人'},
               paragraphs=[{'text': ('Original synthetic criticism fixture; never publish as actual analysis. ' * 3).strip() + str(i),
                            'url': 'https://www.pref.gifu.lg.jp/source' + str(i), 'label': 'Fixture source'} for i in (1, 2)])
    rationale = {k: ('Specific fixture review statement, not permission or genuine artwork evidence. ' * 2).strip() for k in q.REVIEW_FIELDS}
    rationale.update(identityEvidence=('ミナモ exact identity, synthetic fixture review only. ' * 2).strip(),
                     publisherAcceptance={'JP': True, 'HK': True, 'reviewer': 'fixture publisher', 'date': '2026-12-10'},
                     analysisReviewed=True, visualReviewed=True, entireWork=True, visualSha256=row['originalSha256'])
    row['rationale'] = rationale
    return row


class QuotationTests(unittest.TestCase):
    def test_deterministic_whole_resize_and_no_upscale(self):
        for w, h, expected in [(640, 320, (320, 160)), (100, 70, (100, 70)), (200, 640, (100, 320))]:
            raw, row = raster(w, h)
            result = q.reduce_image(raw, row)
            self.assertEqual(result, q.reduce_image(raw, row))
            small = Image.open(io.BytesIO(base64.b64decode(result['dataUri'].split(',')[1])))
            self.assertEqual(small.size, expected)
            self.assertGreater(small.getpixel((0, 0))[0], small.getpixel((0, 0))[2])
            self.assertGreater(small.getpixel((small.width - 1, small.height - 1))[2], small.getpixel((small.width - 1, small.height - 1))[0])

    def test_hash_dimensions_and_animation_refused(self):
        raw, row = raster(640, 320)
        with self.assertRaises(ValueError): q.reduce_image(raw + b'changed', row)
        row['verifiedDimensions']['width'] = 319
        with self.assertRaises(ValueError): q.reduce_image(raw, row)
        out = io.BytesIO(); Image.new('RGB', (2, 2), 'red').save(out, 'GIF', save_all=True, append_images=[Image.new('RGB', (2, 2), 'blue')])
        animated = out.getvalue()
        with self.assertRaises(ValueError): q.reduce_image(animated, {'originalSha256': hashlib.sha256(animated).hexdigest(), 'verifiedDimensions': {'width': 2, 'height': 2}})

    def test_case_acceptance_and_real_canonical_identity_gates(self):
        row = reviewed(); q.validate(row, GUIDES, imported=True)
        for alter in [lambda r: r.update(status='local'), lambda r: r.update(subjects=['ふれあちゃん']),
                      lambda r: r['rationale']['publisherAcceptance'].update(HK=False),
                      lambda r: r['rationale'].update(visualSha256='b' * 64),
                      lambda r: r['rationale'].update(analysisReviewed=False),
                      lambda r: r['paragraphs'][1].update(url=r['paragraphs'][0]['url']),
                      lambda r: r.update(title='ミナモ：unbound editorial title')]:
            candidate = reviewed(); alter(candidate)
            with self.assertRaises(ValueError): q.validate(candidate, GUIDES, imported=True)

    def test_offline_manifest_needs_no_download_and_importer_is_explicit(self):
        previous_download = q.download
        q.download = lambda row: self.fail('Offline hydration must not request originals')
        try:
            self.assertEqual(len(q.hydrate(ROOT)), 15)
        finally:
            q.download = previous_download
        before = (ROOT / 'data/editorial-quotations.json').read_bytes()
        importer = Path('/tmp/atlas-mascots-fix/editorial/import.py')
        if importer.exists():
            result = subprocess.run(['python3', str(importer)], capture_output=True)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn(b'--codes', result.stderr)
        self.assertEqual((ROOT / 'data/editorial-quotations.json').read_bytes(), before)
        self.assertEqual(len(GUIDES), 47)

if __name__ == '__main__':
    unittest.main()

#!/usr/bin/env python3
import importlib.util
import json
from pathlib import Path
import unittest

SCRIPT = Path(__file__).with_name('generate-camera-basemap.py')
_spec = importlib.util.spec_from_file_location('camera_basemap', SCRIPT)
_camera_basemap = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_camera_basemap)


def geojson(latitude=35.0, *, code='01', extra_point=False):
    ring = [[139.0, latitude], [139.1, 35.0], [139.0, 35.1], [139.0, latitude]]
    if extra_point:
        ring.insert(1, [139.05, 35.02])
    return json.dumps({
        'type': 'FeatureCollection',
        'features': [{
            'type': 'Feature', 'properties': {'code': code},
            'geometry': {'type': 'Polygon', 'coordinates': [ring]},
        }],
    }, separators=(',', ':'))


class GeneratedGeoJSONComparisonTests(unittest.TestCase):
    def test_accepts_only_sub_meter_last_digit_drift(self):
        drift = _camera_basemap.compare_generated_geojson(geojson(), geojson(35.000001))
        self.assertAlmostEqual(drift, 0.000001)

    def test_rejects_coordinate_drift_above_limit(self):
        with self.assertRaisesRegex(ValueError, 'coordinates'):
            _camera_basemap.compare_generated_geojson(geojson(), geojson(35.000002))

    def test_rejects_changed_feature_properties(self):
        with self.assertRaisesRegex(ValueError, 'properties'):
            _camera_basemap.compare_generated_geojson(geojson(), geojson(code='02'))

    def test_rejects_changed_coordinate_structure(self):
        with self.assertRaisesRegex(ValueError, 'coordinates'):
            _camera_basemap.compare_generated_geojson(geojson(), geojson(extra_point=True))

    def test_accepts_identical_generated_bytes(self):
        text = geojson()
        self.assertEqual(_camera_basemap.compare_generated_geojson(text, text), 0)


if __name__ == '__main__':
    unittest.main()

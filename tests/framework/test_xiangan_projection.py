"""Check the OSM inspector against the survey frame without external data."""
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from refs.terrain.campus_sites import Survey
from refs.terrain.xiangan_projection import local


INSPECTOR = Path(__file__).resolve().parents[2] / "refs/terrain/osm-inspect.py"


class XianganProjectionTest(unittest.TestCase):
    def test_east_gate_and_old_inspector_origin(self):
        self.assertEqual(local(24.6105523, 118.31505555), (0, 0))
        self.assertEqual(local(24.610522, 118.315232), (-3.4, 17.9))

    def test_inspector_and_survey_agree_on_nodes_and_way(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "xiangan.osm"
            path.write_text("""<osm>
                <node id="1" lat="24.6105523" lon="118.31505555"/>
                <node id="2" lat="24.6106523" lon="118.31495555"/>
                <way id="3"><nd ref="1"/><nd ref="2"/>
                    <tag k="highway" v="service"/>
                </way>
            </osm>""", encoding="utf-8")
            points = Survey("xiangan", path.parent).feature(3)["points"]
            self.assertEqual(points, [[0, 0], [11.1, -10.1]])
            output = subprocess.check_output(
                [sys.executable, str(INSPECTOR), str(path)], cwd=tmp, text=True
            )
            self.assertIn("1 None None [0.0 0.0]", output)
            self.assertIn("2 None None [11.1 -10.1]", output)
            self.assertIn(f"[0.0 -10.1] [11.1 0.0] 2 {points}", output)

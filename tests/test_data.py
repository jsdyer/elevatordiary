import json, sys, unittest
from pathlib import Path

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "scripts"))
import refresh


class Data(unittest.TestCase):
    def test_export(self):
        with self.assertRaises(ValueError):
            refresh.parse(b"changed,columns")
        d = json.loads((root / "web/data/outages.json").read_text())
        self.assertEqual(len(d["rows"]), d["count"])
        self.assertTrue(all(len(r) == len(d["fields"]) for r in d["rows"]))

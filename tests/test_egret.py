"""Run with: python3 -m unittest discover -s tests -p test_egret.py"""
import json
import unittest

from PIL import Image

from art.source.npc_egret import LOOP, MOTION, PACK, POSES, PREVIEW, ROOT, SIZE, frame


class EgretTest(unittest.TestCase):
    def test_manifest(self):
        sets = json.loads((ROOT / "art/manifest.json").read_text(encoding="utf8"))["materialSets"]
        entry, = [item for item in sets if item["id"] == "npc-egret"]
        self.assertEqual(entry["visibility"], "public")
        self.assertEqual(ROOT / entry["outputDir"], PACK)
        self.assertTrue((ROOT / entry["sourceScript"]).is_file())
        self.assertCountEqual(entry["outputs"], [f"{name}.webp" for name in (*POSES, *MOTION)])
        self.assertCountEqual(entry["outputs"], [p.name for p in PACK.glob("*.webp")])

    def test_lossless_poses_and_contact(self):
        feet = set()
        poses = set()
        for name in POSES:
            with self.subTest(name=name), Image.open(PACK / f"{name}.webp") as im:
                self.assertEqual((im.format, im.mode, im.size), ("WEBP", "RGBA", (112, 96)))
                self.assertEqual(im.tobytes(), frame(name).tobytes())
                self.assertEqual(set(im.getchannel("A").tobytes()), {0, 255})
                self.assertEqual(im.getbbox()[3], 93)
                feet.add(im.crop((29, 66, 64, 96)).tobytes())
                poses.add(im.tobytes())
        self.assertEqual(len(feet), 1)
        self.assertEqual(len(poses), len(POSES))

    def test_previews(self):
        sheet, animation = PREVIEW / "poses.png", PREVIEW / "loop.webp"
        for path in (sheet, animation):
            self.assertLess(path.stat().st_size, 400_000)
        with Image.open(sheet) as im:
            self.assertNotIn("File", im.info)
            for i, name in enumerate(POSES):
                x, y = (i % 3) * 336, (i // 3) * 288
                tile = im.crop((x, y, x+336, y+288))
                self.assertEqual(tile.resize(SIZE, Image.Resampling.NEAREST).tobytes(),
                                 frame(name).tobytes())
        with Image.open(animation) as im:
            self.assertEqual(im.n_frames, len(LOOP))
            self.assertEqual(im.info["loop"], 0)
            for i, (name, ms) in enumerate(LOOP):
                im.seek(i)
                wanted = frame(name).resize((448, 384), Image.Resampling.NEAREST)
                self.assertEqual(im.tobytes(), wanted.tobytes())
                self.assertEqual(im.info["duration"], ms)

    def test_cel_companion(self):
        from art.source import npc_egret_cel as cel

        sets = json.loads((ROOT / "art/manifest.json").read_text(encoding="utf8"))["materialSets"]
        entry, = [item for item in sets if item["id"] == "npc-egret-cel"]
        self.assertEqual(entry["visibility"], "public")
        self.assertEqual(ROOT / entry["outputDir"], cel.PACK)
        self.assertTrue((ROOT / entry["sourceScript"]).is_file())
        self.assertCountEqual(entry["outputs"], [f"{name}.webp" for name in (*POSES, *MOTION)])
        feet, poses = set(), {}
        for i, name in enumerate(POSES):
            with self.subTest(name=name), Image.open(cel.PACK / f"{name}.webp") as im:
                self.assertEqual((im.mode, im.size), ("RGBA", (448, 384)))
                self.assertEqual(im.tobytes(), cel.frame(name).tobytes())
                self.assertEqual(im.getbbox()[3], 372)
                feet.add(im.crop((116, 264, 256, 384)).tobytes())
                poses[name] = im.tobytes()
        self.assertEqual(len(feet), 1)
        self.assertEqual(len(set(poses.values())), len(POSES))
        with Image.open(PREVIEW / "cel-poses.png") as sheet:
            self.assertNotIn("File", sheet.info)
            for i, name in enumerate(POSES):
                x, y = i%3*448, i//3*384
                self.assertEqual(sheet.crop((x, y, x+448, y+384)).tobytes(), poses[name])
        with Image.open(PREVIEW / "cel-loop.webp") as im:
            self.assertEqual(im.n_frames, len(LOOP))
            for i, (name, ms) in enumerate(LOOP):
                im.seek(i)
                self.assertEqual(im.tobytes(), poses[name])
                self.assertEqual(im.info["duration"], ms)

    def test_motion_frames(self):
        from art.source import npc_egret_cel as cel
        from art.source.npc_egret import WINGS

        for pack, render, scale in [(PACK, frame, 1), (cel.PACK, cel.frame, 4)]:
            frames = set()
            for name in MOTION:
                with self.subTest(pack=pack.name, pose=name), Image.open(pack / f"{name}.webp") as im:
                    self.assertEqual(im.size, (112*scale, 96*scale))
                    self.assertEqual(im.tobytes(), render(name).tobytes())
                    frames.add(im.tobytes())
                    l, t, r, b = im.getbbox()
                    self.assertTrue(0 < l < r < im.width and 0 < t < b < im.height)
                    if name not in WINGS:
                        self.assertTrue(60*scale < b < 68*scale)
                    elif name == "up":
                        self.assertLess(t, 5*scale)
                    elif name == "down":
                        self.assertGreater(b, 80*scale)
            self.assertEqual(len(frames), len(MOTION))

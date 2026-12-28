"""Unit tests for framework tools (stdlib only, no Blender or network required)."""
from __future__ import annotations

import hashlib
import json
import struct
import subprocess
import sys
import tempfile
import unittest
import zlib
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools"))

import budget  # noqa: E402
import check  # noqa: E402
import collab  # noqa: E402


def _make_glb(doc: dict, bin_chunk: bytes = b"") -> bytes:
    raw = json.dumps(doc).encode("utf-8")
    pad = (4 - len(raw) % 4) % 4
    raw += b" " * pad
    chunks = struct.pack("<II", len(raw), 0x4E4F534A) + raw
    if bin_chunk:
        bpad = (4 - len(bin_chunk) % 4) % 4
        bdata = bin_chunk + b"\x00" * bpad
        chunks += struct.pack("<II", len(bdata), 0x004E4942) + bdata
    total = 12 + len(chunks)
    return struct.pack("<4sII", b"glTF", 2, total) + chunks


def _png_chunk(ctype: bytes, data: bytes) -> bytes:
    crc = zlib.crc32(ctype + data) & 0xFFFFFFFF
    return struct.pack(">I4s", len(data), ctype) + data + struct.pack(">I", crc)


def _make_png(width: int = 2, height: int = 2) -> bytes:
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    raw = b"".join(b"\x00" + b"\x80\x80\x80" * width for _ in range(height))
    return b"\x89PNG\r\n\x1a\n" + _png_chunk(b"IHDR", ihdr) + _png_chunk(b"IDAT", zlib.compress(raw)) + _png_chunk(b"IEND", b"")


class BudgetTests(unittest.TestCase):
    def test_risk_healthy(self):
        info = {"free": 40 * budget.GIB, "available": 8 * budget.GIB, "pressure": 1, "ram": 16 * budget.GIB, "gpu_in_use": 1 * budget.GIB}
        probs, heads = budget.risk(info, 1500, 500, 500)
        self.assertEqual(probs, [])
        self.assertEqual(heads, [])

    def test_risk_blocks_low_disk_and_pressure(self):
        info = {"free": 4 * budget.GIB, "available": 1000 * budget.MIB, "pressure": 4, "ram": 16 * budget.GIB, "gpu_in_use": 0}
        probs, _ = budget.risk(info, 500, 600, 100)
        self.assertGreaterEqual(len(probs), 4)

    def test_risk_warns_pressure_level_2(self):
        info = {"free": 30 * budget.GIB, "available": 6 * budget.GIB, "pressure": 2, "ram": 16 * budget.GIB, "gpu_in_use": 2 * budget.GIB}
        probs, heads = budget.risk(info, 1000, 500, 200)
        self.assertEqual(probs, [])
        self.assertEqual(len(heads), 1)


class SlotTests(unittest.TestCase):
    def test_slot_runs_and_enforces_budget(self):
        slot = ROOT / "tools" / "slot"
        ok = subprocess.run([sys.executable, str(slot), "--budget", "64,0,8", sys.executable, "-c", "print('ok')"], capture_output=True, text=True)
        self.assertEqual(ok.returncode, 0, ok.stderr)
        self.assertIn("ok", ok.stdout)

        bad = subprocess.run([sys.executable, str(slot), "--budget", "9999999,0,8", sys.executable, "-c", "print('no')"], capture_output=True, text=True)
        self.assertNotEqual(bad.returncode, 0)


class CheckTests(unittest.TestCase):
    def test_blender_audit_runs_public_assets_through_python_slot(self):
        with tempfile.TemporaryDirectory(prefix="audit test ") as td:
            root = Path(td)
            public = root / "public scene.blend"
            public.touch()
            (root / "private.blend").touch()
            manifest = {"assets": [
                {"visibility": "public", "blend": public.name},
                {"visibility": "local-only", "blend": "private.blend"},
            ]}
            with patch("check.subprocess.run") as run:
                run.return_value.returncode = 0
                self.assertEqual(check.run_blender_audit(manifest, root, root / "reports"), [])
                cmd = run.call_args.args[0]
                self.assertEqual(cmd[:3], [sys.executable, str(root / "tools" / "slot"), "blender"])
                self.assertEqual(cmd[cmd.index("--") + 1:], [str(root / "reports"), str(public)])

    def test_mobile_hud_prompt_has_room_to_wrap_between_words(self):
        html = (ROOT / "index.html").read_text(encoding="utf-8")
        mobile_start = html.index("@media (max-width: 700px)")
        mobile_css = html[mobile_start : html.index("</style>", mobile_start)]

        self.assertIn("left: 12px;", mobile_css)
        self.assertIn("right: 12px;", mobile_css)
        self.assertIn("width: auto;", mobile_css)
        self.assertIn("max-width: none;", mobile_css)
        self.assertIn("word-break: keep-all;", mobile_css)

    def test_glb_valid_and_nan_detection(self):
        with tempfile.TemporaryDirectory() as td:
            good = Path(td) / "good.glb"
            doc = {
                "asset": {"version": "2.0"},
                "buffers": [{"byteLength": 36}],
                "accessors": [{"count": 3, "min": [0.0, 0.0, 0.0], "max": [1.0, 1.0, 1.0]}],
                "meshes": [{"primitives": [{"attributes": {"POSITION": 0}, "mode": 4}]}],
                "nodes": [{"mesh": 0, "translation": [0, 0, 0]}],
            }
            good.write_bytes(_make_glb(doc))
            rep = check.inspect_glb(good)
            self.assertEqual(rep["errors"], [])
            self.assertEqual(rep["triangles"], 1)

            bad = Path(td) / "bad.glb"
            bad_doc = json.loads(json.dumps(doc))
            bad_doc["nodes"][0]["translation"] = [0, 1e999, 0]
            # Write raw JSON token NaN by patching string
            raw = json.dumps(bad_doc).replace("Infinity", "NaN").encode("utf-8")
            pad = (4 - len(raw) % 4) % 4
            raw += b" " * pad
            chunk = struct.pack("<II", len(raw), 0x4E4F534A) + raw
            bad.write_bytes(struct.pack("<4sII", b"glTF", 2, 12 + len(chunk)) + chunk)
            rep_bad = check.inspect_glb(bad)
            self.assertTrue(rep_bad["errors"])

    def test_forbidden_paths_and_privacy_scan(self):
        self.assertTrue(check.is_forbidden_path("art/NaiLong.blend"))
        self.assertTrue(check.is_forbidden_path("public/Jingxian.glb"))
        self.assertTrue(check.is_forbidden_path("tests/transport/.cache/deps/three.js"))
        self.assertTrue(check.is_forbidden_path("refs/front.png"))
        self.assertTrue(check.is_forbidden_path("refs/cast/mpfb.zip"))
        self.assertFalse(check.is_forbidden_path("refs/cast/LICENSE.ASSETS.md"))
        self.assertFalse(check.is_forbidden_path("refs/来源.md"))
        self.assertFalse(check.is_forbidden_path("public/Gate.glb"))

        sample_home = "/" + "Users" + "/alice/project/foo.py"
        sample_tok = "ghp_" + "A" * 24
        issues = check.scan_text_for_leaks(f'p = "{sample_home}"\nt = "{sample_tok}"\n', "sample.py")
        self.assertEqual(len(issues), 2)

    def test_dependency_links_are_ignored_and_blocked_in_index(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            def git(*args):
                return subprocess.run(["git", *args], cwd=root, capture_output=True, check=True)
            git("init", "-q")
            (root / ".gitignore").write_bytes((ROOT / ".gitignore").read_bytes())
            for name in ("node_modules", "app/node_modules"):
                link = root / name
                link.parent.mkdir(exist_ok=True)
                try:
                    link.symlink_to("missing-deps", target_is_directory=True)
                except OSError:
                    link.write_text("missing-deps", encoding="utf-8")
                git("check-ignore", "-q", name)
                git("add", "-f", name)
            errors, _ = check.scan_staged(root)
            self.assertEqual(errors, [
                "forbidden path in git candidate set: app/node_modules",
                "forbidden path in git candidate set: node_modules",
            ])
            self.assertTrue(check.is_forbidden_path("app/node_modules/pkg/index.js"))
            self.assertFalse(check.is_forbidden_path("docs/node_modules.md"))

    def test_home_path_scan_covers_common_forms(self):
        unix, windows = "/" + "Users/{}/xmu/", "C:\\" + "Users\\{}\\xmu\\"
        for line in (
            f"see `{unix.format('alice')}`",
            f"file://{unix.format('alice')}a.png",
            unix.format("张三"),
            windows.format("张三"),
            windows.format("Alice Smith"),
        ):
            self.assertEqual(len(check.scan_text_for_leaks(line, "a.md")), 1, line)
        for line in ("https://example.com/home/news/", unix.format("<name>"), windows.format("%USERNAME%")):
            self.assertEqual(check.scan_text_for_leaks(line, "a.md"), [], line)

    def test_candidate_scan_covers_dotfiles(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            workflow = root / ".github" / "workflows" / "ci.yml"
            workflow.parent.mkdir(parents=True)
            workflow.write_text("token: ghp_" + "A" * 24 + "\n", encoding="utf-8")
            blocked = [".env", ".env.local", "web/.env", ".work/job.log", ".cache/deps/three.js"]
            errors, _ = check.scan_candidate_paths([*blocked, "./.env", ".github/workflows/ci.yml"], root)
            self.assertEqual(errors, [
                *(f"forbidden path in git candidate set: {rel}" for rel in [*blocked, ".env"]),
                ".github/workflows/ci.yml:1: possible secret/token detected",
            ])

    def test_staged_scan_reads_the_index(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            subprocess.run(["git", "init", "-q"], cwd=root, check=True)
            self.assertEqual(check.scan_staged(root), ([], []))
            note = root / "docs" / "记录.md"
            note.parent.mkdir()
            note.write_text("ghp_" + "A" * 24 + "\n", encoding="utf-8")
            subprocess.run(["git", "add", "docs"], cwd=root, check=True, capture_output=True)
            note.write_text("cleaned up but not staged again\n", encoding="utf-8")
            errors, _ = check.scan_staged(root)
            self.assertEqual(errors, ["docs/记录.md:1: possible secret/token detected"])

    def test_compare_metric_warns_above_ratio(self):
        warns = []
        check.compare_metric("gate", 125, 100, 0.2, warns)
        self.assertEqual(len(warns), 1)
        check.compare_metric("gate", 115, 100, 0.2, warns)
        self.assertEqual(len(warns), 1)


class CollabTests(unittest.TestCase):
    def test_blender_file_stamp_rejected_only_for_submission(self):
        with tempfile.TemporaryDirectory() as td:
            sub = Path(td)
            meta = {
                "schemaVersion": 1, "taskId": "pilot-calibrate", "toolVersions": {},
                "platform": "win32-x64", "outputs": [{"path": "1.png"}],
            }
            (sub / "result.json").write_text(json.dumps(meta), encoding="utf-8")
            png = _make_png()
            source = b"private/scene.blend"
            for kind, data in [
                (b"tEXt", b"File\0" + source),
                (b"zTXt", b"File\0\0" + zlib.compress(source)),
                (b"iTXt", b"File\0\0\0\0\0" + source),
            ]:
                with self.subTest(kind=kind):
                    (sub / "1.png").write_bytes(png[:33] + _png_chunk(kind, data) + png[33:])
                    self.assertTrue(collab.check_frames(sub)["ok"])
                    errors = collab.verify_submission(sub)["errors"]
                    self.assertTrue(any("File stamp" in e for e in errors))
                    self.assertNotIn(source.decode(), str(errors))

    def test_frame_checker_valid_corrupt_and_stale(self):
        with tempfile.TemporaryDirectory() as td:
            d = Path(td)
            (d / "001.png").write_bytes(_make_png())
            (d / "002.png").write_bytes(_make_png())
            res = collab.check_frames(d, expected_count=2)
            self.assertTrue(res["ok"])
            self.assertEqual(res["valid"], 2)

            state = d / "state.json"
            state.write_text(json.dumps({"001.png": "h1", "002.png": "old"}), encoding="utf-8")
            stale = collab.check_frames(d, expected_count=2, dep_hash="h1", state_path=state)
            self.assertFalse(stale["ok"])
            self.assertEqual(stale["stale"], ["002.png"])

            (d / "003.png").write_bytes(_make_png()[:-10])
            corrupt = collab.check_frames(d, expected_count=4)
            self.assertFalse(corrupt["ok"])
            self.assertIn("003.png", corrupt["corrupt"])
            self.assertTrue(any("missing frames" in e for e in corrupt["errors"]))

    def test_verify_submission_accepts_clean_and_rejects_bad(self):
        with tempfile.TemporaryDirectory() as td:
            sub = Path(td) / "glb-check" / "linux-node22"
            sub.mkdir(parents=True)
            out_file = sub / "check.json"
            out_file.write_text(json.dumps({"ok": True}), encoding="utf-8")
            digest = hashlib.sha256(out_file.read_bytes()).hexdigest()
            result = {
                "schemaVersion": 1,
                "taskId": "glb-check",
                "toolVersions": {"node": "22", "python": "3.12"},
                "platform": "linux-x86_64",
                "outputs": [{"path": "check.json", "sha256": digest}],
                "notes": "clean run",
            }
            (sub / "result.json").write_text(json.dumps(result), encoding="utf-8")
            ok = collab.verify_submission(sub)
            self.assertTrue(ok["ok"], ok["errors"])

            # Inject disallowed script and identity field
            (sub / "extra.sh").write_text("echo hi\n", encoding="utf-8")
            result["email"] = "nope@example.com"
            (sub / "result.json").write_text(json.dumps(result), encoding="utf-8")
            bad = collab.verify_submission(sub)
            self.assertFalse(bad["ok"])
            self.assertTrue(any("identity field" in e for e in bad["errors"]))
            self.assertTrue(any("disallowed file type" in e for e in bad["errors"]))

    def test_verify_checks_identity_fields_in_reports_and_extra_json(self):
        with tempfile.TemporaryDirectory() as td:
            sub = Path(td)
            meta = {"schemaVersion": 1, "taskId": "glb-check", "toolVersions": {},
                    "platform": "linux-x86_64", "outputs": [{"path": "check.json"}]}
            (sub / "result.json").write_text(json.dumps(meta), encoding="utf-8")
            report = sub / "check.json"
            report.write_text(json.dumps({"devices": [{"HostName": "private-device"}]}), encoding="utf-8")
            extra = sub / "logs" / "extra.JSON"
            extra.parent.mkdir()
            extra.write_text(json.dumps([{"username": "private-account"}]), encoding="utf-8")

            result = collab.verify_submission(sub)
            self.assertFalse(result["ok"])
            self.assertTrue(any("check.json" in e and "HostName" in e for e in result["errors"]))
            self.assertTrue(any("logs/extra.JSON" in e and "username" in e for e in result["errors"]))
            self.assertNotIn("private-", json.dumps(result))

            report.write_text(json.dumps({"devices": [{"model": "GPU"}]}), encoding="utf-8")
            extra.write_text("{}", encoding="utf-8")
            clean = collab.verify_submission(sub)
            self.assertTrue(clean["ok"], clean["errors"])
            self.assertEqual(clean["warnings"], ["undeclared extra file in submission: logs/extra.JSON"])

            report.write_text("{", encoding="utf-8")
            invalid = collab.verify_submission(sub)
            self.assertEqual(len(invalid["errors"]), 1)
            self.assertIn("check.json: invalid JSON", invalid["errors"][0])

    def test_verify_scans_large_json_reports_for_personal_paths(self):
        with tempfile.TemporaryDirectory() as td:
            sub = Path(td)
            meta = {"schemaVersion": 1, "taskId": "glb-check", "toolVersions": {},
                    "platform": "linux-x86_64", "outputs": [{"path": "check.json"}]}
            (sub / "result.json").write_text(json.dumps(meta), encoding="utf-8")
            report = {"notes": "x" * (2 * 1024 * 1024), "source": "/" + "home/" + "example/render"}
            (sub / "check.json").write_text(json.dumps(report), encoding="utf-8")
            result = collab.verify_submission(sub)
            self.assertFalse(result["ok"])
            self.assertTrue(any("check.json" in e and "home directory" in e for e in result["errors"]))
            self.assertNotIn(report["source"], json.dumps(result))

    def test_verify_submission_requires_every_expected_output(self):
        with tempfile.TemporaryDirectory() as td:
            catalog = Path(td) / "catalog.json"
            catalog.write_text(json.dumps({"tasks": [{"id": "demo", "expectedOutputs": ["1.json", "1.png"]}]}), encoding="utf-8")
            sub = Path(td) / "sub"
            sub.mkdir()
            (sub / "1.json").write_text("{}", encoding="utf-8")
            (sub / "1.png").write_bytes(_make_png())

            def verify(*names: str) -> dict:
                meta = {"schemaVersion": 1, "taskId": "demo", "toolVersions": {}, "platform": "linux-x86_64", "outputs": [{"path": n} for n in names]}
                (sub / "result.json").write_text(json.dumps(meta), encoding="utf-8")
                return collab.verify_submission(sub, catalog)

            missing = "expected output not declared in result.json: "
            self.assertEqual(verify()["errors"], [missing + "1.json", missing + "1.png"])
            # Present on disk but left out of outputs: its content was never checked.
            self.assertEqual(verify("1.json")["errors"], [missing + "1.png"])
            self.assertTrue(verify("1.json", "1.png")["ok"])

            (sub / "1.png").unlink()
            self.assertEqual(verify("1.json", "1.png")["errors"], ["declared output missing: 1.png"])


if __name__ == "__main__":
    unittest.main()

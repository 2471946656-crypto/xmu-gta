#!/usr/bin/env python3
"""Automated project checks: manifest integrity, GLB sanity/NaN, privacy gate, baseline diff, and dist hygiene."""
from __future__ import annotations

import argparse
import fnmatch
import json
import math
import os
import re
import struct
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
MANIFEST_PATH = ROOT / "art" / "manifest.json"
BASELINE_PATH = ROOT / "docs" / "baseline" / "assets.json"
CHECK_DIR = ROOT / ".work" / "check"

# Build pattern pieces dynamically so this script does not trigger its own scanner.
_HOME_PAT = re.compile(
    r"(?:^|[\s\"'`(=:/])(?:/" + r"(?:Users|home)/[\w.-]+/|[A-Za-z]:\\\\?" + r"Users\\\\?[\w. -]+\\\\?)"
)
_SECRET_PATS = [
    re.compile(r"\b" + "ghp_" + r"[A-Za-z0-9]{20,}\b"),
    re.compile(r"\b" + "github_pat_" + r"[A-Za-z0-9_]{20,}\b"),
    re.compile(r"\b" + "AKIA" + r"[0-9A-Z]{16}\b"),
    re.compile(r"-----BEGIN " + r"(?:RSA |EC |OPENSSH |)PRIVATE KEY-----"),
]
_FORBIDDEN_PATH_GLOBS = [
    "**/[Nn]ai[Ll]ong*",
    "public/Jingxian.glb",
    "refs/terrain/plan.png",
    "对照.html",
    "操作说明.txt",
    "**/.env",
    "**/.env.*",
    "*.pem",
    "*.key",
    "*.crt",
    "**/.cache/**",
    "tests/**/*.webm",
    "tests/**/*.mp4",
    "tests/**/*.log",
    "tests/**/*.png",
    "tests/**/*.jpg",
    "tests/**/*.glb",
    "tests/**/*.blend",
    "tests/**/*.json",
    "art/exports/**",
    "art/library/*.hdr",
    "art/library/*.jpg",
    "art/library/*.json",
    ".work/**",
    "tmp/**",
]
_ALLOWED_REFS_GLOBS = [
    "refs/*.md",
    "refs/terrain/*.py",
    "refs/terrain/*.md",
    "refs/terrain/*.png",
    "refs/terrain/*.txt",
    "refs/cast/README.md",
    "refs/cast/LICENSE.md",
    "refs/cast/LICENSE.ASSETS.md",
]
_DIST_FORBIDDEN = [
    "对照.html",
    "操作说明.txt",
    "tests/",
]
_TEXT_EXTS = {
    ".py", ".ts", ".tsx", ".js", ".mjs", ".cjs", ".json", ".md", ".txt",
    ".yml", ".yaml", ".sh", ".zsh", ".command", ".html", ".css", ".toml",
    ".gitattributes", ".gitignore",
}
_LARGE_BINARY_WARN = 15 * 1024 * 1024


def load_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def _match_glob(rel: str, pattern: str) -> bool:
    rel = rel.replace("\\", "/")
    if fnmatch.fnmatch(rel, pattern):
        return True
    if pattern.startswith("**/") and fnmatch.fnmatch(rel, pattern[3:]):
        return True
    if pattern.endswith("/**") and (rel == pattern[:-3] or rel.startswith(pattern[:-2])):
        return True
    if "/**/" in pattern:
        left, right = pattern.split("/**/", 1)
        if rel.startswith(left + "/") and fnmatch.fnmatch(rel[len(left) + 1:], right):
            return True
    return False


def is_forbidden_path(rel: str) -> bool:
    rel = rel.replace("\\", "/")
    # Check the index name first. A linked dependency tree may be dangling
    # on another machine, so is_file() and directory-only ignores miss it.
    if "node_modules" in rel.split("/"):
        return True
    if rel.startswith("refs/"):
        if any(_match_glob(rel, pat) for pat in _ALLOWED_REFS_GLOBS):
            return _match_glob(rel, "refs/terrain/plan.png")
        return True
    return any(_match_glob(rel, pat) for pat in _FORBIDDEN_PATH_GLOBS)


def is_text_file(path: Path) -> bool:
    return path.suffix.lower() in _TEXT_EXTS or path.name in {".gitignore", ".gitattributes", "slot", "pack"}


def scan_text_for_leaks(text: str, rel: str) -> list[str]:
    issues: list[str] = []
    for lineno, line in enumerate(text.splitlines(), 1):
        if _HOME_PAT.search(line):
            issues.append(f"{rel}:{lineno}: personal home directory path detected")
        for pat in _SECRET_PATS:
            if pat.search(line):
                issues.append(f"{rel}:{lineno}: possible secret/token detected")
    return issues


def scan_candidate_paths(paths: list[str], root: Path = ROOT) -> tuple[list[str], list[str]]:
    errors: list[str] = []
    warnings: list[str] = []
    for raw in paths:
        rel = raw.replace("\\", "/").removeprefix("./")
        if not rel:
            continue
        if is_forbidden_path(rel):
            errors.append(f"forbidden path in git candidate set: {rel}")
            continue
        full = root / rel
        if not full.is_file():
            continue
        size = full.stat().st_size
        if size > _LARGE_BINARY_WARN and not is_text_file(full):
            warnings.append(f"large binary ({size / (1024 * 1024):.1f} MiB) without LFS policy: {rel}")
        if is_text_file(full) and size <= 2 * 1024 * 1024:
            try:
                text = full.read_text(encoding="utf-8")
            except UnicodeDecodeError:
                continue
            errors.extend(scan_text_for_leaks(text, rel))
    return errors, warnings


def scan_staged(root: Path = ROOT) -> tuple[list[str], list[str]]:
    paths = git_candidate_files(root, staged_only=True)
    with tempfile.TemporaryDirectory() as td:
        # Scan what will be committed. The working copy may already differ from it.
        subprocess.run(
            ["git", "checkout-index", "-z", "--stdin", f"--prefix={Path(td).as_posix()}/"],
            cwd=root,
            input="\0".join(paths).encode("utf-8"),
            check=True,
        )
        return scan_candidate_paths(paths, Path(td))


def git_candidate_files(root: Path = ROOT, staged_only: bool = False) -> list[str]:
    if not (root / ".git").exists():
        return []
    if staged_only:
        cmd = ["git", "diff", "--cached", "--name-only", "-z", "--diff-filter=ACMR"]
    else:
        has_head = subprocess.run(
            ["git", "rev-parse", "--verify", "HEAD"],
            cwd=root,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        ).returncode == 0
        if has_head:
            cmd = ["git", "ls-files", "-z"]
        else:
            cmd = ["git", "ls-files", "--cached", "--others", "--exclude-standard", "-z"]
    res = subprocess.run(cmd, cwd=root, capture_output=True, check=False)
    if res.returncode != 0:
        return []
    return [item for item in res.stdout.decode("utf-8", errors="replace").split("\0") if item]


def _check_finite(values: Any, label: str, errors: list[str]) -> None:
    if isinstance(values, (list, tuple)):
        for i, v in enumerate(values):
            if isinstance(v, bool):
                continue
            if isinstance(v, (int, float)):
                if not math.isfinite(v):
                    errors.append(f"non-finite value at {label}[{i}]")
            elif isinstance(v, (list, tuple)):
                _check_finite(v, f"{label}[{i}]", errors)


def inspect_glb(path: Path) -> dict[str, Any]:
    """Validate GLB container, JSON chunk, finite bounds/transforms, and gather counts."""
    data = path.read_bytes()
    errors: list[str] = []
    warnings: list[str] = []
    if len(data) < 20:
        return {"path": str(path.name), "bytes": len(data), "errors": ["GLB too short (<20 bytes)"], "warnings": []}
    magic, version, total_len = struct.unpack_from("<4sII", data, 0)
    if magic != b"glTF":
        return {"path": str(path.name), "bytes": len(data), "errors": [f"invalid GLB magic: {magic!r}"], "warnings": []}
    if version != 2:
        errors.append(f"unsupported glTF version: {version}")
    if total_len != len(data):
        errors.append(f"declared GLB length {total_len} != actual file length {len(data)}")
    chunk_len, chunk_type = struct.unpack_from("<II", data, 12)
    if chunk_type != 0x4E4F534A:
        return {"path": str(path.name), "bytes": len(data), "errors": ["first GLB chunk is not JSON"], "warnings": []}
    if 20 + chunk_len > len(data):
        return {"path": str(path.name), "bytes": len(data), "errors": ["truncated JSON chunk"], "warnings": []}
    try:
        raw_json = data[20:20 + chunk_len].decode("utf-8")
        doc = json.loads(
            raw_json,
            parse_constant=lambda c: (_ for _ in ()).throw(ValueError(f"non-finite JSON constant: {c}")),
        )
    except Exception as exc:
        return {"path": str(path.name), "bytes": len(data), "errors": [f"invalid JSON chunk: {exc}"], "warnings": []}

    accessors = doc.get("accessors", [])
    for idx, acc in enumerate(accessors):
        if "min" in acc:
            _check_finite(acc["min"], f"accessors[{idx}].min", errors)
        if "max" in acc:
            _check_finite(acc["max"], f"accessors[{idx}].max", errors)

    for idx, node in enumerate(doc.get("nodes", [])):
        for key in ("matrix", "translation", "rotation", "scale"):
            if key in node:
                _check_finite(node[key], f"nodes[{idx}].{key}", errors)

    tris = 0
    for mesh in doc.get("meshes", []):
        for prim in mesh.get("primitives", []):
            if prim.get("mode", 4) != 4:
                continue
            if "indices" in prim:
                acc_idx = prim["indices"]
                if 0 <= acc_idx < len(accessors):
                    tris += int(accessors[acc_idx].get("count", 0)) // 3
                else:
                    errors.append(f"invalid index accessor {acc_idx}")
            elif "POSITION" in prim.get("attributes", {}):
                acc_idx = prim["attributes"]["POSITION"]
                if 0 <= acc_idx < len(accessors):
                    tris += int(accessors[acc_idx].get("count", 0)) // 3
                else:
                    errors.append(f"invalid POSITION accessor {acc_idx}")

    est_buffer_bytes = sum(int(b.get("byteLength", 0)) for b in doc.get("buffers", []))
    return {
        "bytes": len(data),
        "meshes": len(doc.get("meshes", [])),
        "nodes": len(doc.get("nodes", [])),
        "materials": len(doc.get("materials", [])),
        "images": len(doc.get("images", [])),
        "triangles": tris,
        "bufferBytes": est_buffer_bytes,
        "extensionsUsed": doc.get("extensionsUsed", []),
        "errors": errors,
        "warnings": warnings,
    }


def check_manifest(manifest: dict[str, Any], root: Path = ROOT) -> tuple[list[str], list[str]]:
    errors: list[str] = []
    warnings: list[str] = []
    if manifest.get("schemaVersion") != 1:
        errors.append(f"unsupported manifest schemaVersion: {manifest.get('schemaVersion')}")

    seen: set[str] = set()
    outputs: set[str] = set()
    for asset in manifest.get("assets", []):
        aid = asset.get("id", "")
        if not aid:
            errors.append("manifest asset missing id")
            continue
        if aid in seen:
            errors.append(f"duplicate manifest asset id: {aid}")
        seen.add(aid)
        if asset.get("visibility") not in ("public", "local-only"):
            errors.append(f"asset {aid}: invalid visibility {asset.get('visibility')}")
        if not asset.get("license") or not asset.get("origin"):
            errors.append(f"asset {aid}: missing license or origin")
        for src in asset.get("sources", []):
            if not (root / src).is_file():
                errors.append(f"asset {aid}: missing source script {src}")
        out = asset.get("output")
        if out:
            outputs.add(out)
        if asset.get("visibility") == "public":
            if asset.get("blend") and not (root / asset["blend"]).is_file():
                errors.append(f"asset {aid}: missing public blend {asset['blend']}")
            if out and not (root / out).is_file():
                errors.append(f"asset {aid}: missing public output {out}")

    # Verify every GLB referenced by src/ exists in manifest.
    src_dir = root / "src"
    if src_dir.is_dir():
        glb_ref_pat = re.compile(r"""['"](/([A-Za-z0-9_-]+\.glb))['"]""")
        for ts in src_dir.rglob("*.ts"):
            text = ts.read_text(encoding="utf-8", errors="replace")
            for match in glb_ref_pat.finditer(text):
                expected = "public/" + match.group(2)
                if expected not in outputs:
                    errors.append(f"{ts.relative_to(root)} references {expected} not listed in art/manifest.json")
            for match in re.finditer(r"""loader\.loadAsync\(['"]/'\+name\+'\.glb['"]\)""", text):
                # Handled via explicit entries in manifest (campus.ts loads Campus/CampusWest).
                _ = match

    # Check local-only runtime warning when public code still references a local-only GLB.
    for asset in manifest.get("assets", []):
        if asset.get("visibility") == "local-only" and asset.get("usedBy"):
            warnings.append(
                f"local-only asset '{asset['id']}' ({asset.get('output')}) is still referenced by "
                f"{', '.join(asset['usedBy'])}; swap to a public asset before releasing public builds"
            )

    for mat in manifest.get("materialSets", []):
        mid = mat.get("id", "")
        if not mat.get("license") or not mat.get("origin"):
            errors.append(f"materialSet {mid}: missing license or origin")
        if mat.get("sourceScript") and not (root / mat["sourceScript"]).is_file():
            errors.append(f"materialSet {mid}: missing sourceScript {mat['sourceScript']}")
        out_dir = root / mat.get("outputDir", "public/materials")
        for fname in mat.get("outputs", []):
            fpath = out_dir / fname
            if not fpath.is_file():
                errors.append(f"materialSet {mid}: missing output {fpath.relative_to(root)}")
            elif fpath.stat().st_size == 0:
                errors.append(f"materialSet {mid}: empty output {fpath.relative_to(root)}")

    terrain = manifest.get("terrainData")
    if terrain:
        if terrain.get("sourceScript") and not (root / terrain["sourceScript"]).is_file():
            errors.append(f"terrainData missing sourceScript {terrain['sourceScript']}")
        if terrain.get("output") and not (root / terrain["output"]).is_file():
            errors.append(f"terrainData missing output {terrain['output']}")

    return errors, warnings


def compare_metric(label: str, cur: int, base: int, ratio: float, warnings: list[str]) -> None:
    if base <= 0:
        return
    delta = (cur - base) / base
    if delta > ratio:
        warnings.append(f"{label} grew {delta * 100:.1f}% vs baseline ({base} -> {cur})")


def check_glbs(
    manifest: dict[str, Any],
    baseline: dict[str, Any] | None,
    root: Path = ROOT,
) -> tuple[dict[str, Any], list[str], list[str]]:
    errors: list[str] = []
    warnings: list[str] = []
    metrics: dict[str, Any] = {}
    ratio = float(manifest.get("diagnostics", {}).get("growthWarningRatio", 0.2))
    base_glbs = (baseline or {}).get("glbs", {})

    for asset in manifest.get("assets", []):
        if asset.get("visibility") != "public" or asset.get("kind") != "runtime-glb":
            continue
        aid = asset["id"]
        out = asset.get("output")
        if not out:
            continue
        fpath = root / out
        if not fpath.is_file():
            errors.append(f"missing public GLB: {out}")
            continue
        info = inspect_glb(fpath)
        metrics[aid] = {"path": out, **{k: info[k] for k in ("bytes", "meshes", "nodes", "materials", "images", "triangles", "extensionsUsed") if k in info}}
        errors.extend([f"{out}: {e}" for e in info.get("errors", [])])
        warnings.extend([f"{out}: {w}" for w in info.get("warnings", [])])
        if info.get("triangles", 0) <= 0:
            errors.append(f"{out}: contains 0 triangles")
        b = base_glbs.get(aid)
        if b:
            compare_metric(f"{aid} GLB bytes", info["bytes"], b.get("bytes", 0), ratio, warnings)
            compare_metric(f"{aid} GLB triangles", info["triangles"], b.get("triangles", 0), ratio, warnings)
    return metrics, errors, warnings


def check_blend_reports(
    manifest: dict[str, Any],
    baseline: dict[str, Any] | None,
    root: Path = ROOT,
    check_dir: Path = CHECK_DIR,
) -> tuple[dict[str, Any], list[str], list[str]]:
    errors: list[str] = []
    warnings: list[str] = []
    metrics: dict[str, Any] = {}
    ratio = float(manifest.get("diagnostics", {}).get("growthWarningRatio", 0.2))
    base_blends = (baseline or {}).get("blends", {})

    for asset in manifest.get("assets", []):
        if asset.get("visibility") != "public" or not asset.get("blend"):
            continue
        aid = asset["id"]
        bpath = root / asset["blend"]
        rpath = check_dir / (bpath.stem + ".json")
        if not rpath.is_file():
            continue
        rep = load_json(rpath)
        for err in rep.get("errors", []):
            errors.append(f"{asset['blend']}: {err}")
        for w in rep.get("warnings", []):
            warnings.append(f"{asset['blend']}: {w}")
        for exp in rep.get("expensive", []):
            warnings.append(f"{asset['blend']}: expensive modifier {exp}")
        for unc in rep.get("uncached", []):
            warnings.append(f"{asset['blend']}: uncached simulation {unc}")
        metrics[aid] = {
            "path": asset["blend"],
            "bytes": bpath.stat().st_size if bpath.is_file() else 0,
            "objects": rep.get("objects", 0),
            "triangles": rep.get("triangles", 0),
            "linked_uses": rep.get("linked_uses", 0),
        }
        b = base_blends.get(aid)
        if b:
            compare_metric(f"{aid} blend bytes", metrics[aid]["bytes"], b.get("bytes", 0), ratio, warnings)
            compare_metric(f"{aid} blend triangles", metrics[aid]["triangles"], b.get("triangles", 0), ratio, warnings)
    return metrics, errors, warnings


def run_blender_audit(manifest: dict[str, Any], root: Path = ROOT, check_dir: Path = CHECK_DIR) -> list[str]:
    check_dir.mkdir(parents=True, exist_ok=True)
    blends = [
        str(root / a["blend"])
        for a in manifest.get("assets", [])
        if a.get("visibility") == "public" and a.get("blend") and (root / a["blend"]).is_file()
    ]
    if not blends:
        return []
    cmd = [
        sys.executable, str(root / "tools" / "slot"),
        "blender", "--factory-startup", "-b", "-t", "3", "--disable-autoexec", "--python-exit-code", "1",
        "-P", str(root / "tools" / "inspect_blend.py"),
        "--", str(check_dir), *blends,
    ]
    res = subprocess.run(cmd, cwd=root, check=False)
    if res.returncode != 0:
        return [f"inspect_blend.py exited with code {res.returncode}"]
    return []


def check_dist(ci: bool, root: Path = ROOT) -> tuple[list[str], list[str]]:
    errors: list[str] = []
    warnings: list[str] = []
    dist = root / "dist"
    if not dist.is_dir():
        return [f"missing build output directory: dist/"], warnings
    if not (dist / "index.html").is_file():
        errors.append("dist/index.html is missing")
    for p in dist.rglob("*"):
        if not p.is_file():
            continue
        rel = str(p.relative_to(dist)).replace("\\", "/")
        if any(rel == f or rel.startswith(f) for f in _DIST_FORBIDDEN):
            errors.append(f"forbidden debug/doc file leaked into dist/: {rel}")
        if p.suffix.lower() in (".blend", ".map"):
            errors.append(f"source/debug file leaked into dist/: {rel}")
        if is_forbidden_path("public/" + rel) or is_forbidden_path(rel):
            msg = f"local-only asset copied into dist/: {rel}"
            if ci:
                errors.append(msg)
            else:
                warnings.append(msg + " (do not publish local dist/)")
    return errors, warnings


def main() -> int:
    parser = argparse.ArgumentParser(description="Run automated project checks.")
    parser.add_argument("--ci", action="store_true", help="Strict CI mode (no local-only files in dist).")
    parser.add_argument("--privacy-staged", action="store_true", help="Scan staged Git files only.")
    parser.add_argument("--dist", action="store_true", help="Also verify dist/ build hygiene.")
    parser.add_argument("--blend", action="store_true", help="Run Blender read-only inspector via tools/slot.")
    parser.add_argument("--blend-reports", action="store_true", help="Evaluate existing .work/check/*.json reports.")
    parser.add_argument("--update-baseline", action="store_true", help="Rewrite docs/baseline/assets.json from public assets.")
    parser.add_argument("--json", action="store_true", help="Emit JSON report.")
    args = parser.parse_args()

    manifest = load_json(MANIFEST_PATH)
    baseline = load_json(BASELINE_PATH) if BASELINE_PATH.is_file() else None
    errors: list[str] = []
    warnings: list[str] = []

    if args.privacy_staged:
        p_err, p_warn = scan_staged()
        errors.extend(p_err)
        warnings.extend(p_warn)
    else:
        m_err, m_warn = check_manifest(manifest)
        errors.extend(m_err)
        warnings.extend(m_warn)

        p_err, p_warn = scan_candidate_paths(git_candidate_files(staged_only=False))
        errors.extend(p_err)
        warnings.extend(p_warn)

        glb_metrics, g_err, g_warn = check_glbs(manifest, baseline)
        errors.extend(g_err)
        warnings.extend(g_warn)

        blend_metrics: dict[str, Any] = {}
        if args.blend:
            errors.extend(run_blender_audit(manifest))
        if args.blend or args.blend_reports or CHECK_DIR.is_dir():
            blend_metrics, b_err, b_warn = check_blend_reports(manifest, baseline)
            errors.extend(b_err)
            warnings.extend(b_warn)

        if args.dist:
            d_err, d_warn = check_dist(ci=args.ci)
            errors.extend(d_err)
            warnings.extend(d_warn)

        if args.update_baseline and not errors:
            import time
            doc = {
                "schemaVersion": 1,
                "recordedAt": time.strftime("%Y-%m-%d", time.gmtime()),
                "note": "Public asset baseline for regression comparison (excludes local-only assets).",
                "blends": blend_metrics if blend_metrics else (baseline or {}).get("blends", {}),
                "glbs": glb_metrics,
            }
            BASELINE_PATH.parent.mkdir(parents=True, exist_ok=True)
            BASELINE_PATH.write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    result = {"ok": len(errors) == 0, "errors": errors, "warnings": warnings}
    if args.json:
        print(json.dumps(result, ensure_ascii=False, indent=2))
    else:
        for w in warnings:
            print(f"[WARN] {w}")
        for e in errors:
            print(f"[ERROR] {e}")
        print(f"CHECK {'PASS' if result['ok'] else 'FAIL'} ({len(errors)} errors, {len(warnings)} warnings)")
    return 0 if result["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())

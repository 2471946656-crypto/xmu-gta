#!/usr/bin/env python3
"""Unified checked asset packer. Validates source .blend and output GLB before updating public/."""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

from check import CHECK_DIR, MANIFEST_PATH, ROOT, inspect_glb, load_json

CACHE_DIR = ROOT / ".work" / "cache"
STATE_PATH = CACHE_DIR / "pack-state.json"


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def resolve_assets(manifest: dict, targets: list[str], pack_all: bool) -> list[dict]:
    assets = manifest.get("assets", [])
    by_key: dict[str, dict] = {}
    for asset in assets:
        if asset.get("kind") != "runtime-glb":
            continue
        by_key[asset["id"].lower()] = asset
        if asset.get("output"):
            by_key[Path(asset["output"]).stem.lower()] = asset
    if pack_all:
        return [a for a in assets if a.get("kind") == "runtime-glb" and a.get("visibility") == "public"]
    chosen: list[dict] = []
    for raw in targets:
        asset = by_key.get(raw.lower())
        if not asset:
            sys.exit(f"Unknown runtime-glb asset '{raw}'. Valid IDs: {', '.join(sorted(a['id'] for a in assets if a.get('kind') == 'runtime-glb'))}")
        if asset.get("visibility") != "public":
            sys.exit(f"Refusing to pack local-only asset '{asset['id']}' ({asset.get('output')}).")
        chosen.append(asset)
    return chosen


def pack_one(asset: dict, state: dict, force: bool, check_blend: bool) -> bool:
    aid = asset["id"]
    export_rel = asset.get("export")
    out_rel = asset.get("output")
    blend_rel = asset.get("blend")
    if not export_rel or not out_rel:
        print(f"[SKIP] {aid}: no export/output configured")
        return True
    export_path = ROOT / export_rel
    out_path = ROOT / out_rel
    if not export_path.is_file():
        print(f"[ERROR] {aid}: missing export {export_rel}")
        return False

    pack_opts = list(asset.get("packOptions", []))
    key_obj = {
        "export_sha256": sha256_file(export_path),
        "blend_sha256": sha256_file(ROOT / blend_rel) if blend_rel and (ROOT / blend_rel).is_file() else None,
        "packOptions": pack_opts,
    }
    digest = hashlib.sha256(json.dumps(key_obj, sort_keys=True).encode("utf-8")).hexdigest()
    prev = state.get(aid, {})
    if not force and prev.get("digest") == digest and out_path.is_file():
        print(f"[UP-TO-DATE] {aid} -> {out_rel}")
        return True

    slot = [sys.executable, str(ROOT / "tools" / "slot")]
    if check_blend and blend_rel and (ROOT / blend_rel).is_file():
        CHECK_DIR.mkdir(parents=True, exist_ok=True)
        res = subprocess.run(
            [
                *slot, "blender", "--factory-startup", "-b", "-t", "3", "--disable-autoexec", "--python-exit-code", "1",
                "-P", str(ROOT / "tools" / "inspect_blend.py"),
                "--", str(CHECK_DIR), str(ROOT / blend_rel),
            ],
            cwd=ROOT,
            check=False,
        )
        if res.returncode != 0:
            print(f"[ERROR] {aid}: inspect_blend failed for {blend_rel}")
            return False
        rep_path = CHECK_DIR / (Path(blend_rel).stem + ".json")
        rep = load_json(rep_path)
        if rep.get("errors"):
            print(f"[ERROR] {aid}: blend errors: {rep['errors']}")
            return False

    gltf_bin = ROOT / "node_modules" / ".bin" / ("gltf-transform.cmd" if os.name == "nt" else "gltf-transform")
    if not gltf_bin.is_file():
        found = shutil.which("gltf-transform")
        if not found:
            print("[ERROR] gltf-transform not found; run npm ci first")
            return False
        gltf_bin = Path(found)

    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    tmp_out = CACHE_DIR / f"{aid}-packed.glb"
    cmd = [*slot, str(gltf_bin), "meshopt", str(export_path), str(tmp_out), *pack_opts]
    res = subprocess.run(cmd, cwd=ROOT, check=False)
    if res.returncode != 0 or not tmp_out.is_file():
        print(f"[ERROR] {aid}: gltf-transform failed (code {res.returncode})")
        return False

    info = inspect_glb(tmp_out)
    if info.get("errors") or info.get("triangles", 0) <= 0:
        print(f"[ERROR] {aid}: packed GLB failed validation: {info.get('errors') or '0 triangles'}")
        tmp_out.unlink(missing_ok=True)
        return False

    out_path.parent.mkdir(parents=True, exist_ok=True)
    os.replace(tmp_out, out_path)
    state[aid] = {
        "digest": digest,
        "output": out_rel,
        "output_sha256": sha256_file(out_path),
        "bytes_in": export_path.stat().st_size,
        "bytes_out": out_path.stat().st_size,
        "triangles": info["triangles"],
    }
    print(
        f"[PACKED] {aid}: {export_rel} ({export_path.stat().st_size / 1e6:.2f} MB) -> "
        f"{out_rel} ({out_path.stat().st_size / 1e6:.2f} MB), {info['triangles']} tris"
    )
    return True


def main() -> int:
    parser = argparse.ArgumentParser(description="Checked incremental GLB packer.")
    parser.add_argument("targets", nargs="*", help="Asset IDs or GLB names (e.g. Gate, transport-cycle).")
    parser.add_argument("--all", action="store_true", help="Pack all public runtime-glb assets.")
    parser.add_argument("--force", action="store_true", help="Ignore cached digest and repack.")
    parser.add_argument("--no-blend-check", action="store_true", help="Skip inspect_blend preflight.")
    args = parser.parse_args()

    if not args.all and not args.targets:
        parser.print_help()
        return 2

    manifest = load_json(MANIFEST_PATH)
    assets = resolve_assets(manifest, args.targets, args.all)
    state = load_json(STATE_PATH) if STATE_PATH.is_file() else {}
    ok = True
    for asset in assets:
        if not pack_one(asset, state, force=args.force, check_blend=not args.no_blend_check):
            ok = False
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    STATE_PATH.write_text(json.dumps(state, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())

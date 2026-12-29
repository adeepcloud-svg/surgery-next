#!/usr/bin/env python3
"""Subset the self-hosted webfonts to the characters this site actually uses.

Reads every file under src/ (ts, tsx, json, css) and index.html for characters, then
calls pyftsubset to write woff2 files into public/fonts/.
Source TTFs live outside the repo (scaled to handoff scratch): pass --src-dir.
"""
import argparse
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def collect_chars():
    chars = set()
    for p in [ROOT / "index.html"] + sorted((ROOT / "src").rglob("*")):
        if p.is_file() and p.suffix in {".ts", ".tsx", ".json", ".css", ".html"}:
            chars.update(p.read_text(encoding="utf-8"))
    # ASCII printable + common punctuation, just in case
    chars.update(chr(c) for c in range(0x20, 0x7F))
    chars.update("→←↑↓↗↘◂▸·—–‘’“”…×÷±≈°✓§")
    chars.discard("\n")
    chars.discard("\r")
    chars.discard("\t")
    return "".join(sorted(chars))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src-dir", required=True)
    args = ap.parse_args()
    src = Path(args.src_dir)
    out = ROOT / "public" / "fonts"
    out.mkdir(parents=True, exist_ok=True)
    text = collect_chars()
    korean = "".join(ch for ch in text if ord(ch) >= 0xAC00)
    print(f"charset: {len(text)} (hangul syllables: {len(korean)})")
    tmp = out / "_chars.txt"
    tmp.write_text(text, encoding="utf-8")
    latin = "".join(ch for ch in text if ord(ch) < 0x2000 or ch in "→←↑↓↗↘◂▸·—–‘’“”…×÷±≈°✓§")
    tmp_latin = out / "_chars_latin.txt"
    tmp_latin.write_text(latin, encoding="utf-8")

    jobs = [
        ("GowunBatang-Regular.ttf", "GowunBatang-Regular.woff2", tmp),
        ("GowunBatang-Bold.ttf", "GowunBatang-Bold.woff2", tmp),
        ("NotoSansKR-Variable.ttf", "NotoSansKR-Variable.woff2", tmp),
        ("IBMPlexMono-Regular.ttf", "IBMPlexMono-Regular.woff2", tmp_latin),
        ("IBMPlexMono-Medium.ttf", "IBMPlexMono-Medium.woff2", tmp_latin),
    ]
    for srcname, outname, tf in jobs:
        cmd = [
            "pyftsubset", str(src / srcname),
            f"--text-file={tf}",
            "--flavor=woff2",
            "--layout-features=*",
            "--no-hinting",
            "--desubroutinize",
            f"--output-file={out / outname}",
        ]
        r = subprocess.run(cmd, capture_output=True, text=True)
        if r.returncode != 0:
            print(r.stderr)
            sys.exit(1)
        print(f"{outname}: {(out / outname).stat().st_size / 1024:.1f} KB")
    tmp.unlink(missing_ok=True)
    tmp_latin.unlink(missing_ok=True)


if __name__ == "__main__":
    main()

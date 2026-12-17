"""Stamp one version number on every script, stylesheet and offline-cache entry.

Browsers (and GitHub Pages' 10-minute cache) can otherwise mix an old copy of one
module with a new copy of another, which breaks the app right after an update.

Usage: python -I scripts/bump.py          # next version
       python -I scripts/bump.py 40       # a specific version
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sw = ROOT / "sw.js"
cur = int(re.search(r'const VERSION = "nnr-v(\d+)";', sw.read_text(encoding="utf-8")).group(1))
v = int(sys.argv[1]) if len(sys.argv) > 1 else cur + 1


def sub(path, pattern, repl):
    p = ROOT / path
    s = p.read_text(encoding="utf-8")
    s2 = re.sub(pattern, repl, s)
    p.write_text(s2, encoding="utf-8")
    return s != s2


# 1. Every relative ES-module import inside js/
for f in (ROOT / "js").glob("*.js"):
    sub(f.relative_to(ROOT), r'from "\./([\w-]+)\.js(?:\?v=\d+)?"', rf'from "./\1.js?v={v}"')

# 2. Pages: their scripts and stylesheets
for page in ["index.html", "admin.html"]:
    sub(page, r'((?:js|css)/[\w-]+\.(?:js|css))(?:\?v=\d+)?"', rf'\1?v={v}"')

# 3. Offline cache: version name and the exact URLs the pages now request
s = sw.read_text(encoding="utf-8")
s = re.sub(r'const VERSION = "nnr-v\d+";', f'const VERSION = "nnr-v{v}";', s)
s = re.sub(r'"((?:js|css)/[\w-]+\.(?:js|css))(?:\?v=\d+)?"', rf'"\1?v={v}"', s)
sw.write_text(s, encoding="utf-8")

print(f"version {cur} -> {v}")

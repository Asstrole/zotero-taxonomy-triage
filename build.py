#!/usr/bin/env python3
"""Build (and optionally install) the Taxonomy PDF Triage Zotero plugin.

Usage:
  python3 build.py                         # validate + build zotero-taxonomy-triage.xpi
  python3 build.py --install <PROFILE_DIR> # ...and copy it into <PROFILE_DIR>/extensions/<id>.xpi
  ZOTERO_PROFILE=<PROFILE_DIR> python3 build.py --install

Optional privacy gate: put one regular expression per line in a file and point PII_PATTERNS_FILE
at it (or drop a git-ignored `.pii-patterns` next to this script). The build aborts on any match.
"""
import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import zipfile
from xml.dom import minidom

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, "addon")
OUT = os.path.join(ROOT, "zotero-taxonomy-triage.xpi")
REPO = "Asstrole/zotero-taxonomy-triage"
FIXED_DATE = (2026, 1, 1, 0, 0, 0)  # reproducible zip timestamps
TEXT_EXT = (".js", ".json", ".xhtml", ".svg", ".css", ".md", ".py", ".txt", ".ftl", "Makefile", ".gitignore")


def fail(msg):
    print(f"[build] ERROR: {msg}", file=sys.stderr)
    sys.exit(1)


def load_manifest():
    with open(os.path.join(SRC, "manifest.json"), encoding="utf-8") as f:
        m = json.load(f)
    z = m["applications"]["zotero"]
    for key in ("id", "update_url", "strict_min_version"):
        if not z.get(key):
            fail(f"manifest.json missing applications.zotero.{key}")
    return m


def validate():
    node = shutil.which("node")
    for dirpath, _, files in os.walk(SRC):
        for fn in files:
            p = os.path.join(dirpath, fn)
            if fn.endswith(".js") and node and fn != "prefs.js":
                r = subprocess.run([node, "--check", p], capture_output=True, text=True)
                if r.returncode:
                    fail(f"syntax error in {os.path.relpath(p, ROOT)}:\n{r.stderr}")
            if fn.endswith(".xhtml"):
                body = open(p, encoding="utf-8").read()
                if body.lstrip().startswith("<?xml"):
                    fail(f"{fn}: preference pane fragments must not start with an XML declaration")
                # Zotero wraps pane markup in an XHTML <div> before parsing; mimic that.
                minidom.parseString(
                    '<div xmlns="http://www.w3.org/1999/xhtml" '
                    'xmlns:xul="http://www.mozilla.org/keymaster/gatekeeper/there.is.only.xul">'
                    + body + "</div>"
                )
            if fn == "prefs.js":
                for ln, line in enumerate(open(p, encoding="utf-8"), 1):
                    s = line.strip()
                    if s and not s.startswith("//") and not re.match(r'^pref\("[^"]+",\s*(".*"|true|false|-?\d+)\);$', s):
                        fail(f"prefs.js:{ln}: unexpected line: {s}")
    print("[build] validation passed" + ("" if node else " (node not found: JS syntax check skipped)"))


def pii_gate():
    pat_file = os.environ.get("PII_PATTERNS_FILE") or os.path.join(ROOT, ".pii-patterns")
    if not os.path.isfile(pat_file):
        print("[build] privacy gate: no patterns file, skipped")
        return
    pats = [l.strip() for l in open(pat_file, encoding="utf-8") if l.strip() and not l.startswith("#")]
    rx = re.compile("|".join(f"(?:{p})" for p in pats), re.IGNORECASE)
    hits = []
    for dirpath, dirs, files in os.walk(ROOT):
        dirs[:] = [d for d in dirs if d not in (".git", "__pycache__")]
        for fn in files:
            if fn == ".pii-patterns" or not fn.endswith(TEXT_EXT):
                continue
            p = os.path.join(dirpath, fn)
            for ln, line in enumerate(open(p, encoding="utf-8", errors="replace"), 1):
                if rx.search(line):
                    hits.append(f"{os.path.relpath(p, ROOT)}:{ln}")
    if hits:
        fail("privacy gate blocked the build:\n  " + "\n  ".join(hits[:20]))
    print(f"[build] privacy gate passed ({len(pats)} patterns, 0 matches)")


def build_xpi():
    if os.path.exists(OUT):
        os.remove(OUT)
    entries = []
    for dirpath, dirs, files in os.walk(SRC):
        dirs.sort()
        for fn in sorted(files):
            if fn.endswith((".bak", "~")) or fn.startswith("."):
                continue
            full = os.path.join(dirpath, fn)
            entries.append((full, os.path.relpath(full, SRC).replace(os.sep, "/")))
    with zipfile.ZipFile(OUT, "w", zipfile.ZIP_DEFLATED) as z:
        for full, arc in entries:
            info = zipfile.ZipInfo(arc, FIXED_DATE)
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            with open(full, "rb") as f:
                z.writestr(info, f.read())
    print(f"[build] wrote {os.path.basename(OUT)} ({os.path.getsize(OUT)} bytes, {len(entries)} files)")


def write_update_json(m):
    z = m["applications"]["zotero"]
    sha = hashlib.sha512(open(OUT, "rb").read()).hexdigest()
    upd = {
        "addons": {
            z["id"]: {
                "updates": [
                    {
                        "version": m["version"],
                        "update_link": f"https://github.com/{REPO}/releases/download/v{m['version']}/zotero-taxonomy-triage.xpi",
                        "update_hash": f"sha512:{sha}",
                        "applications": {
                            "zotero": {
                                "strict_min_version": z["strict_min_version"],
                                "strict_max_version": z.get("strict_max_version", "*"),
                            }
                        },
                    }
                ]
            }
        }
    }
    with open(os.path.join(ROOT, "update.json"), "w", encoding="utf-8") as f:
        json.dump(upd, f, indent=2)
        f.write("\n")
    print("[build] wrote update.json")


def install(profile, m):
    profile = os.path.abspath(os.path.expanduser(profile))
    if not os.path.isfile(os.path.join(profile, "prefs.js")):
        fail(f"{profile} does not look like a Zotero profile (no prefs.js)")
    ext = os.path.join(profile, "extensions")
    os.makedirs(ext, exist_ok=True)
    dst = os.path.join(ext, m["applications"]["zotero"]["id"] + ".xpi")
    shutil.copy2(OUT, dst)
    print(f"[build] installed -> {dst}\n[build] restart Zotero once to load it")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--install", nargs="?", const=os.environ.get("ZOTERO_PROFILE", ""), metavar="PROFILE_DIR")
    a = ap.parse_args()
    m = load_manifest()
    validate()
    pii_gate()
    build_xpi()
    write_update_json(m)
    if a.install is not None:
        if not a.install:
            fail("--install needs a profile directory (or set ZOTERO_PROFILE)")
        install(a.install, m)


if __name__ == "__main__":
    main()

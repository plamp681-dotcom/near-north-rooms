"""Build data/meetings.json from the CASO meeting list.

Reads a Meeting Guide / 12 Step Meeting List JSON feed (a list of meeting objects),
keeps in-person meetings inside the Near North service area plus online meetings,
and writes:
  data/meetings.json   the meetings (Meeting Guide format)
  data/meta.json       when it ran, where from, how many

Source, in order of preference:
  1. --file PATH            a JSON file you saved yourself (e.g. downloaded in your browser)
  2. CASO_FEED_URL env var  a feed URL CASO has OK'd for this app

If the source can't be read, the existing files are left untouched and the script
exits non-zero, so the nightly job never wipes out a good list.

Usage:
  python -I scripts/build_meetings.py --file data/import/caso.json
  CASO_FEED_URL=https://... python -I scripts/build_meetings.py
"""
import argparse
import json
import os
import sys
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
AREA = dict(north=41.9255, south=41.8815, west=-87.6775, east=-87.6005)
PAD = 0.004

KEEP = ["name", "slug", "day", "time", "end_time", "types", "notes", "conference_url", "conference_url_notes",
        "conference_phone", "conference_phone_notes", "location", "formatted_address", "latitude", "longitude",
        "location_notes", "region", "sub_region", "attendance_option", "url", "updated"]


def load(args):
    if args.file:
        return json.loads(Path(args.file).read_text(encoding="utf-8-sig"))
    url = os.environ.get("CASO_FEED_URL")
    if not url:
        sys.exit("No source: pass --file or set CASO_FEED_URL.")
    req = urllib.request.Request(url, headers={"User-Agent": "NearNorthRooms/1.0 (meeting list sync)",
                                               "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read().decode("utf-8-sig"))


def in_area(m):
    try:
        lat, lng = float(m.get("latitude")), float(m.get("longitude"))
    except (TypeError, ValueError):
        return False
    return (AREA["south"] - PAD <= lat <= AREA["north"] + PAD) and (AREA["west"] - PAD <= lng <= AREA["east"] + PAD)


def is_online(m):
    types = m.get("types") or []
    return m.get("attendance_option") in ("online", "hybrid") or "ONL" in types or bool(m.get("conference_url"))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--file")
    ap.add_argument("--no-online", action="store_true",
                    help="drop online-only meetings that aren't based in the area (by default every online meeting is kept)")
    args = ap.parse_args()

    try:
        raw = load(args)
    except Exception as ex:  # keep the old data
        sys.exit(f"Could not read the meeting source: {ex}")
    if isinstance(raw, dict):
        raw = raw.get("meetings") or raw.get("data") or []
    if not isinstance(raw, list) or not raw:
        sys.exit("Source had no meetings; leaving existing data alone.")

    kept = []
    for m in raw:
        if not isinstance(m, dict) or not m.get("time") or m.get("day") in (None, ""):
            continue
        if "TC" in (m.get("types") or []):
            continue
        if m.get("attendance_option") == "inactive":
            continue
        # In person or hybrid: only inside the area. Online-only: from anywhere (unless --no-online).
        online_only = m.get("attendance_option") == "online" or (is_online(m) and m.get("attendance_option") not in ("in_person", "hybrid"))
        if in_area(m) or (online_only and not args.no_online):
            kept.append({k: m[k] for k in KEEP if k in m and m[k] not in (None, "")})

    if not kept:
        sys.exit("No meetings matched the area; leaving existing data alone.")

    # First-seen dates: the very first import is the baseline (nothing marked new); after that,
    # any meeting the feed hasn't had before gets today's date, which the app shows as NEW for 30 days.
    seen_path = ROOT / "data" / "first-seen.json"
    seen = json.loads(seen_path.read_text(encoding="utf-8")) if seen_path.exists() else None
    baseline = seen is None
    seen = seen or {}
    today = datetime.now(timezone.utc).date().isoformat()
    for m in kept:
        key = f"{m.get('slug') or m.get('name')}|{m.get('day')}|{m.get('time')}"
        if key not in seen:
            seen[key] = "baseline" if baseline else today
        if seen[key] != "baseline":
            m["nnr_added"] = seen[key]
    seen_path.write_text(json.dumps(seen, indent=0, sort_keys=True), encoding="utf-8")

    kept.sort(key=lambda m: (str(m.get("day")), m.get("time", ""), m.get("name", "")))
    (ROOT / "data" / "meetings.json").write_text(json.dumps(kept, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    (ROOT / "data" / "meta.json").write_text(json.dumps({
        "updated": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "source": "file" if args.file else "caso-feed",
        "count": len(kept),
    }), encoding="utf-8")
    print(f"Kept {len(kept)} of {len(raw)} meetings.")


if __name__ == "__main__":
    main()

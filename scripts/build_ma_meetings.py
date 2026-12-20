"""Build data/ma-meetings.json from Marijuana Anonymous World Services' meeting list.

MA's Meeting Finder (marijuana-anonymous.org/meetings) publishes its whole list as a
12 Step Meeting List JSON file. This keeps:
  - in-person and hybrid meetings in the city of Chicago. Ones inside the Near North
    area go on the map; the rest (Lakeview, Ravenswood...) are listed with how far away they are.
  - every online, phone and text-chat meeting, worldwide. Hybrid meetings elsewhere
    count as online. Times stay in each meeting's own time zone; the app converts them
    to Chicago time when it loads, so they stay right across daylight-saving changes.

Meeting type codes are translated to the ones the app already uses (Y -> YP, ES -> S...).
Writes data/ma-meetings.json, data/ma-meta.json and data/ma-first-seen.json.
If the source can't be read, the existing files are left untouched and the script exits non-zero.

Usage:
  python -I scripts/build_ma_meetings.py                     # download from marijuana-anonymous.org
  python -I scripts/build_ma_meetings.py --file feed.json    # a copy you saved yourself
"""
import argparse
import json
import math
import re
import sys
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
AREA = dict(north=41.9255, south=41.8815, west=-87.6775, east=-87.6005)
EDGE = dict(north="Fullerton", south="Madison", west="Damen", east="the lake")
PAD = 0.004
SITE = "https://marijuana-anonymous.org"
UA = {"User-Agent": "NearNorthRooms/1.0 (meeting list sync)"}

# MA's codes -> the app's codes (same meaning). Codes not listed are kept as they are.
TYPE_MAP = {"BB": "LIT", "H": "CHIP", "Y": "YP", "LGBTQI+": "LGBTQ", "ES": "S"}

TEXT_HOSTS = ("ma-online.org", "stepchat.com")
TEXT_WORDS = re.compile(r"text[- ]?(only|chat|based)|chat ?room", re.I)


def fetch(url):
    req = urllib.request.Request(url, headers={**UA, "Accept": "application/json, text/html"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read().decode("utf-8-sig")


def load(args):
    if args.file:
        return json.loads(Path(args.file).read_text(encoding="utf-8-sig"))
    # The finder page names its current data file (the name changes when MA updates the list).
    page = fetch(f"{SITE}/meetings/")
    m = re.search(r"wp-content/(tsml-cache-[0-9a-f]+\.json)", page)
    if not m:
        raise RuntimeError("couldn't find the meeting data file on the Meeting Finder page")
    return json.loads(fetch(f"{SITE}/wp-content/{m.group(1)}"))


def coords(m):
    try:
        return float(m.get("latitude")), float(m.get("longitude"))
    except (TypeError, ValueError):
        return None


def in_area(lat, lng):
    return (AREA["south"] - PAD <= lat <= AREA["north"] + PAD) and (AREA["west"] - PAD <= lng <= AREA["east"] + PAD)


def away(lat, lng):
    """'1.2 mi north of Fullerton' for a place outside the area."""
    mi_lat, mi_lng = 69.0, 69.0 * math.cos(math.radians(lat))
    dn = (lat - AREA["north"]) * mi_lat if lat > AREA["north"] else 0
    ds = (AREA["south"] - lat) * mi_lat if lat < AREA["south"] else 0
    dw = (AREA["west"] - lng) * mi_lng if lng < AREA["west"] else 0
    de = (lng - AREA["east"]) * mi_lng if lng > AREA["east"] else 0
    side, dist = max([("north", dn), ("south", ds), ("west", dw), ("east", de)], key=lambda x: x[1])
    total = math.hypot(max(dn, ds), max(dw, de))
    return f"{max(total, 0.1):.1f} mi {side} of {EDGE[side]}"


def host(url):
    return re.sub(r"^www\.", "", urllib.request.urlparse(url).hostname or "") if url else ""


def join_modes(m):
    blob = " ".join(str(m.get(k) or "") for k in ("name", "notes", "conference_url_notes"))
    url = m.get("conference_url") or ""
    text = host(url) in TEXT_HOSTS or bool(TEXT_WORDS.search(blob))
    video = bool(url) and not text
    phone = bool(m.get("conference_phone")) or "PHN" in (m.get("types") or [])
    return [k for k, on in (("video", video), ("phone", phone), ("text", text)) if on]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--file")
    args = ap.parse_args()
    try:
        raw = load(args)
    except Exception as ex:  # keep the old data
        sys.exit(f"Could not read the MA meeting list: {ex}")
    if not isinstance(raw, list) or not raw:
        sys.exit("MA list had no meetings; leaving existing data alone.")

    kept = []
    for m in raw:
        if not isinstance(m, dict) or not m.get("time") or m.get("day") in (None, ""):
            continue
        types = [str(t) for t in (m.get("types") or [])]
        att = m.get("attendance_option")
        if att == "inactive" or "TC" in types:
            continue
        addr = m.get("formatted_address") or ""
        ll = coords(m)
        chicago = bool(ll) and re.search(r"\bChicago, IL\b", addr) is not None
        joins = join_modes(m)

        out = {
            "name": (m.get("name") or "Meeting").strip(),
            "slug": f"ma-{m.get('slug') or m.get('id')}",
            "day": int(m["day"]),
            "time": m["time"][:5],
            "end_time": (m.get("end_time") or "")[:5],
            "timezone": m.get("timezone") or "America/Chicago",
            "url": m.get("url") or f"{SITE}/meetings/",
        }
        new_types = [TYPE_MAP.get(t, t) for t in types if t not in ("ONL", "PHN")]
        if "O" not in new_types:
            new_types.append("C")          # MA meetings are closed unless listed as open to non-addicts
        out["types"] = new_types
        for k in ("notes", "conference_url", "conference_url_notes", "conference_phone", "conference_phone_notes", "location_notes"):
            if m.get(k):
                out[k] = m[k]
        if joins:
            out["nnr_join"] = joins

        if att in ("in_person", "hybrid") and chicago:
            lat, lng = ll
            out.update(attendance_option=att, location=m.get("location", "").split(" - ")[-1].strip() or addr,
                       formatted_address=addr, latitude=lat, longitude=lng, region="Chicago")
            if not in_area(lat, lng):
                out["region"] = f"Chicago · {away(lat, lng)}"
                out["nnr_nearby"] = 1
            kept.append(out)
        elif att in ("online", "hybrid") and joins:
            out["attendance_option"] = "online"
            out["location"] = "Online"
            if att == "hybrid":
                where = m.get("location", "").split(" - ")
                out["notes"] = (f"Also meets in person in {', '.join(where[1:3]) or addr}.\n\n" + out.get("notes", "")).strip()
            kept.append(out)

    if not kept:
        sys.exit("No MA meetings matched; leaving existing data alone.")

    seen_path = ROOT / "data" / "ma-first-seen.json"
    seen = json.loads(seen_path.read_text(encoding="utf-8")) if seen_path.exists() else None
    baseline = seen is None
    seen = seen or {}
    today = datetime.now(timezone.utc).date().isoformat()
    for m in kept:
        key = f"{m['slug']}|{m['day']}|{m['time']}"
        if key not in seen:
            seen[key] = "baseline" if baseline else today
        if seen[key] != "baseline":
            m["nnr_added"] = seen[key]
    seen_path.write_text(json.dumps(seen, indent=0, sort_keys=True), encoding="utf-8")

    kept.sort(key=lambda m: (m["day"], m["time"], m["name"]))
    (ROOT / "data" / "ma-meetings.json").write_text(json.dumps(kept, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    in_person = sum(1 for m in kept if m["attendance_option"] != "online")
    (ROOT / "data" / "ma-meta.json").write_text(json.dumps({
        "updated": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "source": "file" if args.file else "marijuana-anonymous.org",
        "count": len(kept), "in_person": in_person,
    }), encoding="utf-8")
    print(f"Kept {len(kept)} of {len(raw)} MA meetings ({in_person} in person in Chicago).")


if __name__ == "__main__":
    main()

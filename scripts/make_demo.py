"""Generate clearly-labelled DEMO meetings for development.

These are NOT real meetings. Every name starts with "Demo" and every
address says "Demo location" so nobody mistakes them for real ones.
The app shows a DEMO banner whenever it is running on this file.

Usage:  python -I scripts/make_demo.py
Writes: data/demo-meetings.json  (Meeting Guide JSON format)
"""
import json
import random
from pathlib import Path

random.seed(1955)

# Rough service area: Fullerton (N) .. Madison (S), Damen (W) .. the lake (E).
# Points are kept west of the shoreline with a simple per-latitude limit.
NORTH, SOUTH = 41.9248, 41.8825
WEST = -87.6760


def east_limit(lat):
    # Approximate lakeshore: further east downtown, curving west up north.
    if lat < 41.893:
        return -87.6175
    if lat < 41.905:
        return -87.6250
    return -87.6330 - (lat - 41.905) * 0.6


NEIGHBORHOODS = [
    ("Lincoln Park", 41.9215, -87.6480),
    ("Old Town", 41.9105, -87.6370),
    ("Gold Coast", 41.9040, -87.6290),
    ("Streeterville", 41.8925, -87.6210),
    ("River North", 41.8925, -87.6340),
    ("West Town", 41.8960, -87.6720),
    ("Wicker Park", 41.9085, -87.6740),
    ("Noble Square", 41.9000, -87.6620),
    ("Goose Island", 41.9020, -87.6530),
    ("Fulton Market", 41.8865, -87.6500),
    ("West Loop", 41.8840, -87.6560),
    ("Loop", 41.8840, -87.6290),
]

PLACES = ["Church Hall", "Community Room", "Parish Basement", "Club Room",
          "Fellowship Hall", "Annex", "Library Room", "Lower Level"]
STREETS = ["Clark", "Wells", "LaSalle", "Dearborn", "State", "Halsted",
           "Larrabee", "Sedgwick", "Division", "Chicago", "Ohio", "Grand",
           "Milwaukee", "Ashland", "Racine", "Damen", "North", "Armitage"]

NAMES = ["Early Birds", "Noon Hour", "Lakefront", "Night Owls", "Back to Basics",
         "Big Book Study", "Step Sisters", "Men's Stag", "Newcomers Welcome",
         "Daily Reprieve", "Keep It Simple", "Primary Purpose", "Happy Hour",
         "Sunrise", "Lunch Bunch", "Came to Believe", "Living Sober",
         "Young & Sober", "Rainbow Room", "Second Shift", "Spiritual Awakening",
         "There Is a Solution", "Promises", "Into Action", "Steps & Traditions",
         "Grapevine Night", "Women in Recovery", "Candlelight", "Sober Sunday",
         "Freedom Group"]

FORMATS = [["D"], ["SP"], ["B"], ["ST"], ["TR"], ["LIT"], ["D", "LIT"], ["SP", "D"],
           ["MED"], ["BE", "D"], ["GR"]]

TIMES = ["06:30", "07:00", "07:30", "08:00", "09:30", "10:00", "12:00", "12:10",
         "12:15", "13:00", "17:30", "18:00", "18:30", "19:00", "19:30", "20:00",
         "20:30", "21:00", "22:00", "23:00", "23:30"]


def end_of(t, minutes=60):
    h, m = map(int, t.split(":"))
    total = (h * 60 + m + minutes) % (24 * 60)
    return f"{total // 60:02d}:{total % 60:02d}"


def rand_point():
    hood, lat0, lng0 = random.choice(NEIGHBORHOODS)
    for _ in range(50):
        lat = lat0 + random.uniform(-0.004, 0.004)
        lng = lng0 + random.uniform(-0.005, 0.005)
        if SOUTH <= lat <= NORTH and WEST <= lng <= east_limit(lat):
            return hood, round(lat, 6), round(lng, 6)
    return hood, lat0, lng0


meetings = []
slug_n = 0
for i in range(34):
    hood, lat, lng = rand_point()
    place = f"Demo {random.choice(PLACES)} #{i + 1}"
    address = f"Demo location — near {random.randint(1, 19) * 100} N {random.choice(STREETS)}, Chicago, IL"
    access = random.random() < 0.6
    for _ in range(random.randint(1, 7)):
        slug_n += 1
        t = random.choice(TIMES)
        types = [random.choice(["O", "C", "C"])] + random.choice(FORMATS)
        r = random.random()
        if r < 0.10:
            types.append("W")
        elif r < 0.18:
            types.append("M")
        elif r < 0.24:
            types.append("LGBTQ")
        elif r < 0.30:
            types.append("YP")
        if random.random() < 0.08:
            types.append("S")  # Spanish
        if access:
            types.append("X")
        hybrid = random.random() < 0.12
        m = {
            "name": f"Demo · {random.choice(NAMES)}",
            "slug": f"demo-{slug_n}",
            "day": random.randint(0, 6),
            "time": t,
            "end_time": end_of(t, random.choice([60, 60, 60, 90])),
            "types": sorted(set(types)),
            "location": place,
            "formatted_address": address,
            "latitude": lat,
            "longitude": lng,
            "region": hood,
            "location_notes": random.choice([
                "", "", "Enter through the side door on the alley.",
                "Street parking is tight after 6pm; the Brown Line is two blocks away.",
                "Ring the buzzer marked 'Group'.", "Elevator at the rear entrance."]),
            "notes": random.choice(["", "", "Coffee's on at 15 minutes before.",
                                    "Chip night is the last meeting of the month."]),
            "attendance_option": "hybrid" if hybrid else "in_person",
        }
        if hybrid:
            m["conference_url"] = "https://zoom.us/j/0000000000"
            m["conference_url_notes"] = "Demo link — not a real meeting."
        meetings.append(m)

for i in range(14):
    slug_n += 1
    t = random.choice(TIMES)
    meetings.append({
        "name": f"Demo · {random.choice(NAMES)} (Online)",
        "slug": f"demo-{slug_n}",
        "day": random.randint(0, 6),
        "time": t,
        "end_time": end_of(t),
        "types": sorted({random.choice(["O", "C"]), "ONL", *random.choice(FORMATS)}),
        "conference_url": "https://zoom.us/j/0000000000",
        "conference_url_notes": "Demo link — not a real meeting.",
        "conference_phone": "+13125550100,,0000000000#",
        "region": "Online",
        "attendance_option": "online",
        "notes": "",
    })

out = Path(__file__).resolve().parent.parent / "data" / "demo-meetings.json"
out.write_text(json.dumps(meetings, indent=1, ensure_ascii=False), encoding="utf-8")
print(f"wrote {len(meetings)} demo meetings to {out}")

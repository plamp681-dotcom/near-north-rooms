"""Draw the app icons (black tile, red Chicago star, two pale-blue stripes).

Pure Python (no Pillow needed). Usage: python -I scripts/make_icons.py
"""
import math
import struct
import zlib
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "icons"
BG = (13, 11, 8)
RED = (224, 48, 63)
BLUE = (217, 179, 108)   # brass gold rules


def star_points(cx, cy, R, r):
    pts = []
    for k in range(12):
        ang = math.radians(-90 + 30 * k)
        rad = R if k % 2 == 0 else r
        pts.append((cx + rad * math.cos(ang), cy + rad * math.sin(ang)))
    return pts


def inside(poly, x, y):
    c = False
    n = len(poly)
    for i in range(n):
        x1, y1 = poly[i]
        x2, y2 = poly[(i + 1) % n]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            c = not c
    return c


def render(size, maskable=False, rounded=True):
    ss = 4  # supersampling
    scale = 0.78 if maskable else 1.0  # keep inside the maskable safe zone
    cx = size / 2
    R = size * 0.30 * scale
    star = star_points(cx, size * (0.44 if not maskable else 0.45), R, R * 0.5)
    stripe_w = size * 0.56 * scale
    sy1 = size * (0.80 if not maskable else 0.74)
    sh = size * 0.045 * scale
    sy2 = sy1 + sh * 1.9
    radius = size * 0.22 if rounded and not maskable else 0
    rows = []
    for py in range(size):
        row = bytearray([0])
        for px in range(size):
            acc = [0, 0, 0, 0]
            for sy in range(ss):
                for sx in range(ss):
                    x = px + (sx + 0.5) / ss
                    y = py + (sy + 0.5) / ss
                    # rounded-corner tile mask
                    a = 255
                    if radius:
                        dx = max(radius - x, 0, x - (size - radius))
                        dy = max(radius - y, 0, y - (size - radius))
                        if dx * dx + dy * dy > radius * radius:
                            a = 0
                    col = BG
                    if inside(star, x, y):
                        col = RED
                    elif abs(x - cx) < stripe_w / 2 and (sy1 <= y < sy1 + sh or sy2 <= y < sy2 + sh):
                        col = BLUE
                    acc[0] += col[0] * a
                    acc[1] += col[1] * a
                    acc[2] += col[2] * a
                    acc[3] += a
            n = ss * ss
            alpha = acc[3] / n
            if alpha:
                row += bytes([round(acc[0] / acc[3]), round(acc[1] / acc[3]), round(acc[2] / acc[3]), round(alpha)])
            else:
                row += bytes([0, 0, 0, 0])
        rows.append(bytes(row))
    raw = b"".join(rows)

    def chunk(t, d):
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)

    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b""))


OUT.mkdir(exist_ok=True)
for name, size, mask, rounded in [("icon-192.png", 192, False, True), ("icon-512.png", 512, False, True),
                                  ("maskable-512.png", 512, True, False), ("apple-touch-icon.png", 180, False, False)]:
    (OUT / name).write_bytes(render(size, mask, rounded))
    print("wrote", name)

(OUT / "star.svg").write_text(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="#0d0b08"/>'
    '<polygon fill="#e0303f" points="50,14 59,34.4 81.2,31.9 68,50 81.2,68.1 59,65.6 50,86 41,65.6 18.8,68.1 32,50 18.8,31.9 41,34.4"/></svg>',
    encoding="utf-8")
print("wrote star.svg")

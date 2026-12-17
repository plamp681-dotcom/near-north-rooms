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
    """Emblem: gold double triangle with a red Chicago star at its heart, on warm black."""
    ss = 4
    u = size * (0.72 if maskable else 0.9) / 100      # emblem units (-50..50) -> pixels
    cx = cy = size / 2
    import math
    def tri(r, oy=6):
        return [(cx + r * u * math.cos(math.radians(a)), cy + (oy + r * math.sin(math.radians(a))) * u) for a in (-90, 30, 150)]
    t_out, t_in, t_mid_o, t_mid_i = tri(48), tri(42.5), tri(40.6), tri(39.4)
    stars = [star_points(cx, cy + 10 * u, 13.5 * u, 6.75 * u)]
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
                    a = 255
                    if radius:
                        dx = max(radius - x, 0, x - (size - radius))
                        dy = max(radius - y, 0, y - (size - radius))
                        if dx * dx + dy * dy > radius * radius:
                            a = 0
                    col = BG
                    if (inside(t_out, x, y) and not inside(t_in, x, y)) or (inside(t_mid_o, x, y) and not inside(t_mid_i, x, y)):
                        col = BLUE                       # gold double triangle
                    elif any(inside(st, x, y) for st in stars):
                        col = RED
                    acc[0] += col[0] * a; acc[1] += col[1] * a; acc[2] += col[2] * a; acc[3] += a
            n = ss * ss
            alpha = acc[3] / n
            row += bytes([round(acc[0] / acc[3]), round(acc[1] / acc[3]), round(acc[2] / acc[3]), round(alpha)]) if alpha else bytes([0, 0, 0, 0])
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

# icons/star.svg (the emblem) is maintained by hand to match the emblem in index.html.

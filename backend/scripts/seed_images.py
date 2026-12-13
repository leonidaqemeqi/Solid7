"""Gives every account an illustrated profile photo and a cover banner, stored in the database.

Pictures are drawn here (no download, no image library): each account gets its own face, skin tone, hair,
clothing and background, chosen from its number, so running the script again gives the same pictures.
Accounts that already have a photo or a cover keep it, unless --force is given.

    .venv/Scripts/python.exe -m scripts.seed_images            # fill what is missing
    .venv/Scripts/python.exe -m scripts.seed_images --force    # redraw everything
"""
import math
import random
import struct
import sys
import zlib
from contextlib import closing

from app.db.connection import connect
from app.accounts.photos import new_version

SKINS = [(255, 224, 196), (241, 194, 160), (224, 172, 128), (198, 134, 90), (160, 102, 64), (112, 70, 44)]
HAIRS = [(38, 28, 22), (74, 48, 30), (122, 78, 40), (186, 140, 70), (220, 190, 120), (160, 160, 160), (150, 52, 32)]
CLOTHES = [(0, 87, 62), (38, 68, 43), (255, 202, 8), (70, 110, 160), (190, 80, 60), (120, 90, 150), (60, 140, 120), (230, 120, 50)]
BACKS = [(238, 246, 231), (255, 243, 212), (232, 240, 250), (250, 232, 226), (240, 234, 250), (226, 244, 240), (251, 248, 240)]
COVERS = [((0, 87, 62), (120, 180, 110)), ((38, 68, 43), (255, 202, 8)), ((0, 87, 62), (255, 202, 8)),
          ((60, 120, 100), (238, 246, 231)), ((30, 90, 120), (140, 200, 170)), ((180, 110, 40), (255, 220, 120)),
          ((90, 60, 120), (230, 170, 150)), ((0, 70, 60), (90, 170, 200))]


class Canvas:
    """A small RGB picture with anti-aliased shapes drawn from distance functions."""

    def __init__(self, w, h, color):
        self.w, self.h = w, h
        self.px = bytearray(bytes(color) * (w * h))

    def blend(self, x, y, color, a):
        if a <= 0:
            return
        i = (y * self.w + x) * 3
        p = self.px
        if a >= 1:
            p[i], p[i + 1], p[i + 2] = color
        else:
            p[i] = int(p[i] + (color[0] - p[i]) * a)
            p[i + 1] = int(p[i + 1] + (color[1] - p[i + 1]) * a)
            p[i + 2] = int(p[i + 2] + (color[2] - p[i + 2]) * a)

    def shape(self, sdf, box, color, opacity=1.0):
        """Fills where sdf(x, y) < 0 inside box = (x0, y0, x1, y1), with a one-pixel soft edge."""
        x0, y0, x1, y1 = (max(0, int(box[0]) - 1), max(0, int(box[1]) - 1),
                          min(self.w, int(box[2]) + 2), min(self.h, int(box[3]) + 2))
        for y in range(y0, y1):
            for x in range(x0, x1):
                d = sdf(x + 0.5, y + 0.5)
                if d < 0.5:
                    self.blend(x, y, color, min(1.0, 0.5 - d) * opacity)

    def png(self):
        raw = b"".join(b"\x00" + bytes(self.px[y * self.w * 3:(y + 1) * self.w * 3]) for y in range(self.h))

        def chunk(kind, data):
            return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)
        return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", self.w, self.h, 8, 2, 0, 0, 0))
                + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b""))


def ellipse(cx, cy, rx, ry):
    m = min(rx, ry)
    return lambda x, y: (math.hypot((x - cx) / rx, (y - cy) / ry) - 1) * m


def ebox(cx, cy, rx, ry):
    return cx - rx, cy - ry, cx + rx, cy + ry


def shade(c, f):
    return tuple(max(0, min(255, int(v * f))) for v in c)


def portrait(seed, size=256):
    """A friendly head-and-shoulders illustration."""
    r = random.Random(seed)
    skin, hair, cloth, back = r.choice(SKINS), r.choice(HAIRS), r.choice(CLOTHES), r.choice(BACKS)
    style = r.choice(["short", "long", "bun", "curly", "bald", "side"])
    c = Canvas(size, size, back)
    s = size / 256
    cx = 128 * s
    # soft background circle
    c.shape(ellipse(cx, 118 * s, 112 * s, 112 * s), ebox(cx, 118 * s, 112 * s, 112 * s), shade(back, 0.94))
    hx, hy, hrx, hry = cx, 112 * s, 46 * s, 54 * s
    if style == "long":
        c.shape(ellipse(cx, 150 * s, 66 * s, 92 * s), ebox(cx, 150 * s, 66 * s, 92 * s), hair)
    # shoulders and clothes
    c.shape(ellipse(cx, 278 * s, 104 * s, 92 * s), ebox(cx, 278 * s, 104 * s, 92 * s), cloth)
    neck = lambda x, y: max(abs(x - cx) - 17 * s, abs(y - 172 * s) - 18 * s)
    c.shape(neck, (cx - 18 * s, 152 * s, cx + 18 * s, 192 * s), shade(skin, 0.9))
    collar = lambda x, y: max(abs(x - cx) - (214 * s - y) * 0.45, y - 212 * s, 186 * s - y)
    c.shape(collar, (cx - 20 * s, 184 * s, cx + 20 * s, 214 * s), shade(skin, 0.9))
    if r.random() < 0.5:  # volunteer vest stripe
        c.shape(lambda x, y: abs(x - (cx - 44 * s)) - 6 * s, (cx - 52 * s, 196 * s, cx - 36 * s, size), (255, 202, 8))
    # ears and head
    for ex in (cx - hrx, cx + hrx):
        c.shape(ellipse(ex, 118 * s, 9 * s, 13 * s), ebox(ex, 118 * s, 9 * s, 13 * s), shade(skin, 0.95))
    c.shape(ellipse(hx, hy, hrx, hry), ebox(hx, hy, hrx, hry), skin)
    # hair on top
    top = ellipse(hx, hy - 6 * s, hrx + 5 * s, hry + 2 * s)
    if style in ("short", "long", "bun", "side"):
        cut = (98 if style != "side" else 92) * s
        tilt = 0.25 if style == "side" else 0
        c.shape(lambda x, y: max(top(x, y), y - cut - (x - hx) * tilt), ebox(hx, hy - 6 * s, hrx + 5 * s, hry + 2 * s), hair)
    if style == "bun":
        c.shape(ellipse(hx, 52 * s, 20 * s, 18 * s), ebox(hx, 52 * s, 20 * s, 18 * s), hair)
    if style == "curly":
        for i in range(9):
            a = math.pi * (0.95 + i * 0.135)
            px, py = hx + math.cos(a) * 44 * s, hy - 8 * s + math.sin(a) * 50 * s
            c.shape(ellipse(px, py, 17 * s, 17 * s), ebox(px, py, 17 * s, 17 * s), hair)
    # face
    eye = (40, 30, 30)
    for ex in (hx - 17 * s, hx + 17 * s):
        c.shape(ellipse(ex, 118 * s, 4.5 * s, 5.5 * s), ebox(ex, 118 * s, 4.5 * s, 5.5 * s), eye)
        c.shape(ellipse(ex, 136 * s, 8 * s, 5 * s), ebox(ex, 136 * s, 8 * s, 5 * s), (240, 130, 120), 0.25)
    smile = lambda x, y: max(abs(math.hypot(x - hx, y - 124 * s) - 20 * s) - 2.2 * s, 136 * s - y)
    c.shape(smile, (hx - 24 * s, 134 * s, hx + 24 * s, 148 * s), shade(skin, 0.55))
    if r.random() < 0.25:  # glasses
        for ex in (hx - 17 * s, hx + 17 * s):
            ring = lambda x, y, ex=ex: abs(math.hypot(x - ex, y - 118 * s) - 12 * s) - 1.6 * s
            c.shape(ring, (ex - 15 * s, 103 * s, ex + 15 * s, 133 * s), (50, 50, 50))
        c.shape(lambda x, y: max(abs(x - hx) - 5 * s, abs(y - 116 * s) - 1.4 * s), (hx - 6 * s, 113 * s, hx + 6 * s, 119 * s), (50, 50, 50))
    return c.png()


def cover(seed, w=960, h=320):
    """A soft gradient banner with light circles and a wave, in the brand tones."""
    r = random.Random(seed * 7919 + 13)
    a, b = r.choice(COVERS)
    c = Canvas(w, h, a)
    px = c.px
    angle = r.uniform(0.2, 0.8)
    for y in range(h):
        for x in range(w):
            t = min(1.0, max(0.0, (x * math.cos(angle) + y * math.sin(angle) * 3) / (w * 1.1)))
            i = (y * w + x) * 3
            px[i] = int(a[0] + (b[0] - a[0]) * t)
            px[i + 1] = int(a[1] + (b[1] - a[1]) * t)
            px[i + 2] = int(a[2] + (b[2] - a[2]) * t)
    for _ in range(7):
        rad = r.uniform(30, 150)
        cx, cy = r.uniform(0, w), r.uniform(0, h)
        c.shape(ellipse(cx, cy, rad, rad), ebox(cx, cy, rad, rad), (255, 255, 255), r.uniform(0.06, 0.16))
    phase, amp = r.uniform(0, 6.3), r.uniform(12, 26)
    wave = lambda x, y: (h * 0.78 + math.sin(x / w * 2 * math.pi * 1.5 + phase) * amp) - y
    c.shape(wave, (0, h * 0.78 - amp - 2, w, h), (255, 255, 255), 0.18)
    for _ in range(5):  # small leaves
        lx, ly, lr = r.uniform(0, w), r.uniform(0, h * 0.7), r.uniform(10, 22)
        c.shape(ellipse(lx, ly, lr, lr * 0.45), ebox(lx, ly, lr, lr * 0.45), (255, 255, 255), 0.22)
    return c.png()


def main(force=False):
    with closing(connect()) as db, db:
        ids = [row[0] for row in db.execute("SELECT id FROM accounts ORDER BY id")]
        done = {"photos": 0, "covers": 0}
        for account in ids:
            for table, key, draw in (("profile_photos", "photos", portrait), ("profile_covers", "covers", cover)):
                if not force and db.execute(f"SELECT 1 FROM {table} WHERE account_id=?", (account,)).fetchone():
                    continue
                db.execute(f"""INSERT INTO {table}(account_id,mime,data,version) VALUES(?,'image/png',?,?)
                               ON CONFLICT(account_id) DO UPDATE SET mime=excluded.mime, data=excluded.data,
                               version=max(excluded.version, version+1), updated_at=CURRENT_TIMESTAMP""",
                           (account, draw(account), new_version()))
                done[key] += 1
            print(f"compte {account} prêt", flush=True)
        print(f"{done['photos']} photos et {done['covers']} couvertures ajoutées pour {len(ids)} comptes.")


if __name__ == "__main__":
    main(force="--force" in sys.argv)

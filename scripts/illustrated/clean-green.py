"""Take the green screen's tint out of the turn's in-between views.

    python3 scripts/illustrated/clean-green.py SHEET.webp OUT.webp     (OUT is lossless)

No dog has green fur. Where a pixel is greener than his own light fur it takes that fur's colour at the same
brightness. The authored views (every fourth from 48) are left exactly as drawn.
Self-check: no cleaned view keeps more green than his authored ones do (about 130 px, in dark fur), and nothing else in the sheet changes.
"""
import sys
import cv2
import numpy as np

T, VIEWS = 320, [i for i in range(48, 80) if i % 4]
def box(i): return np.s_[i // 12 * T:(i // 12 + 1) * T, i % 12 * T:(i % 12 + 1) * T]
def green(t): return int(((t[..., 3] > 200) & (t[..., 1] > t[..., 2] - 2) & (t[..., 1] - t[..., 0] > 14) & (t[..., 1] > 70)).sum())

def clean(t):
    b, g, r, a = (t[..., k] for k in range(4))
    fur = np.median(t[(a > 250) & (r > 215) & (g > 190)][:, :3], 0)
    bright = np.maximum(r, g)
    own = bright[..., None] * (fur / fur.max()) ** (1 + np.minimum(1.2, 3 * (1 - bright / 255)))[..., None]   # his shaded fur is warmer
    plain = bright * (fur[1] - fur[2]) / fur.max()
    extra = (g - r) - plain                                # how much greener than his fur
    tint = np.clip((extra - 2) / 5, 0, 1) * np.clip((g - b - 4) / 6, 0, 1)
    tint = np.maximum(tint, np.clip(cv2.GaussianBlur(tint, (0, 0), 2) * 1.6 - .2, 0, 1) * (bright > 150))[..., None]
    out = t.copy()
    out[..., :3] = t[..., :3] * (1 - tint) + own * tint
    return out

if __name__ == '__main__':
    was = cv2.imread(sys.argv[1], -1).astype(np.float32)
    now = was.copy()
    for i in VIEWS: now[box(i)] = clean(was[box(i)])
    now = np.rint(now).clip(0, 255).astype(np.uint8)
    left = max(green(now[box(i)].astype(np.float32)) for i in VIEWS)
    print(sys.argv[1], 'most green in a view:', max(green(was[box(i)]) for i in VIEWS), '->', left)
    assert left <= 130
    rest = now.astype(np.float32) != was
    for i in VIEWS: rest[box(i)] = False
    assert not rest.any()
    cv2.imwrite(sys.argv[2], now, [cv2.IMWRITE_WEBP_QUALITY, 101])

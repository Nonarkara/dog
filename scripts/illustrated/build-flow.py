#!/usr/bin/env python3
"""Motion maps for the movement sheets: how every pixel travels to the NEXT drawing.

    python3 scripts/illustrated/build-flow.py [dog ...]      write public/dogs/motion/<dog>-flow.webp
    python3 scripts/illustrated/build-flow.py --check        hold out known drawings and report the error

Build-time only: needs opencv-python and numpy. It draws nothing and invents no art.
src/components/motionFlow.json records which dogs have a map and what follows each tile,
so the app and this file cannot disagree.
One cell per atlas tile, same 12 x 11 layout. A cell describes the halfway moment
between tile i and following(i):
    R,G  travel across/down, as a share of the tile: (value-128)/127*REACH
    B    trust: above SURE = blend both drawings, below = they disagree here, so change over at once
"""
import json
import sys
import cv2
import numpy as np

TILE, COLS, ROWS, CELL, REACH = 320, 12, 11, 40, .25
DIS = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
DIS.setFinestScale(0)
SURE = .6   # poseBridge.ts uses the same number
Y, X = np.mgrid[0:TILE, 0:TILE].astype(np.float32)

# Halfway between two authored turn drawings the interpolator smeared the face, legs
# and tail together. Those drawings are passed over: 5 travels straight to 7.
# 21 and 25 are Expo's: a see-through muzzle and a ghost ear. Check each dog's own before adding him.
SMEARED = {6, 10, 18, 21, 22, 25, 26, 30}

# Coming toward you, half the drawings have cut or smeared legs. Six are whole: three on each leg,
# so his steps stay even. The away drawings are whole on one leg only and get no such cycle.
TOWARD = [95, 80, 81, 87, 88, 89]

def following(i):
    if i == 38: return 40                         # Expo's front paw dissolves into a curl on 118, 39 and 119
    if i in TOWARD: return TOWARD[(TOWARD.index(i) + 1) % 6]
    if i < 32: return (i + 1) % 32
    if i < 48: return i + 80                      # authored walk drawing -> its in-between
    if i < 80:
        k = (i - 47) % 32
        while k in SMEARED: k = (k + 1) % 32
        return 48 + k
    if i < 96: return 80 + (i - 79) % 16
    if i < 112: return 96 + (i - 95) % 16
    return 32 + (i - 111) % 16                    # in-between -> the next authored drawing

def at(field, dx, dy): return cv2.remap(field, X + dx, Y + dy, cv2.INTER_LINEAR)
def grey(a): return np.clip((a[..., :3].mean(2) * .7 + a[..., 3] * .3) * 255, 0, 255).astype(np.uint8)

def halfway(a, b):
    """Travel seen from the middle, and how far the two drawings disagree there."""
    f, r = DIS.calc(grey(a), grey(b), None), DIS.calc(grey(b), grey(a), None)
    m = (f - r) / 2
    for _ in range(4):
        m = (at(f, -m[..., 0] / 2, -m[..., 1] / 2) - at(r, m[..., 0] / 2, m[..., 1] / 2)) / 2
    m = cv2.GaussianBlur(m, (0, 0), 2.5)
    apart = np.abs(at(a, *(-m.transpose(2, 0, 1) / 2)) - at(b, *(m.transpose(2, 0, 1) / 2))).mean(2)
    return m, apart

def cell(a, b):
    m, apart = halfway(a, b)
    ink = np.maximum(a[..., 3], b[..., 3]) > .1
    still = np.abs(a - b).mean(2)[ink].mean()
    if apart[ink].mean() > still * .8: m[:] = 0; apart = np.abs(a - b).mean(2)   # the travel explains nothing: do not move
    trust = 1 - np.clip((cv2.GaussianBlur(apart, (0, 0), 4) - .04) / .10, 0, 1)
    # Doubt spreads: a lone trusted rim round a doubtful part would linger as a thread of the old drawing.
    trust = cv2.GaussianBlur(cv2.erode(trust.astype(np.float32), np.ones((25, 25))), (0, 0), 5)
    m *= .25 + .75 * trust[..., None]
    small = cv2.resize(np.dstack([m / TILE, trust]), (CELL, CELL), interpolation=cv2.INTER_AREA)
    small[..., :2] = np.clip(small[..., :2] / REACH, -1, 1)
    return small

def blend(a, b, c, t):
    """Exactly what the shader does."""
    c = cv2.resize(c, (TILE, TILE), interpolation=cv2.INTER_LINEAR)
    m, v = c[..., :2] * REACH * TILE, c[..., 2]
    k = np.clip((t - .5) / np.where(v > SURE, v, .001) + .5, 0, 1)[..., None]
    return at(a, -m[..., 0] * t, -m[..., 1] * t) * (1 - k) + at(b, m[..., 0] * (1 - t), m[..., 1] * (1 - t)) * k

def tiles(dog):
    s = cv2.imread(f'public/dogs/motion/{dog}-motion.webp', cv2.IMREAD_UNCHANGED).astype(np.float32) / 255
    s[..., :3] *= s[..., 3:]
    return [s[i // COLS * TILE:(i // COLS + 1) * TILE, i % COLS * TILE:(i % COLS + 1) * TILE].copy() for i in range(128)]

if __name__ == '__main__':
    check, dogs = '--check' in sys.argv, [a for a in sys.argv[1:] if a[0] != '-'] or ['expo', 'hachiku', 'mali', 'oreo', 'paolo']
    made = []
    for dog in dogs:
        t = tiles(dog)
        if check:
            for name, held in {'walk': range(32, 48), 'run': range(32), 'turn': range(48, 80), 'toward': range(80, 96), 'away': range(96, 112)}.items():
                before, after = [], []
                for i in held:
                    j = following(i); k = following(j); ink = t[j][..., 3] > .1
                    before.append(np.abs(t[i] - t[j])[ink].mean() * 255); after.append(np.abs(blend(t[i], t[k], cell(t[i], t[k]), .5) - t[j])[ink].mean() * 255)
                print(f'{dog:8}{name:7} held {np.mean(before):5.1f}  blended {np.mean(after):5.1f}  worst {max(after):5.1f}')
                assert np.mean(after) < np.mean(before) * .75, f'{dog} {name}: the map no longer earns its place'
            continue
        out = np.zeros((ROWS * CELL, COLS * CELL, 3), np.uint8); reach = 0
        for i in range(128):
            c = cell(t[i], t[following(i)]); reach = max(reach, np.abs(c[..., :2]).max())
            r, q = i // COLS * CELL, i % COLS * CELL
            out[r:r + CELL, q:q + CELL] = np.dstack([c[..., 2] * 255, c[..., 1] * 127 + 128, c[..., 0] * 127 + 128]).round().astype(np.uint8)
        cv2.imwrite(f'public/dogs/motion/{dog}-flow.webp', out, [cv2.IMWRITE_WEBP_QUALITY, 101])
        print(dog, 'longest travel', round(float(reach * REACH), 3), 'of a tile')
        made.append(dog)
    if made:
        path = 'src/components/motionFlow.json'
        try: made = sorted({*json.load(open(path))['dogs'], *made})
        except FileNotFoundError: pass
        json.dump({'dogs': made, 'reach': REACH, 'cell': CELL, 'next': [following(i) for i in range(128)]}, open(path, 'w'), separators=(',', ':'))

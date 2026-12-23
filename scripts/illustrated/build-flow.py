#!/usr/bin/env python3
"""Motion maps for the movement sheets: how every pixel travels to the NEXT drawing.

    python3 scripts/illustrated/build-flow.py [dog ...]      write public/dogs/motion/<dog>-flow.webp
    python3 scripts/illustrated/build-flow.py --check        hold out known drawings and report the error

Build-time only: needs opencv-python and numpy. It draws nothing and invents no art.
src/components/motionFlow.json records which dogs have a map and what follows each tile,
so the app and this file cannot disagree.
One cell per atlas tile, same 12 x 11 layout. A cell describes the halfway moment
between tile i and following(dog, i):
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

# Drawings passed over, dog by dog, found by eye on a flat ground: halfway between two
# authored drawings the interpolator smeared a face, a tail or a leg, or left a paw as a curl.
# The drawing before a gap travels straight to the one after it.
DAMAGED = {
    'expo': {118, 39, 119, 54, 58, 66, 69, 70, 73, 74, 78},
    'paolo': {112, 33, 113, 114, 35, 37, 118, 39, 124, 45, 127, 53, 54, 57, 58, 66, 69, 70, 71, 74, 75, 78, 86, 87, 94, 99, 102, 107},
    'oreo': {112, 33, 35, 53, 54, 57, 58, 59, 66, 69, 70, 71, 74, 78, 102, 110},
    'mali': {33, 116, 37, 117, 43, 123, 124, 45, 47, 127, 54, 58, 66, 69, 70, 71, 73, 74, 75, 78, 98, 102, 106, 110},
    'hachiku': {37, 39, 45, 47, 54, 57, 58, 65, 66, 74, 78, 79, 86, 87, 94, 98, 103, 106, 110},
}
# Coming toward you, half the drawings have cut or smeared legs. These dogs have six whole ones,
# three on each leg, so their steps stay even and they can also back away. Paolo and Hachiku have
# whole drawings on one leg only.
TOWARD = {'expo': [95, 80, 81, 87, 88, 89], 'mali': [95, 80, 81, 87, 88, 89], 'oreo': [81, 83, 84, 91, 92, 93]}

# His two views from behind are drawn in each other's place: in tile order his head jumps to the
# other side halfway round. The far side of his turn is played the other way.
SWAPPED = ['hachiku']

# Wide gaps in a turn where half-blended drawings show him two faces. The whole dog leans across
# the gap and the drawing changes once, in the middle.
ONCE = {'paolo': {52, 56}, 'oreo': {73}, 'mali': {77}, 'hachiku': {53}}

def step(dog, i):
    if i < 32: return (i + 1) % 32
    if i < 48: return i + 80                      # authored walk drawing -> its in-between
    if i < 80:
        if dog in SWAPPED and i >= 64: return 79 if i == 64 else 48 if i == 65 else i - 1
        return 48 + (i - 47) % 32
    if i < 96: return 80 + (i - 79) % 16
    if i < 112: return 96 + (i - 95) % 16
    return 32 + (i - 111) % 16                    # in-between -> the next authored drawing

def following(dog, i):
    toward = TOWARD.get(dog)
    if toward and 80 <= i < 96: return toward[(toward.index(i) + 1) % 6] if i in toward else toward[0]
    i = step(dog, i)
    while i in DAMAGED[dog]: i = step(dog, i)
    return i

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

def cell(a, b, once=False):
    m, apart = halfway(a, b)
    if once: m = cv2.GaussianBlur(m, (0, 0), 40); apart[:] = 1
    ink = np.maximum(a[..., 3], b[..., 3]) > .1
    still = np.abs(a - b).mean(2)[ink].mean()
    if not once and apart[ink].mean() > still * .8: m[:] = 0; apart = np.abs(a - b).mean(2)   # the travel explains nothing: do not move
    trust = 1 - np.clip((cv2.GaussianBlur(apart, (0, 0), 4) - .04) / .10, 0, 1)
    # Doubt spreads: a lone trusted rim round a doubtful part would linger as a thread of the old drawing.
    trust = cv2.GaussianBlur(cv2.erode(trust.astype(np.float32), np.ones((25, 25))), (0, 0), 5)
    if not once: m *= .25 + .75 * trust[..., None]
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
                    j = following(dog, i); k = following(dog, j); ink = t[j][..., 3] > .1
                    before.append(np.abs(t[i] - t[j])[ink].mean() * 255); after.append(np.abs(blend(t[i], t[k], cell(t[i], t[k]), .5) - t[j])[ink].mean() * 255)
                print(f'{dog:8}{name:7} held {np.mean(before):5.1f}  blended {np.mean(after):5.1f}  worst {max(after):5.1f}')
                # A six-drawing walk toward you swaps legs at the held-out step, which nothing can predict: only ask that it is no worse.
                assert np.mean(after) < np.mean(before) * (1 if name == 'toward' else .75), f'{dog} {name}: the map no longer earns its place'
            continue
        out = np.zeros((ROWS * CELL, COLS * CELL, 3), np.uint8); reach = 0
        for i in range(128):
            c = cell(t[i], t[following(dog, i)], i in ONCE.get(dog, ())); reach = max(reach, np.abs(c[..., :2]).max())
            r, q = i // COLS * CELL, i % COLS * CELL
            out[r:r + CELL, q:q + CELL] = np.dstack([c[..., 2] * 255, c[..., 1] * 127 + 128, c[..., 0] * 127 + 128]).round().astype(np.uint8)
        cv2.imwrite(f'public/dogs/motion/{dog}-flow.webp', out, [cv2.IMWRITE_WEBP_QUALITY, 101])
        print(dog, 'longest travel', round(float(reach * REACH), 3), 'of a tile')
        made.append(dog)
    if made:
        path = 'src/components/motionFlow.json'
        try: made = sorted({*json.load(open(path))['dogs'], *made})
        except FileNotFoundError: pass
        json.dump({'dogs': made, 'reach': REACH, 'cell': CELL, 'backs': sorted(TOWARD), 'swapped': SWAPPED, 'next': {d: [following(d, i) for i in range(128)] for d in made}}, open(path, 'w'), separators=(',', ':'))

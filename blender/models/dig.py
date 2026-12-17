"""Dig comics models: models/dig-crew.glb (and, later, models/dig-<set>.glb).

The crew are four figurines posed by code (js/learn/dig/pose.js), so the node names and origins are a contract
(tools/dig-models-check.mjs checks the names). In three.js terms, metres, each figure facing +z:
  pip, mica, flint     root, origin between the feet, about 1.5 m tall
    <who>-head         origin at the neck; children <who>-face-<mood> (code shows one) and <who>-head-top
    <who>-arm-l/-r     origins at the shoulders, hanging along -y (arm-r is the figure's right: three.js -x)
      tools            children of <who>-arm-r, built where the hand holds them in their pose, turned back
                       onto the hanging arm (pose.js TOOLS); pip-lamp rides the hard hat
  geode                root at the rock's centre: geode-shell, geode-crystals, geode-eye (material
                       'geode-eye', emissive gold, which code recolours), geode-top

Run: blender -b --python blender/models/dig.py -- crew
"""
import math
import os
import sys
import random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import dig_kit as K  # noqa: E402
from common import reset, bake, export, ground, lathe  # noqa: E402

TEX = 256  # one small AO bake per body and head (arms move, so none there) keeps the crew under 400 KB

MOODS = ['happy', 'confused', 'thinking', 'surprised', 'worried', 'proud']
NECK = 0.95          # y of the neck pivot
HY = 1.18            # head centre
FRONT = 0.20         # the head's flat front (three.js z)
SH = (0.30, 0.86)    # shoulder x (each side) and y
ARM = 0.42           # shoulder to the middle of the hand
HOLD, DIG = -1.1, -1.3  # pose.js POSE_RIG armR x turns for 'hold' and 'dig'


# ---------------------------------------------------------------- shared figure parts

def face(who, mood, brow_color, brow_w=0.018):
    """The six moods as flat painted marks on the head's front: bead eyes, brow bars, a mouth."""
    ink, mouth, shine = K.mat('ink', K.INK, 0.3), K.mat('mouth', K.MOUTH, 0.5), K.mat('shine', K.SHINE, 0.3)
    brow = K.mat(f'{who}-brow', brow_color, 0.7)
    y = lambda v: HY + v  # noqa: E731
    marks, shines = [], []  # (outline, material); eye highlights

    def eyes(dx=0.0, dy=0.015, rx=0.027, ry=0.037, sizes=None):
        for i, sx in enumerate((-1, 1)):
            ex, ey = sx * 0.085 + dx, dy
            erx, ery = sizes[i] if sizes else (rx, ry)
            marks.append((K.ellipse(ex, y(ey), erx, ery), ink))
            shines.append(K.ellipse(ex + erx * 0.35, y(ey + ery * 0.38), erx * 0.32, ery * 0.28))

    if mood == 'happy':
        eyes()
        for sx in (-1, 1):
            marks.append((K.arc(sx * 0.085, y(0.04), 0.05, 55, 125, brow_w), brow))
        marks.append((K.ellipse(0, y(-0.062), 0.062, 0.05, 14, 180, 360), mouth))
    elif mood == 'confused':
        eyes(sizes=[(0.027, 0.024), (0.03, 0.041)])
        marks.append((K.bar(0.085, y(0.09), 0.075, brow_w, 14), brow))
        marks.append((K.bar(-0.085, y(0.058), 0.07, brow_w, -10), brow))
        marks.append((K.wave(0.012, y(-0.082), 0.1, 0.011, 0.016, deg=-6), mouth))
    elif mood == 'thinking':
        eyes(dx=0.014, dy=0.028, rx=0.024, ry=0.033)
        marks.append((K.arc(0.095, y(0.05), 0.045, 50, 130, brow_w), brow))
        marks.append((K.bar(-0.08, y(0.07), 0.068, brow_w, 0), brow))
        marks.append((K.bar(0.04, y(-0.082), 0.065, 0.017, 9), mouth))
    elif mood == 'surprised':
        eyes(rx=0.031, ry=0.045, dy=0.02)
        for sx in (-1, 1):
            marks.append((K.arc(sx * 0.088, y(0.062), 0.046, 50, 130, brow_w), brow))
        marks.append((K.ellipse(0, y(-0.088), 0.03, 0.038), mouth))
    elif mood == 'worried':
        eyes(rx=0.025, ry=0.033, dy=0.008)
        for sx in (-1, 1):
            marks.append((K.bar(sx * 0.085, y(0.068), 0.072, brow_w, -sx * 20), brow))
        marks.append((K.arc(0, y(-0.118), 0.046, 35, 145, 0.017), mouth))
    elif mood == 'proud':
        for sx in (-1, 1):
            marks.append((K.arc(sx * 0.085, y(-0.002), 0.03, 15, 165, 0.018), ink))
            marks.append((K.bar(sx * 0.088, y(0.076), 0.072, brow_w, sx * 11), brow))
        marks.append((K.arc(0.01, y(-0.028), 0.066, 215, 325, 0.019), mouth))
    parts = [K.flat(f'{who}-{mood}', o, FRONT + 0.012, m) for o, m in marks]
    parts += [K.flat(f'{who}-{mood}-shine', o, FRONT + 0.016, shine, depth=0.006) for o in shines]
    return K.node(f'{who}-face-{mood}', parts, (0, NECK, 0))


def head_base(who, skin, blush):
    s = K.mat(f'{who}-skin', skin, 0.55)
    b = K.mat(f'{who}-blush', blush, 0.6)
    parts = [K.rbox(f'{who}-skull', (0.46, 0.44, 0.40), (0, HY, 0), s, r=0.1, segs=3),
             K.cylinder(f'{who}-neck', 0.075, 0.1, (0, NECK + 0.02, 0), 'y', s, verts=12)]
    for sx in (-1, 1):
        parts.append(K.ball(f'{who}-ear', 0.05, (sx * 0.232, HY - 0.01, -0.01), s, scale=(0.55, 1, 0.9), segs=12))
        parts.append(K.flat(f'{who}-cheek', K.ellipse(sx * 0.122, HY - 0.052, 0.026, 0.015), FRONT + 0.006, b, depth=0.008))
    return parts


def legs(who, pants, boots, top=0.45):
    p, b = K.mat(f'{who}-pants', pants, 0.75), K.mat(f'{who}-boots', boots, 0.5)
    out = []
    for sx in (-1, 1):
        out.append(K.rbox(f'{who}-boot', (0.19, 0.12, 0.28), (sx * 0.11, 0.06, 0.03), b, r=0.045))
        out.append(K.rbox(f'{who}-leg', (0.17, top - 0.1, 0.21), (sx * 0.105, 0.1 + (top - 0.1) / 2, 0), p, r=0.05))
    return out


def arm(who, side, sleeve, hand, cuff=None):
    """One arm hanging from its shoulder: a round shoulder cap, a sleeve, a cuff and a mitten hand."""
    x = side * SH[0]
    s, h = K.mat(f'{who}-sleeve', sleeve, 0.72), K.mat(f'{who}-skin', hand, 0.55)
    c = K.mat(f'{who}-cuff', cuff, 0.7) if cuff else s
    parts = [K.ball(f'{who}-shoulder', 0.088, (x, SH[1], 0), s),
             K.cylinder(f'{who}-sleeve', 0.068, 0.32, (x, SH[1] - 0.16, 0), 'y', s, verts=12, r2=0.08),
             K.cylinder(f'{who}-cuff', 0.074, 0.04, (x, SH[1] - 0.33, 0), 'y', c, verts=12, bevel=0.01),
             K.ball(f'{who}-hand', 0.07, (x, SH[1] - ARM, 0.005), h, scale=(0.95, 1.1, 1))]
    return K.node(f'{who}-arm-{"l" if side > 0 else "r"}', parts, (x, SH[1], 0))


def tool(name, parts, rx):
    """A tool built in the posed hand, turned back onto the hanging right arm."""
    o = K.node(name, parts, (-SH[0], SH[1] - ARM, 0))
    return K.unpose(o, (-SH[0], SH[1], 0), rx)


def finish(who, body, head, faces, arms, tools, top_y, extra_head=()):
    root = K.node(who, body)
    head = K.node(f'{who}-head', head, (0, NECK, 0))
    K.attach(head, root)
    for f in faces:
        K.attach(f, head)
    for e in extra_head:
        K.attach(e, head)
    K.attach(K.empty(f'{who}-head-top', (0, top_y, 0)), head)
    for a in arms:
        K.attach(a, root)
    for t in tools:
        K.attach(t, arms[1])
    return root


# ---------------------------------------------------------------- Pip: the apprentice

def pip():
    shirt, vest = K.mat('pip-shirt', '#5E6B3E', 0.75), K.mat('pip-vest', '#EA5512', 0.6)
    band, belt = K.mat('pip-band', '#E4E0D6', 0.28, metal=0.4), K.mat('pip-belt', '#4A3020', 0.6)
    body = legs('pip', '#5A3E2B', '#3B2A20') + [
        K.rbox('pip-torso', (0.48, 0.52, 0.30), (0, 0.69, 0), shirt, r=0.08),
        K.rbox('pip-vest', (0.5, 0.40, 0.32), (0, 0.70, 0), vest, r=0.07),
        K.rbox('pip-zip', (0.014, 0.37, 0.328), (0, 0.70, 0), belt, r=0.005),
        K.rbox('pip-belt', (0.49, 0.055, 0.31), (0, 0.475, 0), belt, r=0.02)]
    for y in (0.6, 0.675):
        body.append(K.rbox('pip-band', (0.506, 0.034, 0.326), (0, y, 0), band, r=0.012))
    for sx in (-1, 1):  # the vest's shoulder straps carry the band up over the chest
        body.append(K.rbox('pip-strap', (0.034, 0.2, 0.326), (sx * 0.12, 0.79, 0), band, r=0.012))

    hat = K.mat('pip-hat', '#F4B41A', 0.32, coat=0.5)
    hair = K.mat('pip-hair', '#6B4226', 0.8)
    dome = [(0.272, 1.30), (0.27, 1.36), (0.258, 1.41), (0.228, 1.46), (0.18, 1.50), (0.10, 1.525), (0.0, 1.532)]
    head = head_base('pip', '#E2A877', '#E58A6E') + [
        lathe('pip-dome', dome, (0, 0, 0), hat, segs=20),
        lathe('pip-brim', [(0.0, 1.292), (0.295, 1.292), (0.31, 1.305), (0.296, 1.318), (0.0, 1.318)], (0, 0, 0), hat, segs=20),
        K.rbox('pip-peak', (0.26, 0.022, 0.12), (0, 1.298, 0.27), hat, r=0.01)]
    # the ridge over the crown, front to back: the dome's profile as a band, stood on edge along the middle
    out = [(r * 1.06, 1.30 + (y - 1.30) * 1.07) for r, y in dome]
    inn = [(r * 0.95, 1.30 + (y - 1.30) * 0.95) for r, y in dome]
    band_pts = out + [(-r, y) for r, y in out[-2::-1]] + [(-r, y) for r, y in inn[:-1]] + inn[::-1]
    ridge = K.prism('pip-ridge', band_pts, 0.055, hat, bevel=0.008)
    ridge.rotation_euler = (0, 0, 1.5708)  # outline x becomes three.js depth
    head.append(ridge)
    for sx in (-1, 1):
        head.append(K.rbox('pip-tuft', (0.05, 0.1, 0.2), (sx * 0.228, 1.255, -0.03), hair, r=0.02))
    head.append(K.rbox('pip-nape', (0.4, 0.1, 0.06), (0, 1.25, -0.195), hair, r=0.025))

    lens = K.mat('pip-lamp-glow', '#FFE6A8', 0.2, emit='#FFD98A', strength=2.0)
    dark = K.mat('pip-lamp-case', '#3A2E26', 0.45)
    lamp = K.node('pip-lamp', [K.cylinder('pip-lamp-case', 0.05, 0.06, (0, 1.405, 0.275), 'z', dark, verts=12, bevel=0.008),
                              K.cylinder('pip-lamp-lens', 0.038, 0.012, (0, 1.405, 0.306), 'z', lens, verts=12)], (0, 1.405, 0.275))

    # Tools: a hand lantern (hold) and a pick (dig)
    H = K.posed_hand((-SH[0], SH[1], 0), ARM, HOLD)
    glass = K.mat('pip-lantern-glass', '#FFD78A', 0.15, emit='#FFC870', strength=1.5)
    tin = K.mat('pip-lantern', '#7A4A2A', 0.45, metal=0.3)
    hx, hy, hz = H
    lantern = tool('pip-lamp-hand', [
        K.tube('bail-a', (hx - 0.045, hy - 0.06, hz), (hx, hy + 0.01, hz), 0.008, tin),
        K.tube('bail-b', (hx + 0.045, hy - 0.06, hz), (hx, hy + 0.01, hz), 0.008, tin),
        K.cylinder('cap', 0.055, 0.03, (hx, hy - 0.075, hz), 'y', tin, verts=12, r2=0.035, bevel=0.005),
        K.ball('globe', 0.055, (hx, hy - 0.15, hz), glass, scale=(1, 1.25, 1), segs=12),
        K.tube('cage-a', (hx - 0.05, hy - 0.09, hz), (hx - 0.05, hy - 0.21, hz), 0.007, tin),
        K.tube('cage-b', (hx + 0.05, hy - 0.09, hz), (hx + 0.05, hy - 0.21, hz), 0.007, tin),
        K.cylinder('base', 0.062, 0.035, (hx, hy - 0.225, hz), 'y', tin, verts=12, bevel=0.006)], HOLD)
    wood_m, slate = K.mat('handle', '#8A5A34', 0.55), K.mat('pick-head', '#5C5752', 0.4, metal=0.5)
    H = K.posed_hand((-SH[0], SH[1], 0), ARM, DIG)
    pick = tool('pip-pick', _swing(H, wood_m, slate, 'pick'), DIG)

    return finish('pip', body, head, [face('pip', m, '#5A3A22') for m in MOODS],
                  [arm('pip', 1, '#5E6B3E', '#E2A877'), arm('pip', -1, '#5E6B3E', '#E2A877')],
                  [lantern, pick], 1.54, [lamp])


def _swing(H, handle, head, kind):
    """A long-handled tool gripped in the posed hand, handle running down and forward, head at its end."""
    d = (0.0, -0.86, 0.51)       # down and forward
    n = (0.0, 0.51, 0.86)        # across the handle, in the same plane
    at = lambda t, u=0.0: tuple(H[i] + d[i] * t + n[i] * u for i in range(3))  # noqa: E731
    parts = [K.tube('haft', at(-0.08), at(0.5), 0.017, handle)]
    e = at(0.5)
    if kind == 'pick':
        parts += [K.ball('collar', 0.03, e, head, segs=10),
                  K.crystal('point-a', at(0.5, -0.01), at(0.53, -0.2), 0.024, head, sides=5),
                  K.crystal('point-b', at(0.5, 0.01), at(0.47, 0.19), 0.024, head, sides=5)]
    elif kind == 'hammer':
        parts += [K.rbox('face', (0.05, 0.06, 0.06), at(0.51, -0.06), head, r=0.008),
                  K.crystal('peen', at(0.5, 0.0), at(0.5, 0.15), 0.026, head, sides=4)]
    return parts


# ---------------------------------------------------------------- Mica: the field engineer

def mica():
    shirt = '#E3C48A'
    sapph, sapph_d = K.mat('mica-overalls', '#2F55A4', 0.7), K.mat('mica-overalls-dark', '#223F7E', 0.7)
    leather, leather_d = K.mat('mica-belt', '#7A4A2C', 0.55), K.mat('mica-pouch', '#5E3820', 0.6)
    gold = K.mat('mica-button', '#D2AE4E', 0.3, metal=1.0)
    body = legs('mica', '#2F55A4', '#4A3426') + [
        K.rbox('mica-torso', (0.48, 0.52, 0.30), (0, 0.69, 0), K.mat('mica-shirt', shirt, 0.75), r=0.08),
        K.rbox('mica-hips', (0.5, 0.2, 0.32), (0, 0.53, 0), sapph, r=0.06),
        K.rbox('mica-bib', (0.32, 0.25, 0.04), (0, 0.72, 0.142), sapph, r=0.015),
        K.rbox('mica-pocket', (0.13, 0.09, 0.012), (0, 0.71, 0.166), sapph_d, r=0.005),
        K.rbox('mica-belt', (0.52, 0.06, 0.34), (0, 0.46, 0), leather, r=0.02),
        K.rbox('mica-buckle', (0.075, 0.062, 0.02), (0, 0.46, 0.172), gold, r=0.006)]
    for sx in (-1, 1):
        body += [K.rbox('mica-strap', (0.055, 0.16, 0.02), (sx * 0.12, 0.88, 0.143), sapph, r=0.006),
                 K.rbox('mica-strap-back', (0.055, 0.3, 0.02), (sx * 0.12, 0.8, -0.153), sapph, r=0.006),
                 K.ball('mica-button', 0.017, (sx * 0.12, 0.83, 0.166), gold, segs=10),
                 K.rbox('mica-pouch', (0.11, 0.13, 0.07), (sx * 0.15, 0.4, 0.17), leather_d, r=0.015),
                 K.rbox('mica-pouch-side', (0.07, 0.15, 0.1), (sx * 0.275, 0.4, -0.1), leather_d, r=0.015)]
    # tools standing in the front pouches: a screwdriver and a pencil
    body += [K.tube('mica-driver', (0.17, 0.44, 0.18), (0.18, 0.53, 0.19), 0.014, K.mat('mica-driver', '#C8553A', 0.4)),
             K.tube('mica-pencil', (-0.13, 0.44, 0.18), (-0.15, 0.54, 0.19), 0.01, K.mat('mica-pencil', '#E8B83A', 0.5))]

    hair = K.mat('mica-hair', '#22160F', 0.75)
    strap = K.mat('mica-goggle-strap', '#3A2A22', 0.7)
    rim = K.mat('mica-goggle-rim', '#4A3A30', 0.35, metal=0.4)
    amber = K.mat('mica-goggle-lens', '#E39A3B', 0.08, coat=1.0)
    head = head_base('mica', '#8D5A3B', '#A8503F') + [
        K.rbox('mica-hair-cap', (0.485, 0.13, 0.425), (0, 1.375, -0.005), hair, r=0.06),
        K.rbox('mica-hair-back', (0.48, 0.28, 0.11), (0, 1.25, -0.165), hair, r=0.045),
        K.ball('mica-bun', 0.1, (0, 1.47, -0.11), hair, segs=14),
        K.cylinder('mica-bun-tie', 0.07, 0.03, (0, 1.42, -0.1), 'y', sapph, verts=14),
        K.rbox('mica-goggle-strap', (0.49, 0.045, 0.43), (0, 1.35, -0.005), strap, r=0.018)]
    for sx in (-1, 1):
        head += [K.rbox('mica-side-hair', (0.05, 0.16, 0.3), (sx * 0.232, 1.29, -0.04), hair, r=0.02),
                 K.cylinder('mica-goggle', 0.052, 0.045, (sx * 0.085, 1.365, 0.215), 'z', rim, verts=12, bevel=0.008),
                 K.cylinder('mica-lens', 0.038, 0.05, (sx * 0.085, 1.365, 0.218), 'z', amber, verts=12)]

    H = K.posed_hand((-SH[0], SH[1], 0), ARM, HOLD)
    hx, hy, hz = H
    case = K.mat('mica-tablet', '#2A3550', 0.4)
    screen = K.mat('mica-screen', '#F4D48A', 0.3, emit='#F2C66E', strength=0.8)
    ink = K.mat('mica-screen-ink', '#9A5A2A', 0.5)
    parts = [K.rbox('tablet', (0.27, 0.19, 0.022), (hx + 0.05, hy + 0.08, hz + 0.03), case, r=0.012),
             K.rbox('screen', (0.23, 0.15, 0.006), (hx + 0.05, hy + 0.08, hz + 0.042), screen, r=0.003)]
    for i, h in enumerate((0.05, 0.09, 0.07, 0.11)):  # a little bar chart of readings
        parts.append(K.rbox('bar', (0.03, h, 0.004), (hx - 0.02 + i * 0.045, hy + 0.025 + h / 2, hz + 0.046), ink, r=0.002))
    tablet = tool('mica-tablet', parts, HOLD)

    H = K.posed_hand((-SH[0], SH[1], 0), ARM, DIG)
    d = (0.0, -0.8, 0.6)
    at = lambda t: tuple(H[i] + d[i] * t for i in range(3))  # noqa: E731
    steel = K.mat('mica-probe', '#B9B2A8', 0.3, metal=0.6)
    probe = tool('mica-probe', [
        K.tube('grip', at(-0.07), at(0.07), 0.026, sapph),
        K.ball('light', 0.022, at(-0.09), K.mat('mica-probe-light', '#FFC96A', 0.2, emit='#FFB84A', strength=2.0), segs=10),
        K.tube('shaft', at(0.07), at(0.5), 0.011, steel),
        K.crystal('tip', at(0.5), at(0.57), 0.013, steel, sides=8)], DIG)

    return finish('mica', body, head, [face('mica', m, '#1A120D') for m in MOODS],
                  [arm('mica', 1, shirt, '#8D5A3B', '#C9A86E'), arm('mica', -1, shirt, '#8D5A3B', '#C9A86E')],
                  [tablet, probe], 1.57)


# ---------------------------------------------------------------- Professor Flint: the lead geologist

def flint():
    coat, coat_d = K.mat('flint-coat', '#9A5A32', 0.7), K.mat('flint-coat-dark', '#6E3E22', 0.7)
    shirt = K.mat('flint-shirt', '#EFE4CC', 0.75)
    gold = K.mat('flint-button', '#D2AE4E', 0.3, metal=1.0)
    c = K.cylinder('flint-coat', 0.33, 0.74, (0, 0.585, 0), 'y', coat, verts=20, r2=0.255, bevel=0.02)
    c.scale = (1, 0.64, 1)  # Blender y is three.js depth: an oval coat, wider than deep
    zr = lambda y: (0.33 - (y - 0.215) / 0.74 * 0.075) * 0.64  # noqa: E731  the coat's front at height y
    body = legs('flint', '#4A3A30', '#2E2018', top=0.3) + [c,
        K.rbox('flint-torso', (0.46, 0.2, 0.3), (0, 0.86, 0), coat, r=0.08),
        K.flat('flint-shirt', [(-0.085, 0.955), (0.085, 0.955), (0, 0.74)], zr(0.85) + 0.02, shirt, depth=0.03),
        K.flat('flint-tie', [(-0.02, 0.93), (0.02, 0.93), (0.028, 0.82), (0, 0.79), (-0.028, 0.82)], zr(0.85) + 0.027, K.mat('flint-tie', '#7A2E3A', 0.5), depth=0.03)]
    for sx in (-1, 1):
        body.append(K.flat('flint-lapel', [(sx * 0.085, 0.955), (sx * 0.15, 0.95), (sx * 0.02, 0.72)], zr(0.85) + 0.03, coat_d, depth=0.02))
        body.append(K.rbox('flint-pocket', (0.11, 0.03, 0.03), (sx * 0.15, 0.47, zr(0.47) - 0.005), coat_d, r=0.008))
    for y in (0.66, 0.55, 0.44):
        body.append(K.ball('flint-button', 0.016, (0, y, zr(y) + 0.005), gold, segs=10))

    felt, band = K.mat('flint-hat', '#5E4630', 0.8), K.mat('flint-hat-band', '#2E2018', 0.6)
    grey = K.mat('flint-beard', '#C4BDB2', 0.85)
    head = head_base('flint', '#E9BC98', '#E08C7A') + [
        lathe('flint-brim', [(0.0, 1.31), (0.40, 1.302), (0.46, 1.322), (0.465, 1.336), (0.40, 1.327), (0.0, 1.338)], (0, 0, 0), felt, segs=24),
        lathe('flint-crown', [(0.275, 1.32), (0.268, 1.40), (0.255, 1.47), (0.22, 1.505), (0.12, 1.5), (0.0, 1.485)], (0, 0, 0), felt, segs=24),
        lathe('flint-band', [(0.279, 1.332), (0.273, 1.385)], (0, 0, 0), band, segs=24),
        K.ball('flint-beard', 0.2, (0, 0.965, 0.1), grey, scale=(1.08, 0.62, 0.62), segs=14)]
    for sx in (-1, 1):
        head += [K.rbox('flint-sideburn', (0.05, 0.17, 0.16), (sx * 0.228, 1.2, 0.0), grey, r=0.02),
                 K.ball('flint-jaw', 0.09, (sx * 0.15, 1.03, 0.08), grey, scale=(1, 1.1, 1.1), segs=12)]
    head.append(K.rbox('flint-nape', (0.4, 0.12, 0.06), (0, 1.25, -0.195), grey, r=0.025))

    H = K.posed_hand((-SH[0], SH[1], 0), ARM, HOLD)
    hx, hy, hz = H
    rim = K.mat('flint-loupe', '#D2AE4E', 0.25, metal=1.0)
    glass = K.mat('flint-lens', '#F4EEE2', 0.04, coat=1.0)
    loupe = tool('flint-loupe', [
        K.tube('stem', (hx, hy - 0.02, hz), (hx, hy + 0.13, hz + 0.02), 0.014, K.mat('handle', '#8A5A34', 0.55)),
        K.cylinder('rim', 0.08, 0.02, (hx, hy + 0.21, hz + 0.03), 'z', rim, verts=24, bevel=0.006),
        K.cylinder('lens', 0.064, 0.026, (hx, hy + 0.21, hz + 0.03), 'z', glass, verts=24)], HOLD)
    H = K.posed_hand((-SH[0], SH[1], 0), ARM, DIG)
    hammer = tool('flint-hammer', _swing(H, K.mat('handle', '#8A5A34', 0.55), K.mat('pick-head', '#5C5752', 0.4, metal=0.5), 'hammer'), DIG)

    return finish('flint', body, head, [face('flint', m, '#9C958C', 0.026) for m in MOODS],
                  [arm('flint', 1, '#9A5A32', '#E9BC98', '#6E3E22'), arm('flint', -1, '#9A5A32', '#E9BC98', '#6E3E22')],
                  [loupe, hammer], 1.51)


# ---------------------------------------------------------------- Geode: the survey's AI

def geode():
    rnd = random.Random(11)
    rock = K.mat('geode-rock', '#7A6A5A', 0.9)
    quartz = K.mat('geode-quartz', '#CFC2D4', 0.5)
    shell = K.jagged_rock('geode-shell', 0.3, (0, 0, 0), rock, seed=5, scale=(1.0, 0.92, 0.95), cut=0.16)
    shell.data.materials.append(quartz)
    sol = shell.modifiers.new('wall', 'SOLIDIFY')
    sol.thickness = 0.03
    sol.material_offset = 1
    sol.material_offset_rim = 1
    shell = K.shade_flat(K.node('geode-shell', [shell]))

    am = K.mat('geode-crystal', K.AMETHYST, 0.15, emit=K.AMETHYST_GLOW, strength=0.25)
    xs = []
    for i in range(16):  # crystals lining the inside, pointing in and out of the opening, clear of the eye
        a = rnd.uniform(0, 2 * math.pi)
        rr = rnd.uniform(0.12, 0.2)
        bx, by = rr * math.cos(a), rr * math.sin(a) * 0.9
        bz = -math.sqrt(max(0.0, 0.235 ** 2 - bx * bx - by * by)) * 0.8
        tx, ty, tz = bx * 0.45, by * 0.45, bz + rnd.uniform(0.17, 0.26)
        xs.append(K.crystal('c', (bx, by, bz), (tx, ty, tz), rnd.uniform(0.038, 0.052), am))
    for bx, tx, tz, h in ((-0.08, -0.16, -0.02, 0.2), (0.03, 0.04, 0.02, 0.24), (0.12, 0.2, -0.05, 0.17)):
        xs.append(K.crystal('crown', (bx, 0.2, -0.02), (tx, 0.2 + h, tz), 0.045, am))  # spikes out of the top
    crystals = K.shade_flat(K.node('geode-crystals', xs))

    eye_m = K.mat('geode-eye', K.GEODE_GOLD, 0.25, emit=K.GEODE_GOLD, strength=1.0)
    ez = 0.06
    eye = K.node('geode-eye', [
        K.ball('eye', 0.1, (0, 0.0, ez), eye_m, segs=24),
        K.flat('pupil', K.ellipse(0, 0.0, 0.022, 0.062), ez + 0.102, K.mat('geode-pupil', '#2B1C14', 0.3), depth=0.01),
        K.flat('shine', K.ellipse(0.036, 0.042, 0.014, 0.016), ez + 0.094, K.mat('shine', K.SHINE, 0.3), depth=0.01)],
        (0, 0, ez))
    root = K.empty('geode', (0, 0, 0))
    for o in (shell, crystals, eye):
        K.attach(o, root)
    K.attach(K.empty('geode-top', (0, 0.42, 0)), root)
    return root


# ---------------------------------------------------------------- the crew file

def crew():
    reset()
    w = bpy.data.worlds.new('w')
    w.light_settings.distance = 0.35  # AO from close contact only: the figures stand apart in the file
    bpy.context.scene.world = w
    roots = []
    for x, build in ((-2.1, pip), (-0.7, mica), (0.7, flint), (2.1, geode)):
        r = build()
        r.location.x = x
        roots.append(r)
    roots[3].location.z = 0.85  # Geode hovers
    floor = ground()
    bpy.context.view_layer.update()

    everything = [o for o in bpy.context.scene.objects if o is not floor]
    loose = [o for o in everything if o.type == 'MESH' and ('-face-' in o.name or o.parent and o.parent.name.endswith('-arm-r') or o.name == 'pip-lamp')]
    arms = [o for o in everything if o.name.endswith(('-arm-l', '-arm-r'))]
    for o in loose:
        o.hide_render = True
    for a in arms:
        a.hide_render = True  # arms move: their contact shade would be wrong once posed
    for o in [o for o in everything if o.type == 'MESH' and o not in loose + arms]:
        if o.name == 'geode-eye':
            continue  # its material is named for code; a bake would copy it
        bake(o, ao=True, size=TEX)
    for a in arms:
        a.hide_render = False
    for o in loose:
        o.hide_render = False
    bpy.data.objects.remove(floor)
    export('dig-crew', everything)


WHICH = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['crew']
for name in WHICH:
    {'crew': crew}[name]()

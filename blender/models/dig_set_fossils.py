"""The fossils set: models/dig-fossils.glb (entry point: dig.py -- fossils). Node contract in dig_sets.py, plus mark-case.

A quarry face sanded smooth, with bone fossils pressed into it (ammonites, a fish, a sea reptile, a fern,
a trilobite), each with a pinned paper label (shapes only, no text). At the right a walnut display case with a
sloped bed of finds and a gilt lid frame, with mark-case beside it. Lanterns on poles, crates and a brush bench.
The floor in front of the marks stays open for the close cameras.
"""
import math
import random
import dig_set_kit as K
from common import reset, block, lathe, torus
from dig_sets import CASE, node, world, finish

FACE, FACE_EDGE = '#86705A', '#6A5644'  # the smoothed face and its rougher rim
PAPER, INKLINE, VELVET = '#F6EEDC', '#6B5440', '#4A2A40'


def skeleton(name, pts, size, to3, bone, dark, ribs=True, out=None):
    """A pressed skeleton along a polyline [(u, y)] in a wall's plane, head at pts[0]: a skull, vertebrae,
    ribs tapering toward the tail and a tail fin."""
    parts, step, n = [], 0.075 * size, 0
    for (u0, y0), (u1, y1) in zip(pts, pts[1:]):
        d = math.hypot(u1 - u0, y1 - y0)
        for k in range(max(1, round(d / step))):
            t = k * step / d
            u, y = u0 + (u1 - u0) * t, y0 + (y1 - y0) * t
            deg = math.degrees(math.atan2(y1 - y0, u1 - u0))
            parts.append(K.slab(f'{name}-v{n}', K.ellipse(u, y, 0.028 * size, 0.022 * size, 8, ), to3, -0.04, 0.0, bone))
            if ribs and n > 1:
                length = 0.22 * size * max(0.25, 1 - n / 22)
                parts.append(K.slab(f'{name}-r{n}', K.bar(u, y, length, 0.014 * size, deg + 90), to3, -0.03, 0.0, bone))
            n += 1
    (hu, hy), (nu, ny) = pts[0], pts[1]
    deg = math.degrees(math.atan2(hy - ny, hu - nu))
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    skull = [(hu + c * x - s * y, hy + s * x + c * y) for x, y in K.ellipse(0.05 * size, 0, 0.11 * size, 0.055 * size, 14)]
    parts.append(K.slab(f'{name}-skull', skull, to3, -0.045, 0.0, bone))
    parts.append(K.slab(f'{name}-eye', K.ellipse(hu + c * 0.06 * size, hy + s * 0.06 * size, 0.018 * size, 0.018 * size, 8), to3, -0.05, 0.0, dark))
    (tu, ty), (pu, py) = pts[-1], pts[-2]
    a = math.atan2(ty - py, tu - pu)
    tip = lambda r, da: (tu + r * math.cos(a + da), ty + r * math.sin(a + da))  # noqa: E731
    parts.append(K.slab(f'{name}-tail', [(tu, ty), tip(0.2 * size, 0.6), tip(0.12 * size, 0), tip(0.2 * size, -0.6)], to3, -0.035, 0.0, bone))
    for k, (at, deg_) in enumerate(out or ()):  # flippers
        parts.append(K.slab(f'{name}-fin{k}', K.bar(at[0], at[1], 0.2 * size, 0.06 * size, deg_), to3, -0.035, 0.0, bone))
    return parts


def fern(name, at, length, deg, to3, m):
    """A fern frond: a stem with alternating leaflets shrinking toward its tip."""
    u0, y0 = at
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    parts = [K.slab(f'{name}-stem', K.bar(u0 + c * length / 2, y0 + s * length / 2, length, 0.022, deg), to3, -0.035, 0.0, m)]
    for k in range(9):
        t = 0.12 + k * 0.095
        u, y, side = u0 + c * length * t, y0 + s * length * t, 1 if k % 2 else -1
        ll = 0.2 * (1 - t * 0.7)
        a = deg + side * 55
        cu, cy = u + math.cos(math.radians(a)) * ll / 2, y + math.sin(math.radians(a)) * ll / 2
        parts.append(K.slab(f'{name}-leaf{k}', K.ellipse(cu, cy, ll / 2, 0.035, 10, ), lambda x, y_, w, cu=cu, cy=cy, a=a: to3(
            cu + (x - cu) * math.cos(math.radians(a)) - (y_ - cy) * math.sin(math.radians(a)),
            cy + (x - cu) * math.sin(math.radians(a)) + (y_ - cy) * math.cos(math.radians(a)), w), -0.03, 0.0, m))
    return parts


def label(name, at, to3, paper, ink, pin, deg=0.0):
    """A pinned paper label: a small card, two ink lines (no text) and a gilt pin head."""
    u, y = at
    return [K.slab(name, K.bar(u, y, 0.3, 0.16, deg), to3, -0.03, 0.0, paper),
            K.slab(name + '-l1', K.bar(u, y + 0.025, 0.2, 0.018, deg), to3, -0.035, -0.02, ink),
            K.slab(name + '-l2', K.bar(u - 0.03, y - 0.03, 0.14, 0.018, deg), to3, -0.035, -0.02, ink),
            K.slab(name + '-pin', K.ellipse(u, y + 0.055, 0.022, 0.022, 8), to3, -0.055, -0.02, pin)]


def fossils():
    reset()
    K.MATS.clear()  # reset() wiped bpy.data: cached materials from an earlier build are dead
    world()
    rnd = random.Random(31)
    m = lambda n, c, r=0.88: K.mat(n, c, rough=r)  # noqa: E731
    bands = [(m('umber', K.UMBER), 0.5), (m('sand', K.SAND), 0.35), (m('ochre', K.OCHRE), 0.55),
             (m('umber', K.UMBER), 0.3), (m('plum', K.PLUM), 0.5), (m('sand', K.SAND), 0.25),
             (m('ochre', K.OCHRE), 0.5), (m('topsoil', K.TOPSOIL), 0.5)]
    back = lambda u, y, w: (u, y, -1.8 - w)  # noqa: E731
    left = lambda u, y, w: (-3.6 - w, y, u)  # noqa: E731
    right = lambda u, y, w: (3.6 + w, y, u)  # noqa: E731
    slope = lambda u: 3.4 if u < -1.8 else 3.4 - (u + 1.8) / 2.7 * 2.9  # noqa: E731
    rock = K.strata('back', bands, -4.15, 4.15, back, 0.55, 8, top=lambda u: 3.4 + 0.07 * math.sin(u * 1.3))
    rock += K.strata('left', bands, -2.35, 0.9, left, 0.55, 9, top=slope)
    rock += K.strata('right', bands, -2.35, 0.9, right, 0.55, 10, top=slope)

    # The smoothed face: a sanded panel on the back wall, a rough rim around it
    face = [(u * rnd.uniform(0.97, 1.03), y * rnd.uniform(0.97, 1.03)) for u, y in K.ellipse(0, 0, 2.55, 1.38, 28)]
    at = lambda cx, cy: (lambda u, y, w: back(cx + u, cy + y, w))  # noqa: E731
    rock.append(K.slab('face-rim', [(u * 1.05, y * 1.07) for u, y in face], at(-0.95, 1.75), -0.1, 0.2, m('face-edge', FACE_EDGE), bevel=0.03))
    rock.append(K.slab('face', face, at(-0.95, 1.75), -0.14, 0.2, m('face', FACE, 0.6), bevel=0.02))
    fw = lambda u, y, w: back(u, y, w - 0.14)  # noqa: E731  the face's plane

    bone, bdark = K.mat('bone', K.BONE, 0.7), K.mat('bone-dark', K.BONE_DARK, 0.8)
    paper, ink, pin = m('paper', PAPER, 0.8), m('ink', INKLINE, 0.8), K.gilt()
    finds = []
    finds += skeleton('reptile', [(-3.0, 2.55), (-2.55, 2.75), (-2.0, 2.78), (-1.4, 2.6), (-0.9, 2.45), (-0.5, 2.5)], 1.4, fw, bone, bdark,
                      out=[((-2.1, 2.55), -35), ((-1.95, 2.92), 40), ((-1.25, 2.38), -30), ((-1.05, 2.68), 35)])
    finds += skeleton('fish', [(0.55, 1.35), (0.85, 1.38), (1.15, 1.32), (1.35, 1.25)], 1.2, fw, bone, bdark)
    finds += K.spiral('ammonite-1', 0.34, lambda u, y, w: fw(-2.55 + u, 1.45 + y, w - 0.01), bone)
    finds += K.spiral('ammonite-2', 0.16, lambda u, y, w: fw(-0.15 + u, 2.05 + y, w - 0.01), bone)
    finds += K.spiral('ammonite-3', 0.12, lambda u, y, w: back(2.6 + u, 2.3 + y, w + 0.06), bone)
    finds += fern('fern', (-1.25, 0.65), 0.95, 72, fw, bone)
    tri = lambda u, y, w: fw(-0.35 + u, 1.0 + y, w)  # noqa: E731
    finds.append(K.slab('trilobite', K.ellipse(0, 0, 0.12, 0.18, 18), tri, -0.04, 0.0, bone, bevel=0.01))
    finds += [K.slab(f'trilobite-{k}', K.bar(0, 0.12 - k * 0.048, 0.22 - abs(k - 2) * 0.03, 0.016), tri, -0.05, 0.0, bdark) for k in range(6)]
    for k, (u, y, deg) in enumerate(((-2.0, 2.2, 3), (-2.45, 0.95, -4), (0.95, 0.95, 5), (-0.85, 0.55, -3), (0.05, 1.6, 4), (0.35, 2.25, -5))):
        finds += label(f'label-{k}', (u, y), fw, paper, ink, pin, deg)

    # Ground: the quarry floor, stone chips along the wall foot
    dirt = m('dirt', K.DIRT_LIGHT)
    ground = [block('floor', (8.36, 0.06, 8.16), (0, -0.03, 1.7), dirt, bevel=0.01)]
    flat = lambda cx, cz: (lambda u, y, w: (cx + u, w, cz + y))  # noqa: E731
    for k, (cx, cz, rx, rz, c) in enumerate(((-1.6, 2.7, 1.3, 0.8, K.DIRT), (1.2, 4.1, 1.6, 0.7, K.DIRT_DARK),
                                             (-2.8, -0.5, 0.8, 0.9, K.DIRT), (2.7, 1.6, 1.0, 0.6, K.DIRT))):
        out = [(u * rnd.uniform(0.85, 1.1), v * rnd.uniform(0.85, 1.1)) for u, v in K.ellipse(0, 0, rx, rz, 14)]
        ground.append(K.slab(f'patch-{k}', out, flat(cx, cz), 0.008, -0.01, m(c, c)))
    for k in range(18):
        x, z = (rnd.uniform(-3.4, 3.4), rnd.uniform(-1.72, -1.35)) if k < 11 else (rnd.choice((-1, 1)) * rnd.uniform(3.15, 3.5), rnd.uniform(-1.3, 0.7))
        if 1.9 < x < 3.6 and z > -1.4:
            continue  # keep the case's footprint clear
        ground.append(K.jagged_rock(f'stone-{k}', rnd.uniform(0.05, 0.12), (x, 0.02, z), rnd.choice(bands[:4])[0],
                                    seed=k, scale=(1.2, 0.6, 1.0), subdiv=1))

    # The display case: a walnut cabinet with a sloped velvet bed of finds under a gilt lid frame
    tim, tdark, wal, gilt = K.mat('timber', K.TIMBER, 0.7), K.mat('timber-dark', K.TIMBER_DARK, 0.7), K.walnut(), K.gilt()
    cx, cz, cw, cd = 2.85, -0.7, 1.3, 0.8
    wood = [block('vitrine', (cw, 0.78, cd), (cx, 0.47, cz), wal, bevel=0.02),
            block('vitrine-foot', (cw + 0.08, 0.08, cd + 0.08), (cx, 0.04, cz), tdark, bevel=0.015)]
    t = math.radians(28)  # the bed rises toward the back
    bed = lambda u, v, w: (cx + u, 1.07 + v * math.sin(t) - w * math.cos(t), cz - v * math.cos(t) - w * math.sin(t))  # noqa: E731
    hv = cd / 2 / math.cos(t)
    wood.append(block('vitrine-back', (cw, 0.42, 0.06), (cx, 1.07, cz - cd / 2 + 0.03), wal, bevel=0.015))
    tri = [(cz + cd / 2, 0.86), (cz - cd / 2, 0.86), (cz - cd / 2, 1.28)]
    for k, sx in enumerate((-1, 1)):
        wood.append(K.slab(f'vitrine-side-{k}', tri, lambda u, y, w, sx=sx: (cx + sx * cw / 2 + w, y, u), -0.03, 0.0, wal))
    wood.append(K.slab('vitrine-bed', [(-cw / 2, -hv), (cw / 2, -hv), (cw / 2, hv), (-cw / 2, hv)], bed, 0.0, 0.1, m('velvet', VELVET, 0.95)))
    lid = [bed(-cw / 2, -hv, -0.06), bed(cw / 2, -hv, -0.06), bed(cw / 2, hv, -0.06), bed(-cw / 2, hv, -0.06)]
    for k, (a, b) in enumerate(zip(lid, lid[1:] + lid[:1])):
        wood.append(K.beam(f'lid-{k}', a, b, 0.045, 0.045, gilt))
    for k, (u, v) in enumerate(((-cw / 2, -hv), (cw / 2, -hv), (cw / 2, hv), (-cw / 2, hv))):
        wood.append(K.beam(f'lid-post-{k}', bed(u, v, 0.0), bed(u, v, -0.06), 0.04, 0.04, gilt))
    on = lambda cu, cv: (lambda u, y, w: bed(cu + u, cv + y, w))  # noqa: E731
    finds += K.spiral('case-ammonite', 0.17, on(-0.32, 0.05), bone)
    finds += skeleton('case-fish', [(0.12, 0.1), (0.3, 0.12), (0.48, 0.08)], 0.75, bed, bone, bdark)
    finds.append(K.crystal('case-tooth', bed(0.25, -0.2, -0.01), bed(0.45, -0.18, -0.03), 0.035, bone, sides=5))
    for k, (u, v) in enumerate(((-0.32, -0.27), (0.3, -0.03))):
        finds += label(f'case-label-{k}', (u, v), bed, paper, ink, pin, 0)

    # Props: lantern poles, crates with a lantern, a brush bench, a bucket and flags
    wood += [K.beam('pole-1', (-3.4, 0, -1.35), (-3.4, 2.75, -1.35), 0.1, 0.1, tim),
             K.beam('arm-1', (-3.45, 2.7, -1.35), (-2.7, 2.7, -1.35), 0.08, 0.07, tdark),
             K.beam('pole-2', (2.05, 0, -1.45), (2.05, 2.75, -1.45), 0.1, 0.1, tim),
             K.beam('arm-2', (2.0, 2.7, -1.45), (2.75, 2.7, -1.45), 0.08, 0.07, tdark)]
    for k, (x, y, z, s) in enumerate(((-3.05, 0.3, 3.2, 0.6), (-2.4, 0.22, 3.6, 0.44))):
        wood.append(block(f'crate-{k}', (s, s, s), (x, y, z), tim, bevel=0.02))
        for j, dy in enumerate((-0.32, 0.32)):
            wood.append(block(f'crate-{k}-band-{j}', (s + 0.02, s * 0.12, s + 0.02), (x, y + dy * s, z), tdark, bevel=0.01))
    wood += [block('bench-top', (1.2, 0.07, 0.4), (-2.9, 0.55, 0.3), tim, bevel=0.015)]
    wood += [block(f'bench-leg-{k}', (0.07, 0.52, 0.32), (x, 0.26, 0.3), tdark, bevel=0.01) for k, x in enumerate((-3.4, -2.4))]
    for k, x in enumerate((-3.25, -3.05, -2.85)):  # brushes laid on the bench
        wood.append(K.beam(f'brush-{k}', (x, 0.6, 0.18), (x + 0.05, 0.6, 0.42), 0.035, 0.03, tdark))
        wood.append(block(f'bristle-{k}', (0.06, 0.04, 0.07), (x, 0.61, 0.14), K.mat('rope', K.ROPE, 0.9)))
    wood.append(lathe('bucket', [(0, 0), (0.16, 0), (0.2, 0.32), (0.18, 0.32), (0.14, 0.04), (0, 0.04)], (3.2, 0, 2.6), tdark, segs=16))
    wood.append(torus('bucket-hoop', 0.185, 0.012, (3.2, 0.2, 2.6), tim, segs=24))
    for k, (x, z) in enumerate(((3.5, 4.8), (-3.55, 1.6), (-0.4, 5.4))):
        wood.append(K.beam(f'stake-{k}', (x, 0, z), (x, 0.55, z), 0.04, 0.04, tim))
        wood.append(block(f'flag-{k}', (0.16, 0.1, 0.01), (x + 0.09, 0.48, z), K.mat('flag', K.OCHRE, 0.8)))

    lamps = []
    for k, (at_, hang) in enumerate((((-2.8, 2.25, -1.35), 0.3), ((2.65, 2.25, -1.45), 0.3), ((-3.05, 0.73, 3.2), 0))):  # lantern-3 sits on crate-0 (top 0.6)
        lamps.append(node(f'lantern-{k + 1}', K.lantern(f'lantern-{k + 1}', at_, hang)))
        lamps.append(K.empty(f'light-{k + 1}', at_))

    plinth, edges = K.case(*CASE)
    nodes = [node('fossils-rock', rock, ao=512), node('fossils-ground', ground, ao=256),
             node('fossils-timber', wood, ao=256), node('plinth', plinth, ao=256),
             node('case', edges), node('fossils-finds', finds, ao=256)]
    marks = [K.mark('mark-left', (-1.2, 0, 0.1), 0.3), K.mark('mark-center', (0, 0, 0.25)),
             K.mark('mark-right', (1.2, 0, 0.1), -0.3), K.mark('mark-case', (2.0, 0, 0.2), -0.45)]
    cams = [K.camera('cam-wide', (0.3, 2.7, 5.6), (0.2, 1.3, -0.9)),
            K.camera('cam-low', (-0.2, 0.3, 3.4), (0.2, 1.9, -1.5)),
            K.camera('cam-top', (0.3, 4.7, 3.0), (0.3, 0.3, -1.0))]
    finish('fossils', nodes + lamps + marks + cams)

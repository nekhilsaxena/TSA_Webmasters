"""The drill set: models/dig-drill.glb (entry point: dig.py -- drill). Node contract in dig_sets.py, plus mark-rig.

The survey's core drill at the right of the quarry: a timber tripod derrick with a gilt crown sheave, its
rope down to a copper swivel and drill rod in the borehole collar, and back to the winch on an ochre-painted
engine skid. mark-rig stands in front of it. At the left, racks of core trays (against the back wall and the
left wall), and at the back a trestle table with two open trays: every core is cut from layered rock, so it
reads as stripes. The derrick stands behind and right of mark-rig, so nothing tall rises over the other marks,
and the floor in front of the marks stays open for the close cameras.
"""
import math
import random
import dig_set_kit as K
from common import reset, block, lathe, torus, rod, cylinder
from dig_sets import CASE, node, world, finish

COPPER, PAINT = '#B8703F', '#C68E3C'
BX, BZ, APEX = 2.6, -1.0, 3.15  # the borehole and the derrick's apex height
FEET = ((1.95, -0.55), (3.3, -0.6), (2.6, -1.75))


def tray(name, ca, y, cb, length, n, along, rnd, wood, dark, rocks):
    """A core tray on a surface at height y, centred (ca, cb) in (along, across) axes: a timber box with n
    channels, each holding a core laid end to end from pieces of layered rock. along: 'x' or 'z'."""
    to = (lambda a, h, b: (ca + a, y + h, cb + b)) if along == 'x' else (lambda a, h, b: (cb + b, y + h, ca + a))
    size = (lambda la, h, lb: (la, h, lb)) if along == 'x' else (lambda la, h, lb: (lb, h, la))
    w, r = n * 0.085 + 0.03, 0.03
    parts = [block(name, size(length, 0.025, w), to(0, 0.0125, 0), wood, bevel=0.006, segments=1)]
    for k, b in enumerate((-w / 2, w / 2)):
        parts.append(block(f'{name}-side{k}', size(length, 0.07, 0.02), to(0, 0.035, b), dark))
    for k, a in enumerate((-length / 2, length / 2)):
        parts.append(block(f'{name}-end{k}', size(0.02, 0.07, w), to(a, 0.035, 0), dark))
    cores = []
    for c in range(n):
        b = -w / 2 + 0.015 + 0.085 * (c + 0.5)
        if c:
            parts.append(block(f'{name}-div{c}', size(length - 0.02, 0.04, 0.01), to(0, 0.045, b - 0.0425), dark))
        a = -length / 2 + 0.03
        while a < length / 2 - 0.08:
            seg = min(rnd.uniform(0.07, 0.26), length / 2 - 0.03 - a)
            cores.append(rod(f'{name}-c{c}-{len(cores)}', to(a, 0.025 + r, b), to(a + seg, 0.025 + r, b), r, rnd.choice(rocks), verts=8))
            a += seg + (rnd.uniform(0.01, 0.03) if rnd.random() < 0.3 else 0.003)  # an odd break between pieces
    return parts, cores


def drill():
    reset()
    K.MATS.clear()  # reset() wiped bpy.data: cached materials from an earlier build are dead
    world()
    rnd = random.Random(53)
    m = K.matte
    bands = [(m('plum', K.PLUM), 0.4), (m('umber', K.UMBER), 0.5), (m('ochre', K.OCHRE), 0.45), (m('slate', K.SLATE), 0.3),
             (m('sand', K.SAND), 0.4), (m('umber', K.UMBER), 0.35), (m('ochre', K.OCHRE), 0.4), (m('topsoil', K.TOPSOIL), 0.55)]
    rock = K.walls(bands, 3.5, 2.9, 22)

    # Ground: the quarry floor, worn patches, drill cuttings round the collar, stones along the side walls
    ground = [block('floor', (8.36, 0.06, 8.16), (0, -0.03, 1.7), m('dirt', K.DIRT_LIGHT), bevel=0.01)]
    for k, (cx, cz, rx, rz, c) in enumerate(((-1.5, 2.6, 1.4, 0.8, K.DIRT), (1.3, 4.2, 1.6, 0.7, K.DIRT_DARK),
                                             (BX, BZ + 0.15, 0.75, 0.55, K.DIRT_DARK), (0.2, 0.3, 1.9, 0.5, K.DIRT))):
        out = [(u * rnd.uniform(0.85, 1.1), v * rnd.uniform(0.85, 1.1)) for u, v in K.ellipse(0, 0, rx, rz, 14)]
        ground.append(K.slab(f'patch-{k}', out, K.flat(cx, cz), 0.008, -0.01, m(c, c)))
    for k in range(6):  # at the right, past the spare rods
        x, z = rnd.uniform(3.3, 3.5), rnd.uniform(3.0, 4.2)
        ground.append(K.jagged_rock(f'stone-{k}', rnd.uniform(0.06, 0.12), (x, 0.02, z), rnd.choice(bands[:4])[0],
                                    seed=k, scale=(1.2, 0.6, 1.0), subdiv=1))

    tim, tdark, rope = K.mat('timber', K.TIMBER, 0.7), K.mat('timber-dark', K.TIMBER_DARK, 0.7), K.mat('rope', K.ROPE, 0.9)
    cu, g, paint = K.mat('copper', COPPER, rough=0.38, metal=0.8), K.gilt(), K.mat('paint-ochre', PAINT, 0.45)
    rocks = [K.mat(f'core-{n}', c, rough=0.6) for n, c in (('ochre', K.OCHRE), ('sand', K.SAND), ('umber', K.UMBER),
                                                           ('plum', K.PLUM), ('slate', K.SLATE), ('bone', K.BONE))]
    rocks = rocks[:3] * 3 + rocks[3:] + [K.mat('core-amethyst', K.AMETHYST, rough=0.35)]  # mostly earth; crystal is rare

    # The rig: a timber tripod derrick, a gilt sheave at its crown, rope to the swivel and the winch
    rig = [K.beam(f'leg-{k}', (x, 0, z), (BX, APEX, BZ), 0.12, 0.12, tim) for k, (x, z) in enumerate(FEET)]
    rig += [block(f'shoe-{k}', (0.24, 0.06, 0.24), (x, 0.03, z), tdark, bevel=0.01) for k, (x, z) in enumerate(FEET)]
    rig += [block('crown', (0.3, 0.16, 0.3), (BX, APEX + 0.06, BZ), tdark, bevel=0.02),
            torus('sheave', 0.16, 0.03, (BX + 0.1, APEX - 0.14, BZ), g, tilt=(0, math.pi / 2, 0), segs=24),
            cylinder('sheave-hub', 0.06, 0.08, (BX + 0.1, APEX - 0.14, BZ), 'x', g, verts=12)]
    for k, h in enumerate((0.75, 1.55)):  # bracing rings round the legs
        t = h / APEX
        pts = [(x + (BX - x) * t, h, z + (BZ - z) * t) for x, z in FEET]
        rig += [K.beam(f'brace-{k}-{j}', a, b, 0.07, 0.06, tdark) for j, (a, b) in enumerate(zip(pts, pts[1:] + pts[:1]))]
    # The drill string: collar and casing in the borehole, a copper rod, the drive head and the swivel
    rig += [lathe('collar', [(0, 0), (0.2, 0), (0.2, 0.08), (0.12, 0.1), (0, 0.1)], (BX, 0, BZ), tdark, segs=16),
            lathe('casing', [(0, 0), (0.08, 0), (0.08, 0.2), (0.1, 0.22), (0.1, 0.26), (0, 0.26)], (BX, 0, BZ), cu, segs=16),
            rod('drill-rod', (BX, 0.24, BZ), (BX, 1.45, BZ), 0.032, cu, verts=12),
            block('drive', (0.34, 0.26, 0.3), (BX, 0.62, BZ), paint, bevel=0.03),
            cylinder('drive-gear', 0.15, 0.04, (BX + 0.19, 0.62, BZ), 'x', cu, verts=16, bevel=0.008),
            lathe('swivel', [(0, 0), (0.06, 0), (0.08, 0.06), (0.08, 0.14), (0.04, 0.2), (0, 0.2)], (BX, 1.42, BZ), cu, segs=14),
            torus('bail', 0.07, 0.012, (BX, 1.68, BZ), g, tilt=(math.pi / 2, 0, 0), segs=14),
            rod('rope-down', (BX, 1.75, BZ), (BX, APEX - 0.14, BZ), 0.014, rope, verts=6)]
    # The engine skid at the right: runners, an ochre engine with a copper flywheel, the winch drum
    ex, ez = 3.2, 0.35
    rig += [block(f'runner-{k}', (0.1, 0.1, 1.0), (ex + sx * 0.28, 0.05, ez), tdark, bevel=0.012) for k, sx in enumerate((-1, 1))]
    rig += [block('skid-deck', (0.7, 0.04, 1.0), (ex, 0.12, ez), tim, bevel=0.008),
            block('engine', (0.5, 0.5, 0.5), (ex, 0.39, ez - 0.2), paint, bevel=0.04),
            lathe('engine-head', [(0, 0), (0.13, 0), (0.13, 0.12), (0.09, 0.16), (0, 0.16)], (ex, 0.64, ez - 0.2), cu, segs=14),
            rod('stack', (ex + 0.12, 0.6, ez - 0.32), (ex + 0.12, 1.1, ez - 0.32), 0.035, cu, verts=10),
            torus('flywheel', 0.22, 0.035, (ex - 0.3, 0.4, ez - 0.2), cu, tilt=(0, math.pi / 2, 0), segs=24),
            cylinder('flywheel-hub', 0.05, 0.1, (ex - 0.3, 0.4, ez - 0.2), 'x', cu, verts=10)]
    rig += [rod(f'spoke-{k}', (ex - 0.3, 0.4, ez - 0.2), (ex - 0.3, 0.4 + 0.2 * math.sin(a), ez - 0.2 + 0.2 * math.cos(a)), 0.014, cu, verts=6)
            for k, a in enumerate(i * math.pi / 2 for i in range(4))]
    wz = ez + 0.25
    rig += [block(f'winch-cheek-{k}', (0.05, 0.36, 0.3), (ex + sx * 0.27, 0.3, wz), tdark, bevel=0.01) for k, sx in enumerate((-1, 1))]
    rig += [cylinder('winch-drum', 0.11, 0.48, (ex, 0.38, wz), 'x', tim, verts=16),
            cylinder('winch-wrap', 0.125, 0.3, (ex, 0.38, wz), 'x', rope, verts=16),
            rod('rope-winch', (ex - 0.05, 0.5, wz - 0.02), (BX + 0.1, APEX - 0.3, BZ + 0.02), 0.014, rope, verts=6),
            rod('crank', (ex - 0.3, 0.38, wz), (ex - 0.3, 0.2, wz + 0.12), 0.015, cu, verts=6)]

    # The core barrel on chocks between the table and the rig: a copper tube with a fresh core sliding out of it
    rig += [block(f'chock-{k}', (0.12, 0.1, 0.18), (x, 0.05, BZ + 0.15), tdark, bevel=0.01) for k, x in enumerate((1.35, 1.85))]
    rig += [rod('barrel', (1.45, 0.16, BZ + 0.15), (2.1, 0.16, BZ + 0.15), 0.055, cu, verts=14)]
    cores, x = [], 0.9
    while x < 1.43:
        seg = min(rnd.uniform(0.06, 0.18), 1.45 - x)
        cores.append(rod(f'fresh-{len(cores)}', (x, 0.16, BZ + 0.15), (x + seg, 0.16, BZ + 0.15), 0.04, rnd.choice(rocks), verts=8))
        x += seg + 0.004
    rig.append(block('chock-2', (0.1, 0.12, 0.16), (1.0, 0.06, BZ + 0.15), tdark, bevel=0.01))

    # Core racks: shelves against the back wall at the left, and a lower rack along the left wall
    wood = []
    rx0, rx1, rz = -3.4, -1.6, -1.45
    for k, x in enumerate((rx0, (rx0 + rx1) / 2, rx1)):
        for j, z in enumerate((rz - 0.24, rz + 0.24)):
            wood.append(block(f'rack-post-{k}{j}', (0.06, 1.33, 0.06), (x, 0.665, z), tdark, bevel=0.008, segments=1))
    for k, y in enumerate((0.3, 0.8, 1.3)):  # open topped, so the wide camera sees into the top tray
        wood.append(block(f'rack-shelf-{k}', (rx1 - rx0 + 0.1, 0.03, 0.54), ((rx0 + rx1) / 2, y - 0.015, rz), tim, bevel=0.006, segments=1))
        short = 0.4 if k == 2 else 0.0  # the top tray leaves room for lantern-2 at the shelf's right end
        parts, c = tray(f'tray-b{k}', (rx0 + rx1) / 2 - short / 2, y, rz, rx1 - rx0 - 0.1 - short, 4, 'x', rnd, tim, tdark, rocks)
        wood += parts
        cores += c
    lx, lz0, lz1 = -3.2, -0.65, 0.85
    for k, z in enumerate((lz0, (lz0 + lz1) / 2, lz1)):
        for j, x in enumerate((lx - 0.24, lx + 0.24)):
            wood.append(block(f'side-post-{k}{j}', (0.06, 1.1, 0.06), (x, 0.55, z), tdark, bevel=0.008, segments=1))
    for k, y in enumerate((0.25, 0.65, 1.05)):
        wood.append(block(f'side-shelf-{k}', (0.54, 0.03, lz1 - lz0 + 0.1), (lx, y - 0.015, (lz0 + lz1) / 2), tim, bevel=0.006, segments=1))
        parts, c = tray(f'tray-s{k}', (lz0 + lz1) / 2, y, lx, lz1 - lz0 - 0.1, 4, 'z', rnd, tim, tdark, rocks)
        wood += parts
        cores += c

    # The logging table at the back: trestles and two open trays, a lantern at its end
    tx, tz, ty = 0.1, -1.35, 0.8
    wood.append(block('table-top', (2.1, 0.05, 0.62), (tx, ty - 0.025, tz), tim, bevel=0.012))
    for k, sx in enumerate((-1, 1)):
        x = tx + sx * 0.85
        wood += [K.beam(f'trestle-{k}a', (x, 0, tz - 0.28), (x, ty - 0.05, tz), 0.06, 0.05, tdark),
                 K.beam(f'trestle-{k}b', (x, 0, tz + 0.28), (x, ty - 0.05, tz), 0.06, 0.05, tdark)]
    for k, x in enumerate((tx - 0.5, tx + 0.35)):
        parts, c = tray(f'tray-t{k}', tz, ty, x, 0.56, 6, 'z', rnd, tim, tdark, rocks)
        wood += parts
        cores += c

    # Front props: crates at the left, spare drill rods on chocks at the right, a bucket, flags
    for k, (x, y, z, s) in enumerate(((-3.05, 0.3, 3.2, 0.6), (-2.4, 0.22, 3.6, 0.44))):
        wood.append(block(f'crate-{k}', (s, s, s), (x, y, z), tim, bevel=0.02))
        for j, dy in enumerate((-0.32, 0.32)):
            wood.append(block(f'crate-{k}-band-{j}', (s + 0.02, s * 0.12, s + 0.02), (x, y + dy * s, z), tdark, bevel=0.01))
    parts, c = tray('tray-crate', 3.2, 0.6, -3.05, 0.56, 3, 'z', rnd, tim, tdark, rocks)  # a tray on the big crate
    wood += parts
    cores += c
    for k, z in enumerate((1.5, 2.5)):
        wood.append(block(f'rod-chock-{k}', (0.5, 0.08, 0.1), (3.25, 0.04, z), tdark, bevel=0.01))
    for k in range(4):
        x = 3.09 + k * 0.08
        wood.append(rod(f'spare-rod-{k}', (x, 0.11, 1.25), (x, 0.11, 2.75), 0.03, cu, verts=10))
    wood.append(lathe('bucket', [(0, 0), (0.16, 0), (0.2, 0.32), (0.18, 0.32), (0.14, 0.04), (0, 0.04)], (-3.15, 0, 1.6), tdark, segs=16))
    wood.append(torus('bucket-hoop', 0.185, 0.012, (-3.15, 0.2, 1.6), tim, segs=24))
    for k, (x, z) in enumerate(((3.5, 4.8), (-0.4, 5.4))):
        wood.append(K.beam(f'stake-{k}', (x, 0, z), (x, 0.55, z), 0.04, 0.04, tim))
        wood.append(block(f'flag-{k}', (0.16, 0.1, 0.01), (x + 0.09, 0.48, z), K.mat('flag', K.OCHRE, 0.8)))

    # Lanterns: on the logging table, on the back rack's top shelf, and on a pole behind the rig
    wood += [K.beam('lamp-pole', (3.35, 0, -1.5), (3.35, 2.75, -1.5), 0.1, 0.1, tim),
             K.beam('lamp-arm', (3.4, 2.7, -1.5), (2.95, 2.7, -1.5), 0.08, 0.07, tdark)]
    lamps = []
    for k, (at, hang) in enumerate((((tx + 0.85, ty + 0.13, tz - 0.12), 0), ((rx1 - 0.2, 1.3 + 0.13, rz), 0), ((3.05, 2.25, -1.5), 0.26))):
        lamps.append(node(f'lantern-{k + 1}', K.lantern(f'lantern-{k + 1}', at, hang)))
        lamps.append(K.empty(f'light-{k + 1}', at))

    plinth, edges = K.case(*CASE)
    nodes = [node('drill-rock', rock, ao=512), node('drill-ground', ground, ao=256), node('drill-rig', rig + wood, ao=256),
             node('drill-cores', cores), node('plinth', plinth, ao=256), node('case', edges)]
    marks = [K.mark('mark-left', (-1.2, 0, 0.1), 0.3), K.mark('mark-center', (0, 0, 0.25)),
             K.mark('mark-right', (1.2, 0, 0.1), -0.3), K.mark('mark-rig', (2.0, 0, 0.05), -0.45)]
    cams = [K.camera('cam-wide', (0.5, 2.7, 5.6), (0.45, 1.3, -0.9)),  # a little right, to take in the rig
            K.camera('cam-low', (-0.2, 0.3, 3.4), (0.4, 1.8, -1.5)),
            K.camera('cam-top', (0.3, 4.7, 3.0), (0.3, 0.3, -0.6))]
    finish('drill', nodes + lamps + marks + cams)

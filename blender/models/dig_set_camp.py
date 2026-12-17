"""The camp set: models/dig-camp.glb (entry point: dig.py -- camp). Node contract in dig_sets.py, plus mark-desk.

The survey's wall tent pitched across the back of the quarry, its front wall rolled up. Inside: maps pinned
to the back canvas, a chalk board on an easel at the left (shapes only, no text), crates, and at the right a
field desk with a spread map and a lantern, mark-desk in front of it. Another lantern hangs from the ridge;
crates and a third lantern sit at the front left. The tent's poles stand only at its ends, and the floor in
front of the marks stays open for the close cameras.
"""
import math
import random
import dig_set_kit as K
from common import reset, block, lathe, torus, rod
from dig_sets import CASE, node, world, finish

CANVAS, CANVAS_DARK, CANVAS_SHEET = '#E4D4AE', '#C9B48A', '#B39C74'
PAPER, INKLINE, BOARD, CHALK = '#F6EEDC', '#6B5440', '#2F2A2C', '#EEE8DA'
TX, ZB, ZF, ZR, EAVE, RIDGE = 3.3, -1.75, -0.45, -1.1, 1.75, 2.8  # the tent: half width, back, front, ridge line, heights


def topo(name, to3, w, h, rnd, paper, ink, pin, inks):
    """A survey map in a plane (to3 maps u, v, w with w toward the viewer): a paper sheet, nested contour
    blobs, two ink tracks and, if pin, a gilt pin head. Shapes only."""
    parts = [K.slab(name, [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)], to3, 0.0, 0.004, paper)]
    cx, cy = rnd.uniform(-0.15, 0.15) * w, rnd.uniform(-0.15, 0.1) * h
    for k, m in enumerate(inks):
        s = 1 - k * 0.3
        out = [(u * rnd.uniform(0.9, 1.08), v * rnd.uniform(0.9, 1.08)) for u, v in K.ellipse(cx, cy, w * 0.3 * s, h * 0.3 * s, 12)]
        parts.append(K.slab(f'{name}-c{k}', out, to3, 0.004 + k * 0.002, 0.006 + k * 0.002, m))
    for k, (u, v, deg) in enumerate(((-w * 0.2, h * 0.28, 8), (w * 0.22, -h * 0.3, -14))):
        parts.append(K.slab(f'{name}-ink{k}', K.bar(u, v, w * 0.45, 0.014, deg), to3, 0.004, 0.012, ink))
    if pin:
        parts.append(K.slab(name + '-pin', K.ellipse(0, h / 2 - 0.04, 0.022, 0.022, 8), to3, 0.004, 0.02, pin))
    return parts


def camp():
    reset()
    K.MATS.clear()  # reset() wiped bpy.data: cached materials from an earlier build are dead
    world()
    rnd = random.Random(41)
    m = K.matte
    bands = [(m('umber', K.UMBER), 0.45), (m('ochre', K.OCHRE), 0.5), (m('sand', K.SAND), 0.3),
             (m('plum', K.PLUM), 0.45), (m('ochre', K.OCHRE), 0.45), (m('umber', K.UMBER), 0.35),
             (m('sand', K.SAND), 0.3), (m('topsoil', K.TOPSOIL), 0.5)]
    rock = K.walls(bands, 3.5, 2.9, 12)

    # Ground: the quarry floor, worn patches and stones along the side walls
    ground = [block('floor', (8.36, 0.06, 8.16), (0, -0.03, 1.7), m('dirt', K.DIRT_LIGHT), bevel=0.01)]
    for k, (cx, cz, rx, rz, c) in enumerate(((-1.5, 2.6, 1.4, 0.8, K.DIRT), (1.3, 4.2, 1.6, 0.7, K.DIRT_DARK),
                                             (2.6, 1.7, 0.9, 0.6, K.DIRT), (0.2, 0.3, 1.9, 0.5, K.DIRT))):
        out = [(u * rnd.uniform(0.85, 1.1), v * rnd.uniform(0.85, 1.1)) for u, v in K.ellipse(0, 0, rx, rz, 14)]
        ground.append(K.slab(f'patch-{k}', out, K.flat(cx, cz), 0.008, -0.01, m(c, c)))
    for k in range(8):
        x, z = rnd.choice((-1, 1)) * rnd.uniform(3.3, 3.5), rnd.uniform(-0.3, 0.8)
        ground.append(K.jagged_rock(f'stone-{k}', rnd.uniform(0.06, 0.12), (x, 0.02, z), rnd.choice(bands[:4])[0],
                                    seed=k, scale=(1.2, 0.6, 1.0), subdiv=1))

    # The tent: back wall, gable ends, two roof slopes, the front wall rolled up under the eave, a groundsheet
    canvas, cdark = m('canvas', CANVAS, 0.95), m('canvas-dark', CANVAS_DARK, 0.95)
    tent = [block('tent-back', (2 * TX, EAVE, 0.04), (0, EAVE / 2, ZB), canvas, bevel=0.01),
            K.beam('roof-back', (0, EAVE - 0.06, ZB - 0.09), (0, RIDGE + 0.02, ZR), 2 * TX + 0.2, 0.04, canvas, bevel=0.008),
            K.beam('roof-front', (0, EAVE - 0.06, ZF + 0.09), (0, RIDGE + 0.02, ZR), 2 * TX + 0.2, 0.04, canvas, bevel=0.008),
            rod('roll', (-TX, EAVE - 0.08, ZF + 0.03), (TX, EAVE - 0.08, ZF + 0.03), 0.085, cdark, verts=12),
            block('groundsheet', (2 * TX - 0.1, 0.014, ZF - ZB - 0.05), (0, 0.007, (ZB + ZF) / 2), m('sheet', CANVAS_SHEET, 0.95))]
    d = math.hypot(RIDGE - EAVE, ZF - ZR)
    n = (0, 0.03 * (ZF - ZR) / d, 0.03 * (RIDGE - EAVE) / d)  # just above the front slope
    for k, x in enumerate((-2.2, -1.1, 0.0, 1.1, 2.2)):  # seams between the canvas widths
        tent.append(K.beam(f'seam-{k}', (x, EAVE - 0.06 + n[1], ZF + 0.09 + n[2]), (x, RIDGE + n[1], ZR + n[2]), 0.05, 0.012, cdark, bevel=0.004))
    gable = [(ZB, 0), (ZF, 0), (ZF, EAVE), (ZR, RIDGE), (ZB, EAVE)]
    for k, sx in enumerate((-1, 1)):
        tent.append(K.slab(f'tent-end-{k}', gable, lambda u, y, w, sx=sx: (sx * (TX + w), y, u), 0.0, 0.04, canvas))
    tim, tdark, rope = K.mat('timber', K.TIMBER, 0.7), K.mat('timber-dark', K.TIMBER_DARK, 0.7), K.mat('rope', K.ROPE, 0.9)
    wood = [rod('ridge', (-TX - 0.1, RIDGE + 0.04, ZR), (TX + 0.1, RIDGE + 0.04, ZR), 0.04, tdark, verts=8)]
    for k, sx in enumerate((-1, 1)):
        x = sx * (TX + 0.06)
        wood += [rod(f'pole-{k}', (x, 0, ZR), (x, RIDGE + 0.1, ZR), 0.045, tim, verts=8),
                 rod(f'post-{k}', (x, 0, ZF), (x, EAVE, ZF), 0.04, tim, verts=8)]
    for k, x in enumerate((-2.6, -1.3, 0.0, 1.3, 2.6)):  # ties holding the rolled wall
        wood.append(torus(f'tie-{k}', 0.095, 0.012, (x, EAVE - 0.08, ZF + 0.03), rope, tilt=(0, math.pi / 2, 0), segs=16))

    # Inside: maps pinned to the back canvas
    paper, ink, pin = m('paper', PAPER, 0.8), m('ink', INKLINE, 0.8), K.gilt()
    inks = [m('map-sand', K.SAND, 0.8), m('map-grass', K.GRASS, 0.8), m('map-ochre', K.OCHRE, 0.8)]
    flat_parts = []
    for k, (u, y, w, h, deg) in enumerate(((-0.95, 1.15, 0.75, 0.55, 3), (0.25, 1.25, 0.95, 0.62, -2), (1.4, 1.1, 0.6, 0.45, 4))):
        c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
        wall = lambda a, b, ww, u=u, y=y, c=c, s=s: (u + a * c - b * s, y + a * s + b * c, ZB + 0.025 + ww)  # noqa: E731
        flat_parts += topo(f'map-{k}', wall, w, h, rnd, paper, ink, pin, inks)

    # The chalk board on its easel at the left (chalk strokes are shapes: axes, a rising line, dots)
    bx, by, bz = -2.35, 1.22, -1.24
    wal = K.walnut()
    wood += [block('board-frame', (1.25, 0.9, 0.05), (bx, by, bz), wal, bevel=0.015),
             block('board-ledge', (1.3, 0.04, 0.12), (bx, by - 0.47, bz + 0.05), wal, bevel=0.01),
             K.beam('easel-l', (bx - 0.55, 0, bz + 0.12), (bx - 0.42, by + 0.55, bz - 0.04), 0.06, 0.05, tim),
             K.beam('easel-r', (bx + 0.55, 0, bz + 0.12), (bx + 0.42, by + 0.55, bz - 0.04), 0.06, 0.05, tim),
             K.beam('easel-b', (bx, 0, bz - 0.4), (bx, by + 0.5, bz - 0.06), 0.06, 0.05, tim)]
    face = lambda u, y, w: (bx + u, by + y, bz + 0.026 + w)  # noqa: E731
    flat_parts.append(K.slab('board', [(-0.56, -0.38), (0.56, -0.38), (0.56, 0.38), (-0.56, 0.38)], face, 0.0, 0.004, m('board', BOARD, 0.95)))
    chalk = m('chalk', CHALK, 0.95)
    strokes = [K.bar(-0.2, -0.28, 0.62, 0.02), K.bar(-0.5, 0.0, 0.56, 0.02, 90)]
    pts = [(-0.42, -0.2), (-0.28, -0.12), (-0.14, -0.1), (0.0, 0.02), (0.1, 0.14)]
    strokes += [K.bar((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, math.dist(a, b), 0.018, math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))) for a, b in zip(pts, pts[1:])]
    strokes += [K.ellipse(u, v, 0.025, 0.025, 8) for u, v in pts]
    strokes += [K.bar(0.36, 0.22 - k * 0.1, 0.24 - k * 0.05, 0.018) for k in range(4)]
    flat_parts += [K.slab(f'chalk-{k}', s, face, 0.004, 0.008, chalk) for k, s in enumerate(strokes)]
    flat_parts.append(block('chalk-stick', (0.08, 0.02, 0.02), (bx + 0.3, by - 0.44, bz + 0.07), chalk))

    # The field desk at the right: folding X legs, a spread map, a rolled map, a notebook and an ink pot
    dx, dz, dw, dd, dy = 2.72, -1.02, 1.15, 0.6, 0.78
    wood.append(block('desk-top', (dw, 0.05, dd), (dx, dy - 0.025, dz), tim, bevel=0.012))
    wood.append(block('desk-apron', (dw - 0.08, 0.09, 0.03), (dx, dy - 0.09, dz + dd / 2 - 0.05), tdark, bevel=0.008))
    for k, sx in enumerate((-1, 1)):
        x = dx + sx * (dw / 2 - 0.08)
        wood += [K.beam(f'desk-x{k}a', (x, 0, dz - dd / 2 + 0.05), (x, dy - 0.05, dz + dd / 2 - 0.05), 0.045, 0.04, tdark),
                 K.beam(f'desk-x{k}b', (x, 0, dz + dd / 2 - 0.05), (x, dy - 0.05, dz - dd / 2 + 0.05), 0.045, 0.04, tdark)]
    top = lambda a, b, w: (dx - 0.12 + a, dy + w, dz + 0.05 - b)  # noqa: E731
    flat_parts += topo('desk-map', top, 0.62, 0.44, rnd, paper, ink, None, inks)
    wood += [rod('map-roll', (dx - 0.5, dy + 0.035, dz - 0.22), (dx + 0.05, dy + 0.035, dz - 0.25), 0.035, paper, verts=10),
             block('notebook', (0.2, 0.03, 0.26), (dx + 0.38, dy + 0.015, dz + 0.12), m('plum-cloth', K.PLUM, 0.8), bevel=0.006),
             lathe('ink-pot', [(0, 0), (0.035, 0), (0.035, 0.05), (0.015, 0.07), (0, 0.07)], (dx + 0.32, dy, dz - 0.17), m('ink-glass', INKLINE, 0.3), segs=10)]

    # Crates: one inside by the maps, two at the front left (a lantern on the bigger), one at the front right
    for k, (x, y, z, s) in enumerate(((-1.55, 0.22, -1.42, 0.44), (-3.05, 0.3, 3.2, 0.6), (-2.4, 0.22, 3.6, 0.44), (3.25, 0.25, 0.7, 0.5))):
        wood.append(block(f'crate-{k}', (s, s, s), (x, y, z), tim, bevel=0.02))
        for j, dy_ in enumerate((-0.32, 0.32)):
            wood.append(block(f'crate-{k}-band-{j}', (s + 0.02, s * 0.12, s + 0.02), (x, y + dy_ * s, z), tdark, bevel=0.01))
    for k, (x, z) in enumerate(((3.16, 0.62), (3.32, 0.78))):  # map tubes on the right crate
        wood.append(rod(f'tube-{k}', (x - 0.24, 0.53, z), (x + 0.2, 0.53, z), 0.04, paper if k else cdark, verts=10))
    wood.append(lathe('bucket', [(0, 0), (0.16, 0), (0.2, 0.32), (0.18, 0.32), (0.14, 0.04), (0, 0.04)], (-3.2, 0, 1.0), tdark, segs=16))
    wood.append(torus('bucket-hoop', 0.185, 0.012, (-3.2, 0.2, 1.0), tim, segs=24))
    for k, (x, z) in enumerate(((3.5, 4.8), (-0.4, 5.4))):
        wood.append(K.beam(f'stake-{k}', (x, 0, z), (x, 0.55, z), 0.04, 0.04, tim))
        wood.append(block(f'flag-{k}', (0.16, 0.1, 0.01), (x + 0.09, 0.48, z), K.mat('flag', K.OCHRE, 0.8)))

    lamps = []
    for k, (at, hang) in enumerate((((dx + 0.38, dy + 0.13, dz - 0.12), 0), ((-1.3, 2.2, ZR), RIDGE - 2.2 - 0.19), ((-3.05, 0.73, 3.2), 0))):  # lantern-3 sits on crate-1 (top 0.6)
        lamps.append(node(f'lantern-{k + 1}', K.lantern(f'lantern-{k + 1}', at, hang)))
        lamps.append(K.empty(f'light-{k + 1}', at))

    plinth, edges = K.case(*CASE)
    nodes = [node('camp-rock', rock, ao=512), node('camp-ground', ground, ao=256), node('camp-tent', tent, ao=256),
             node('camp-timber', wood, ao=256), node('camp-paper', flat_parts), node('plinth', plinth, ao=256), node('case', edges)]
    marks = [K.mark('mark-left', (-1.2, 0, 0.1), 0.3), K.mark('mark-center', (0, 0, 0.25)),
             K.mark('mark-right', (1.2, 0, 0.1), -0.3), K.mark('mark-desk', (2.0, 0, 0.0), -0.45)]
    cams = [K.camera('cam-wide', (0.3, 2.7, 5.6), (0.2, 1.3, -0.9)),
            K.camera('cam-low', (-0.2, 0.3, 3.4), (0.2, 1.8, -1.5)),
            K.camera('cam-top', (0.3, 4.7, 3.0), (0.3, 0.3, -0.6))]
    finish('camp', nodes + lamps + marks + cams)

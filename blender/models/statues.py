"""Wing statues, one design per wing: models/statue-1.glb to statue-3.glb (node 'statue').

A matched pair flanks each hall portal at the far end of its vestibule (js/museum/statues.js, STATUES in
layout.js). Origin at the floor centre, front +z. Each stands on the same marble plinth with the wing's
jewel panel and a gilt numeral, under an allegory of its wing:
  1 How It Works     a brass armillary sphere around an emerald core: a machine you can see into
  2 Learning With It an open book on a turned reading stand, with a gilt lamp of learning at its foot
  3 Living With It   the scales of justice, balanced

Run: D:/Blender/blender.exe -b --python blender/models/statues.py   (or with -- 2 for one wing)
"""
import os
import sys
import math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
from common import (reset, block, cylinder, frame, on_four_sides, join, principled, gold, marble, glow, ground,  # noqa: E402
                    lathe, sphere, torus, rod, prism, place, bake, export)

TOP = 1.25            # plinth top
JEWEL = {1: '#0E5A3D', 2: '#1D2D86', 3: '#7C1D1A'}
PI = math.pi


def plinth(n, M):
    parts = [
        block('base', (0.86, 0.1, 0.86), (0, 0.05, 0), M['marble'], 0.012, 3),
        block('step', (0.8, 0.08, 0.8), (0, 0.14, 0), M['marble'], 0.025, 4, 0.7),
        block('band', (0.74, 0.02, 0.74), (0, 0.19, 0), M['gold'], 0.004),
        block('shaft', (0.66, 0.86, 0.66), (0, 0.63, 0), M['marble'], 0.006),
        block('band2', (0.7, 0.02, 0.7), (0, 1.07, 0), M['gold'], 0.004),
        block('cornice', (0.8, 0.09, 0.8), (0, 1.125, 0), M['marble'], 0.03, 4, 0.75),
        block('cap', (0.74, 0.08, 0.74), (0, 1.21, 0), M['marble'], 0.01),
    ]

    def side(k):
        out = [block(f'field{k}', (0.46, 0.62, 0.02), (0, 0.63, 0.33), M['jewel'], 0.016, 2, 0.25)]
        out += frame(f'fr{k}', 0.5, 0.66, 0.022, 0.016, (0, 0.63, 0.336), M['gold'], bevel=0.004)
        if k == 0:  # the wing's numeral, in gilt bars with serifs
            for i in range(n):
                x = (i - (n - 1) / 2) * 0.075
                out += [block(f'nm{i}', (0.028, 0.2, 0.012), (x, 0.63, 0.346), M['gold'], 0.003),
                        block(f'nt{i}', (0.06, 0.018, 0.014), (x, 0.73, 0.347), M['gold'], 0.003),
                        block(f'nb{i}', (0.06, 0.018, 0.014), (x, 0.53, 0.347), M['gold'], 0.003)]
        return out

    return parts + on_four_sides(side)


def armillary(M):
    C = TOP + 1.0  # centre of the sphere
    R = 0.42
    parts = [lathe('stem', [(0.0, TOP), (0.2, TOP), (0.2, TOP + 0.04), (0.12, TOP + 0.08), (0.05, TOP + 0.2),
                            (0.09, TOP + 0.3), (0.04, TOP + 0.4), (0.04, C - R - 0.02), (0.07, C - R + 0.01), (0.0, C - R + 0.02)],
                   (0, 0, 0), M['bronze'])]
    tilt = math.radians(23.5)
    parts.append(torus('meridian', R, 0.016, (0, C, 0), M['gold'], (PI / 2, 0, 0)))          # stands facing the front
    parts.append(torus('horizon', R + 0.06, 0.018, (0, C, 0), M['gold']))                      # flat, a little wider
    for k, (dz, r) in enumerate([(0, R), (0.16, math.sqrt(R * R - 0.16 ** 2)), (-0.16, math.sqrt(R * R - 0.16 ** 2))]):
        # equator and two tropics, turned with the earth's tilt about the front axis
        o = torus(f'band{k}', r - 0.012, 0.009, (0, 0, 0), M['gold'])
        o.data.transform(__import__('mathutils').Matrix.Translation((0, 0, dz)))
        place([o], (0, C, 0), (0, tilt, 0))
        parts.append(o)
    ecl = torus('ecliptic', R - 0.02, 0.024, (0, 0, 0), M['bronze'])
    place([ecl], (0, C, 0), (0, -tilt, 0))
    parts.append(ecl)
    ax = (math.sin(tilt) * (R + 0.12), math.cos(tilt) * (R + 0.12))
    parts.append(rod('axis', (-ax[0], C - ax[1], 0), (ax[0], C + ax[1], 0), 0.011, M['gold']))
    parts.append(sphere('pole1', 0.03, (ax[0], C + ax[1], 0), M['gold']))
    parts.append(sphere('pole2', 0.03, (-ax[0], C - ax[1], 0), M['gold']))
    for s in (-1, 1):  # horizon supports, front and back, clear of the meridian
        parts.append(rod(f'arm{s}', (0, C - R - 0.01, 0), (0, C, s * (R + 0.06)), 0.008, M['bronze']))
    parts.append(sphere('core', 0.13, (0, C, 0), M['jewel']))
    parts.append(sphere('finial', 0.035, (0, C + R + 0.03, 0), M['gold']))
    return parts


def book(M):
    tilt = 0.38  # the reading board leans toward the reader
    parts = [lathe('stand', [(0.0, TOP), (0.16, TOP), (0.16, TOP + 0.03), (0.1, TOP + 0.06), (0.06, TOP + 0.12), (0.09, TOP + 0.2),
                             (0.05, TOP + 0.3), (0.04, TOP + 0.38), (0.1, TOP + 0.42), (0.1, TOP + 0.45), (0.0, TOP + 0.45)],
                   (0, 0, 0), M['marble']),
             block('saddle', (0.14, 0.06, 0.14), (0, TOP + 0.47, 0), M['gold'], 0.006)]
    board = [block('board', (0.66, 0.03, 0.5), (0, 0, 0), M['marble'], 0.008)]
    place(board, (0, TOP + 0.5, 0), (tilt, 0, 0))
    parts += board
    pages = []
    for s in (-1, 1):
        pts = [(0.0, 0.0), (0.0, 0.03), (0.03, 0.065), (0.1, 0.085), (0.22, 0.082), (0.31, 0.072), (0.32, 0.055), (0.32, 0.0)]
        pages.append(prism(f'pages{s}', [(s * x, y) for x, y in (pts if s > 0 else reversed(pts))], 0.44, M['paper']))
    cover = block('cover', (0.7, 0.016, 0.47), (0, -0.008, 0), M['leather'], 0.006)
    spine = cylinder('spine', 0.02, 0.47, (0, -0.01, 0), 'z', M['leather'], 16)
    ribbon = block('ribbon', (0.018, 0.004, 0.36), (0.05, 0.088, 0.1), M['garnet'])
    bookparts = pages + [cover, spine, ribbon]
    lift = 0.031  # half the board plus the cover, along the board's leaning normal
    place(bookparts, (0, TOP + 0.5 + lift * math.cos(tilt), lift * math.sin(tilt)), (tilt, 0, 0))
    parts += bookparts
    # the lamp of learning: a gilt oil lamp at the foot of the stand, front right
    lx, lz = 0.2, 0.19
    parts.append(lathe('lamp', [(0.0, TOP), (0.05, TOP), (0.05, TOP + 0.012), (0.03, TOP + 0.025), (0.075, TOP + 0.06), (0.085, TOP + 0.08),
                                (0.065, TOP + 0.11), (0.028, TOP + 0.12), (0.034, TOP + 0.14), (0.0, TOP + 0.15)], (lx, 0, lz), M['gold']))
    tip = (lx + 0.15, TOP + 0.115, lz + 0.05)
    parts.append(rod('spout', (lx + 0.05, TOP + 0.085, lz + 0.015), tip, 0.014, M['gold']))
    parts.append(torus('handle', 0.035, 0.008, (lx - 0.085, TOP + 0.09, lz), M['gold'], (PI / 2, 0, 0)))
    parts.append(sphere('flame', 0.024, (tip[0] + 0.005, tip[1] + 0.055, tip[2]), M['flame'], (1, 2.3, 1)))
    return parts


def scales(M):
    Y = TOP + 1.05  # the beam
    parts = [lathe('column', [(0.0, TOP), (0.17, TOP), (0.17, TOP + 0.03), (0.1, TOP + 0.07), (0.05, TOP + 0.14), (0.04, Y - 0.12),
                              (0.07, Y - 0.08), (0.07, Y - 0.05), (0.03, Y - 0.03), (0.03, Y + 0.05), (0.0, Y + 0.06)],
                     (0, 0, 0), M['bronze'])]
    parts.append(sphere('orb', 0.075, (0, Y + 0.14, 0), M['jewel']))
    parts.append(lathe('orbcup', [(0.0, Y + 0.04), (0.04, Y + 0.04), (0.07, Y + 0.09), (0.06, Y + 0.1)], (0, 0, 0), M['gold']))
    parts.append(rod('beam', (-0.48, Y, 0), (0.48, Y, 0), 0.016, M['gold']))
    parts.append(cylinder('pivot', 0.035, 0.07, (0, Y, 0), 'z', M['gold'], 24, 0.006))
    for s in (-1, 1):
        parts.append(sphere(f'tip{s}', 0.026, (s * 0.5, Y, 0), M['gold']))
        hang = (s * 0.48, Y - 0.02, 0)
        pan_y = Y - 0.52
        for k in range(3):
            a = 2 * PI * k / 3 + PI / 2
            parts.append(rod(f'ch{s}{k}', hang, (s * 0.48 + 0.15 * math.cos(a), pan_y + 0.02, 0.15 * math.sin(a)), 0.004, M['gold'], 6))
        parts.append(lathe(f'pan{s}', [(0.0, pan_y - 0.04), (0.08, pan_y - 0.035), (0.14, pan_y - 0.01), (0.165, pan_y + 0.02),
                                       (0.155, pan_y + 0.02), (0.13, pan_y - 0.0), (0.0, pan_y - 0.025)], (s * 0.48, 0, 0), M['gold']))
    return parts


def build(n):
    reset()
    M = dict(marble=marble(f's{n}_marble', '#F6F1E7', '#B9B0A2', scale=2.4, rough=0.2), gold=gold(f's{n}_gold', '#D4AF52', 0.22),
             bronze=principled(f's{n}_bronze', '#8C6A3B', metal=1.0, rough=0.34),
             jewel=principled(f's{n}_jewel', JEWEL[n], metal=0.35, rough=0.16, coat=1.0, coat_rough=0.04))
    if n == 2:
        M.update(paper=principled('s2_paper', '#EFE6D2', rough=0.75), leather=principled('s2_leather', '#1D2D86', rough=0.6),
                 garnet=principled('s2_ribbon', '#7C1D1A', rough=0.5), flame=glow('s2_flame', '#FFD27A', '#FFB347', 6.0))
    parts = plinth(n, M) + {1: armillary, 2: book, 3: scales}[n](M)
    node = join('statue', parts)
    floor = ground()
    bake(node)
    bpy.data.objects.remove(floor)
    export(f'statue-{n}', [node])


wings = [int(a) for a in sys.argv[sys.argv.index('--') + 1:]] if '--' in sys.argv else [1, 2, 3]
for n in wings:
    build(n)

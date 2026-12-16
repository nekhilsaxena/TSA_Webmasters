"""Exhibit pedestals, one per hall: models/pedestal-1.glb to pedestal-4.glb (node 'pedestal').

Each dresses buildPedestal(n) in js/museum/exhibits.js (y = 0 to 1.0, front +z), in its hall's materials:
  1 Hall of Machines   cream stone in a cast-iron frame, brass rivets, iron corner columns with emerald bands
  2 Reading Room       walnut desk, sapphire leather panels and top in brass frames, drawer pulls
  3 Hall of Justice    white marble, garnet panels framed in gold, gilt rosettes
  4 The Lab            dark walnut and brass, glowing amethyst panels, glass corner tubes
The shape follows js/museum/models/pedestal.js, with real mouldings, fielded panels and baked shade.

Run: D:/Blender/blender.exe -b --python blender/models/pedestals.py   (or with -- 3 for one hall)
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
from common import reset, block, cylinder, frame, on_four_sides, join, principled, gold, marble, wood, glow, ground, bake, export  # noqa: E402

H = 1.0
TOP = H - 0.13
SHAFT = H - 0.164 - 0.13
Y0 = 0.164 + SHAFT / 2
PW, PH = 0.72, SHAFT - 0.12
CORNERS = ((-1, -1), (1, -1), (-1, 1), (1, 1))


def materials(n):
    g = gold(f'p{n}_gold', '#C9A23A', 0.26)
    if n == 1:
        iron = principled('p1_iron', '#2C3431', metal=0.6, rough=0.45)
        cream = marble('p1_cream', '#EFE3CA', '#DDD0B4', scale=2.6, rough=0.3)
        return dict(base=iron, step=cream, band=iron, body=cream, panel=cream, frame=g, cornice=iron, lip=iron, cap=cream,
                    rivets=g, columns=iron, jewel=principled('p1_jewel', '#0E5A3D', metal=0.45, rough=0.22))
    if n == 2:
        wal = wood('p2_walnut', '#5A3824', '#2E1A0E')
        dark = wood('p2_walnutd', '#3A2414', '#1E1108')
        leather = principled('p2_leather', '#1D2D86', rough=0.68)
        return dict(base=dark, step=wal, band=g, body=wal, panel=leather, frame=g, cornice=wal, lip=dark, cap=wal, knobs=g, inlay=leather)
    if n == 3:
        mar = marble('p3_marble', '#FBF7EF', '#B9B0A2', scale=2.4, rough=0.22)
        garnet = principled('p3_garnet', '#7C1D1A', metal=0.45, rough=0.22)
        return dict(base=mar, step=mar, band=garnet, body=mar, panel=garnet, frame=g, cornice=mar, lip=g, cap=mar, rosettes=g)
    dark = wood('p4_walnutd', '#3A2414', '#1E1108')
    amethyst = glow('p4_amethyst', '#5B2E86', '#3A1A5C', 1.2)
    return dict(base=dark, step=dark, band=g, body=dark, panel=amethyst, frame=g, cornice=dark, lip=g, cap=dark,
                tubes=glow('p4_tube', '#B98BE8', '#9B5BE0', 3.0, 0.05))


def build(n):
    reset()
    S = materials(n)
    parts = [
        block('base', (1.14, 0.08, 1.14), (0, 0.04, 0), S['base'], 0.014, 3),
        block('step', (1.06, 0.06, 1.06), (0, 0.11, 0), S['step'], 0.02, 4, 0.7),
        block('band', (0.98, 0.024, 0.98), (0, 0.152, 0), S['band'], 0.004),
        block('shaft', (0.92, SHAFT, 0.92), (0, Y0, 0), S['body'], 0.006),
        block('band2', (0.96, 0.024, 0.96), (0, TOP + 0.012, 0), S['band'], 0.004),
        block('cornice', (1.02, 0.05, 1.02), (0, TOP + 0.049, 0), S['cornice'], 0.02, 4, 0.75),
        block('lip', (1.1, 0.03, 1.1), (0, TOP + 0.089, 0), S['lip'], 0.008),
        block('cap', (1.06, 0.026, 1.06), (0, H - 0.013, 0), S['cap'], 0.008),
    ]

    def side(k):
        out = [block(f'field{k}', (PW - 0.03, PH - 0.03, 0.022), (0, Y0, 0.46), S['panel'], 0.018, 2, 0.25)]
        out += frame(f'fr{k}', PW, PH, 0.02, 0.018, (0, Y0, 0.466), S['frame'], bevel=0.005)
        if 'rivets' in S:
            for i in range(9):
                for yy in (0.152, H - 0.118):
                    out.append(cylinder(f'rv{k}{i}{yy}', 0.009, 0.012, (-0.4 + i * 0.1, yy, 0.49), 'z', S['rivets'], 12, 0.004))
        if 'knobs' in S and k != 0:
            out.append(cylinder(f'kn{k}', 0.02, 0.03, (0, Y0 + PH / 2 - 0.07, 0.485), 'z', S['knobs'], 20, 0.01))
        if 'rosettes' in S:
            for x, y in CORNERS:
                out.append(cylinder(f'ro{k}{x}{y}', 0.018, 0.012, (x * (PW - 0.07) / 2, Y0 + y * (PH - 0.07) / 2, 0.476), 'z', S['rosettes'], 16, 0.005))
        return out

    parts += on_four_sides(side)
    if 'columns' in S:
        for x, z in CORNERS:
            parts.append(cylinder(f'col{x}{z}', 0.034, SHAFT, (x * 0.462, Y0, z * 0.462), 'y', S['columns'], 16, r2=0.03))
            parts.append(cylinder(f'jw{x}{z}', 0.04, 0.084, (x * 0.462, Y0, z * 0.462), 'y', S['jewel'], 16, 0.006))
            for yy in (0.2, Y0 - 0.05, Y0 + 0.05, H - 0.17):
                parts.append(cylinder(f'cl{x}{z}{yy}', 0.044, 0.016, (x * 0.462, yy, z * 0.462), 'y', S['frame'], 16, 0.004))
    if 'tubes' in S:
        for x, z in CORNERS:
            parts.append(cylinder(f'tb{x}{z}', 0.02, SHAFT - 0.06, (x * 0.47, Y0, z * 0.47), 'y', S['tubes'], 14))
            for yy in (0.18, H - 0.145):
                parts.append(cylinder(f'tc{x}{z}{yy}', 0.035, 0.03, (x * 0.47, yy, z * 0.47), 'y', S['frame'], 16, 0.006))
    if 'inlay' in S:
        parts.append(block('inlay', (0.94, 0.004, 0.94), (0, H + 0.002, 0), S['inlay'], 0.001))
        for z in (-0.474, 0.474):
            parts.append(block(f'inl{z}', (0.96, 0.005, 0.012), (0, H + 0.0025, z), S['frame'], 0.002))
    node = join('pedestal', parts)
    floor = ground()
    bake(node)
    bpy.data.objects.remove(floor)
    export(f'pedestal-{n}', [node])


halls = [int(a) for a in sys.argv[sys.argv.index('--') + 1:]] if '--' in sys.argv else [1, 2, 3, 4]
for n in halls:
    build(n)

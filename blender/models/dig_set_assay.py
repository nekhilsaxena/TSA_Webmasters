"""The assay set: models/dig-assay.glb (entry point: dig.py -- assay). Node contract in dig_sets.py, plus mark-bench.

The survey's assay bench at the right of the quarry, mark-bench in front of it: a copper beam balance weighing
an amethyst lump against gilt weights, a stack of copper-meshed sieves, a loupe on its stand over a specimen
tray, and sample jars on the bench and on a wall shelf above it (labels are blank paper shapes). At the left,
the sample library (shelves of jars against the back wall) and a riddle sieve on trestles over a sand heap.
Nothing tall rises over the left, center or right marks, and the floor in front of them stays open.
"""
import math
import random
import dig_set_kit as K
from common import reset, block, lathe, torus, rod, cylinder
from dig_sets import CASE, node, world, finish
from dig_kit import ball

COPPER, MESH, GLASS, PAPER, LENS = '#B8703F', '#7A4A2A', '#EDE3CC', '#F6EEDC', '#F4ECD8'
BX, BZ, BY, BW, BD = 2.5, -1.15, 0.85, 1.8, 0.8  # the assay bench: centre, top height, width, depth


def jar(name, x, y, z, h, r, fill, glass, lid, paper):
    """A sample jar standing at (x, y, z), front toward +z: its contents to two thirds, the glass shoulder
    above, a lid, and a blank paper label on the front."""
    return [lathe(name, [(0, 0), (r, 0), (r, h * 0.62), (0, h * 0.62)], (x, y, z), fill, segs=10),
            lathe(name + '-glass', [(r, 0), (r, h * 0.2), (r * 0.72, h * 0.28), (0, h * 0.28)], (x, y + h * 0.62, z), glass, segs=10),
            lathe(name + '-lid', [(0, 0), (r * 0.8, 0), (r * 0.8, h * 0.12), (0, h * 0.12)], (x, y + h * 0.88, z), lid, segs=10),
            block(name + '-label', (r * 1.1, h * 0.3, 0.006), (x, y + h * 0.36, z + r + 0.002), paper)]


def sieve(name, at, r, h, rim, mesh, wire, tilt=None):
    """A round sieve: a timber rim, a copper mesh floor and crossed wires. Lying at `at` (its base), or
    stood on its edge when tilt is given (a Blender Euler, like torus)."""
    x, y, z = at
    if tilt:  # stood up: two tori read as the rim, a disc as the mesh
        return [torus(name, r, 0.022, at, rim, tilt=tilt, segs=24), torus(name + '-b', r - 0.03, 0.012, at, mesh, tilt=tilt, segs=24)]
    parts = [lathe(name, [(r - 0.025, 0), (r, 0), (r, h), (r - 0.025, h), (r - 0.025, 0)], at, rim, segs=20),
             cylinder(name + '-mesh', r - 0.025, 0.006, (x, y + 0.02, z), 'y', mesh, verts=20)]
    for k in range(-2, 3):
        d = k * r * 0.3
        c = math.sqrt(max(r * r - d * d, 0)) - 0.03
        parts += [rod(f'{name}-wx{k}', (x - c, y + 0.026, z + d), (x + c, y + 0.026, z + d), 0.004, wire, verts=4),
                  rod(f'{name}-wz{k}', (x + d, y + 0.026, z - c), (x + d, y + 0.026, z + c), 0.004, wire, verts=4)]
    return parts


def assay():
    reset()
    K.MATS.clear()  # reset() wiped bpy.data: cached materials from an earlier build are dead
    world()
    rnd = random.Random(67)
    m = K.matte
    bands = [(m('umber', K.UMBER), 0.45), (m('sand', K.SAND), 0.35), (m('ochre', K.OCHRE), 0.5), (m('plum', K.PLUM), 0.4),
             (m('sand', K.SAND), 0.3), (m('ochre', K.OCHRE), 0.45), (m('umber', K.UMBER), 0.4), (m('topsoil', K.TOPSOIL), 0.55)]
    rock = K.walls(bands, 3.5, 2.9, 32)

    # Ground: the quarry floor, worn patches, a sand heap under the riddle, stones along the walls
    sand = m('sand', K.SAND)
    ground = [block('floor', (8.36, 0.06, 8.16), (0, -0.03, 1.7), m('dirt', K.DIRT_LIGHT), bevel=0.01)]
    for k, (cx, cz, rx, rz, c) in enumerate(((-1.5, 2.6, 1.4, 0.8, K.DIRT), (1.3, 4.2, 1.6, 0.7, K.DIRT_DARK),
                                             (BX, BZ + 0.6, 1.0, 0.45, K.DIRT_DARK), (0.2, 0.3, 1.9, 0.5, K.DIRT))):
        out = [(u * rnd.uniform(0.85, 1.1), v * rnd.uniform(0.85, 1.1)) for u, v in K.ellipse(0, 0, rx, rz, 14)]
        ground.append(K.slab(f'patch-{k}', out, K.flat(cx, cz), 0.008, -0.01, m(c, c)))
    ground.append(ball('heap', 0.5, (-2.7, 0.0, -0.35), sand, scale=(1.0, 0.36, 0.75)))
    for k in range(6):
        x, z = rnd.uniform(3.25, 3.5), rnd.uniform(2.6, 4.2)
        ground.append(K.jagged_rock(f'stone-{k}', rnd.uniform(0.06, 0.12), (x, 0.02, z), rnd.choice(bands[:4])[0],
                                    seed=k, scale=(1.2, 0.6, 1.0), subdiv=1))

    tim, tdark = K.mat('timber', K.TIMBER, 0.7), K.mat('timber-dark', K.TIMBER_DARK, 0.7)
    cu, g, mesh = K.mat('copper', COPPER, rough=0.38, metal=0.8), K.gilt(), K.mat('mesh', MESH, rough=0.5, metal=0.6)
    glass, paper = K.mat('jar-glass', GLASS, rough=0.08), m('paper', PAPER, 0.8)
    fills = [m(f'fill-{n}', c, 0.75) for n, c in (('ochre', K.OCHRE), ('sand', K.SAND), ('umber', K.UMBER), ('plum', K.PLUM),
                                                  ('bone', K.BONE), ('slate', K.SLATE))] + [K.mat('fill-amethyst', K.AMETHYST, rough=0.35)]
    lids = [cu, g, tdark]

    # The assay bench: a thick timber top on square legs with a stretcher and a low shelf of jars
    x0, x1, z0, z1 = BX - BW / 2, BX + BW / 2, BZ - BD / 2, BZ + BD / 2
    wood = [block('bench-top', (BW, 0.08, BD), (BX, BY - 0.04, BZ), tim, bevel=0.015),
            block('bench-apron', (BW - 0.12, 0.1, 0.03), (BX, BY - 0.13, z1 - 0.06), tdark, bevel=0.008),
            block('bench-shelf', (BW - 0.12, 0.03, BD - 0.12), (BX, 0.2, BZ), tim, bevel=0.006, segments=1)]
    for k, (x, z) in enumerate(((x0 + 0.08, z0 + 0.08), (x1 - 0.08, z0 + 0.08), (x0 + 0.08, z1 - 0.08), (x1 - 0.08, z1 - 0.08))):
        wood.append(block(f'bench-leg-{k}', (0.08, BY - 0.08, 0.08), (x, (BY - 0.08) / 2, z), tdark, bevel=0.01, segments=1))
    metal = []
    for k in range(6):  # spare jars on the low shelf
        metal += jar(f'shelf-jar-{k}', x0 + 0.3 + k * 0.26, 0.215, BZ + 0.05, 0.2, 0.065, fills[k % len(fills)], glass, lids[k % 3], paper)

    # The beam balance in the middle: walnut base, gilt column, a copper beam tipped by an amethyst lump
    sx, sz = BX - 0.15, BZ - 0.1
    piv, half, dip = BY + 0.78, 0.42, 0.05  # the left pan is the heavier: the beam dips toward it
    wood.append(block('scale-base', (0.46, 0.08, 0.26), (sx, BY + 0.04, sz), K.walnut(), bevel=0.012))
    metal += [rod('scale-column', (sx, BY + 0.08, sz), (sx, piv, sz), 0.028, g, verts=12),
              ball('scale-finial', 0.04, (sx, piv + 0.07, sz), g),
              K.beam('scale-beam', (sx - half, piv - dip, sz), (sx + half, piv + dip, sz), 0.045, 0.045, cu, bevel=0.008),
              block('scale-pointer', (0.02, 0.26, 0.02), (sx, piv + 0.15, sz), g)]
    for k, (side, low) in enumerate(((-1, 0.2), (1, 0.3))):
        ex, ey = sx + side * half, piv + side * dip
        py = BY + low
        metal += [lathe(f'pan-{k}', [(0, 0), (0.11, 0), (0.18, 0.05), (0.165, 0.05), (0.1, 0.012), (0, 0.012)], (ex, py, sz), cu, segs=18),
                  rod(f'hang-{k}a', (ex, ey, sz), (ex, py + 0.05, sz - 0.17), 0.006, g, verts=4),
                  rod(f'hang-{k}b', (ex, ey, sz), (ex, py + 0.05, sz + 0.17), 0.006, g, verts=4)]
    metal.append(K.jagged_rock('ore', 0.09, (sx - half, BY + 0.29, sz), fills[-1], seed=7, scale=(1.2, 0.8, 1.0), subdiv=1))
    for k, (dx, dz, r, h) in enumerate(((-0.05, -0.03, 0.045, 0.065), (0.05, -0.02, 0.035, 0.05), (0.0, 0.07, 0.025, 0.04))):
        metal.append(lathe(f'weight-{k}', [(0, 0), (r, 0), (r, h), (r * 0.4, h), (r * 0.4, h + 0.022), (0, h + 0.022)],
                           (sx + half + dx, BY + 0.312, sz + dz), g, segs=10))
    # A box of weights at the front left
    wood.append(block('weight-box', (0.32, 0.05, 0.15), (x0 + 0.33, BY + 0.025, z1 - 0.14), K.walnut(), bevel=0.008))
    for k, r in enumerate((0.032, 0.027, 0.022, 0.017, 0.013)):
        metal.append(lathe(f'box-weight-{k}', [(0, 0), (r, 0), (r, r * 1.4), (r * 0.4, r * 1.4), (r * 0.4, r * 2), (0, r * 2)],
                           (x0 + 0.2 + k * 0.065, BY + 0.05, z1 - 0.14), g, segs=8))

    # Sieves at the bench's back right: a stack of three, sand in the top one
    for k in range(3):
        metal += sieve(f'sieve-{k}', (x1 - 0.3, BY + k * 0.085, BZ - 0.15), 0.22, 0.08, tim, mesh, cu)
    metal.append(ball('sieve-sand', 0.13, (x1 - 0.3, BY + 0.27, BZ - 0.15), sand, scale=(1.0, 0.35, 1.0)))

    # The loupe on its stand at the front right, over a specimen tray of crystals; a hand loupe beside it
    lx, lz = x1 - 0.42, z1 - 0.17
    wood.append(block('tray', (0.34, 0.03, 0.22), (lx, BY + 0.015, lz), tdark, bevel=0.006))
    for k, (dx, dz) in enumerate(((-0.08, -0.03), (0.02, 0.05), (0.09, -0.04))):
        metal.append(K.crystal(f'specimen-{k}', (lx + dx, BY + 0.03, lz + dz), (lx + dx * 1.3, BY + 0.15, lz + dz + 0.02), 0.028, fills[-1]))
    ca, sa = math.cos(0.5), math.sin(0.5)  # the lens tips toward the front with its rim (torus tilt 0.5)
    lens_plane = lambda u, v, w: (lx + u, BY + 0.42 - v * sa + w * ca, lz + v * ca + w * sa)  # noqa: E731
    px, pz = x1 - 0.12, lz + 0.02
    metal += [lathe('loupe-foot', [(0, 0), (0.08, 0), (0.07, 0.03), (0.025, 0.04), (0, 0.04)], (px, BY, pz), K.walnut(), segs=14),
              rod('loupe-post', (px, BY + 0.04, pz), (px, BY + 0.52, pz), 0.016, cu, verts=8),
              rod('loupe-arm', (px, BY + 0.52, pz), (lx + 0.11, BY + 0.43, lz), 0.014, cu, verts=8),
              torus('loupe-rim', 0.12, 0.02, (lx, BY + 0.42, lz), g, tilt=(0.5, 0, 0), segs=24),
              K.slab('loupe-lens', K.ellipse(0, 0, 0.11, 0.11, 20), lens_plane, -0.006, 0.006, K.mat('lens', LENS, rough=0.04))]
    hx, hz = BX + 0.05, z1 - 0.12
    metal += [torus('hand-loupe', 0.065, 0.013, (hx, BY + 0.013, hz), g, segs=16),
              cylinder('hand-lens', 0.06, 0.008, (hx, BY + 0.013, hz), 'y', K.mat('lens', LENS, rough=0.04), verts=14),
              rod('hand-handle', (hx + 0.075, BY + 0.015, hz), (hx + 0.24, BY + 0.015, hz + 0.04), 0.017, tdark, verts=8)]
    for k, (x, z, f) in enumerate(((BX - 0.32, z1 - 0.14, 0), (BX - 0.17, z1 - 0.16, 3))):
        metal += jar(f'bench-jar-{k}', x, BY, z, 0.24, 0.065, fills[f], glass, lids[k], paper)  # waiting to be weighed

    # A wall shelf of jars above the bench
    wood += [block('wall-shelf', (1.7, 0.04, 0.26), (BX, 1.85, -1.66), tim, bevel=0.008)]
    wood += [block(f'wall-bracket-{k}', (0.04, 0.18, 0.2), (BX + s * 0.7, 1.74, -1.7), tdark, bevel=0.006) for k, s in enumerate((-1, 1))]
    for k in range(6):
        metal += jar(f'wall-jar-{k}', BX - 0.68 + k * 0.27, 1.87, -1.66, rnd.uniform(0.2, 0.26), 0.07, fills[(k + 2) % len(fills)], glass, lids[k % 3], paper)

    # The sample library: shelves of jars against the back wall at the left
    rx0, rx1, rz = -3.4, -1.6, -1.45
    for k, x in enumerate((rx0, (rx0 + rx1) / 2, rx1)):
        for j, z in enumerate((rz - 0.2, rz + 0.2)):
            wood.append(block(f'lib-post-{k}{j}', (0.06, 1.43, 0.06), (x, 0.715, z), tdark, bevel=0.008, segments=1))
    for k, y in enumerate((0.4, 0.9, 1.4)):
        wood.append(block(f'lib-shelf-{k}', (rx1 - rx0 + 0.1, 0.03, 0.46), ((rx0 + rx1) / 2, y - 0.015, rz), tim, bevel=0.006, segments=1))
        for j in range(5 if k == 2 else 7):  # the top shelf leaves its right end for lantern-2
            metal += jar(f'lib-jar-{k}{j}', rx0 + 0.15 + j * 0.25, y, rz + 0.05, rnd.uniform(0.2, 0.28), 0.075,
                         rnd.choice(fills), glass, rnd.choice(lids), paper)

    # The riddle: a big square sieve tipped on trestles over the sand heap
    rgx, rgz = -2.7, -0.35
    for k, s in enumerate((-1, 1)):
        x = rgx + s * 0.5
        wood += [K.beam(f'riddle-leg-{k}a', (x, 0, rgz - 0.35), (x, 0.82, rgz), 0.05, 0.05, tdark),
                 K.beam(f'riddle-leg-{k}b', (x, 0, rgz + 0.35), (x, 0.82, rgz), 0.05, 0.05, tdark)]
    for k, s in enumerate((-1, 1)):  # its back edge is higher: it tips toward the front
        wood.append(K.beam(f'riddle-side-{k}', (rgx + s * 0.45, 0.85, rgz - 0.32), (rgx + s * 0.45, 0.72, rgz + 0.32), 0.05, 0.08, tim))
    for k, (y, z) in enumerate(((0.85, rgz - 0.32), (0.72, rgz + 0.32))):
        wood.append(K.beam(f'riddle-end-{k}', (rgx - 0.47, y, z), (rgx + 0.47, y, z), 0.05, 0.08, tim))
    wood.append(K.beam('riddle-mesh', (rgx, 0.84, rgz - 0.3), (rgx, 0.73, rgz + 0.3), 0.88, 0.008, mesh, bevel=0.0))
    for k in range(-3, 4):
        x = rgx + k * 0.12
        metal.append(rod(f'riddle-wire-{k}', (x, 0.85, rgz - 0.3), (x, 0.74, rgz + 0.3), 0.005, cu, verts=4))
    metal.append(ball('riddle-sand', 0.18, (rgx - 0.1, 0.83, rgz - 0.12), sand, scale=(1.2, 0.3, 0.8)))

    # Front props: crates and ore sacks at the left, a basket of samples and spare sieves at the right
    for k, (x, y, z, s) in enumerate(((-3.05, 0.3, 3.2, 0.6), (-2.4, 0.22, 3.6, 0.44))):
        wood.append(block(f'crate-{k}', (s, s, s), (x, y, z), tim, bevel=0.02))
        for j, dy in enumerate((-0.32, 0.32)):
            wood.append(block(f'crate-{k}-band-{j}', (s + 0.02, s * 0.12, s + 0.02), (x, y + dy * s, z), tdark, bevel=0.01))
    sack = m('sacking', '#B39C74', 0.95)
    for k, (x, z, r) in enumerate(((-3.15, 2.1, 0.24), (-2.75, 2.35, 0.2))):
        wood += [ball(f'sack-{k}', r, (x, r * 0.85, z), sack, scale=(1.0, 0.95, 0.9)),
                 cylinder(f'sack-neck-{k}', r * 0.3, 0.12, (x, r * 1.75, z), 'y', sack, verts=8),
                 torus(f'sack-tie-{k}', r * 0.32, 0.012, (x, r * 1.7, z), K.mat('rope', K.ROPE, 0.9), segs=12)]
    wood.append(lathe('basket', [(0, 0), (0.18, 0), (0.24, 0.22), (0.22, 0.22), (0.16, 0.03), (0, 0.03)], (3.05, 0, 1.7), tim, segs=16))
    for k in range(5):
        a = k * 1.3
        wood.append(K.jagged_rock(f'sample-{k}', 0.06, (3.05 + 0.09 * math.cos(a), 0.2, 1.7 + 0.09 * math.sin(a)), rnd.choice(fills[:4]),
                                  seed=20 + k, subdiv=1))
    for k, z in enumerate((2.35, 2.6)):  # leaning on the right wall
        metal += sieve(f'spare-sieve-{k}', (3.45 - k * 0.04, 0.3, z), 0.28 - k * 0.04, 0.08, tim, mesh, cu, tilt=(math.pi / 2, 0.25, math.pi / 2))
    for k, (x, z) in enumerate(((3.5, 4.8), (-0.4, 5.4))):
        wood.append(K.beam(f'stake-{k}', (x, 0, z), (x, 0.55, z), 0.04, 0.04, tim))
        wood.append(block(f'flag-{k}', (0.16, 0.1, 0.01), (x + 0.09, 0.48, z), K.mat('flag', K.OCHRE, 0.8)))

    # Lanterns: on the bench's back left corner, the library's top shelf, and the big front crate
    lamps = []
    for k, at in enumerate(((x0 + 0.16, BY + 0.13, z0 + 0.14), (rx1 - 0.22, 1.4 + 0.13, rz), (-3.05, 0.6 + 0.13, 3.2))):
        lamps.append(node(f'lantern-{k + 1}', K.lantern(f'lantern-{k + 1}', at)))
        lamps.append(K.empty(f'light-{k + 1}', at))

    plinth, edges = K.case(*CASE)
    nodes = [node('assay-rock', rock, ao=512), node('assay-ground', ground, ao=256), node('assay-timber', wood, ao=256),
             node('assay-wares', metal), node('plinth', plinth, ao=256), node('case', edges)]
    marks = [K.mark('mark-left', (-1.2, 0, 0.1), 0.3), K.mark('mark-center', (0, 0, 0.25)),
             K.mark('mark-right', (1.2, 0, 0.1), -0.3), K.mark('mark-bench', (2.0, 0, 0.0), -0.45)]
    cams = [K.camera('cam-wide', (0.5, 2.7, 5.6), (0.45, 1.3, -0.9)),  # a little right, to take in the bench
            K.camera('cam-low', (-0.2, 0.3, 3.4), (0.4, 1.8, -1.5)),
            K.camera('cam-top', (0.3, 4.7, 3.0), (0.3, 0.3, -0.6))]
    finish('assay', nodes + lamps + marks + cams)

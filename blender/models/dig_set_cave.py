"""The cave set: models/dig-cave.glb (entry point: dig.py -- cave). Node contract in dig_sets.py, plus mark-pool.

A crystal cave under a rock overhang: amethyst and gold clusters that glow (and light the rock through three
point lights, glow-1..3, exported as glTF lights), a still pool at the right with mark-pool on its lip,
mine props at the left and two lanterns. The floor in front of the marks stays open for the close cameras.
"""
import math
import random
import bpy
from mathutils import Vector
import dig_set_kit as K
from common import P, reset, block, lathe, torus
from dig_sets import CASE, node, world, finish

GOLD, GOLD_GLOW = '#D99A24', '#FFB12E'
WATER, WATER_GLOW = '#221A36', '#4A3478'
CAVE_DARK, CAVE_FLOOR = '#2E2430', '#5A4636'


def cluster(rnd, name, at, out, n, size, m, parts):
    """A crystal cluster growing from `at` along `out`: one tall crystal and n - 1 splayed around it."""
    o = Vector(out).normalized()
    a1 = o.cross(Vector((0, 0, 1)) if abs(o.z) < 0.9 else Vector((1, 0, 0))).normalized()
    a2 = o.cross(a1)
    cx, cy, cz = at
    for k in range(n):
        a = 2 * math.pi * k / n + rnd.uniform(-0.4, 0.4)
        d = (o + (a1 * math.cos(a) + a2 * math.sin(a)) * (0.05 if k == 0 else rnd.uniform(0.3, 0.55))).normalized()
        d *= rnd.uniform(0.24, 0.32) * size * (1.4 if k == 0 else 1.0)
        parts.append(K.crystal(f'{name}-{k}', at, (cx + d.x, cy + d.y, cz + d.z), rnd.uniform(0.045, 0.065) * size, m))


def glow_light(name, at, color, cd):
    """A coloured point light at a crystal cluster; exported as a glTF light (RAW: energy is candela)."""
    L = bpy.data.lights.new(name, 'POINT')
    L.color, L.energy, L.shadow_soft_size = color, cd, 0.2
    o = bpy.data.objects.new(name, L)
    bpy.context.scene.collection.objects.link(o)
    o.location = P(*at)
    return o


def cave():
    reset()
    K.MATS.clear()  # reset() wiped bpy.data: cached materials from an earlier build are dead
    world()
    rnd = random.Random(23)
    m = lambda n, c, r=0.88: K.mat(n, c, rough=r)  # noqa: E731
    dark = m('cave-dark', CAVE_DARK)
    bands = [(m('slate', K.SLATE), 0.45), (m('plum', K.PLUM), 0.8), (dark, 0.6), (m('seam', K.SEAM), 0.85), (dark, 1.2)]
    back = lambda u, y, w: (u, y, -1.8 - w)  # noqa: E731
    left = lambda u, y, w: (-3.6 - w, y, u)  # noqa: E731
    right = lambda u, y, w: (3.6 + w, y, u)  # noqa: E731
    slope = lambda u: 3.8 if u < -1.8 else 3.8 - (u + 1.8) / 2.7 * 3.0  # noqa: E731  cut away toward the front
    rock = K.strata('back', bands, -4.15, 4.15, back, 0.55, 5, top=lambda u: 3.8 + 0.08 * math.sin(u * 1.2))
    rock += K.strata('left', bands, -2.35, 0.9, left, 0.55, 6, top=slope)
    rock += K.strata('right', bands, -2.35, 0.9, right, 0.55, 7, top=slope)

    # The overhang across the back, its stalactites, stalagmites and boulders along the walls
    slate = bands[0][0]
    rock.append(K.jagged_rock('overhang', 1.0, (0, 3.6, -1.55), dark, seed=5, scale=(4.3, 0.5, 0.85)))
    for k in range(9):
        x = -3.4 + k * 0.85 + rnd.uniform(-0.2, 0.2)
        y = 3.25 + rnd.uniform(-0.05, 0.1)
        z = rnd.uniform(-1.4, -0.9)
        rock.append(K.crystal(f'stalactite-{k}', (x, y, z), (x, y - rnd.uniform(0.35, 0.8), z), rnd.uniform(0.08, 0.14), dark, sides=5))
    for k, (x, z, h) in enumerate(((-3.3, -0.6, 0.9), (-3.0, 0.4, 0.5), (3.3, 0.6, 0.7), (-1.4, -1.5, 0.6), (0.6, -1.55, 0.45))):
        rock.append(K.crystal(f'stalagmite-{k}', (x, 0, z), (x, h, z), 0.16, slate, sides=5))
    for k in range(14):
        x, z = (rnd.uniform(-3.3, 3.3), rnd.uniform(-1.7, -1.4)) if k < 7 else (rnd.choice((-1, 1)) * rnd.uniform(3.0, 3.45), rnd.uniform(-1.2, 1.4))
        rock.append(K.jagged_rock(f'boulder-{k}', rnd.uniform(0.14, 0.34), (x, 0.05, z), rnd.choice(bands[:4])[0],
                                  seed=40 + k, scale=(1.3, 0.7, 1.0), subdiv=1))

    # The crystals: amethyst and gold clusters that light themselves
    ame = K.mat('amethyst', K.AMETHYST, rough=0.15, emit=K.AMETHYST_GLOW, strength=0.9)
    gold = K.mat('citrine', GOLD, rough=0.15, emit=GOLD_GLOW, strength=0.6)
    crystals = []
    for name, at, out, n, size, mm in (('ame-big', (-2.4, 0, -1.4), (0.2, 1, 0.25), 9, 2.8, ame),
                                       ('ame-wall', (-0.5, 2.0, -1.76), (0.1, 0.2, 1), 6, 1.5, ame),
                                       ('ame-roof', (1.3, 3.4, -1.15), (0, -1, 0.3), 6, 1.2, ame),
                                       ('ame-pool', (1.55, 0, -1.25), (-0.2, 1, 0.3), 5, 1.0, ame),
                                       ('gold-pool', (3.35, 0, -1.55), (-0.3, 1, 0.3), 8, 2.0, gold),
                                       ('gold-wall', (3.56, 1.3, 0.1), (-1, 0.3, 0.2), 6, 1.2, gold),
                                       ('gold-left', (-3.56, 1.6, -0.2), (1, 0.2, 0.3), 5, 1.0, gold)):
        cluster(rnd, name, at, out, n, size, mm, crystals)
    glows = [glow_light('glow-1', (-2.1, 1.0, -0.8), (0.62, 0.42, 1.0), 7.0),
             glow_light('glow-2', (3.0, 0.8, -1.0), (1.0, 0.7, 0.28), 6.0),
             glow_light('glow-3', (-0.5, 2.1, -1.3), (0.62, 0.42, 1.0), 3.0)]

    # Ground: the cave floor, the still pool and its stone lip
    floor = m('cave-floor', CAVE_FLOOR)
    ground = [block('floor', (8.36, 0.06, 8.16), (0, -0.03, 1.7), floor, bevel=0.01)]
    flat = lambda cx, cz: (lambda u, y, w: (cx + u, w, cz + y))  # noqa: E731  an outline on the floor
    for k, (cx, cz, rx, rz, c) in enumerate(((-1.7, 2.8, 1.4, 0.8, K.DIRT_DARK), (0.6, 4.2, 1.7, 0.8, CAVE_DARK),
                                             (2.7, 3.0, 1.2, 0.7, K.DIRT_DARK), (-3.0, 4.6, 1.0, 0.9, CAVE_DARK),
                                             (-0.6, -0.9, 1.6, 0.5, K.DIRT_DARK))):
        out = [(u * rnd.uniform(0.85, 1.1), v * rnd.uniform(0.85, 1.1)) for u, v in K.ellipse(0, 0, rx, rz, 14)]
        ground.append(K.slab(f'patch-{k}', out, flat(cx, cz), 0.008, -0.01, m(c, c)))
    pool = (2.8, -0.75)
    lip = [(u * rnd.uniform(0.95, 1.08), v * rnd.uniform(0.95, 1.08)) for u, v in K.ellipse(0, 0, 1.15, 0.72, 20)]
    ground.append(K.slab('pool-bed', lip, flat(*pool), 0.012, -0.01, dark))
    water = K.mat('water', WATER, rough=0.04, emit=WATER_GLOW, strength=0.35)
    pond = K.slab('pool', [(u * 0.88, v * 0.86) for u, v in lip], flat(*pool), 0.03, 0.0, water)
    for k in range(13):
        a = 2 * math.pi * k / 13 + rnd.uniform(-0.1, 0.1)
        if 3.4 < a < 4.4:
            continue  # the lip is open where mark-pool stands
        at = (pool[0] + 1.1 * math.cos(a), 0.03, pool[1] - 0.7 * math.sin(a))
        ground.append(K.jagged_rock(f'lip-{k}', rnd.uniform(0.1, 0.17), at, rnd.choice(bands[:4])[0], seed=70 + k, scale=(1.3, 0.55, 1.0), subdiv=1))

    # Mine props at the left: a timber set holding a lantern, crates, a rope and a bucket
    tim, tdark, rope = K.mat('timber', K.TIMBER, 0.7), K.mat('timber-dark', K.TIMBER_DARK, 0.7), K.mat('rope', K.ROPE, 0.9)
    wood = [K.beam('post-1', (-3.4, 0, -0.9), (-3.4, 2.75, -0.9), 0.17, 0.15, tim),
            K.beam('post-2', (-1.35, 0, -0.9), (-1.35, 2.75, -0.9), 0.17, 0.15, tim),
            K.beam('header', (-3.6, 2.83, -0.9), (-1.15, 2.83, -0.9), 0.18, 0.16, tdark)]
    for k, (x, y, z, s) in enumerate(((-3.05, 0.3, 3.2, 0.6), (-2.4, 0.22, 3.6, 0.44))):
        wood.append(block(f'crate-{k}', (s, s, s), (x, y, z), tim, bevel=0.02))
        for j, dy in enumerate((-0.32, 0.32)):
            wood.append(block(f'crate-{k}-band-{j}', (s + 0.02, s * 0.12, s + 0.02), (x, y + dy * s, z), tdark, bevel=0.01))
    wood.append(lathe('bucket', [(0, 0), (0.16, 0), (0.2, 0.32), (0.18, 0.32), (0.14, 0.04), (0, 0.04)], (3.2, 0, 2.2), tdark, segs=16))
    wood.append(torus('bucket-hoop', 0.185, 0.012, (3.2, 0.2, 2.2), tim, segs=24))
    for k in range(3):
        wood.append(torus(f'rope-{k}', 0.24 - k * 0.012, 0.03, (-1.9, 0.03 + k * 0.05, 4.4), rope, segs=24))
    for k, (x, z) in enumerate(((3.5, 4.8), (-3.55, 1.6))):
        wood.append(K.beam(f'stake-{k}', (x, 0, z), (x, 0.55, z), 0.04, 0.04, tim))
        wood.append(block(f'flag-{k}', (0.16, 0.1, 0.01), (x + 0.09, 0.48, z), K.mat('flag', K.OCHRE, 0.8)))

    lamps = []
    for k, (at, hang) in enumerate((((-2.0, 2.3, -0.9), 0.36), ((-3.05, 0.73, 3.2), 0))):  # lantern-2 sits on crate-0 (top 0.6)
        lamps.append(node(f'lantern-{k + 1}', K.lantern(f'lantern-{k + 1}', at, hang)))
        lamps.append(K.empty(f'light-{k + 1}', at))

    plinth, edges = K.case(*CASE)
    nodes = [node('cave-rock', rock, ao=512), node('cave-ground', ground, ao=256),
             node('cave-timber', wood, ao=256), node('plinth', plinth, ao=256),
             node('case', edges), node('cave-crystals', crystals), node('cave-pool', [pond])]
    marks = [K.mark('mark-left', (-1.2, 0, 0.1), 0.3), K.mark('mark-center', (0, 0, 0.25)),
             K.mark('mark-right', (1.2, 0, 0.1), -0.3), K.mark('mark-pool', (2.15, 0, 0.05), -0.45)]
    cams = [K.camera('cam-wide', (0.3, 2.6, 5.6), (0.3, 1.2, -0.9)),
            K.camera('cam-low', (-0.2, 0.3, 3.4), (0.4, 1.8, -1.5)),
            K.camera('cam-top', (0.3, 4.6, 3.0), (0.4, 0.2, -1.0))]
    finish('cave', nodes + glows + lamps + marks + cams, lights=True)

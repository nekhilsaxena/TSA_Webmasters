"""The dig comics sets: models/dig-<set>.glb, one diorama each (entry point: dig.py -- trench).

Node contract (tools/dig-models-check.mjs checks it), three.js metres, the floor at y = 0, the front toward +z:
  set-<name>                root at the origin; every other node is its child
  mark-left/-center/-right  where a figure's origin stands, turned the way it faces; plus mark-<named>
  cam-wide/-low/-top        camera position, looking down its own -z (fov: wide 40, low 44, top 36)
  light-1 ... light-n       lantern flames, n >= 2 (each lantern's glass uses material 'lantern-glass')
  glow-<n> (optional)       coloured glTF point lights (crystal glow), loaded by three.js as they are
  plinth, case              meshes: the walnut plinth (its top is the floor) and the case's gilt edges (cameras stay inside)
The crew are about 1.5 m tall; Geode floats 1.3 m above its mark. The space in front of the marks is
left open: the stage places the medium, close and over cameras there, inside the case.
"""
import math
import os
import random
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import dig_set_kit as K  # noqa: E402
from mathutils import Vector  # noqa: E402
from common import reset, bake, export, block, lathe, torus, join  # noqa: E402

CASE = (-4.2, 4.2, -2.4, 5.8, 5.0)  # plinth x0, x1, z0, z1 and the case's height


def node(name, objs, ao=0):
    o = join(name, objs)
    if ao:
        bake(o, ao=True, size=ao)
    return o


def world(distance=0.5):
    w = bpy.data.worlds.new('w')
    w.light_settings.distance = distance  # AO from nearby contact only
    bpy.context.scene.world = w


def finish(name, nodes, lights=False):
    """Parent everything to set-<name> and export (nodes and empties are built unturned at world places);
    lights: also export Blender point lights among the nodes as glTF lights."""
    root = K.empty(f'set-{name}', (0, 0, 0))
    for o in nodes:
        K.attach(o, root)
    export(f'dig-{name}', [root] + nodes, lights=lights)


# ---------------------------------------------------------------- the trench

def trench():
    reset()
    K.MATS.clear()  # reset() wiped bpy.data: cached materials from an earlier build are dead
    world()
    rnd = random.Random(11)
    m = lambda n, c, r=0.88: K.mat(n, c, rough=r)  # noqa: E731
    bands = [(m('plum', K.PLUM), 0.5), (m('slate', K.SLATE), 0.45), (m('sand', K.SAND), 0.16),
             (m('umber', K.UMBER), 0.55), (m('ochre', K.OCHRE), 0.5), (m('sand', K.SAND), 0.38),
             (m('umber', K.UMBER), 0.18), (m('topsoil', K.TOPSOIL), 0.4)]
    back = lambda u, y, w: (u, y, -1.8 - w)  # noqa: E731  the back wall's face is at z -1.8
    left = lambda u, y, w: (-3.6 - w, y, u)  # noqa: E731
    right = lambda u, y, w: (3.6 + w, y, u)  # noqa: E731
    slope = lambda u: 3.2 if u < -1.8 else 3.2 - (u + 1.8) / 2.7 * 2.8  # noqa: E731  the sides are cut away toward the front
    rock = K.strata('back', bands, -4.15, 4.15, back, 0.55, 5, top=lambda u: 3.2 + 0.07 * math.sin(u * 1.4))
    rock += K.strata('left', bands, -2.35, 0.9, left, 0.55, 6, top=slope)
    rock += K.strata('right', bands, -2.35, 0.9, right, 0.55, 7, top=slope)

    # Fossils and a crystal seam in the raw (right) part of the wall
    bone = K.mat('bone', K.BONE, 0.7)
    on = lambda cx, cy: (lambda u, y, w: back(cx + u, cy + y, w))  # noqa: E731
    rock += K.spiral('ammonite-1', 0.22, on(0.35, 1.36), bone)
    rock += K.spiral('ammonite-2', 0.13, on(3.05, 2.33), bone)
    rock += K.spiral('ammonite-3', 0.17, on(-1.75, 1.35), bone)
    rock += K.spiral('ammonite-4', 0.12, lambda u, y, w: right(-1.2 + u, 2.0 + y, w), bone)
    tri = on(1.35, 0.72)
    rock.append(K.slab('trilobite', K.ellipse(0, 0, 0.11, 0.17, 18), tri, -0.03, 0.02, bone, bevel=0.01))
    rock += [K.slab(f'trilobite-{k}', K.bar(0, 0.11 - k * 0.045, 0.2 - abs(k - 2) * 0.03, 0.014), tri, -0.04, 0.0,
                    K.mat('bone-dark', K.BONE_DARK, 0.8)) for k in range(6)]
    seam_pts = [(0.85, 0.15), (1.0, 0.5), (0.92, 0.9), (1.2, 1.25), (1.15, 1.6), (1.5, 1.95), (1.45, 2.3)]
    seam = K.mat('seam', K.SEAM, 0.8)
    for k, ((u0, y0), (u1, y1)) in enumerate(zip(seam_pts, seam_pts[1:])):
        d = math.hypot(u1 - u0, y1 - y0)
        nx, ny = -(y1 - y0) / d * 0.04, (u1 - u0) / d * 0.04
        rock.append(K.slab(f'seam-{k}', [(u0 - nx, y0 - ny), (u1 - nx, y1 - ny), (u1 + nx, y1 + ny), (u0 + nx, y0 + ny)],
                           back, -0.075, 0.0, seam))
    crystals = []
    ame = K.mat('amethyst', K.AMETHYST, rough=0.15, emit=K.AMETHYST_GLOW, strength=0.7)
    for (cx, cy, cz), out, n, size in (((1.0, 0.5, -1.76), (0, 0, 1), 7, 1.4), ((1.18, 1.4, -1.76), (0, 0, 1), 5, 1.0),
                                        ((3.56, 1.35, -0.9), (-1, 0, 0), 6, 1.2), ((-0.62, 0.0, -1.6), (0, 1, 0), 5, 1.1)):
        o = Vector(out)
        a1 = o.cross(Vector((0, 0, 1)) if out[2] == 0 else Vector((1, 0, 0))).normalized()
        a2 = o.cross(a1)
        for k in range(n):
            a = 2 * math.pi * k / n + rnd.uniform(-0.4, 0.4)
            d = (o + (a1 * math.cos(a) + a2 * math.sin(a)) * rnd.uniform(0.2, 0.45)).normalized() * rnd.uniform(0.24, 0.32) * size
            d *= 1.3 if k == 0 else 1.0
            crystals.append(K.crystal(f'crystal-{len(crystals)}', (cx, cy, cz), (cx + d.x, cy + d.y, cz + d.z),
                                      rnd.uniform(0.045, 0.065) * size, ame))

    # Ground: the trench floor, fallen stones, a spoil heap, grass along the cut tops
    dirt, umber = m('dirt', K.DIRT), m('umber', K.UMBER)
    ground = [block('floor', (8.36, 0.06, 8.16), (0, -0.03, 1.7), dirt, bevel=0.01)]
    for k, (cx, cz, rx, rz, c) in enumerate(((-1.6, 2.6, 1.3, 0.8, K.DIRT_DARK), (1.9, 1.3, 1.1, 0.6, K.DIRT_DARK),
                                             (0.4, 3.9, 1.6, 0.7, K.DIRT_LIGHT), (-2.6, -0.4, 0.8, 0.9, K.DIRT_LIGHT),
                                             (2.6, 4.9, 1.2, 0.5, K.DIRT_DARK))):
        out = [(u * rnd.uniform(0.85, 1.1), v * rnd.uniform(0.85, 1.1)) for u, v in K.ellipse(0, 0, rx, rz, 14)]
        ground.append(K.slab(f'patch-{k}', out, lambda u, y, w, cx=cx, cz=cz: (cx + u, w, cz + y), 0.008, -0.01, m(c, c)))
    for k in range(22):  # along the foot of the walls
        x, z = (rnd.uniform(-3.4, 3.4), rnd.uniform(-1.72, -1.3)) if k < 13 else (rnd.choice((-1, 1)) * rnd.uniform(3.15, 3.5), rnd.uniform(-1.3, 0.7))
        ground.append(K.jagged_rock(f'stone-{k}', rnd.uniform(0.05, 0.13), (x, 0.02, z), rnd.choice(bands[:5])[0],
                                    seed=k, scale=(1.2, 0.6, 1.0), subdiv=1))
    ground.append(K.jagged_rock('spoil', 0.62, (3.0, -0.12, 4.3), umber, seed=2, scale=(1.5, 0.55, 1.0)))
    ground.append(K.jagged_rock('spoil-2', 0.38, (2.3, -0.08, 4.9), dirt, seed=4, scale=(1.3, 0.5, 1.1)))
    grass = K.mat('grass', K.GRASS, 0.9)
    tufts = [(u, 3.2 + 0.07 * math.sin(u * 1.4), -1.86 - rnd.uniform(0, 0.4)) for u in [rnd.uniform(-4, 4) for _ in range(9)]]
    tufts += [(sx * (3.66 + rnd.uniform(0, 0.4)), slope(z) - 0.02, z) for sx in (-1, 1) for z in [rnd.uniform(-1.7, 0.8) for _ in range(3)]]
    for k, (x, y, z) in enumerate(tufts):
        for b in range(3):
            a = b * 2.1 + k
            ground.append(K.crystal(f'tuft-{k}-{b}', (x, y - 0.02, z), (x + 0.12 * math.cos(a), y + 0.22 + 0.05 * (b % 2), z + 0.12 * math.sin(a)),
                                    0.022, grass, sides=3))

    # Timber: shoring on the left of the wall, a strut across the trench, the ladder, crates, a bucket, stakes
    tim, dark, rope = K.mat('timber', K.TIMBER, 0.7), K.mat('timber-dark', K.TIMBER_DARK, 0.7), K.mat('rope', K.ROPE, 0.9)
    wood = [K.beam('post-1', (-3.42, 0, -1.68), (-3.42, 3.3, -1.68), 0.17, 0.15, tim),
            K.beam('post-2', (-0.95, 0, -1.68), (-0.95, 3.3, -1.68), 0.17, 0.15, tim),
            K.beam('post-3', (3.42, 0, -1.68), (3.42, 3.3, -1.68), 0.17, 0.15, tim),
            K.beam('waler-1', (-3.6, 0.9, -1.74), (-0.75, 0.9, -1.74), 0.15, 0.08, dark),
            K.beam('waler-2', (-3.6, 2.5, -1.74), (-0.75, 2.5, -1.74), 0.15, 0.08, dark),
            K.beam('brace', (-3.3, 0.98, -1.66), (-1.07, 2.42, -1.66), 0.12, 0.07, tim),
            K.beam('strut', (-3.62, 2.95, -1.05), (3.62, 2.95, -1.05), 0.16, 0.16, tim),
            K.beam('side-post-l', (-3.5, 0, -0.35), (-3.5, 1.9, -0.35), 0.13, 0.13, tim),
            K.beam('side-post-r', (3.5, 0, -0.35), (3.5, 1.9, -0.35), 0.13, 0.13, tim)]
    foot, top = (0, -1.02), (3.75, -1.92)  # the ladder leans from the floor to above the cut, toward daylight
    lz = lambda y: foot[1] + (top[1] - foot[1]) * y / top[0]  # noqa: E731
    for k, x in enumerate((2.02, 2.56)):
        wood.append(K.beam(f'ladder-rail-{k}', (x, 0, foot[1]), (x, top[0], top[1]), 0.07, 0.06, tim))
    for k in range(11):
        y = 0.3 + k * 0.32
        wood.append(K.beam(f'ladder-rung-{k}', (1.98, y, lz(y)), (2.6, y, lz(y)), 0.045, 0.045, dark))
    for k, (x, y, z, s) in enumerate(((-3.05, 0.3, 3.2, 0.6), (-2.4, 0.22, 3.55, 0.44), (-3.0, 0.82, 3.25, 0.44))):
        wood.append(block(f'crate-{k}', (s, s, s), (x, y, z), tim, bevel=0.02))
        for j, dy in enumerate((-0.32, 0.32)):
            wood.append(block(f'crate-{k}-band-{j}', (s + 0.02, s * 0.12, s + 0.02), (x, y + dy * s, z), dark, bevel=0.01))
    wood.append(lathe('bucket', [(0, 0), (0.16, 0), (0.2, 0.32), (0.18, 0.32), (0.14, 0.04), (0, 0.04)], (-1.85, 0, 4.2), dark, segs=16))
    wood.append(torus('bucket-hoop', 0.185, 0.012, (-1.85, 0.2, 4.2), tim, segs=24))
    wood.append(torus('sieve', 0.3, 0.035, (-3.2, 1.18, 3.7), tim, tilt=(1.25, 0, 0.3), segs=24))
    for k in range(3):
        wood.append(torus(f'rope-{k}', 0.24 - k * 0.012, 0.03, (3.1, 0.03 + k * 0.05, 2.7), rope, segs=24))
    for k, (x, z) in enumerate(((-3.5, 5.2), (3.55, 1.2), (-0.4, 5.4))):
        wood.append(K.beam(f'stake-{k}', (x, 0, z), (x, 0.55, z), 0.04, 0.04, tim))
        wood.append(block(f'flag-{k}', (0.16, 0.1, 0.01), (x + 0.09, 0.48, z), K.mat('flag', K.OCHRE, 0.8)))

    lamps = []
    for k, (at, hang) in enumerate((((-2.25, 2.3, -1.05), 0.38), ((1.2, 2.25, -1.05), 0.43), ((-3.0, 1.18, 3.25), 0))):
        lamps.append(node(f'lantern-{k + 1}', K.lantern(f'lantern-{k + 1}', at, hang)))
        lamps.append(K.empty(f'light-{k + 1}', at))

    sky = block('daylight', (8.4, 1.6, 0.04), (0, 3.95, -2.38), K.mat('daylight', K.DAYLIGHT, emit=K.DAYLIGHT, strength=1.2))
    plinth, edges = K.case(*CASE)

    # Bake each node's ambient occlusion over a floor-less scene (the plinth is the floor)
    nodes = [node('trench-rock', rock, ao=512), node('trench-ground', ground, ao=256),
             node('trench-timber', wood, ao=384), node('plinth', plinth, ao=256),
             node('case', edges), node('trench-crystals', crystals), node('trench-sky', [sky])]
    marks = [K.mark('mark-left', (-1.2, 0, 0.1), 0.3), K.mark('mark-center', (0, 0, 0.25)),
             K.mark('mark-right', (1.2, 0, 0.1), -0.3), K.mark('mark-ladder', (2.3, 0, -0.5), -0.4)]
    cams = [K.camera('cam-wide', (0.3, 2.7, 5.6), (0.3, 1.25, -0.9)),
            K.camera('cam-low', (0.0, 0.3, 3.4), (0.3, 1.9, -1.5)),
            K.camera('cam-top', (0.3, 4.75, 3.0), (0.3, 0.2, -1.0))]
    finish('trench', nodes + lamps + marks + cams)

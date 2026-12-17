"""Dig comics set kit: the parts the dig dioramas are built from (dig_sets.py), on top of dig_kit.py.

A set is a diorama on a walnut plinth with a gilt rim, inside the gilt edges of a glass case. Its floor is
three.js y = 0; the stage finds marks, cameras and lanterns by name. Everything takes three.js coordinates.
"""
import bpy
import bmesh
import math
import os
import sys
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import P, block, rod, lathe, join  # noqa: E402
# Re-exported so set builders need only this module
from dig_kit import MATS, mat, empty, attach, shade_flat, ellipse, bar, crystal, jagged_rock, AMETHYST, AMETHYST_GLOW  # noqa: E402,F401

OCHRE, SAND, UMBER, SLATE, PLUM = '#C68E3C', '#D9BF8E', '#6E4B30', '#6D6E72', '#5E3A50'
TOPSOIL, DIRT, SEAM, BONE, BONE_DARK = '#3F2C20', '#8A6A4A', '#35213A', '#E6D7B6', '#A8926C'
DIRT_DARK, DIRT_LIGHT = '#7D5F42', '#977755'
TIMBER, TIMBER_DARK, ROPE, GRASS = '#7A5234', '#4A3020', '#B99A68', '#A08C46'
LANTERN, LANTERN_GLOW, DAYLIGHT = '#F2B35A', '#FFB54A', '#FBE6BE'


def gilt():
    return mat('gilt', '#C9A24A', rough=0.32, metal=0.75)


def walnut():
    """The plinth's walnut, its grain baked to a texture."""
    if 'walnut' not in MATS:
        from common import wood
        MATS['walnut'] = wood('walnut', base='#5A3824', dark='#2E1A0E', scale=4.0)
    return MATS['walnut']


def case(x0, x1, z0, z1, h):
    """Returns (plinth, case) parts: the walnut plinth under the floor (y 0) with a gilt rim on its top edge,
    and the case's gilt edges around it. Join them as nodes named 'plinth' and 'case' (the check reads both)."""
    w, d, cx, cz = x1 - x0, z1 - z0, (x0 + x1) / 2, (z0 + z1) / 2
    wal, g = walnut(), gilt()
    plinth = [block('plinth', (w, 0.5, d), (cx, -0.29, cz), wal, bevel=0.02),
              block('plinth-foot', (w + 0.16, 0.1, d + 0.16), (cx, -0.56, cz), wal, bevel=0.02),
              block('plinth-cap', (w + 0.08, 0.06, d + 0.08), (cx, -0.05, cz), wal, bevel=0.015)]
    rim = [block('rim-f', (w + 0.1, 0.05, 0.05), (cx, 0.0, z1), g, bevel=0.01, segments=1),
           block('rim-b', (w + 0.1, 0.05, 0.05), (cx, 0.0, z0), g, bevel=0.01, segments=1),
           block('rim-l', (0.05, 0.05, d), (x0, 0.0, cz), g, bevel=0.01, segments=1),
           block('rim-r', (0.05, 0.05, d), (x1, 0.0, cz), g, bevel=0.01, segments=1)]
    e, t = 0.1, 0.035  # the case's edges stand just outside the rim
    edges = [block(f'edge-{i}', (t, h, t), (x, h / 2, z), g, bevel=0.006, segments=1)
             for i, (x, z) in enumerate([(x0 - e, z0 - e), (x1 + e, z0 - e), (x0 - e, z1 + e), (x1 + e, z1 + e)])]
    edges += [block('edge-tf', (w + 2 * e, t, t), (cx, h, z1 + e), g, bevel=0.006, segments=1),
              block('edge-tb', (w + 2 * e, t, t), (cx, h, z0 - e), g, bevel=0.006, segments=1),
              block('edge-tl', (t, t, d + 2 * e), (x0 - e, h, cz), g, bevel=0.006, segments=1),
              block('edge-tr', (t, t, d + 2 * e), (x1 + e, h, cz), g, bevel=0.006, segments=1)]
    return plinth + rim, edges


def beam(name, a, b, w, d, m, bevel=0.012):
    """A squared timber from three.js point a to b, w wide (across, level) and d deep."""
    A, B = Vector(P(*a)), Vector(P(*b))
    o = block(name, (w, (B - A).length, d), (0, 0, 0), m, bevel=bevel, segments=1)
    up = (B - A).normalized()  # the block's length runs along Blender Z (three.js y)
    side = up.cross(Vector((0, 0, 1)))
    side = side.normalized() if side.length > 1e-4 else Vector((1, 0, 0))
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = Matrix((side, up.cross(side), up)).transposed().to_quaternion()
    o.location = (A + B) / 2
    return o


def slab(name, outline, to3, w0, w1, m, bevel=0.0):
    """An outline [(u, y)] in a wall's plane, extruded from depth w0 to w1; to3(u, y, w) gives the three.js point."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    front = [bm.verts.new(P(*to3(u, y, w0))) for u, y in outline]
    back = [bm.verts.new(P(*to3(u, y, w1))) for u, y in outline]
    bm.faces.new(front)
    bm.faces.new(back[::-1])
    for i in range(len(outline)):
        j = (i + 1) % len(outline)
        bm.faces.new((front[i], back[i], back[j], front[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.data.materials.append(m)
    shade_flat(o)
    if bevel:
        b = o.modifiers.new('bevel', 'BEVEL')
        b.width, b.segments, b.limit_method = bevel, 1, 'ANGLE'
    return o


def strata(name, bands, u0, u1, to3, depth, seed, top=None, step=0.35):
    """A cut wall of rock layers from u0 to u1: bands [(material, thickness)] from the floor up, wavy
    boundaries, each band stepped a little in or out; `top(u)` cuts the wall's top (a sloped side)."""
    import random
    rnd = random.Random(seed)
    us = [u0 + (u1 - u0) * i / round((u1 - u0) / step) for i in range(round((u1 - u0) / step) + 1)]
    waves = [(rnd.uniform(0.03, 0.09), rnd.uniform(0.6, 1.6), rnd.uniform(0, 6), rnd.uniform(0.01, 0.03)) for _ in bands]
    cap = top or (lambda u: 99.0)
    y, parts = [0.0] * len(us), []
    for i, (m, thick) in enumerate(bands):
        a, f, p, j = waves[i]
        last = i == len(bands) - 1
        nxt = [cap(u) if last else min(cap(u), yy + thick + a * math.sin(u * f + p) + rnd.uniform(-j, j)) for u, yy in zip(us, y)]
        keep = [k for k in range(len(us)) if nxt[k] - y[k] > 0.015]
        if keep:
            out = [(us[k], y[k]) for k in keep] + [(us[k], nxt[k]) for k in keep[::-1]]
            off = rnd.uniform(-0.05, 0.04)
            parts.append(slab(f'{name}-{i}', out, to3, off, depth, m, bevel=0.025))
        y = [max(a_, b_) for a_, b_ in zip(y, nxt)]
    return parts


def spiral(name, r, to3, m, turns=2.6):
    """An ammonite pressed into a wall: a flat coiled band on a disc, outline in the wall's plane."""
    k = math.log(1 / 0.12) / (turns * 2 * math.pi)  # the coil shrinks to 12% at its centre
    n = int(turns * 28)
    pts = [(t, r * math.exp(-k * t)) for t in [turns * 2 * math.pi * i / n for i in range(n + 1)]]
    out = [(rr * math.cos(t), rr * math.sin(t)) for t, rr in pts]
    inn = [(rr * 0.78 * math.cos(t), rr * 0.78 * math.sin(t)) for t, rr in pts]
    shell = slab(name, out + inn[::-1], to3, -0.035, 0.02, m)
    disc = slab(name + '-disc', ellipse(0, 0, r * 1.04, r * 1.04, 24), to3, -0.012, 0.02, mat('bone-dark', BONE_DARK, 0.8))
    return [shell, disc]


def lantern(name, at, hang=0.0):
    """A field lantern: walnut cap and base, a glowing ochre glass (material 'lantern-glass', which code
    may flicker), a rope up `hang` metres to its peg. Returns its parts; at is the flame's centre."""
    x, y, z = at
    wood_, rope = mat('lantern-wood', TIMBER_DARK, 0.6), mat('rope', ROPE, 0.9)
    glass = mat('lantern-glass', LANTERN, rough=0.2, emit=LANTERN_GLOW, strength=4.0)
    parts = [lathe(name + '-base', [(0.0, 0), (0.1, 0), (0.1, 0.035), (0.08, 0.05), (0.0, 0.05)], (x, y - 0.13, z), wood_, segs=12),
             lathe(name + '-glass', [(0.0, 0), (0.065, 0), (0.075, 0.1), (0.065, 0.2), (0.0, 0.2)], (x, y - 0.09, z), glass, segs=12),
             lathe(name + '-cap', [(0.0, 0), (0.095, 0), (0.07, 0.06), (0.02, 0.1), (0.0, 0.1)], (x, y + 0.1, z), wood_, segs=12)]
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        parts.append(rod(f'{name}-bar{k}', (x + 0.085 * math.cos(a), y - 0.09, z + 0.085 * math.sin(a)),
                         (x + 0.085 * math.cos(a), y + 0.11, z + 0.085 * math.sin(a)), 0.011, wood_, verts=6))
    if hang:
        parts.append(rod(name + '-rope', (x, y + 0.19, z), (x, y + 0.19 + hang, z), 0.012, rope, verts=6))
    return parts


def camera(name, eye, target):
    """An empty at three.js point eye whose three.js -z looks at target (y up), as the glTF exporter writes it:
    it turns an empty's Blender frame L into C L C^T (C: Blender to three.js axes), so we set L = C^T R C."""
    f = (Vector(target) - Vector(eye)).normalized()
    r = f.cross(Vector((0, 1, 0))).normalized()
    R = Matrix((r, r.cross(f), -f)).transposed()  # columns: three.js camera x, y, z
    C = Matrix(((1, 0, 0), (0, 0, 1), (0, -1, 0)))
    o = empty(name, eye)
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = (C.transposed() @ R @ C).to_quaternion()
    return o


def mark(name, at, turn=0.0):
    """Where a figure stands (its origin) and which way it faces: turned `turn` radians about y from +z."""
    o = empty(name, at)
    o.rotation_euler = (0, 0, turn)  # Blender Z is three.js y, same sense
    return o


# The quarry every set stands in: a back wall with its face at z -1.8 and side walls at x -3.6 and 3.6.
# Each maps (u along the wall, y up, w into the rock) to a three.js point.
def back(u, y, w):
    return (u, y, -1.8 - w)


def left(u, y, w):
    return (-3.6 - w, y, u)


def right(u, y, w):
    return (3.6 + w, y, u)


def flat(cx, cz):
    """An outline (u, v) on the floor around (cx, cz); w is height."""
    return lambda u, y, w: (cx + u, w, cz + y)


def matte(name, color, rough=0.88):
    return mat(name, color, rough=rough)


def walls(bands, height, drop, seed, wave=(0.07, 1.3)):
    """The quarry's three cut walls of `bands`: the back one `height` tall with a wavy top, the sides cut
    away toward the front from `height` down by `drop`. Uses seeds seed, seed + 1 and seed + 2."""
    a, f = wave
    slope = lambda u: height if u < -1.8 else height - (u + 1.8) / 2.7 * drop  # noqa: E731
    return (strata('back', bands, -4.15, 4.15, back, 0.55, seed, top=lambda u: height + a * math.sin(u * f))
            + strata('left', bands, -2.35, 0.9, left, 0.55, seed + 1, top=slope)
            + strata('right', bands, -2.35, 0.9, right, 0.55, seed + 2, top=slope))

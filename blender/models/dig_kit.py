"""Dig comics art kit: the survey's palette and the parts the crew (and, later, the sets) are built from.

Everything here takes three.js coordinates (y up, +z the front) like common.py; P() turns them into Blender's.
Figurine look: matte painted parts with soft bevels, flat-ish colour, a little gloss on the hard hat and eyes.
"""
import bpy
import bmesh
import math
import os
import sys
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import P, block, cylinder, sphere, prism, rod, join, principled, glow, lathe  # noqa: E402

MATS = {}


def mat(name, color, rough=0.62, metal=0.0, coat=0.0, emit=None, strength=1.0):
    """One material per name, shared by every part that uses it."""
    if name not in MATS:
        m = glow(name, color, emit, strength, rough=rough) if emit else principled(name, color, metal=metal, rough=rough, coat=coat)
        m.name = name
        MATS[name] = m
    return MATS[name]


# The survey's palette: warm earth with jewel accents (no turquoise: that is the Undercroft's)
INK = '#2B1C14'        # eyes and brows on light skin
MOUTH = '#6A2A22'      # the inside of an open mouth
SHINE = '#FFF8EC'      # the bead highlight in each eye
AMETHYST = '#8E5AC8'
AMETHYST_GLOW = '#B98AF2'
GEODE_GOLD = '#F2C14E'


def rbox(name, size, at, m, r=0.04, segs=2):
    """A rounded box: a figurine block with soft edges."""
    return block(name, size, at, m, bevel=r, segments=segs)


def ball(name, r, at, m, scale=(1, 1, 1), segs=12):
    return sphere(name, r, at, m, scale=scale, segs=segs)


def tube(name, a, b, r, m, verts=12):
    return rod(name, a, b, r, m, verts=verts)


# ---------------------------------------------------------------- flat face marks

def ellipse(cx, cy, rx, ry, n=18, a0=0.0, a1=360.0):
    return [(cx + rx * math.cos(math.radians(a)), cy + ry * math.sin(math.radians(a)))
            for a in [a0 + (a1 - a0) * i / n for i in range(n + (0 if a1 - a0 >= 360 else 1))]]


def arc(cx, cy, r, a0, a1, w, n=12, sy=1.0):
    """A curved band (brow, closed eye, smile) along a circle from angle a0 to a1 (degrees)."""
    out = ellipse(cx, cy, r + w / 2, (r + w / 2) * sy, n, a0, a1)
    inner = ellipse(cx, cy, r - w / 2, (r - w / 2) * sy, n, a0, a1)
    return out + inner[::-1]


def bar(cx, cy, length, w, deg=0.0):
    """A straight band with rounded-off corners (a brow, a flat mouth), turned by deg."""
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    pts = [(-length / 2, -w / 2), (length / 2 - w / 3, -w / 2), (length / 2, 0), (length / 2 - w / 3, w / 2),
           (-length / 2 + w / 3, w / 2), (-length / 2, 0)]
    return [(cx + x * c - y * s, cy + x * s + y * c) for x, y in pts]


def wave(cx, cy, length, amp, w, n=16, deg=0.0):
    """A wobbly band (a confused or worried mouth)."""
    top, bot = [], []
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    for i in range(n + 1):
        x = -length / 2 + length * i / n
        y = amp * math.sin(i / n * 2 * math.pi)
        top.append((x, y + w / 2))
        bot.append((x, y - w / 2))
    return [(cx + x * c - y * s, cy + x * s + y * c) for x, y in top + bot[::-1]]


def flat(name, outline, z, m, depth=0.012):
    """A thin painted-on mark: the outline in the three.js front plane, its face at three.js depth z."""
    o = prism(name, outline, depth, m)
    o.location = P(0, 0, z - depth / 2)
    return o


# ---------------------------------------------------------------- nodes

def node(name, objs, origin=(0, 0, 0)):
    """Join parts into one mesh node whose origin is the three.js point `origin` (a pivot)."""
    o = join(name, objs)
    v = Vector(P(*origin))
    o.data.transform(Matrix.Translation(-v))
    o.location = v
    return o


def empty(name, at):
    o = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(o)
    o.empty_display_size = 0.05
    o.location = P(*at)
    return o


def attach(child, parent):
    """Parent without moving: both carry world locations and no turn, so the offset is the difference."""
    bpy.context.view_layer.update()  # the parent's matrix_world must include its latest location
    w = child.matrix_world.translation.copy()
    child.parent = parent
    child.matrix_parent_inverse = Matrix.Identity(4)
    child.location = w - parent.matrix_world.translation
    return child


def unpose(o, pivot, rx):
    """Tool built where the hand is in a pose that turns the arm by rx about three.js x: turn it back
    about the shoulder so it rides the hanging arm and lands in place when code poses the arm."""
    c = Vector(P(*pivot)) - o.location  # the pivot in the node's own frame
    o.data.transform(Matrix.Translation(c) @ Matrix.Rotation(-rx, 4, 'X') @ Matrix.Translation(-c))
    return o


def posed_hand(shoulder, length, rx):
    """Where the hand is when the arm (hanging `length` below the shoulder) is turned by rx about three.js x."""
    x, y, z = shoulder
    return (x, y - length * math.cos(rx), z - length * math.sin(rx))


def shade_flat(o):
    for f in o.data.polygons:
        f.use_smooth = False
    return o


def jagged_rock(name, r, at, m, seed=3, scale=(1, 1, 1), cut=None, subdiv=2):
    """A faceted rock: an icosphere with its points pushed in and out; `cut` removes the faces whose
    centre's three.js z is above it, opening the rock toward the front."""
    import random
    rnd = random.Random(seed)
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=r)
    for v in bm.verts:
        v.co *= 1 + rnd.uniform(-0.12, 0.12)
    sx, sy, sz = scale
    bmesh.ops.scale(bm, vec=(sx, sz, sy), verts=bm.verts)
    if cut is not None:
        gone = [f for f in bm.faces if -f.calc_center_median().y > cut]  # Blender -y is three.js +z
        bmesh.ops.delete(bm, geom=gone, context='FACES')
    bmesh.ops.translate(bm, vec=P(*at), verts=bm.verts)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.data.materials.append(m)
    return o


def crystal(name, base, tip, r, m, sides=6):
    """A pointed hexagonal crystal from three.js point base toward tip."""
    a, b = Vector(P(*base)), Vector(P(*tip))
    d = b - a
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    ring0 = [bm.verts.new((r * math.cos(2 * math.pi * i / sides), r * math.sin(2 * math.pi * i / sides), 0)) for i in range(sides)]
    ring1 = [bm.verts.new((r * 0.9 * math.cos(2 * math.pi * i / sides), r * 0.9 * math.sin(2 * math.pi * i / sides), d.length * 0.72)) for i in range(sides)]
    top = bm.verts.new((0, 0, d.length))
    bm.faces.new(ring0[::-1])
    for i in range(sides):
        j = (i + 1) % sides
        bm.faces.new((ring0[i], ring0[j], ring1[j], ring1[i]))
        bm.faces.new((ring1[i], ring1[j], top))
    q = Vector((0, 0, 1)).rotation_difference(d.normalized())
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=q.to_matrix())
    bmesh.ops.translate(bm, vec=a, verts=bm.verts)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.data.materials.append(m)
    return o


# ---------------------------------------------------------------- set parts (the dig dioramas)
# A set is a diorama on a walnut plinth with a gilt rim, inside the gilt edges of a glass case. Its floor is
# three.js y = 0; the stage finds marks, cameras and lanterns by name (dig.py, dig_sets.py).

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
    """Plinth under the floor (y 0), a gilt rim on its top edge and the case's gilt edges around it."""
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
    return plinth, rim + edges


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


def strata(name, bands, u0, u1, to3, depth, seed, top=None, step=0.28):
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

"""shared colors and shapes for the dig crew"""
import bpy
import bmesh
import math
import os
import sys
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import P, block, cylinder, sphere, prism, rod, join, principled, glow  # noqa: E402

MATS = {}


def mat(name, color, rough=0.62, metal=0.0, coat=0.0, emit=None, strength=1.0):
    """reuse the same material wherever the name matches"""
    if name not in MATS:
        m = glow(name, color, emit, strength, rough=rough) if emit else principled(name, color, metal=metal, rough=rough, coat=coat)
        m.name = name
        MATS[name] = m
    return MATS[name]


# mix earthy colors with bright gems
INK = '#2B1C14'        # keep the eyes and brows easy to see
MOUTH = '#6A2A22'      # shade inside the mouth
SHINE = '#FFF8EC'      # tiny dot of light in each eye
AMETHYST = '#8E5AC8'
AMETHYST_GLOW = '#B98AF2'
GEODE_GOLD = '#F2C14E'


def rbox(name, size, at, m, r=0.04, segs=2):
    """round off the hard corners"""
    return block(name, size, at, m, bevel=r, segments=segs)


def ball(name, r, at, m, scale=(1, 1, 1), segs=12):
    return sphere(name, r, at, m, scale=scale, segs=segs)


def tube(name, a, b, r, m, verts=12):
    return rod(name, a, b, r, m, verts=verts)


# draw the expressions

def ellipse(cx, cy, rx, ry, n=18, a0=0.0, a1=360.0):
    return [(cx + rx * math.cos(math.radians(a)), cy + ry * math.sin(math.radians(a)))
            for a in [a0 + (a1 - a0) * i / n for i in range(n + (0 if a1 - a0 >= 360 else 1))]]


def arc(cx, cy, r, a0, a1, w, n=12, sy=1.0):
    """bend a strip into a brow or smile"""
    out = ellipse(cx, cy, r + w / 2, (r + w / 2) * sy, n, a0, a1)
    inner = ellipse(cx, cy, r - w / 2, (r - w / 2) * sy, n, a0, a1)
    return out + inner[::-1]


def bar(cx, cy, length, w, deg=0.0):
    """round off the ends of a straight mark"""
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    pts = [(-length / 2, -w / 2), (length / 2 - w / 3, -w / 2), (length / 2, 0), (length / 2 - w / 3, w / 2),
           (-length / 2 + w / 3, w / 2), (-length / 2, 0)]
    return [(cx + x * c - y * s, cy + x * s + y * c) for x, y in pts]


def wave(cx, cy, length, amp, w, n=16, deg=0.0):
    """make the mouth wobble when they're worried"""
    top, bot = [], []
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    for i in range(n + 1):
        x = -length / 2 + length * i / n
        y = amp * math.sin(i / n * 2 * math.pi)
        top.append((x, y + w / 2))
        bot.append((x, y - w / 2))
    return [(cx + x * c - y * s, cy + x * s + y * c) for x, y in top + bot[::-1]]


def flat(name, outline, z, m, depth=0.012):
    """lay the mark flat against the face"""
    o = prism(name, outline, depth, m)
    o.location = P(0, 0, z - depth / 2)
    return o


# group the pieces

def node(name, objs, origin=(0, 0, 0)):
    """join the parts where we want them to pivot"""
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
    """attach it without moving it in the scene"""
    bpy.context.view_layer.update()  # update the parent position first
    w = child.matrix_world.translation.copy()
    child.parent = parent
    child.matrix_parent_inverse = Matrix.Identity(4)
    child.location = w - parent.matrix_world.translation
    return child


def unpose(o, pivot, rx):
    """fit the tool where the hand ends up"""
    c = Vector(P(*pivot)) - o.location  # find the pivot relative to this piece
    o.data.transform(Matrix.Translation(c) @ Matrix.Rotation(-rx, 4, 'X') @ Matrix.Translation(-c))
    return o


def posed_hand(shoulder, length, rx):
    """work out where the hand lands after the turn"""
    x, y, z = shoulder
    return (x, y - length * math.cos(rx), z - length * math.sin(rx))


def shade_flat(o):
    for f in o.data.polygons:
        f.use_smooth = False
    return o


def jagged_rock(name, r, at, m, seed=3, scale=(1, 1, 1), cut=None, subdiv=2):
    """push the points around to make uneven rocks"""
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
        gone = [f for f in bm.faces if -f.calc_center_median().y > cut]  # negative y here points forward on the site
        bmesh.ops.delete(bm, geom=gone, context='FACES')
    bmesh.ops.translate(bm, vec=P(*at), verts=bm.verts)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.data.materials.append(m)
    return o


def crystal(name, base, tip, r, m, sides=6):
    """grow a six-sided crystal between two points"""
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


"""Menagerie art kit: glass-bodied creatures with a lit neural network inside, and props. Blender Z-up, metres."""
import bpy, bmesh, math, random, sys, os
from mathutils import Vector, Euler, Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import lin, principled, gold, marble, wood, glow  # noqa: E402

TAU = math.pi * 2
MATS = {}


def mat(key, fn):
    if key not in MATS:
        MATS[key] = fn()
    return MATS[key]


def obj(name, me, m=None, smooth=True, coll=None):
    o = bpy.data.objects.new(name, me)
    (coll or bpy.context.scene.collection).objects.link(o)
    if m is not None:
        o.data.materials.append(m)
    if smooth:
        for f in o.data.polygons:
            f.use_smooth = True
    return o


def ball(name, r, at, m, scale=(1, 1, 1), segs=32, coll=None, ico=False, rot=None):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    if ico:
        bmesh.ops.create_icosphere(bm, subdivisions=3, radius=r)
    else:
        bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=segs // 2, radius=r)
    bmesh.ops.scale(bm, vec=scale, verts=bm.verts)
    if rot:
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Euler(rot).to_matrix())
    bmesh.ops.translate(bm, vec=at, verts=bm.verts)
    bm.to_mesh(me); bm.free()
    return obj(name, me, m, coll=coll)


def box(name, size, at, m, bevel=0.0, coll=None, rot=None):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    if rot:
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Euler(rot).to_matrix())
    bmesh.ops.translate(bm, vec=at, verts=bm.verts)
    bm.to_mesh(me); bm.free()
    o = obj(name, me, m, smooth=False, coll=coll)
    if bevel:
        b = o.modifiers.new('bevel', 'BEVEL'); b.width = bevel; b.segments = 3; b.limit_method = 'ANGLE'; b.harden_normals = True
    return o


def cyl(name, r, h, at, m, r2=None, verts=48, coll=None, bevel=0.0):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=verts, radius1=r, radius2=r if r2 is None else r2, depth=h)
    bmesh.ops.translate(bm, vec=(at[0], at[1], at[2] + h / 2), verts=bm.verts)
    bm.to_mesh(me); bm.free()
    o = obj(name, me, m, coll=coll)
    if bevel:
        b = o.modifiers.new('bevel', 'BEVEL'); b.width = bevel; b.segments = 2; b.limit_method = 'ANGLE'
    return o


def tube(name, pts, r, m, coll=None, r_end=None):
    """A smooth curve tube through points (antennae, whiskers, trails, rays)."""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = r
    cu.bevel_resolution = 4
    cu.use_fill_caps = True
    sp = cu.splines.new('NURBS')
    sp.points.add(len(pts) - 1)
    for p, q in zip(sp.points, pts):
        p.co = (q[0], q[1], q[2], 1)
    sp.use_endpoint_u = True
    sp.order_u = min(4, len(pts))
    if r_end is not None:
        for i, p in enumerate(sp.points):
            p.radius = 1 + (r_end / r - 1) * i / max(1, len(pts) - 1)
    o = bpy.data.objects.new(name, cu)
    (coll or bpy.context.scene.collection).objects.link(o)
    o.data.materials.append(m)
    return o


def torus(name, R, r, at, m, rot=(0, 0, 0), coll=None):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    segs, minor = 64, 14
    rings = []
    for i in range(segs):
        a = TAU * i / segs
        ring = []
        for j in range(minor):
            b = TAU * j / minor
            rr = R + r * math.cos(b)
            ring.append(bm.verts.new((rr * math.cos(a), rr * math.sin(a), r * math.sin(b))))
        rings.append(ring)
    for i in range(segs):
        A, B = rings[i], rings[(i + 1) % segs]
        for j in range(minor):
            bm.faces.new((A[j], B[j], B[(j + 1) % minor], A[(j + 1) % minor]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Euler(rot).to_matrix())
    bmesh.ops.translate(bm, vec=at, verts=bm.verts)
    bm.to_mesh(me); bm.free()
    return obj(name, me, m, coll=coll)


def subsurf(o, lv=2):
    s = o.modifiers.new('sub', 'SUBSURF'); s.levels = lv; s.render_levels = lv
    return o


# ---------------------------------------------------------------- materials

def glass_skin(tint):
    def make():
        m = principled('skin' + tint, tint, rough=0.12)
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Transmission Weight'].default_value = 0.92
        b.inputs['IOR'].default_value = 1.33
        b.inputs['Coat Weight'].default_value = 0.6
        b.inputs['Coat Roughness'].default_value = 0.03
        # a rim of colour toward the silhouette, so the body reads as a shape and not clear air
        nt = m.node_tree
        fr = nt.nodes.new('ShaderNodeLayerWeight'); fr.inputs['Blend'].default_value = 0.35
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'
        mix.inputs[6].default_value = lin(tint)
        c = lin(tint); mix.inputs[7].default_value = (c[0] * 0.35, c[1] * 0.35, c[2] * 0.35, 1)
        nt.links.new(fr.outputs['Facing'], mix.inputs['Factor'])
        nt.links.new(mix.outputs[2], b.inputs['Base Color'])
        return m
    return mat('skin' + tint, make)


def ghost(tint):
    def make():
        m = principled('ghost' + tint, tint, rough=0.4)
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Alpha'].default_value = 0.22
        b.inputs['Emission Color'].default_value = lin(tint)
        b.inputs['Emission Strength'].default_value = 0.15
        return m
    return mat('ghost' + tint, make)


def emit(color, s):
    def make():
        m = bpy.data.materials.new(f'emit{color}{s}')
        m.use_nodes = True
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = lin(color)
        b.inputs['Emission Color'].default_value = lin(color)
        b.inputs['Emission Strength'].default_value = s
        return m
    return mat(f'emit{color}{s}', make)


def glossy(color, rough=0.25, coat=0.5):
    return mat(f'gloss{color}{rough}', lambda: principled('gloss' + color, color, rough=rough, coat=coat))


GILT = lambda: mat('gilt', lambda: gold('gilt', '#D9B456', 0.22))
WALNUT = lambda: mat('walnut', _walnut)
MARBLE = lambda: mat('marble', lambda: marble('marble', '#F2ECE0', '#CDBFAA', 2.2, 0.18))


# ---------------------------------------------------------------- the creature

PARTS = ('eyes', 'nose', 'whiskers', 'antennae', 'memory', 'fins')


def creature(name, at=(0, 0, 0), heading=0.0, tint='#A8C85A', parts=PARTS, size=0.5, seed=1,
             brain=1.0, ghosted=False, coll=None, look=(0, 0), blink=0.0, legs=True, core=True):
    """A soft glass creature with a lit three-layer network inside. heading: radians, 0 faces -Y.
    Returns its objects, parented to an empty at `at`."""
    R = random.Random(seed)
    root = bpy.data.objects.new(name, None)
    (coll or bpy.context.scene.collection).objects.link(root)
    kids = []
    s = size
    skin = ghost(tint) if ghosted else glass_skin(tint)
    body = subsurf(ball(name + '_body', s, (0, 0, s * 0.78), skin, scale=(1.0, 1.08, 0.86), segs=24, coll=coll))
    # a soft squash at the base so it sits on the floor
    kids.append(body)
    dark = glossy('#3E4A1E' if not ghosted else tint, 0.35)
    if legs:
        for sx in (-1, 1):
            for sy in (-1, 1):
                kids.append(ball(name + '_foot', s * 0.2, (sx * s * 0.48, sy * s * 0.42, s * 0.12), ghost(tint) if ghosted else dark, scale=(1, 1.25, 0.6), coll=coll))
    if ghosted:
        _finish(root, kids, at, heading)
        return root
    # the brain: inputs, hidden, outputs, front (-Y) to back, glowing beads joined by threads
    layers = [5, 4, 3]
    nodes = []
    for li, n in enumerate(layers):
        y = -s * 0.32 + li * s * 0.32
        col = []
        for k in range(n):
            t = (k - (n - 1) / 2) / max(1, n - 1)
            x = t * s * 0.62
            z = s * 0.82 + math.cos(t * 2.2) * s * 0.12 + (li - 1) * s * 0.04
            act = R.random() ** 0.6 * brain
            col.append((Vector((x, y, z)), act))
        nodes.append(col)
    for li, col in enumerate(nodes):
        for p, act in col:
            c = '#FFE7A0' if act > 0.45 else '#C9A24A'
            kids.append(ball(name + '_node', s * (0.045 + 0.02 * act), tuple(p), emit(c, 1.5 + 7 * act * brain), segs=16, coll=coll))
        if li + 1 < len(nodes):
            for p, a in col:
                for q, b in nodes[li + 1]:
                    w = R.random()
                    if w < 0.35:
                        continue
                    hot = a * b > 0.3
                    kids.append(tube(name + '_wire', [tuple(p), tuple((p + q) / 2 + Vector((0, 0, s * 0.03))), tuple(q)],
                                     s * (0.006 + 0.008 * w), emit('#F6D27A' if hot else '#8E9A5A', (4 if hot else 0.8) * brain), coll=coll))
    # a warm core glow so the glass reads lit from inside
    if core:
        kids.append(ball(name + '_core', s * 0.5, (0, 0, s * 0.8), emit('#FFE9B0', 0.35 * brain), scale=(1, 1, 0.8), segs=16, coll=coll))
        kids[-1].data.materials[0].node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = 0.18
    if 'eyes' in parts:
        for sx in (-1, 1):
            ex, ey, ez = sx * s * 0.34, -s * 0.86, s * 1.02
            white = glossy('#FBF7EE', 0.15, 0.8)
            kids.append(ball(name + '_eye', s * 0.22, (ex, ey, ez), white, scale=(1, 0.8, 1 - blink * 0.9), coll=coll))
            if blink < 0.8:
                px, pz = ex + look[0] * s * 0.07, ez + look[1] * s * 0.07
                kids.append(ball(name + '_pupil', s * 0.12, (px, ey - s * 0.12, pz), glossy('#17130F', 0.1, 1), scale=(1, 0.6, 1), coll=coll))
                kids.append(ball(name + '_glint', s * 0.035, (px + s * 0.04, ey - s * 0.2, pz + s * 0.05), emit('#FFFFFF', 6), segs=12, coll=coll))
    if 'nose' in parts:
        kids.append(ball(name + '_nose', s * 0.09, (0, -s * 1.06, s * 0.74), glossy('#C23B2E', 0.2, 1), coll=coll))
    if 'whiskers' in parts:
        for sx in (-1, 1):
            for k in range(3):
                z = s * (0.7 + 0.07 * (k - 1))
                a = (0, -s * 0.98, z)
                tip = (sx * s * (0.75 + 0.06 * k), -s * 1.2, z + s * 0.05 * (k - 1))
                kids.append(tube(name + '_whisker', [(sx * s * 0.12, a[1], a[2]), (sx * s * 0.4, -s * 1.15, z), tip], s * 0.008, glossy('#2A241C', 0.3), coll=coll))
    if 'antennae' in parts:
        for sx in (-1, 1):
            base = Vector((sx * s * 0.25, -s * 0.45, s * 1.42))
            pts = [base, base + Vector((sx * s * 0.12, -s * 0.15, s * 0.45)), base + Vector((sx * s * 0.34, -s * 0.38, s * 0.72)), base + Vector((sx * s * 0.5, -s * 0.62, s * 0.74))]
            kids.append(tube(name + '_antenna', [tuple(p) for p in pts], s * 0.022, glossy('#2A241C', 0.3), r_end=s * 0.012, coll=coll))
            kids.append(ball(name + '_tip', s * 0.075, tuple(pts[-1]), emit('#FFD36E', 5), segs=16, coll=coll))
    if 'memory' in parts:
        kids.append(torus(name + '_loop', s * 0.32, s * 0.035, (0, s * 0.55, s * 1.45), GILT(), rot=(0, math.pi / 2, 0), coll=coll))
        kids.append(ball(name + '_bead', s * 0.07, (0, s * 0.55, s * 1.77), emit('#B8F06A', 8), segs=16, coll=coll))
    if 'fins' in parts:
        for sx in (-1, 1):
            kids.append(ball(name + '_fin', s * 0.42, (sx * s * 1.02, s * 0.1, s * 0.62), glass_skin('#7FD1C4'), scale=(0.12, 0.9, 0.55), coll=coll, rot=(0, sx * 0.35, 0)))
    _finish(root, kids, at, heading)
    return root


def _finish(root, kids, at, heading):
    for k in kids:
        k.parent = root
    root.location = at
    root.rotation_euler = (0, 0, heading)


def _walnut():
    m = principled('walnut', '#5E3A22', rough=0.38, coat=0.4)
    nt = m.node_tree
    w = nt.nodes.new('ShaderNodeTexWave'); w.bands_direction = 'Y'
    w.inputs['Scale'].default_value = 14; w.inputs['Distortion'].default_value = 3; w.inputs['Detail'].default_value = 3
    r = nt.nodes.new('ShaderNodeValToRGB')
    r.color_ramp.elements[0].color = lin('#3A2214'); r.color_ramp.elements[1].color = lin('#6E4528')
    nt.links.new(w.outputs['Fac'], r.inputs['Fac'])
    nt.links.new(r.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
    return m


# ---------------------------------------------------------------- food and furniture

def berry(at, color, coll=None, r=0.09):
    o = ball('berry', r, at, glossy(color, 0.18, 1), coll=coll)
    tube('stem', [at, (at[0], at[1], at[2] + r * 1.3), (at[0] + r * 0.4, at[1], at[2] + r * 1.6)], r * 0.08, glossy('#4F3A1E', 0.6), coll=coll)
    return o


def thistle(at, coll=None, r=0.11):
    core = ball('thistle', r, at, glossy('#7B4A9A', 0.35), coll=coll, ico=True)
    for i in range(26):
        u, v = random.random() * TAU, math.acos(2 * random.random() - 1)
        d = Vector((math.sin(v) * math.cos(u), math.sin(v) * math.sin(u), math.cos(v)))
        a = Vector(at) + d * r * 0.9
        tube('spike', [tuple(a), tuple(Vector(at) + d * r * 1.9)], r * 0.06, glossy('#C9A6E0', 0.3), r_end=r * 0.005, coll=coll)
    return core


def seed(at, coll=None):
    return ball('seed', 0.06, at, GILT(), scale=(1, 0.7, 0.55), coll=coll)


def moss_bed(at, r, coll=None, seedv=0):
    R = random.Random(seedv)
    moss = mat('moss', lambda: _moss())
    out = [subsurf(ball('bed', r, at, moss, scale=(1, 0.8, 0.4), coll=coll, ico=True), 1)]
    for i in range(int(r * 18)):
        a, d = R.random() * TAU, R.random() * r * 0.8
        p = (at[0] + math.cos(a) * d, at[1] + math.sin(a) * d * 0.8, at[2] + r * 0.22)
        out.append(ball('frond', r * 0.22, p, mat('frond', lambda: principled('frond', '#4E7A2C', rough=0.5, sheen=0.5)), scale=(0.25, 1, 0.12), coll=coll, rot=(R.uniform(0.3, 0.9), 0, a)))
    return out


def _moss():
    m = principled('moss', '#5E7F2E', rough=0.9, sheen=1.0)
    nt = m.node_tree
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 40; n.inputs['Detail'].default_value = 8
    r = nt.nodes.new('ShaderNodeValToRGB')
    r.color_ramp.elements[0].color = lin('#3E5A1E'); r.color_ramp.elements[1].color = lin('#86A846')
    nt.links.new(n.outputs['Fac'], r.inputs['Fac'])
    nt.links.new(r.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
    bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.6
    nt.links.new(n.outputs['Fac'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], nt.nodes['Principled BSDF'].inputs['Normal'])
    return m


def tile_floor(w, d, at=(0, 0, 0), a='#EFE8DA', b='#CFC5B2', scale=1.0, coll=None):
    """A checkered marble floor."""
    def make():
        m = marble('tiles', a, '#C9BCA6', 1.6, 0.22)
        nt = m.node_tree
        bsdf = nt.nodes['Principled BSDF']
        src = bsdf.inputs['Base Color'].links[0].from_socket
        ck = nt.nodes.new('ShaderNodeTexChecker'); ck.inputs['Scale'].default_value = 1
        cc = nt.nodes.new('ShaderNodeTexCoord')
        mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / scale, 1 / scale, 1)
        nt.links.new(cc.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], ck.inputs['Vector'])
        ck.inputs['Color1'].default_value = (1, 1, 1, 1); ck.inputs['Color2'].default_value = lin(b)
        mul = nt.nodes.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs['Factor'].default_value = 1
        nt.links.new(src, mul.inputs[6]); nt.links.new(ck.outputs['Color'], mul.inputs[7])
        nt.links.new(mul.outputs[2], bsdf.inputs['Base Color'])
        return m
    return box('floor', (w, d, 0.04), (at[0], at[1], at[2] - 0.02), mat('tiles' + a, make), coll=coll)


def lamp(at, color='#FFD9A0', power=120, size=0.4):
    L = bpy.data.lights.new('lamp', 'AREA'); L.energy = power; L.size = size; L.color = lin(color)[:3]
    o = bpy.data.objects.new('lamp', L); bpy.context.scene.collection.objects.link(o)
    o.location = at
    o.visible_camera = False
    return o


def point(at, color, power, r=0.05):
    L = bpy.data.lights.new('pt', 'POINT'); L.energy = power; L.shadow_soft_size = r; L.color = lin(color)[:3]
    o = bpy.data.objects.new('pt', L); bpy.context.scene.collection.objects.link(o)
    o.location = at
    o.visible_camera = False
    o.visible_transmission = False
    return o


def sun(rot, power=3.0, color='#FFE2B8', angle=4):
    L = bpy.data.lights.new('sun', 'SUN'); L.energy = power; L.color = lin(color)[:3]; L.angle = math.radians(angle)
    o = bpy.data.objects.new('sun', L); bpy.context.scene.collection.objects.link(o)
    o.rotation_euler = rot
    return o


def world(color='#2A1E15', strength=0.6):
    w = bpy.data.worlds.new('w'); w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs['Color'].default_value = lin(color); bg.inputs['Strength'].default_value = strength
    bpy.context.scene.world = w


def camera(at, target, lens=40, dof=None, fstop=2.8):
    c = bpy.data.cameras.new('cam'); c.lens = lens
    o = bpy.data.objects.new('cam', c); bpy.context.scene.collection.objects.link(o)
    o.location = at
    d = Vector(target) - Vector(at)
    o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    if dof:
        c.dof.use_dof = True; c.dof.focus_distance = dof; c.dof.aperture_fstop = fstop
    bpy.context.scene.camera = o
    return o


def setup(w=1600, h=1000, samples=96):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.samples = samples
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 10
    s.cycles.transmission_bounces = 10
    s.render.resolution_x, s.render.resolution_y = w, h
    s.render.image_settings.file_format = 'JPEG'
    s.render.image_settings.quality = 90
    s.view_settings.view_transform = 'AgX'
    s.view_settings.look = 'AgX - Medium High Contrast'
    MATS.clear()
    random.seed(7)
    return s

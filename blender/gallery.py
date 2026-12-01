"""Glassbox shared gallery set: materials, primitives, lights, cameras, render output.

Every render goes through this module so the whole museum shares one look:
matte paper walls and plinths, ink, wing colors, brass, glass, a warm key light
from the upper left, a soft fill and real contact shadows.
"""
import bpy
import math
import os
from mathutils import Vector, Matrix

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

PAPER = '#E8E2D6'
PAPER_DEEP = '#DCD4C4'
PAPER_LIFT = '#F1ECE3'
INK = '#1B1916'
WING = {1: '#4E6B54', 2: '#4A5272', 3: '#7E3A2E'}
LAMP = '#C56A24'


# ---------------------------------------------------------------- color

def hex_rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


def to_lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def lin(h):
    return tuple(to_lin(c) for c in hex_rgb(h)) + (1.0,)


def mix_hex(a, b, t):
    ra, rb = hex_rgb(a), hex_rgb(b)
    return '#' + ''.join('%02X' % round(255 * (x * (1 - t) + y * t)) for x, y in zip(ra, rb))


# ---------------------------------------------------------------- scene

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATS.clear()


def use_cycles(samples=64, res=(1000, 1000), transparent=True):
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    try:
        prefs.compute_device_type = 'METAL'
        prefs.get_devices()
        for d in prefs.devices:
            d.use = d.type != 'CPU'
        s.cycles.device = 'GPU'
    except Exception as e:  # CPU fallback keeps scripts portable
        print('GPU unavailable:', e)
    s.cycles.samples = samples
    s.cycles.use_adaptive_sampling = True
    s.cycles.adaptive_threshold = 0.02
    s.cycles.use_denoising = True
    s.cycles.denoiser = 'OPENIMAGEDENOISE'
    s.cycles.max_bounces = 8
    s.cycles.transmission_bounces = 8
    s.cycles.transparent_max_bounces = 8
    s.cycles.caustics_reflective = False
    s.cycles.caustics_refractive = False
    s.cycles.blur_glossy = 1.0
    s.render.resolution_x, s.render.resolution_y = res
    s.render.resolution_percentage = 100
    s.render.film_transparent = transparent
    s.view_settings.view_transform = 'Standard'
    s.view_settings.look = 'None'
    s.view_settings.exposure = 0
    s.view_settings.gamma = 1
    return s


def world(color='#B9B4AA', strength=0.35, diffuse=True):
    """diffuse=False keeps the world in reflections and glass but stops it lighting
    (and so shadowing) diffuse surfaces: the shadow catcher then only shows lamp shadows."""
    w = bpy.data.worlds.new('World')
    bpy.context.scene.world = w
    if not diffuse:
        try:
            w.cycles_visibility.diffuse = False
        except AttributeError:
            w.visibility.diffuse = False
    w.use_nodes = True
    bg = w.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = lin(color)
    bg.inputs['Strength'].default_value = strength
    return w


def clean_alpha(full, quality, floor=0.02):
    """Zero out near-transparent pixels (denoiser haze) so only the object and its shadow remain."""
    import numpy as np
    img = bpy.data.images.load(full, check_existing=False)
    w, h = img.size
    a = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(a)
    a = a.reshape(-1, 4)
    al = a[:, 3]
    cut = al < floor
    a[cut] = 0.0
    # ease the remaining faint shadow back in so there is no hard edge at the cut
    soft = (~cut) & (al < floor * 3)
    a[soft, 3] = (al[soft] - floor) * 1.5
    # fade shadow-only pixels (not the object) to zero over the outer 6% so nothing is cut at the frame
    yy, xx = np.mgrid[0:h, 0:w]
    d = np.minimum(np.minimum(xx, w - 1 - xx) / w, np.minimum(yy, h - 1 - yy) / h).ravel()
    fade = np.clip(d / 0.06, 0, 1)
    fade = fade * fade * (3 - 2 * fade)
    sh = a[:, 3] < 0.95
    a[sh, 3] *= fade[sh]
    img.pixels.foreach_set(a.ravel())
    img.file_format = 'WEBP'
    img.save(filepath=full, quality=quality)
    bpy.data.images.remove(img)


def save(path, quality=80, alpha=True):
    s = bpy.context.scene
    full = os.path.join(ROOT, path)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    st = s.render.image_settings
    st.file_format = 'WEBP'
    st.color_mode = 'RGBA' if alpha else 'RGB'
    st.quality = quality
    s.render.filepath = full
    bpy.ops.render.render(write_still=True)
    kb = os.path.getsize(full) / 1024
    if kb > 400 and quality > 50:
        print('too big (%d KB), retrying at lower quality' % kb)
        st.quality = quality - 15
        bpy.ops.render.render(write_still=True)
        kb = os.path.getsize(full) / 1024
    if alpha and s.render.film_transparent:
        clean_alpha(full, st.quality)
        kb = os.path.getsize(full) / 1024
    print('saved %s (%d KB)' % (path, kb))
    return full


def sample_hex(path, x0=0.0, x1=0.4, rows=24):
    """Average color of the bottom rows (left part) of a saved image, as hex."""
    import numpy as np
    img = bpy.data.images.load(path, check_existing=False)
    w, h = img.size
    a = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(a)
    a = a.reshape(h, w, 4)[:rows, int(w * x0):int(w * x1), :3]  # row 0 is the bottom
    m = a.reshape(-1, 3).mean(axis=0)
    bpy.data.images.remove(img)
    return '#' + ''.join('%02X' % max(0, min(255, round(v * 255))) for v in m)


# ---------------------------------------------------------------- materials

MATS = {}


def mat(name, color=PAPER, rough=0.85, metal=0.0, glass=0.0, emit=None, estr=0.0,
        ior=1.45, coat=0.0, alpha=1.0):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = lin(color)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['IOR'].default_value = ior
    if glass:
        b.inputs['Transmission Weight'].default_value = glass
    if coat:
        b.inputs['Coat Weight'].default_value = coat
    if emit:
        b.inputs['Emission Color'].default_value = lin(emit)
        b.inputs['Emission Strength'].default_value = estr
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
    m.diffuse_color = lin(color)
    MATS[name] = m
    return m


def M(key):
    """The museum's shared material library."""
    lib = {
        'paper': dict(color=PAPER, rough=0.9),
        'paper_deep': dict(color=PAPER_DEEP, rough=0.9),
        'paper_lift': dict(color=PAPER_LIFT, rough=0.85),
        'card': dict(color='#F4F0E6', rough=0.8),
        'ink': dict(color=INK, rough=0.5),
        'ink_matte': dict(color=INK, rough=0.7),
        'ink_soft': dict(color='#4A453D', rough=0.6),
        'brass': dict(color='#C98236', rough=0.3, metal=1.0),
        'brass_dull': dict(color='#B07A3A', rough=0.4, metal=1.0),
        'steel': dict(color='#9A968E', rough=0.35, metal=1.0),
        'glass': dict(color='#F4F6F2', rough=0.02, glass=1.0, ior=1.45),
        'glass_thin': dict(color='#FFFFFF', rough=0.0, glass=1.0, ior=1.02, coat=1.0),
        'glass_frost': dict(color='#EEF1EC', rough=0.18, glass=1.0, ior=1.45),
        'glow': dict(color='#FFC27A', emit='#FFB463', estr=12),
        'glow_soft': dict(color='#FFD9A8', emit='#FFC98A', estr=4),
        'wood': dict(color='#9C7350', rough=0.6),
        'wood_dark': dict(color='#5E4330', rough=0.55),
        'w1': dict(color=WING[1], rough=0.7),
        'w2': dict(color=WING[2], rough=0.7),
        'w3': dict(color=WING[3], rough=0.7),
        'lamp': dict(color=LAMP, rough=0.6),
        'yellow': dict(color='#E7B93B', rough=0.35, coat=0.6),
        'orange': dict(color='#D9792B', rough=0.4),
        'slate': dict(color='#2E3236', rough=0.75),
        'chalk': dict(color='#ECE8DF', rough=0.9),
        'rope': dict(color='#7E3A2E', rough=0.8),
        'red_led': dict(color='#FF6A3D', emit='#FF6A3D', estr=20),
        'green_led': dict(color='#7CE38B', emit='#7CE38B', estr=20),
        'amber_led': dict(color='#FFB463', emit='#FFB463', estr=20),
        'water': dict(color='#DDEBF0', rough=0.0, glass=1.0, ior=1.33),
    }
    return mat(key, **lib[key])


# ---------------------------------------------------------------- primitives

def _finish(o, m, bevel, segs=3, smooth=False):
    if m is not None:
        o.data.materials.append(m)
    if smooth:
        for p in o.data.polygons:
            p.use_smooth = True
    if bevel:
        mod = o.modifiers.new('bevel', 'BEVEL')
        mod.width = bevel
        mod.segments = segs
        mod.limit_method = 'ANGLE'
        mod.angle_limit = math.radians(40)
        mod.harden_normals = smooth
    return o


def _apply_scale(o):
    o.data.transform(Matrix.Diagonal((*o.scale, 1.0)))
    o.scale = (1, 1, 1)


def box(size, loc, m, bevel=0.006, rot=(0, 0, 0), name='box'):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = size
    _apply_scale(o)
    return _finish(o, m, min(bevel, min(size) * 0.45) if bevel else 0)


def open_box(size, loc, m, t=0.024, bevel=0.008, name='openbox'):
    """A box with no top, walls t thick: clean corners, hollow inside."""
    import bmesh
    o = box(size, loc, None, bevel=0, name=name)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    top = [f for f in bm.faces if f.normal.z > 0.9]
    bmesh.ops.delete(bm, geom=top, context='FACES_ONLY')
    bm.to_mesh(o.data)
    bm.free()
    sol = o.modifiers.new('solid', 'SOLIDIFY')
    sol.thickness = t
    sol.offset = -1
    sol.use_even_offset = True
    return _finish(o, m, bevel)


def cyl(r, h, loc, m, verts=48, bevel=0.004, rot=(0, 0, 0), name='cyl'):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    _smooth_sides(o)
    return _finish(o, m, min(bevel, r * 0.4, h * 0.4) if bevel else 0)


def cone(r1, r2, h, loc, m, verts=48, rot=(0, 0, 0), name='cone', fill='NGON'):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=h, location=loc, rotation=rot,
                                    end_fill_type=fill)
    o = bpy.context.active_object
    o.name = name
    _smooth_sides(o)
    return _finish(o, m, 0)


def _smooth_sides(o):
    for p in o.data.polygons:
        p.use_smooth = abs(p.normal.z) < 0.5


def sphere(r, loc, m, name='sphere', scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=r, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    return _finish(o, m, 0, smooth=True)


def torus(R, r, loc, m, rot=(0, 0, 0), name='torus'):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, location=loc, rotation=rot,
                                     major_segments=64, minor_segments=16)
    o = bpy.context.active_object
    o.name = name
    return _finish(o, m, 0, smooth=True)


def rod(a, b, r, m, verts=24, name='rod'):
    a, b = Vector(a), Vector(b)
    d = b - a
    o = cyl(r, d.length, (a + b) / 2, m, verts=verts, bevel=0, name=name)
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    return o


def text(body, loc, m, size=0.1, depth=0.01, rot=(math.pi / 2, 0, 0), name='text'):
    bpy.ops.object.text_add(location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.data.body = body
    o.data.size = size
    o.data.extrude = depth
    o.data.align_x = 'CENTER'
    o.data.align_y = 'CENTER'
    o.data.materials.append(m)
    return o


def plane(size, loc, m, rot=(0, 0, 0), name='plane'):
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = (size[0], size[1], 1)
    _apply_scale(o)
    if m is not None:
        o.data.materials.append(m)
    return o


def group(objs, pivot=(0, 0, 0), rot=(0, 0, 0), loc=None):
    """Parent objects to an empty so a prop can be moved and rotated as one."""
    e = bpy.data.objects.new('group', None)
    bpy.context.scene.collection.objects.link(e)
    e.location = pivot
    inv = Matrix.Translation(Vector(pivot)).inverted()
    for o in objs:
        o.parent = e
        o.matrix_parent_inverse = inv
    e.rotation_euler = rot
    if loc is not None:
        e.location = loc
    return e


# ---------------------------------------------------------------- lights and camera

def area(name, loc, target, energy, size, color='#FFFFFF', shape='DISK'):
    d = bpy.data.lights.new(name, 'AREA')
    d.energy = energy
    d.size = size
    d.shape = shape
    d.color = lin(color)[:3]
    o = bpy.data.objects.new(name, d)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    aim(o, target)
    return o


def spot(name, loc, target, energy, angle=40, blend=0.8, color='#FFFFFF', radius=0.15):
    d = bpy.data.lights.new(name, 'SPOT')
    d.energy = energy
    d.spot_size = math.radians(angle)
    d.spot_blend = blend
    d.shadow_soft_size = radius
    d.color = lin(color)[:3]
    o = bpy.data.objects.new(name, d)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    aim(o, target)
    return o


def aim(o, target):
    d = Vector(target) - Vector(o.location)
    o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()


def studio_lights(target=(0, 0, 0.4), scale=1.0):
    """Warm key from upper left, soft cool fill from right, rim from behind."""
    t = Vector(target)
    area('key', t + Vector((-1.5, -1.3, 3.3)) * scale, t, 210 * scale ** 2, 1.6 * scale, '#FFEEDC')
    fill = area('fill', t + Vector((2.6, -2.2, 0.9)) * scale, t, 50 * scale ** 2, 3.0 * scale, '#E4E8F0')
    rim = area('rim', t + Vector((0.8, 2.6, 2.4)) * scale, t, 90 * scale ** 2, 1.6 * scale, '#FFF4E6')
    # only the key casts a shadow, so the catcher holds one soft contact shadow and nothing at the frame edges
    for o in (fill, rim):
        o.data.use_shadow = False


def camera(loc, target, lens=50, ortho=None, name='cam'):
    d = bpy.data.cameras.new(name)
    d.lens = lens
    d.sensor_fit = 'HORIZONTAL'
    d.sensor_width = 36
    d.clip_start = 0.05
    d.clip_end = 200
    if ortho:
        d.type = 'ORTHO'
        d.ortho_scale = ortho
    o = bpy.data.objects.new(name, d)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    aim(o, target)
    bpy.context.scene.camera = o
    return o


def bounds(objs=None):
    pts = []
    for o in objs or bpy.context.scene.objects:
        if o.type not in {'MESH', 'FONT'} or o.get('catcher'):
            continue
        pts += [o.matrix_world @ Vector(c) for c in o.bound_box]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return lo, hi


def fit_camera(az=22, el=18, lens=60, margin=1.12, lo=None, hi=None, name='cam'):
    """Camera on a fixed bearing that frames the given bounds (or the whole scene)."""
    if lo is None:
        bpy.context.view_layer.update()
        lo, hi = bounds()
    c = (lo + hi) / 2
    r = (hi - lo).length / 2
    fov = 2 * math.atan(18 / lens)
    dist = r / math.sin(fov / 2) * margin
    a, e = math.radians(az), math.radians(el)
    dirv = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    return camera(c + dirv * dist, c, lens=lens, name=name)


def shadow_catcher(size=80, z=0.0):
    o = plane((size, size), (0, 0, z), mat('catcher', PAPER), name='catcher')
    o.is_shadow_catcher = True
    o['catcher'] = True
    return o


def plinth(loc=(0, 0, 0), w=0.7, d=0.7, h=1.0, m='paper', top='paper_lift'):
    """Gallery plinth standing on loc; returns the z of its top."""
    x, y, z = loc
    box((w, d, h - 0.012), (x, y, z + (h - 0.012) / 2), M(m), bevel=0.004, name='plinth')
    box((w + 0.006, d + 0.006, 0.012), (x, y, z + h - 0.006), M(top), bevel=0.003, name='plinth_top')
    return z + h

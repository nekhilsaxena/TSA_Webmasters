"""Shared kit for the web models (models/<name>.glb): parts, materials, baking and export.

Coordinates: Blender is Z-up and the glTF exporter turns it Y-up, so a three.js point (x, y, z)
is Blender (x, -z, y). The front of every model (three.js +z) faces Blender -Y.

Every node is built with its origin where its slot's origin is in the code model
(js/museum/models/glb.js), so it drops in at its own transform.

Textures are baked with Cycles to 1K images and exported as WebP:
  - marble: the procedural veins baked to a base color texture
  - every node: ambient occlusion baked to the glTF occlusion map (contact shadows in the crevices)
"""
import bpy
import bmesh
import math
import os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'models')
BAKE = 1024


# ---------------------------------------------------------------- scene

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.samples = 48
    s.render.bake.margin = 6
    return s


def lin(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1.0,)


def P(x, y, z):
    """three.js position to Blender."""
    return (x, -z, y)


# ---------------------------------------------------------------- parts

def _obj(name, mesh):
    o = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(o)
    return o


def block(name, size, at, mat, bevel=0.0, segments=3, profile=0.5):
    """A box of three.js size (w, h, d) centred at three.js point `at`, edges bevelled."""
    w, h, d = size
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
    bmesh.ops.translate(bm, vec=P(*at), verts=bm.verts)
    bm.to_mesh(me)
    bm.free()
    o = _obj(name, me)
    o.data.materials.append(mat)
    if bevel > 0:
        m = o.modifiers.new('bevel', 'BEVEL')
        m.width = bevel
        m.segments = segments
        m.profile = profile
        m.limit_method = 'ANGLE'
        m.harden_normals = True
    return o


def cylinder(name, r, length, at, axis, mat, verts=32, bevel=0.0, r2=None):
    """A cylinder of three.js length along axis 'x', 'y' or 'z', centred at three.js point `at`."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=verts, radius1=r, radius2=r if r2 is None else r2, depth=length)
    rot = {'x': ((0, 1, 0), math.pi / 2), 'y': ((1, 0, 0), 0.0), 'z': ((1, 0, 0), math.pi / 2)}[axis]
    # Blender cones stand on Blender Z (three.js y). Turn them onto the asked axis.
    if axis != 'y':
        from mathutils import Matrix
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(rot[1], 3, rot[0]))
    bmesh.ops.translate(bm, vec=P(*at), verts=bm.verts)
    bm.to_mesh(me)
    bm.free()
    o = _obj(name, me)
    o.data.materials.append(mat)
    for f in o.data.polygons:
        f.use_smooth = True
    if bevel > 0:
        m = o.modifiers.new('bevel', 'BEVEL')
        m.width = bevel
        m.segments = 2
        m.limit_method = 'ANGLE'
        m.harden_normals = True
    return o


def frame(name, w, h, bar, depth, at, mat, face='front', bevel=0.004):
    """A moulded picture frame of four bevelled bars around a w x h opening, on one face (three.js units)."""
    x, y, z = at
    parts = []
    if face == 'front' or face == 'back':
        parts += [block(name + '_t', (w + bar, bar, depth), (x, y + h / 2, z), mat, bevel),
                  block(name + '_b', (w + bar, bar, depth), (x, y - h / 2, z), mat, bevel),
                  block(name + '_l', (bar, h - bar, depth), (x - w / 2, y, z), mat, bevel),
                  block(name + '_r', (bar, h - bar, depth), (x + w / 2, y, z), mat, bevel)]
    else:  # left / right: the frame lies in the three.js y-z plane
        parts += [block(name + '_t', (depth, bar, w + bar), (x, y + h / 2, z), mat, bevel),
                  block(name + '_b', (depth, bar, w + bar), (x, y - h / 2, z), mat, bevel),
                  block(name + '_l', (depth, h - bar, bar), (x, y, z - w / 2), mat, bevel),
                  block(name + '_r', (depth, h - bar, bar), (x, y, z + w / 2), mat, bevel)]
    return parts


def _smooth(o, mat, bevel=0.0):
    o.data.materials.append(mat)
    for f in o.data.polygons:
        f.use_smooth = True
    if bevel > 0:
        m = o.modifiers.new('bevel', 'BEVEL')
        m.width = bevel
        m.segments = 2
        m.limit_method = 'ANGLE'
        m.harden_normals = True
    return o


def lathe(name, profile, at, mat, segs=48):
    """A turned part: profile [(radius, height)] from bottom to top, spun about the three.js y axis at `at`."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    vs = [bm.verts.new((r, 0, y)) for r, y in profile]
    for a, b in zip(vs, vs[1:]):
        bm.edges.new((a, b))
    bmesh.ops.spin(bm, geom=bm.verts[:] + bm.edges[:], cent=(0, 0, 0), axis=(0, 0, 1), angle=2 * math.pi, steps=segs, use_duplicate=False)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.translate(bm, vec=P(*at), verts=bm.verts)
    bm.to_mesh(me)
    bm.free()
    return _smooth(_obj(name, me), mat)


def sphere(name, r, at, mat, scale=(1, 1, 1), segs=32):
    """A sphere of radius r at three.js `at`, stretched by three.js scale (sx, sy, sz)."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=segs // 2, radius=r)
    sx, sy, sz = scale
    bmesh.ops.scale(bm, vec=(sx, sz, sy), verts=bm.verts)
    bmesh.ops.translate(bm, vec=P(*at), verts=bm.verts)
    bm.to_mesh(me)
    bm.free()
    return _smooth(_obj(name, me), mat)


def torus(name, R, r, at, mat, tilt=(0.0, 0.0, 0.0), segs=96):
    """A ring of radius R and tube radius r, lying flat (horizontal) at three.js `at`, then turned by
    tilt = Blender (x, y, z) Euler radians about its own centre (x pi/2 stands it up facing the front)."""
    from mathutils import Euler
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    minor = 12
    rings = []
    for i in range(segs):
        a = 2 * math.pi * i / segs
        ring = []
        for j in range(minor):
            b = 2 * math.pi * j / minor
            rr = R + r * math.cos(b)
            ring.append(bm.verts.new((rr * math.cos(a), rr * math.sin(a), r * math.sin(b))))
        rings.append(ring)
    for i in range(segs):
        A, B = rings[i], rings[(i + 1) % segs]
        for j in range(minor):
            bm.faces.new((A[j], B[j], B[(j + 1) % minor], A[(j + 1) % minor]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Euler(tilt).to_matrix())
    bmesh.ops.translate(bm, vec=P(*at), verts=bm.verts)
    bm.to_mesh(me)
    bm.free()
    return _smooth(_obj(name, me), mat)


def rod(name, a, b, r, mat, verts=12):
    """A thin cylinder from three.js point a to b (chains, axles, struts)."""
    from mathutils import Vector
    A, B = Vector(P(*a)), Vector(P(*b))
    d = B - A
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=verts, radius1=r, radius2=r, depth=d.length)
    q = Vector((0, 0, 1)).rotation_difference(d.normalized())
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=q.to_matrix())
    bmesh.ops.translate(bm, vec=(A + B) / 2, verts=bm.verts)
    bm.to_mesh(me)
    bm.free()
    return _smooth(_obj(name, me), mat)


def prism(name, outline, depth, mat, bevel=0.0):
    """An outline [(x, y)] in the three.js front plane, extruded `depth` along three.js z about z = 0."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    front = [bm.verts.new(P(x, y, depth / 2)) for x, y in outline]
    back = [bm.verts.new(P(x, y, -depth / 2)) for x, y in outline]
    bm.faces.new(front)
    bm.faces.new(list(reversed(back)))
    k = len(outline)
    for i in range(k):
        j = (i + 1) % k
        bm.faces.new((front[i], back[i], back[j], front[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    o = _obj(name, me)
    o.data.materials.append(mat)
    if bevel > 0:
        m = o.modifiers.new('bevel', 'BEVEL')
        m.width = bevel
        m.segments = 2
        m.limit_method = 'ANGLE'
    return o


def place(objs, at=(0, 0, 0), tilt=(0.0, 0.0, 0.0)):
    """Turn parts built about the origin by Blender Euler `tilt`, then move them to three.js `at`."""
    for o in objs:
        o.rotation_euler = tilt
        o.location = P(*at)
    return objs


def on_four_sides(fn):
    """Call fn(side) for each side; fn builds in 'front' coordinates and gets the side's turn in radians."""
    out = []
    for k in range(4):
        objs = fn(k)
        for o in objs:
            o.rotation_euler[2] = k * math.pi / 2  # Blender Z turns about three.js y
        out += objs
    return out


def join(name, objs):
    """Apply every modifier and turn, join into one node with its origin at the world origin."""
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    for o in objs:
        bpy.context.view_layer.objects.active = o
        for m in list(o.modifiers):
            bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = name
    o.data.name = name
    return o


# ---------------------------------------------------------------- materials

def principled(name, color, metal=0.0, rough=0.5, coat=0.0, coat_rough=0.05, sheen=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(color)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    if coat:
        b.inputs['Coat Weight'].default_value = coat
        b.inputs['Coat Roughness'].default_value = coat_rough
    if sheen:
        b.inputs['Sheen Weight'].default_value = sheen
    return m


def gold(name='gold', color='#D2AE4E', rough=0.24):
    """Gilt brass, with a faint hammered roughness so highlights break up."""
    return principled(name, color, metal=1.0, rough=rough)


def marble(name, base='#F3EEE4', vein='#B2A999', scale=2.6, rough=0.2):
    """Statuary marble: soft clouding and thin dark veins, in object space so it runs across seams."""
    m = principled(name, base, rough=rough)
    nt = m.node_tree
    n = nt.nodes
    bsdf = n['Principled BSDF']
    coord = n.new('ShaderNodeTexCoord')
    warp = n.new('ShaderNodeTexNoise')
    warp.inputs['Scale'].default_value = scale * 0.6
    warp.inputs['Detail'].default_value = 6
    mix = n.new('ShaderNodeMix')
    mix.data_type = 'VECTOR'
    mix.inputs['Factor'].default_value = 0.55
    nt.links.new(coord.outputs['Object'], mix.inputs[4])
    nt.links.new(warp.outputs['Color'], mix.inputs[5])
    wave = n.new('ShaderNodeTexWave')
    wave.inputs['Scale'].default_value = scale
    wave.inputs['Distortion'].default_value = 9
    wave.inputs['Detail'].default_value = 8
    wave.inputs['Detail Roughness'].default_value = 0.62
    nt.links.new(mix.outputs[1], wave.inputs['Vector'])
    ramp = n.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = lin(vein)
    ramp.color_ramp.elements[1].position = 0.035
    ramp.color_ramp.elements[1].color = lin(base)
    nt.links.new(wave.outputs['Fac'], ramp.inputs['Fac'])
    cloud = n.new('ShaderNodeTexNoise')
    cloud.inputs['Scale'].default_value = scale * 1.6
    cloud.inputs['Detail'].default_value = 3
    tint = n.new('ShaderNodeMix')
    tint.data_type = 'RGBA'
    tint.blend_type = 'MULTIPLY'
    tint.inputs['Factor'].default_value = 0.12
    nt.links.new(ramp.outputs['Color'], tint.inputs[6])
    nt.links.new(cloud.outputs['Color'], tint.inputs[7])
    nt.links.new(tint.outputs[2], bsdf.inputs['Base Color'])
    m['bake_color'] = True
    return m


def wood(name, base='#5A3824', dark='#2E1A0E', scale=5.0, rough=0.42):
    """Walnut: long grain lines warped by noise, in object space."""
    m = principled(name, base, rough=rough)
    nt = m.node_tree
    n = nt.nodes
    coord = n.new('ShaderNodeTexCoord')
    stretch = n.new('ShaderNodeMapping')
    stretch.inputs['Scale'].default_value = (1.0, 1.0, 0.12)  # grain runs up the piece
    nt.links.new(coord.outputs['Object'], stretch.inputs['Vector'])
    wave = n.new('ShaderNodeTexWave')
    wave.wave_type = 'RINGS'
    wave.inputs['Scale'].default_value = scale
    wave.inputs['Distortion'].default_value = 6
    wave.inputs['Detail'].default_value = 4
    nt.links.new(stretch.outputs['Vector'], wave.inputs['Vector'])
    ramp = n.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = lin(dark)
    ramp.color_ramp.elements[1].color = lin(base)
    ramp.color_ramp.elements[1].position = 0.6
    nt.links.new(wave.outputs['Fac'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], n['Principled BSDF'].inputs['Base Color'])
    m['bake_color'] = True
    return m


def glow(name, color, emit, strength=1.0, rough=0.06, alpha=1.0):
    """Glass that lights itself (the Lab's amethyst)."""
    m = principled(name, color, rough=rough)
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Emission Color'].default_value = lin(emit)
    b.inputs['Emission Strength'].default_value = strength
    return m


def ground():
    """A floor under the model while baking, so its foot gets contact shade. Not exported."""
    me = bpy.data.meshes.new('ground')
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=4)
    bm.to_mesh(me)
    bm.free()
    o = _obj('ground', me)
    o.data.materials.append(principled('ground', '#888888', rough=1))
    return o


# ---------------------------------------------------------------- baking

def _image(name, size=BAKE, alpha=False):
    img = bpy.data.images.new(name, size, size, alpha=alpha)
    img.colorspace_settings.name = 'sRGB'
    return img


def _target(mat, img):
    """Make img the active (unlinked) image node of mat: the bake writes into it."""
    n = mat.node_tree.nodes
    node = n.new('ShaderNodeTexImage')
    node.image = img
    node.name = 'bake_target'
    for x in n:
        x.select = False
    node.select = True
    n.active = node
    return node


def _gltf_output(mat):
    """The exporter reads glTF-only inputs (Occlusion) from a node group named 'glTF Material Output'."""
    g = bpy.data.node_groups.get('glTF Material Output')
    if g is None:
        g = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree')
        g.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
    node = mat.node_tree.nodes.new('ShaderNodeGroup')
    node.node_tree = g
    return node


def unwrap(o):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.004, scale_to_bounds=True)
    bpy.ops.object.mode_set(mode='OBJECT')


def bake(o, ao=True, size=BAKE):
    """Bake marble colour (materials marked bake_color) and ambient occlusion for one node."""
    # A material shared with another node would carry only the last node's bake: give this node its own copy
    for i, m in enumerate(o.data.materials):
        if m and m.users > 1:
            c = m.copy()
            c.name = f'{m.name}.{o.name}'
            o.data.materials[i] = c
    unwrap(o)
    s = bpy.context.scene
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    mats = [m for m in o.data.materials if m]
    # Marble: bake its procedural colour into a texture, then use the texture
    for m in mats:
        if not m.get('bake_color'):
            continue
        img = _image(f'{o.name}_{m.name}_color', size)
        others = [x for x in mats if x is not m]
        for x in others:  # every material needs a target; the bake writes the active one per face
            _target(x, img)
        node = _target(m, img)
        s.render.bake.use_pass_direct = False
        s.render.bake.use_pass_indirect = False
        s.render.bake.use_pass_color = True
        s.cycles.samples = 4  # flat colour, no lighting: a few samples only smooth the veins' edges
        bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'})
        for x in others:
            x.node_tree.nodes.remove(x.node_tree.nodes['bake_target'])
        node.name = 'color'
        bsdf = m.node_tree.nodes['Principled BSDF']
        m.node_tree.links.new(node.outputs['Color'], bsdf.inputs['Base Color'])
        img.pack()
    if not ao:
        return
    img = _image(f'{o.name}_ao', size)
    img.colorspace_settings.name = 'Non-Color'
    for m in mats:
        _target(m, img)
    s.cycles.samples = 32
    bpy.ops.object.bake(type='AO')
    img.pack()
    for m in mats:
        node = m.node_tree.nodes['bake_target']
        node.name = 'ao'
        sep = m.node_tree.nodes.new('ShaderNodeSeparateColor')
        m.node_tree.links.new(node.outputs['Color'], sep.inputs['Color'])
        out = _gltf_output(m)
        m.node_tree.links.new(sep.outputs['Red'], out.inputs['Occlusion'])


# ---------------------------------------------------------------- export

def export(name, objs, lights=False):
    os.makedirs(OUT, exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    path = os.path.join(OUT, name + '.glb')
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
        export_image_format='WEBP', export_image_quality=82, export_texcoords=True, export_normals=True,
        export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7,
        export_draco_position_quantization=14, export_draco_normal_quantization=10, export_draco_texcoord_quantization=12,
        export_lights=lights, export_import_convert_lighting_mode='RAW',  # RAW: a light's energy is its candela
    )
    print(f'{name}.glb: {os.path.getsize(path) / 1024:.0f} KB')

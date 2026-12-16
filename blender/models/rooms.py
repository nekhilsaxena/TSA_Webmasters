"""Room objects, one file per wing: models/rooms-<n>.glb, one node per room (I_1, I_2, ... L_5).

The code-built object (js/museum/models/wing<n>.js) stays the rig: its screens, lettering, glass and glows are
drawn in code. Its solid parts are exported by blender/models/export_rooms.js to blender/source/rooms-<n>.glb,
and this script remasters them: welded and smooth-shaded, walnut given real grain, lacquer and enamel a clear coat, and ambient occlusion baked so every part sits in its own contact shadow.

Run: D:/Blender/blender.exe -b --python blender/models/rooms.py -- 1
"""
import os
import sys
import math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import bmesh  # noqa: E402
from common import ROOT, reset, wood, ground, bake, export  # noqa: E402

SRC = os.path.join(ROOT, 'blender', 'source')
TEX = 384        # per room: AO and the baked grain (keeps a wing's file under 400 KB)
SPREAD = 3.0     # metres between rooms while baking, so they don't shade each other


def upgrade(m):
    """Swap the code look for a Blender one, by the code material's name (kit.js MX)."""
    name = m.name.split('.')[0]
    if name in ('x-wood', 'x-dwood'):
        light = name == 'x-wood'
        return wood(name, base='#B5834F' if light else '#6B4428', dark='#7A5230' if light else '#3A2414', scale=7.0,
                    rough=0.5 if light else 0.42)
    b = m.node_tree.nodes.get('Principled BSDF')
    if not b:
        return m
    if name in ('x-ink', 'x-inkg') or name.startswith('x-pl') or name.startswith('x-wm'):
        b.inputs['Coat Weight'].default_value = 0.6   # lacquer and enamel
        b.inputs['Coat Roughness'].default_value = 0.08
    return m


def room_node(root):
    """Join a room's meshes into one node, welded and smooth-shaded by angle."""
    meshes = [o for o in root.children_recursive if o.type == 'MESH']
    bpy.ops.object.select_all(action='DESELECT')
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    bpy.ops.object.make_single_user(object=True, obdata=True)  # repeated parts share one mesh in the export
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if len(meshes) > 1:
        bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)  # the code exports every triangle apart
    bm.to_mesh(o.data)
    bm.free()
    for f in o.data.polygons:
        f.use_smooth = True
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35))
    name = root.name
    bpy.data.objects.remove(root)
    o.name = o.data.name = name
    for i, m in enumerate(o.data.materials):
        o.data.materials[i] = upgrade(m)
    return o


def build(n):
    reset()
    bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, f'rooms-{n}.glb'))
    roots = sorted((o for o in bpy.context.scene.objects if o.parent is None and o.type == 'EMPTY'), key=lambda o: o.name)
    nodes = [room_node(r) for r in roots]
    assert nodes, f'no rooms in rooms-{n}.glb'
    for i, o in enumerate(nodes):
        o.location.x = i * SPREAD
    floor = ground()
    floor.scale = (SPREAD * len(nodes), 4, 1)
    floor.location.x = SPREAD * (len(nodes) - 1) / 2
    for o in nodes:
        bake(o, size=TEX)
    bpy.data.objects.remove(floor)
    for o in nodes:
        o.location.x = 0
    export(f'rooms-{n}', nodes)


wings = [int(a) for a in sys.argv[sys.argv.index('--') + 1:]] if '--' in sys.argv else [1]
for n in wings:
    build(n)

"""Room objects, one file per wing: models/rooms-<n>.glb, one node per room (I_1, I_2, ... L_5).

The code-built object (js/museum/models/wing<n>.js) stays the rig: its screens, lettering, glass and glows are
drawn in code. Its solid parts are exported by blender/models/export_rooms.js to blender/source/rooms-<n>.glb,
and this script remasters them: welded and smooth-shaded, walnut given real grain, lacquer and enamel a clear coat, and ambient occlusion baked so every part sits in its own contact shadow.

Run: D:/Blender/blender.exe -b --python blender/models/rooms.py -- 1   (a wing; or -- pieces: the escape pieces and the gallery cabinet, models/piece-<node>.glb)
"""
import os
import sys
import math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import bmesh  # noqa: E402
from common import ROOT, reset, wood, marble, ground, bake, export  # noqa: E402

SRC = os.path.join(ROOT, 'blender', 'source')
TEX = 384        # per room: AO and the baked grain (keeps a wing's file under 400 KB)
SIZE = {'pieces': 512}  # the escape pieces stand 2 to 4 m wide
SPREAD = 1.5     # metres between rooms while baking, so they don't shade each other


def upgrade(m):
    """Swap the code look for a Blender one, by the code material's name (kit.js MX)."""
    name = m.name.split('.')[0]
    stone = {'p-marble': ('#FBF7EF', '#B9B0A2'), 'p-cream': ('#F1E6CF', '#BFAE8E'), 'p-dmarble': ('#4A4743', '#8A847C')}
    if name in stone:
        return marble(name, *stone[name], scale=2.4, rough=0.22)
    if name in ('p-walnut', 'p-walnutd', 'p-disc'):
        return wood(name, base={'p-walnut': '#5A3824', 'p-walnutd': '#3A2414', 'p-disc': '#3E2716'}[name], dark='#24150B', scale=7.0, rough=0.45)
    if name in ('x-wood', 'x-dwood'):
        light = name == 'x-wood'
        return wood(name, base='#B5834F' if light else '#6B4428', dark='#7A5230' if light else '#3A2414', scale=7.0,
                    rough=0.5 if light else 0.42)
    b = m.node_tree.nodes.get('Principled BSDF')
    if not b:
        return m
    if name in ('x-ink', 'x-inkg') or name.startswith(('x-pl', 'x-wm', 'p-jewel')):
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


def build(name):
    reset()
    bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, f'{name}.glb'))
    roots = sorted((o for o in bpy.context.scene.objects if o.parent is None and o.type == 'EMPTY'), key=lambda o: o.name)
    nodes = [room_node(r) for r in roots]
    assert nodes, f'no rooms in {name}.glb'
    x = 0.0
    for o in nodes:  # side by side, a gap apart
        o.location.x = x
        x += o.dimensions.x + SPREAD
    floor = ground()
    floor.scale = (x, 6, 1)
    floor.location.x = x / 2
    for o in nodes:
        bake(o, size=SIZE.get(name, TEX))
    bpy.data.objects.remove(floor)
    for o in nodes:
        o.location.x = 0
    if name == 'pieces':  # one file each (piece-I_E.glb ...): the cage alone is near the 400 KB budget
        for o in nodes:
            export(f'piece-{o.name}', [o])
    else:
        export(name, nodes)


# -- 1 2 3 4 builds rooms-1.glb ... rooms-4.glb; -- pieces builds the escape pieces and the gallery cabinet
for a in sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['1']:
    build(a if a == 'pieces' else f'rooms-{a}')

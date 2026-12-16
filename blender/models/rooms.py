"""Room objects, one file per wing: models/rooms-<n>.glb, one node per room (I_1, I_2, ... L_5).

The code-built object (js/museum/models/wing<n>.js) stays the rig: its screens, lettering, glass and glows are
drawn in code. Its solid parts are exported by blender/models/export_rooms.js to blender/source/rooms-<n>.glb,
and this script remasters them: welded (keeping the code's normals), walnut given real grain, lacquer and enamel a clear coat, and ambient occlusion baked so every part sits in its own contact shadow.

Run: D:/Blender/blender.exe -b --python blender/models/rooms.py -- 1   (a wing; or -- pieces: the escape pieces and the gallery cabinet, models/piece-<node>.glb)
"""
import os
import sys
import re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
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
    # Grain stays subtle: the dark rings only a shade below the base (strong rings read as orange stripes)
    grain = {'p-walnut': ('#5A3824', '#4A2D1C'), 'p-walnutd': ('#3A2414', '#2E1C10'), 'p-disc': ('#3E2716', '#321F11'),
             'x-wood': ('#A5784A', '#8E663E'), 'x-dwood': ('#654027', '#533420')}
    if name in grain:
        return wood(name, *grain[name], scale=7.0, rough=0.5 if name == 'x-wood' else 0.44)
    b = m.node_tree.nodes.get('Principled BSDF')
    if not b:
        return m
    if name in ('x-ink', 'x-inkg') or name.startswith(('x-pl', 'p-jewel')) or re.match(r'x-wm\d', name):  # not x-wmat (matte)
        b.inputs['Coat Weight'].default_value = 0.6   # lacquer and enamel
        b.inputs['Coat Roughness'].default_value = 0.08
    return m


def room_node(root):
    """Join a room's meshes into one node. It keeps the code's own normals: re-smoothing in Blender blended
    rounded-box bevels into the flat faces beside them, which then shaded with a slope (and bloomed when white)."""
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
    name = root.name
    bpy.data.objects.remove(root)
    o.name = o.data.name = name
    for i, m in enumerate(o.data.materials):
        o.data.materials[i] = upgrade(m)
    return o


def build(name):
    reset()
    # merge_vertices welds the code's loose triangles (for clean UV islands) and keeps their normals as custom normals
    bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, f'{name}.glb'), merge_vertices=True)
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

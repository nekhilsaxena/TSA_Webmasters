"""export the solid pieces with export_rooms.js first. the site still draws the screens, glass and glow
run blender -b --python blender/models/rooms.py -- 1 for wing one or use -- pieces for the escape props and cabinet"""
import os
import sys
import re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
from common import ROOT, reset, wood, marble, ground, bake, export  # noqa: E402

SRC = os.path.join(ROOT, 'blender', 'source')
TEX = 384        # bake the grain and contact shadows per room
SIZE = {'pieces': 512}  # allow 2 to 4 meters for the escape props
SPREAD = 1.5     # space the rooms out so they don't shade each other


def upgrade(m):
    """match the Blender material by name"""
    name = m.name.split('.')[0]
    stone = {'p-marble': ('#FBF7EF', '#B9B0A2'), 'p-cream': ('#F1E6CF', '#BFAE8E'), 'p-dmarble': ('#4A4743', '#8A847C')}
    if name in stone:
        return marble(name, *stone[name], scale=2.4, rough=0.22)
    # keep the dark rings close to the wood color
    grain = {'p-walnut': ('#5A3824', '#4A2D1C'), 'p-walnutd': ('#3A2414', '#2E1C10'), 'p-disc': ('#3E2716', '#321F11'),
             'x-wood': ('#A5784A', '#8E663E'), 'x-dwood': ('#654027', '#533420')}
    if name in grain:
        return wood(name, *grain[name], scale=7.0, rough=0.5 if name == 'x-wood' else 0.44)
    b = m.node_tree.nodes.get('Principled BSDF')
    if not b:
        return m
    if name in ('x-ink', 'x-inkg') or name.startswith(('x-pl', 'p-jewel')) or re.match(r'x-wm\d', name):  # leave the matte x-wmat alone
        b.inputs['Coat Weight'].default_value = 0.6   # add a shiny finish
        b.inputs['Coat Roughness'].default_value = 0.08
    return m


def room_node(root):
    """pack the room pieces into one named mesh"""
    meshes = [o for o in root.children_recursive if o.type == 'MESH']
    bpy.ops.object.select_all(action='DESELECT')
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    bpy.ops.object.make_single_user(object=True, obdata=True)  # share a mesh for repeated parts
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
    # join loose triangles for cleaner textures and keep the original normals
    bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, f'{name}.glb'), merge_vertices=True)
    roots = sorted((o for o in bpy.context.scene.objects if o.parent is None and o.type == 'EMPTY'), key=lambda o: o.name)
    nodes = [room_node(r) for r in roots]
    assert nodes, f'no rooms in {name}.glb'
    x = 0.0
    for o in nodes:  # leave a gap between neighbors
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
    if name == 'pieces':  # save the big escape props separately
        for o in nodes:
            export(f'piece-{o.name}', [o])
    else:
        export(name, nodes)


# pass 1 2 3 4 to build all four wing files
for a in sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['1']:
    build(a if a == 'pieces' else f'rooms-{a}')

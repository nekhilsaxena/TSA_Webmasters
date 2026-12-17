"""The Menagerie's 3D props: models/menagerie-desk.glb, -bench.glb, -hall.glb and -foods.glb.

The creatures are built in code (js/menagerie/stage/creature.js) so their brains can light up live; these are
the furniture around them. Each node's origin is at the middle of its base, front toward three.js +z, sized
in metres (one world unit of the game is one metre). Code tints a few materials by name:
  'seal_wax' (a letter's seal), 'door_paint', 'lamp_globe', 'berry_skin'.

Run: blender -b --python blender/models/menagerie.py            (or -- desk|bench|hall|foods)
"""
import os
import sys
import math
import random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import menagerie_kit as K  # noqa: E402
from common import join, bake, export  # noqa: E402

TEX = 512


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.samples = 32
    s.render.bake.margin = 4
    K.MATS.clear()
    random.seed(7)


def named(key, fn):
    """A material whose name code looks for."""
    m = K.mat(key, fn)
    m.name = key
    return m


def node(name, objs, ao=True):
    """Curves to meshes, every modifier applied, one joined node; bake its wood and marble colour and its shade."""
    for o in objs:
        if o.type == 'CURVE':
            bpy.ops.object.select_all(action='DESELECT')
            o.select_set(True)
            bpy.context.view_layer.objects.active = o
            bpy.ops.object.convert(target='MESH')
    o = join(name, objs)
    if ao:
        bake(o, ao=True, size=TEX)
    return o


def walnut():
    m = K.WALNUT()
    m['bake_color'] = True
    return m


def moss():
    m = K.mat('moss', K._moss)
    m['bake_color'] = True
    return m


# ---------------------------------------------------------------- the request desk

def desk():
    out = []
    leather = K.mat('leather', lambda: K.principled('leather', '#3C4A1E', rough=0.6, sheen=0.4))
    parts = [K.box('top', (4.0, 2.4, 0.1), (0, 0, -0.05), walnut(), bevel=0.02),
             K.box('blotter', (2.4, 1.4, 0.012), (0, 0.05, 0.006), leather),
             K.box('rim', (2.46, 1.46, 0.008), (0, 0.05, 0.004), K.GILT()),
             K.box('apron', (3.8, 0.06, 0.18), (0, -1.15, -0.19), walnut(), bevel=0.01)]
    for x in (-1.85, 1.85):
        for y in (-1.05, 1.05):
            parts.append(K.box('leg', (0.12, 0.12, 0.75), (x, y, -0.475), walnut(), bevel=0.01))
    out.append(node('desk', parts))
    paper = K.mat('paper', lambda: K.principled('paper', '#F4ECD8', rough=0.85, sheen=0.3))
    out.append(node('letter', [K.box('paper', (0.62, 0.42, 0.006), (0, 0, 0.003), paper, bevel=0.002),
                               K.box('flap', (0.6, 0.006, 0.004), (0, -0.06, 0.008), paper)], ao=False))
    wax = named('seal_wax', lambda: K.principled('seal_wax', '#B8B0A0', rough=0.35, coat=0.6))
    out.append(node('seal', [K.cyl('seal', 0.05, 0.012, (0, 0, 0), wax, bevel=0.004)], ao=False))
    shade = K.glossy('#2E4A22', 0.3)
    out.append(node('lamp', [K.cyl('base', 0.16, 0.04, (0, 0, 0), K.GILT(), bevel=0.01),
                             K.tube('arm', [(0, 0, 0.04), (0.1, 0.12, 1.0), (0.8, 0.5, 1.25)], 0.025, K.GILT()),
                             K.cyl('shade', 0.24, 0.25, (0.8, 0.5, 1.02), shade, r2=0.08)]))
    out.append(node('inkwell', [K.cyl('well', 0.11, 0.14, (0, 0, 0), K.glossy('#1A2416', 0.1, 1), bevel=0.01),
                                K.cyl('cap', 0.07, 0.04, (0, 0, 0.14), K.GILT())]))
    feather = K.mat('feather', lambda: K.principled('feather', '#EFE6D2', rough=0.7, sheen=1))
    out.append(node('quill', [K.tube('quill', [(0, 0, 0), (-0.15, 0.2, 0.35), (-0.35, 0.45, 0.6)], 0.012, feather, r_end=0.03)], ao=False))
    export('menagerie-desk', out)


# ---------------------------------------------------------------- the workbench and the brain bench

def bench():
    out = []
    baize = K.mat('baize', lambda: K.principled('baize', '#2F4A2A', rough=0.95, sheen=1))
    parts = [K.box('top', (4.2, 2.4, 0.12), (0, 0, -0.06), walnut(), bevel=0.02),
             K.box('baize', (2.0, 1.5, 0.01), (-0.55, 0.05, 0.005), baize)]
    for x in (-1.95, 1.95):
        for y in (-1.05, 1.05):
            parts.append(K.box('leg', (0.12, 0.12, 0.75), (x, y, -0.495), walnut(), bevel=0.01))
    out.append(node('workbench', parts))
    out.append(node('turntable', [K.cyl('plate', 0.48, 0.05, (0, 0, 0), K.GILT(), bevel=0.01),
                                  K.cyl('stone', 0.44, 0.02, (0, 0, 0.05), K.MARBLE())]))
    velvet = K.mat('velvet', lambda: K.principled('velvet', '#5A1622', rough=0.9, sheen=1))
    parts = [K.box('tray', (1.3, 1.9, 0.08), (0, 0, 0.04), walnut(), bevel=0.015)]
    for x in (-0.25, 0.25):
        for y in (-0.6, 0, 0.6):
            parts += [K.box('well', (0.44, 0.52, 0.02), (x, y, 0.085), velvet), K.box('lip', (0.47, 0.55, 0.008), (x, y, 0.078), K.GILT())]
    out.append(node('tray', parts))
    out.append(node('plinth', [K.cyl('stone', 0.6, 0.1, (0, 0, 0), K.MARBLE(), bevel=0.01),
                               K.cyl('ring', 0.62, 0.02, (0, 0, 0.1), K.GILT())]))
    lens = K.mat('lens', lambda: _glass('lens', '#F6F2E8', 1.5))
    out.append(node('magnifier', [K.cyl('foot', 0.14, 0.03, (0, 0, 0), K.GILT()),
                                  K.tube('arm', [(0, 0, 0.03), (0.05, -0.2, 0.7), (-0.2, -0.55, 0.95)], 0.025, K.GILT()),
                                  K.torus('rim', 0.3, 0.022, (-0.35, -0.7, 0.95), K.GILT(), rot=(math.radians(80), 0, 0)),
                                  K.ball('lens', 0.3, (-0.35, -0.7, 0.95), lens, scale=(1, 1, 0.05), rot=(math.radians(80), 0, 0))]))
    out.append(node('tweezers', [K.tube('a', [(0, 0, 0), (0.25, 0.3, 0.2), (0.6, 0.7, 0.5)], 0.012, K.GILT()),
                                 K.tube('b', [(0.02, 0.01, 0.03), (0.27, 0.32, 0.26), (0.6, 0.7, 0.56)], 0.012, K.GILT())], ao=False))
    export('menagerie-bench', out)


def _glass(name, color, ior):
    m = K.principled(name, color, rough=0.03)
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Transmission Weight'].default_value = 1.0
    b.inputs['IOR'].default_value = ior
    return m


# ---------------------------------------------------------------- the arenas and the gallery

def hall():
    out = []
    glass = K.mat('caseglass', lambda: _glass('caseglass', '#F2F6F0', 1.45))
    out.append(node('vitrine', [K.box('base', (2.0, 1.2, 0.8), (0, 0, 0.4), walnut(), bevel=0.02),
                                K.box('trim', (2.06, 1.26, 0.04), (0, 0, 0.82), K.GILT()),
                                K.box('label', (0.7, 0.02, 0.16), (0, -0.61, 0.55), K.GILT(), bevel=0.005),
                                K.box('lid', (2.06, 1.26, 0.08), (0, 0, 2.19), walnut(), bevel=0.01)]))
    out.append(node('vitrine_glass', [K.box('glass', (1.9, 1.1, 1.3), (0, 0, 1.49), glass)], ao=False))
    paint = named('door_paint', lambda: K.principled('door_paint', '#B0362C', rough=0.4, coat=0.4))
    out.append(node('door', [K.box('frame', (1.0, 0.12, 1.9), (0, 0.06, 0.95), walnut(), bevel=0.02),
                             K.box('panel', (0.8, 0.06, 1.7), (0, 0, 0.9), paint, bevel=0.01),
                             K.ball('knob', 0.035, (0.28, -0.06, 0.9), K.GILT())]))
    globe = named('lamp_globe', lambda: K.principled('lamp_globe', '#F4E6C4', rough=0.1))
    out.append(node('lamppost', [K.cyl('foot', 0.14, 0.05, (0, 0, 0), K.GILT()),
                                 K.cyl('post', 0.04, 0.9, (0, 0, 0.05), K.GILT()),
                                 K.ball('globe', 0.15, (0, 0, 1.08), globe)]))
    leaf = K.mat('palm', lambda: K.principled('palm', '#4C7A2A', rough=0.5, sheen=0.6))
    parts = [K.cyl('pot', 0.3, 0.5, (0, 0, 0), K.glossy('#9A5A3A', 0.6, 0)), K.cyl('trunk', 0.07, 1.5, (0, 0, 0.4), walnut())]
    for k in range(7):
        a = k / 7 * K.TAU
        parts.append(K.ball('leaf', 0.6, (math.cos(a) * 0.55, math.sin(a) * 0.55, 1.75 + 0.25 * math.sin(k * 2.1)), leaf, scale=(1, 0.22, 0.05), rot=(0, 0.5, a)))
    out.append(node('palm', parts))
    moss()  # the bed's material, marked for baking so its colour exports
    out.append(node('mound', K.moss_bed((0, 0, 0), 1.0, seedv=3)))
    bramble = K.mat('bramble', lambda: K.principled('bramble', '#3E3A22', rough=0.7))
    parts = [K.subsurf(K.ball('bush', 1.0, (0, 0, 0.35), bramble, scale=(1, 1, 0.55), ico=True), 1)]
    R = random.Random(5)
    for i in range(40):
        u, v = R.random() * K.TAU, R.uniform(0.15, 1.3)
        d = K.Vector((math.sin(v) * math.cos(u), math.sin(v) * math.sin(u), math.cos(v) * 0.55))
        a = K.Vector((0, 0, 0.35)) + d * 0.92
        parts.append(K.tube('thorn', [tuple(a), tuple(a + d * 0.35)], 0.03, K.glossy('#C9A6E0', 0.3), r_end=0.002))
    out.append(node('bush', parts))
    out.append(node('wallunit', [K.box('wall', (1.0, 0.2, 0.4), (0, 0, 0.2), walnut(), bevel=0.02),
                                 K.box('rail', (1.0, 0.24, 0.04), (0, 0, 0.42), K.GILT(), bevel=0.008)]))
    hedge = K.mat('hedge', lambda: _hedge())
    hedge['bake_color'] = True
    out.append(node('hedge', [K.box('hedge', (1.0, 1.0, 1.0), (0, 0, 0.5), hedge, bevel=0.08)]))
    export('menagerie-hall', out)


def _hedge():
    m = K._moss()
    m.name = 'hedge'
    return m


# ---------------------------------------------------------------- foods (radius 1; code scales them)

def foods():
    out = []
    skin = named('berry_skin', lambda: K.principled('berry_skin', '#D8D8D8', rough=0.18, coat=1))
    stem = K.glossy('#4F3A1E', 0.6)
    out.append(node('berry', [K.ball('b', 1, (0, 0, 1), skin, segs=24),
                              K.tube('stem', [(0, 0, 1.9), (0, 0, 2.3), (0.4, 0, 2.6)], 0.08, stem)], ao=False))
    out.append(node('seed', [K.ball('s', 1, (0, 0, 0.6), K.GILT(), scale=(1, 0.7, 0.6), segs=24)], ao=False))
    red = K.glossy('#B5302A', 0.25, 0.6)
    parts = [K.ball('core', 0.8, (0, 0, 1), red, segs=20)]
    for i in range(14):
        u, v = i * 2.4, math.acos(1 - 2 * (i + 0.5) / 14)
        d = K.Vector((math.sin(v) * math.cos(u), math.sin(v) * math.sin(u), math.cos(v)))
        parts.append(K.cyl('spike', 0.18, 0.6, (0, 0, 0), red, r2=0.0, verts=10))
        parts[-1].rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
        parts[-1].location = K.Vector((0, 0, 1)) + d * 0.65
    out.append(node('spike', parts, ao=False))
    cap = K.glossy('#2F5FB0', 0.3, 0.5)
    out.append(node('cap', [K.cyl('stalk', 0.3, 0.9, (0, 0, 0), K.glossy('#EDE4CF', 0.5, 0)),
                            K.ball('cap', 1, (0, 0, 0.9), cap, scale=(1, 1, 0.55), segs=24)], ao=False))
    core = K.glossy('#7B4A9A', 0.35)
    parts = [K.ball('core', 0.85, (0, 0, 1), core, ico=True)]
    R = random.Random(9)
    for i in range(26):
        u, v = R.random() * K.TAU, math.acos(2 * R.random() - 1)
        d = K.Vector((math.sin(v) * math.cos(u), math.sin(v) * math.sin(u), math.cos(v)))
        a = K.Vector((0, 0, 1)) + d * 0.8
        parts.append(K.tube('spine', [tuple(a), tuple(K.Vector((0, 0, 1)) + d * 1.7)], 0.06, K.glossy('#C9A6E0', 0.3), r_end=0.005))
    out.append(node('thistle', parts, ao=False))
    export('menagerie-foods', out)


WHICH = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['desk', 'bench', 'hall', 'foods']
for w in WHICH:
    reset()
    {'desk': desk, 'bench': bench, 'hall': hall, 'foods': foods}[w]()

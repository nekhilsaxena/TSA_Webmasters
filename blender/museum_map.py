"""Isometric cutaway of the museum (lobby, three wings) and the certificate seal."""
import json
import math
import os
import bpy
from mathutils import Vector
import gallery as G
from gallery import M, box, cyl, sphere, group
import hero

PI = math.pi
ROOMS = {
    # name: (cx, cy, w, d, accent, doors)
    'lobby': (0.0, -2.5, 4.2, 2.6, 'ink_soft', 'n'),
    'wing-1': (-3.1, 0.7, 3.4, 3.6, 'w1', 'e'),
    'wing-3': (3.1, 0.7, 3.4, 3.6, 'w3', 'w'),
    'wing-2': (0.0, 4.3, 4.6, 3.2, 'w2', 's'),
}
WALL_T = 0.12


def wall(a, b, h, accent):
    a, b = Vector(a), Vector(b)
    d = b - a
    horiz = abs(d.x) > abs(d.y)
    size = (abs(d.x) + WALL_T, WALL_T, h) if horiz else (WALL_T, abs(d.y) + WALL_T, h)
    c = (a + b) / 2
    box(size, (c.x, c.y, 0.3 + h / 2), M('paper'), bevel=0.01)
    box((size[0] + 0.004, size[1] + 0.004, 0.03), (c.x, c.y, 0.3 + h + 0.012), M(accent), bevel=0.006)


def side(a, b, h, accent, door):
    if not door:
        return wall(a, b, h, accent)
    a, b = Vector(a), Vector(b)
    m, half = (a + b) / 2, (b - a).normalized() * 0.6
    wall(a, m - half, h, accent)
    wall(m + half, b, h, accent)


def room(cx, cy, w, d, accent, doors):
    x0, x1, y0, y1 = cx - w / 2, cx + w / 2, cy - d / 2, cy + d / 2
    box((w + WALL_T, d + WALL_T, 0.3), (cx, cy, 0.15), M('paper_deep'), bevel=0.01)
    box((w, d, 0.01), (cx, cy, 0.3), M('paper_lift'), bevel=0.003)
    rug = 'paper_deep' if accent == 'ink_soft' else accent
    box((w - 0.9, d - 0.9, 0.012), (cx, cy, 0.306), M(rug), bevel=0.004)
    side((x0, y1), (x1, y1), 1.1, accent, 'n' in doors)          # back walls tall
    side((x0, y0), (x0, y1), 0.7, accent, 'w' in doors)
    side((x1, y0), (x1, y1), 0.7, accent, 'e' in doors)
    side((x0, y0), (x1, y0), 0.16, accent, 'n' not in doors or True)  # front walls cut low


def scaled(fn, loc, s, *a):
    before = set(bpy.context.scene.objects)
    fn(*a)
    new = [o for o in bpy.context.scene.objects if o not in before and o.parent is None]
    e = group(new, pivot=(0, 0, 0))
    e.scale = (s, s, s)
    e.location = loc
    return e


def render(test=False):
    G.reset()
    G.use_cycles(samples=64, res=(800, 550) if test else (1600, 1100), transparent=True)
    G.world('#CFC9BE', 0.5, diffuse=False)
    G.shadow_catcher(40)
    # base slab and the central hall
    box((2.8, 4.2, 0.3), (0, 0.7, 0.15), M('paper_deep'), bevel=0.01)
    box((2.8, 4.2, 0.01), (0, 0.7, 0.3), M('paper_lift'), bevel=0.003)
    for name, r in ROOMS.items():
        room(*r)
    z = 0.312
    scaled(hero.black_box, (0, -2.4, z), 1.5, 0)
    heroes = {'wing-1': (hero.lattice, 2.0), 'wing-2': (hero.lamp_notebook, 2.2), 'wing-3': (hero.scale, 1.9)}
    for name, (fn, k) in heroes.items():
        cx, cy = ROOMS[name][:2]
        top = G.plinth((cx, cy + 0.1, z), w=1.1, d=0.8, h=0.22)
        scaled(fn, (cx, cy + 0.1, top), k)
    # six small plinths per wing: its rooms
    small = {
        'wing-1': [(-4.15, 1.85), (-3.1, 2.0), (-2.05, 1.85), (-4.15, -0.55), (-3.1, -0.7), (-2.05, -0.55)],
        'wing-3': [(2.05, 1.85), (3.1, 2.0), (4.15, 1.85), (2.05, -0.55), (3.1, -0.7), (4.15, -0.55)],
        'wing-2': [(-1.75, 5.2), (-0.8, 5.4), (0.8, 5.4), (1.75, 5.2), (-1.75, 3.6), (1.75, 3.6)],
    }
    look = {'wing-1': 'glass', 'wing-2': 'brass', 'wing-3': 'w3'}
    for name, spots in small.items():
        for (px, py) in spots:
            G.plinth((px, py, z), w=0.34, d=0.34, h=0.36)
            sphere(0.08, (px, py, z + 0.44), M(look[name]))
    # benches in the lobby
    for bx in (-1.3, 1.3):
        box((0.9, 0.32, 0.2), (bx, -3.0, z + 0.1), M('ink_soft'), bevel=0.02)
    lo, hi = Vector((-5.0, -4.0, 0)), Vector((5.0, 6.1, 1.5))
    G.studio_lights((0, 0.8, 0.5), scale=4.0)
    cam = G.camera((0, -30, 19), (0, 0.9, 0.3), ortho=11.6)
    cam.data.shift_y = 0.04
    out = G.save('img/map/museum.webp', quality=80)
    from bpy_extras.object_utils import world_to_camera_view
    sc = bpy.context.scene
    pts = {'wing-1': (-3.1, 0.7, 0.9), 'wing-2': (0, 4.3, 0.9), 'wing-3': (3.1, 0.7, 0.9), 'blackbox': (0, -2.4, 1.3)}
    pins = {}
    for k, p in pts.items():
        v = world_to_camera_view(sc, cam, Vector(p))
        pins[k] = [round(v.x * 100, 1), round((1 - v.y) * 100, 1)]
    json.dump(pins, open(os.path.join(G.ROOT, 'img/map/pins.json'), 'w'), indent=2)
    print('pins', pins)


def seal(test=False):
    G.reset()
    G.use_cycles(samples=64, res=(400, 400) if test else (800, 800), transparent=True)
    G.world('#CFC9BE', 0.5, diffuse=False)
    G.shadow_catcher()
    # wax puddle under a brass medallion
    for k in range(9):
        a = k * 2 * PI / 9
        sphere(0.07, (0.2 * math.cos(a), 0.2 * math.sin(a), 0.01), M('w3'), scale=(1.2, 1.2, 0.22))
    cyl(0.235, 0.025, (0, 0, 0.0125), M('w3'), bevel=0.01)
    cyl(0.17, 0.03, (0, 0, 0.04), M('brass'), bevel=0.01)
    G.torus(0.16, 0.012, (0, 0, 0.055), M('brass'))
    for k in range(24):
        a = k * 2 * PI / 24
        sphere(0.006, (0.135 * math.cos(a), 0.135 * math.sin(a), 0.056), M('brass'))
    c = box((0.1, 0.1, 0.1), (0, 0, 0.055), M('brass'), bevel=0.006)
    c.rotation_euler = (math.atan(1 / math.sqrt(2)), 0, PI / 4)
    c.rotation_mode = 'XYZ'
    c.rotation_euler = (math.radians(54.7356), 0, PI / 4)
    G.studio_lights((0, 0, 0.05), scale=0.8)
    G.camera((0, -0.42, 0.9), (0, 0, 0.03), lens=60)
    G.save('img/objects/seal.webp', quality=80)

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
    'lobby': (0.0, -2.5, 4.2, 2.6, 'lamp', 'n'),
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
    box((w, d, 0.06), (cx, cy, 0.27), M('paper_lift'), bevel=0.006)
    box((w - 0.9, d - 0.9, 0.012), (cx, cy, 0.306), M(accent), bevel=0.004)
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
    G.world('#CFC9BE', 0.5)
    G.shadow_catcher(40)
    # base slab and the central hall
    box((9.9, 10.4, 0.24), (0, 0.9, 0.12), M('paper_deep'), bevel=0.02)
    box((2.8, 4.0, 0.06), (0, 0.7, 0.27), M('paper_lift'), bevel=0.006)
    for name, r in ROOMS.items():
        room(*r)
    z = 0.312
    scaled(hero.black_box, (0, -2.5, z), 1.5, 0)
    scaled(hero.lattice, (-3.1, 0.9, z), 2.4)
    scaled(hero.lamp_notebook, (0, 4.5, z), 2.4)
    scaled(hero.scale, (3.1, 0.9, z), 2.0)
    # small plinths along each wing's walls: the six rooms
    for name in ('wing-1', 'wing-3', 'wing-2'):
        cx, cy, w, d, acc, _ = ROOMS[name]
        spots = []
        for k in range(3):
            t = (k - 1) * (w / 3.4)
            spots += [(cx + t, cy + d / 2 - 0.5), (cx + t, cy - d / 2 + 0.55)] if name == 'wing-2' else []
            spots += [(cx + (w / 2 - 0.45) * (-1 if name == 'wing-1' else 1), cy + t), (cx + (w / 2 - 0.45) * (1 if name == 'wing-1' else -1) * 0.0 + (0 if True else 0), 0)][:1] if name != 'wing-2' else []
        if name != 'wing-2':
            sx = -1 if name == 'wing-1' else 1
            spots += [(cx - sx * 0.9, cy + d / 2 - 0.5), (cx + sx * 0.4, cy + d / 2 - 0.5), (cx - sx * 0.3, cy - d / 2 + 0.55)]
        for (px, py) in spots[:6]:
            G.plinth((px, py, z), w=0.32, d=0.32, h=0.34)
            sphere(0.07, (px, py, z + 0.41), M('glass' if name == 'wing-1' else ('brass' if name == 'wing-2' else acc)))
    # benches in the lobby
    for bx in (-1.3, 1.3):
        box((0.9, 0.32, 0.2), (bx, -3.0, z + 0.1), M('ink_soft'), bevel=0.02)
    lo, hi = Vector((-5.0, -4.0, 0)), Vector((5.0, 6.1, 1.5))
    G.studio_lights((0, 0.8, 0.5), scale=4.0)
    cam = G.camera((0, -30, 25), (0, 0.9, 0.2), ortho=12.4)
    cam.data.shift_y = -0.01
    out = G.save('img/map/museum.webp', quality=80)
    from bpy_extras.object_utils import world_to_camera_view
    sc = bpy.context.scene
    pts = {'wing-1': (-3.1, 0.7, 0.9), 'wing-2': (0, 4.3, 0.9), 'wing-3': (3.1, 0.7, 0.9), 'blackbox': (0, -2.5, 1.2)}
    pins = {}
    for k, p in pts.items():
        v = world_to_camera_view(sc, cam, Vector(p))
        pins[k] = [round(v.x * 100, 1), round((1 - v.y) * 100, 1)]
    json.dump(pins, open(os.path.join(G.ROOT, 'img/map/pins.json'), 'w'), indent=2)
    print('pins', pins)


def seal(test=False):
    G.reset()
    G.use_cycles(samples=64, res=(400, 400) if test else (800, 800), transparent=True)
    G.world('#CFC9BE', 0.5)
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

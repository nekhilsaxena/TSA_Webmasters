"""Glassbox render entry point.

blender -b --factory-startup --python blender/render.py -- <job> [ids...] [--test]
jobs: blackbox, objects, rooms, map, cards, seal
"""
import sys
import os
import json

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gallery as G  # noqa: E402
import hero  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
TEST = '--test' in argv
argv = [a for a in argv if a != '--test']
job, ids = (argv[0] if argv else 'blackbox'), argv[1:]


def object_scene(samples=64):
    G.reset()
    G.use_cycles(samples=samples, res=(500, 500) if TEST else (1000, 1000), transparent=True)
    G.world('#C9C3B8', 0.3, diffuse=False)
    G.shadow_catcher()


def finish_object(path, target=(0, 0, 0.35), az=24, el=20, lo=None, hi=None, margin=1.08, lens=60, shift=0.0):
    G.studio_lights(target)
    cam = G.fit_camera(az=az, el=el, lens=lens, margin=margin, lo=lo, hi=hi)
    cam.data.shift_y = shift
    G.save(path)


def do_blackbox():
    from mathutils import Vector
    states = [int(i) for i in ids] or [0, 1, 2, 3]
    for n in states:
        object_scene()
        hero.black_box(n)
        # one fixed frame for all four states so they swap in place
        finish_object('img/map/blackbox-%d.webp' % n, target=(0, 0, 0.4),
                      lo=Vector((-0.38, -0.38, 0)), hi=Vector((0.38, 0.38, 0.78)), margin=0.98)


def do_objects():
    from mathutils import Vector
    which = [int(i) for i in ids] or [1, 2, 3]
    for n in which:
        object_scene()
        top = G.plinth((0, 0, 0), w=0.76, d=0.5, h=0.16)
        if n == 2:
            import museum_map
            museum_map.scaled(hero.lamp_notebook, (0.02, 0, top), 1.3)
        else:
            {1: hero.lattice, 3: hero.scale}[n](0, 0, top)
        finish_object('img/objects/wing-%d.webp' % n, target=(0, 0, 0.4),
                      lo=Vector((-0.4, -0.27, 0)), hi=Vector((0.4, 0.27, 0.75)), margin=0.86, shift=-0.1)


def do_rooms():
    import rooms
    todo = ids or list(rooms.ROOMS)
    path = os.path.join(G.ROOT, 'img/rooms/wall-colors.json')
    colors = json.load(open(path)) if os.path.exists(path) else {}
    for rid in todo:
        full = rooms.render_room(rid, TEST)
        if not TEST:
            colors[rid] = G.sample_hex(full)
            json.dump(dict(sorted(colors.items(), key=lambda kv: rooms.ORDER.index(kv[0]))), open(path, 'w'), indent=2)


def do_cards():
    import rooms
    for rid in ids or list(rooms.ROOMS):
        rooms.render_card(rid, TEST)


def do_map():
    import museum_map
    museum_map.render(TEST)


def do_seal():
    import museum_map
    museum_map.seal(TEST)


{'blackbox': do_blackbox, 'objects': do_objects, 'rooms': do_rooms, 'cards': do_cards,
 'map': do_map, 'seal': do_seal}[job]()

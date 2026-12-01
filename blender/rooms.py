"""Room backgrounds: one gallery setup per wing, only the object on the plinth changes."""
import math
from mathutils import Vector
import gallery as G
from gallery import M, box, cyl, cone, sphere, torus, rod, group, text, plane
import hero

PI = math.pi
PX, PY = 0.78, 0.0          # plinth position: center right
PLINTH_H = 1.0
ORDER = ['I.1', 'I.2', 'I.3', 'I.4', 'I.5', 'I.6', 'I.E',
         'II.1', 'II.2', 'II.3', 'II.4', 'II.5', 'II.6', 'II.E',
         'III.1', 'III.2', 'III.3', 'III.4', 'III.5', 'III.6', 'III.E']


def wall_hex(wing):
    return G.mix_hex(G.PAPER, G.WING[wing], 0.15)


def gallery(wing, plinth=True):
    """The shared room: tinted wall, baseboard, floor, plinth, track light, key and fill."""
    wall = G.mat('wall%d' % wing, wall_hex(wing), rough=0.95)
    floor = G.mat('floor%d' % wing, G.mix_hex(G.PAPER_DEEP, G.WING[wing], 0.08), rough=0.8)
    plane((14, 8), (0, 1.5, 4), wall, rot=(PI / 2, 0, 0), name='wall')
    plane((14, 14), (0, -5.5, 0), floor, name='floor')
    box((14, 0.03, 0.1), (0, 1.485, 0.05), G.mat('base%d' % wing, G.mix_hex(G.PAPER_DEEP, G.WING[wing], 0.2), 0.7), bevel=0.004)
    top = 0.0
    if plinth:
        top = G.plinth((PX, PY, 0), w=0.72, d=0.72, h=PLINTH_H)
    G.world(G.mix_hex('#D8D2C6', G.WING[wing], 0.15), 0.42)
    G.area('key', (-2.4, -2.6, 3.4), (PX, PY, 1.1), 230, 2.6, '#FFF2E4')
    G.area('fill', (3.4, -3.6, 1.6), (PX, PY, 0.9), 60, 4.0, '#E6EAF0')
    G.spot('track', (PX - 0.2, -0.9, 3.6), (PX, PY + 0.4, 1.3), 260, angle=38, blend=0.9, color='#FFEBD2', radius=0.25)
    return top


def room_camera(name='cam'):
    return G.camera((0.3, -2.3, 1.5), (0.5, 0, 0.95), lens=50, name=name)


# ---------------------------------------------------------------- props, each built on the plinth top at (x, y, z)

def dome(x, y, z, r=0.1, h=0.24):
    """A glass bell jar on an ink base; returns the z of the base top.
    Thin glass (IOR near 1, clear coat for reflections) so the object inside reads clearly."""
    cyl(r + 0.012, 0.018, (x, y, z + 0.009), M('ink'), bevel=0.004)
    zc = z + 0.018 + h - r
    cone(r, r, h - r, (x, y, z + 0.018 + (h - r) / 2), M('glass_thin'), verts=64)
    sphere(r, (x, y, zc), M('glass_thin'))
    sphere(0.008, (x, y, zc + r + 0.004), M('brass'))
    return z + 0.018


def p_I1(x, y, z):
    xs = (-0.235, 0.0, 0.235)
    b = dome(x + xs[0], y, z)
    box((0.06, 0.012, 0.12), (x + xs[0], y, b + 0.06), M('ink'), bevel=0.008)       # phone
    box((0.05, 0.002, 0.1), (x + xs[0], y - 0.0065, b + 0.062), M('glow_soft'), bevel=0.001)
    b = dome(x + xs[1], y, z, r=0.105, h=0.25)
    box((0.13, 0.08, 0.09), (x + xs[1], y, b + 0.045), M('w1'), bevel=0.02)        # toaster
    for dx in (-0.025, 0.025):
        box((0.012, 0.045, 0.004), (x + xs[1] + dx, y, b + 0.0905), M('ink'), bevel=0.001)
    box((0.01, 0.006, 0.02), (x + xs[1] + 0.066, y, b + 0.05), M('ink'), bevel=0.002)
    b = dome(x + xs[2], y, z)
    cyl(0.045, 0.02, (x + xs[2], y, b + 0.055), M('paper_lift'), rot=(PI / 2, 0, 0), bevel=0.006)  # thermostat
    torus(0.034, 0.004, (x + xs[2], y - 0.011, b + 0.055), M('lamp'), rot=(PI / 2, 0, 0))
    box((0.025, 0.02, 0.035), (x + xs[2], y + 0.01, b + 0.0175), M('ink'), bevel=0.004)


def p_I2(x, y, z):
    cols = ['w1', 'paper_lift', 'lamp', 'w2', 'paper_lift', 'w1', 'w3', 'lamp', 'w1', 'w2', 'paper_lift', 'w1', 'w3', 'w1', 'lamp', 'paper_lift']
    box((0.46, 0.46, 0.012), (x, y, z + 0.006), M('ink'), bevel=0.003)
    for i in range(4):
        for j in range(4):
            box((0.095, 0.095, 0.014), (x - 0.165 + i * 0.11, y - 0.165 + j * 0.11, z + 0.019), M(cols[i * 4 + j]), bevel=0.004)
    # magnifying glass hovering over the grid on a brass stand
    lx, ly, lz = x + 0.03, y - 0.04, z + 0.2
    lens = cyl(0.1, 0.012, (lx, ly, lz), M('glass'), bevel=0.005)
    lens.rotation_euler = (math.radians(-30), 0, 0)
    ring = torus(0.104, 0.009, (lx, ly, lz), M('brass'), rot=(math.radians(-30), 0, 0))
    rod((lx + 0.08, ly + 0.08, lz + 0.03), (x + 0.24, y + 0.2, z + 0.32), 0.012, M('wood_dark'))
    rod((x + 0.2, y + 0.18, z), (x + 0.2, y + 0.18, z + 0.27), 0.006, M('brass'))
    cyl(0.04, 0.012, (x + 0.2, y + 0.18, z + 0.006), M('brass'))


def p_I3(x, y, z):
    c = Vector((x, y, z + 0.3))
    cyl(0.12, 0.03, (x, y, z + 0.015), M('ink'), bevel=0.006)
    rod((x, y, z + 0.03), c, 0.012, M('brass'))
    sphere(0.075, c, M('glass'))
    sphere(0.04, c, M('glow'))
    for k, (ang, el, r) in enumerate(((150, 25, 0.016), (175, -5, 0.006), (200, 20, 0.011), (215, -25, 0.004), (130, -20, 0.009))):
        a, e = math.radians(ang), math.radians(el)
        d = Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e) * 0.6, math.sin(e)))
        rod(c + d * 0.09, c + d * 0.34, r, M('glass_frost' if k % 2 else 'brass'))
        sphere(r * 1.6 + 0.004, c + d * 0.34, M('brass'))
    rod(c + Vector((0.08, 0, 0)), c + Vector((0.28, 0, 0.04)), 0.012, M('glow_soft'))


def p_I4(x, y, z):
    box((0.5, 0.11, 0.02), (x - 0.03, y + 0.05, z + 0.01), M('wood'), bevel=0.004)
    st = box((0.5, 0.02, 0.07), (x - 0.03, y + 0.09, z + 0.045), M('wood'), bevel=0.004)
    st.rotation_euler = (math.radians(-12), 0, 0)
    for i, ch in enumerate('NEXT'):
        tx = x - 0.21 + i * 0.105
        t = box((0.085, 0.022, 0.095), (tx, y + 0.06, z + 0.068), M('paper_lift'), bevel=0.008)
        t.rotation_euler = (math.radians(-12), 0, 0)
        tt = text(ch, (tx, y + 0.046, z + 0.07), M('ink'), size=0.07, depth=0.002, rot=(math.radians(78), 0, 0))
    for k, (dx, dy, rz) in enumerate(((0.12, -0.13, 20), (0.2, -0.08, -15), (0.05, -0.17, 50))):
        d = box((0.05, 0.05, 0.05), (x + dx, y + dy, z + 0.025), M('lamp' if k == 1 else 'card'), bevel=0.009)
        d.rotation_euler = (0, 0, math.radians(rz))
        for px, pz in ((-0.012, 0.012), (0.012, -0.012), (0, 0)):
            p = sphere(0.0055, (0, 0, 0), M('ink'))
            p.parent = d
            p.location = (px / 0.05 * 0.05, -0.026, pz)


def p_I5(x, y, z):
    # painting on an easel-style stand with its lower right corner torn away
    W, H = 0.46, 0.36
    cx, cz = x, z + 0.06 + H / 2 + 0.03
    tilt = math.radians(-8)
    parts = []
    parts.append(box((W + 0.05, 0.03, 0.025), (cx, y, cz + H / 2 + 0.012), M('brass'), bevel=0.006))
    parts.append(box((0.025, 0.03, H + 0.05), (cx - W / 2 - 0.012, y, cz), M('brass'), bevel=0.006))
    parts.append(box((W + 0.05, 0.03, 0.025), (cx, y, cz - H / 2 - 0.012), M('brass'), bevel=0.006))
    parts.append(box((0.025, 0.03, H + 0.05), (cx + W / 2 + 0.012, y, cz), M('brass'), bevel=0.006))
    # canvas made of bands (sky, hills, field) minus a corner
    bands = [('paper_lift', 0.4), ('w2', 0.12), ('w1', 0.22), ('lamp', 0.08), ('w1', 0.18)]
    zc = cz + H / 2
    for mname, frac in bands:
        hh = H * frac
        parts.append(box((W, 0.01, hh), (cx, y + 0.004, zc - hh / 2), M(mname), bevel=0))
        zc -= hh
    sun = sphere(0.035, (cx - 0.1, y - 0.003, cz + 0.1), M('lamp'), scale=(1, 0.2, 1))
    parts.append(sun)
    # torn corner: a paper-colored ragged patch in front (the gap) with a loose scrap below
    hole = box((0.15, 0.012, 0.13), (cx + W / 2 - 0.075, y - 0.004, cz - H / 2 + 0.065), M('paper_deep'), bevel=0)
    hole.rotation_euler = (0, math.radians(0), 0)
    parts.append(hole)
    for k in range(5):
        t = box((0.04, 0.013, 0.04), (cx + W / 2 - 0.15 + k * 0.012, y - 0.005, cz - H / 2 + 0.13 - k * 0.03), M('paper_deep'), bevel=0)
        t.rotation_euler = (0, math.radians(45), 0)
        parts.append(t)
    group(parts, pivot=(cx, y, z + 0.06), rot=(tilt, 0, 0))
    box((0.3, 0.16, 0.06), (x, y + 0.04, z + 0.03), M('ink'), bevel=0.008)
    scrap = box((0.12, 0.1, 0.004), (x + 0.2, y - 0.17, z + 0.002), M('w1'), bevel=0.001)
    scrap.rotation_euler = (0, 0, math.radians(25))


def p_I6(x, y, z):
    cyl(0.13, 0.05, (x, y, z + 0.025), M('ink'), bevel=0.008)
    cyl(0.1, 0.04, (x, y, z + 0.07), M('ink'), bevel=0.008)
    box((0.12, 0.004, 0.025), (x, y - 0.1, z + 0.025), M('brass'), bevel=0.001)
    cyl(0.03, 0.12, (x, y, z + 0.15), M('brass'), bevel=0.004)
    # gramophone horn: a flared cone tipped forward
    horn = cone(0.2, 0.02, 0.34, (0, 0, 0), M('brass'), fill='NOTHING')
    horn.modifiers.new('solid', 'SOLIDIFY').thickness = 0.004
    for p in horn.data.polygons:
        p.use_smooth = True
    g = group([horn], pivot=(0, 0, 0), rot=(math.radians(-110), 0, math.radians(-20)), loc=(x, y - 0.06, z + 0.36))
    sphere(0.04, (x, y + 0.04, z + 0.22), M('brass'))


def p_IE(x, y, z):
    """Three server racks against the wall, right of center, small status lights."""
    for i, rx in enumerate((-0.12, 0.38, 0.88)):
        cx = x + rx
        box((0.46, 0.5, 1.45), (cx, 1.18, 0.725), M('ink'), bevel=0.01)
        for k in range(10):
            zz = 0.22 + k * 0.12
            box((0.4, 0.02, 0.09), (cx, 0.925, zz), M('ink_soft'), bevel=0.004)
            for j in range(3):
                led = ('green_led', 'amber_led', 'green_led', 'red_led')[(i + k * 3 + j) % 4 if (k + j) % 3 else 0]
                sphere(0.006, (cx - 0.16 + j * 0.022, 0.913, zz), M(led))
            for j in range(5):
                box((0.016, 0.004, 0.05), (cx + 0.03 + j * 0.028, 0.913, zz), M('ink'), bevel=0)
    rod((x - 0.4, 1.3, 1.5), (x + 1.2, 1.3, 1.5), 0.025, M('ink'))


def p_II1(x, y, z):
    box((0.56, 0.36, 0.04), (x, y, z + 0.02), M('wood'), bevel=0.006)
    for dx in (-0.25, 0.25):
        box((0.04, 0.3, 0.03), (x + dx, y, z + 0.055), M('wood_dark'), bevel=0.004)
    card = box((0.2, 0.13, 0.002), (x - 0.04, y - 0.02, z + 0.041), M('card'), bevel=0.0005)
    card.rotation_euler = (0, 0, math.radians(-7))
    for k in range(5):
        ln = box((0.16 if k else 0.11, 0.0018, 0.0004), (x - 0.04, y + 0.035 - k * 0.022, z + 0.0425), M('w2' if k == 0 else 'ink_soft'), bevel=0)
        ln.rotation_euler = (0, 0, math.radians(-7))
    p = cyl(0.0065, 0.2, (0, 0, 0), M('yellow'), verts=6, bevel=0.001)
    tip = cone(0.0065, 0.0005, 0.025, (0, 0, -0.1125), M('wood'), verts=6)
    lead = cone(0.0022, 0.0002, 0.008, (0, 0, -0.123), M('ink'), verts=12)
    er = cyl(0.0068, 0.02, (0, 0, 0.11), M('lamp'), bevel=0.002)
    group([p, tip, lead, er], rot=(PI / 2, 0, math.radians(110)), loc=(x + 0.15, y - 0.02, z + 0.048))


def p_II2(x, y, z):
    sl = box((0.38, 0.03, 0.28), (0, 0, 0), M('wood'), bevel=0.006)
    face = box((0.34, 0.032, 0.24), (0, -0.001, 0), M('slate'), bevel=0.002)
    marks = [box((0.18 - k * 0.04, 0.034, 0.006), (-0.04 + k * 0.01, -0.001, 0.07 - k * 0.04), M('chalk'), bevel=0) for k in range(3)]
    group([sl, face] + marks, rot=(math.radians(-14), 0, 0), loc=(x - 0.04, y + 0.06, z + 0.14))
    box((0.1, 0.06, 0.015), (x - 0.04, y + 0.11, z + 0.0075), M('wood_dark'), bevel=0.003)
    # brass key lying in front
    k = []
    k.append(torus(0.03, 0.008, (0, 0, 0), M('brass')))
    k.append(cyl(0.007, 0.14, (0.1, 0, 0), M('brass'), rot=(0, PI / 2, 0), bevel=0.001))
    k.append(box((0.012, 0.03, 0.006), (0.15, -0.015, 0), M('brass'), bevel=0.002))
    k.append(box((0.012, 0.02, 0.006), (0.125, -0.01, 0), M('brass'), bevel=0.002))
    group(k, rot=(0, 0, math.radians(-20)), loc=(x + 0.02, y - 0.18, z + 0.008))


def p_II3(x, y, z):
    cols = ['w2', 'paper_deep', 'w3', 'ink_soft', 'w1']
    zz = z
    for k, c in enumerate(cols):
        h = 0.04 + (k % 2) * 0.012
        b = box((0.3 - k * 0.012, 0.21 - k * 0.006, h), (x + (k % 3 - 1) * 0.012, y, zz + h / 2), M(c), bevel=0.005)
        b.rotation_euler = (0, 0, math.radians((k * 23 % 13) - 6))
        box((0.29 - k * 0.012, 0.204 - k * 0.006, h - 0.01), (x + (k % 3 - 1) * 0.012 + 0.006, y, zz + h / 2), M('card'), bevel=0.002).rotation_euler = b.rotation_euler
        zz += h
    # the glowing one on top, slightly open
    gb = box((0.24, 0.17, 0.045), (x, y - 0.01, zz + 0.0225), M('glass_frost'), bevel=0.006)
    gb.rotation_euler = (0, 0, math.radians(8))
    sphere(0.035, (x, y - 0.01, zz + 0.0225), M('glow'), scale=(2.4, 1.6, 0.4))
    G.spot('book', (x, y - 0.01, zz + 0.05), (x, y, zz + 2), 30, angle=150, blend=1, color='#FFB463', radius=0.1)


def p_II4(x, y, z):
    for k in range(7):
        a = math.radians(-36 + k * 12)
        c = box((0.15, 0.1, 0.002), (0, 0.09, 0), M('card' if k % 2 else 'paper_lift'), bevel=0.0006)
        line1 = box((0.11, 0.004, 0.0004), (0, 0.115, 0.0012), M('w2' if k == 3 else 'ink_soft'), bevel=0)
        line2 = box((0.08, 0.003, 0.0004), (-0.015, 0.095, 0.0012), M('ink_soft'), bevel=0)
        group([c, line1, line2], rot=(0, 0, a), loc=(x, y - 0.12, z + 0.002 + k * 0.0025))
    box((0.03, 0.03, 0.01), (x, y - 0.12, z + 0.025), M('brass'), bevel=0.003)


def p_II5(x, y, z):
    s = 1.6
    body = sphere(0.085 * s, (x, y, z + 0.07 * s), M('yellow'), scale=(1.25, 0.95, 0.75))
    head = sphere(0.058 * s, (x + 0.07 * s, y - 0.0, z + 0.16 * s), M('yellow'))
    beak = sphere(0.03 * s, (x + 0.13 * s, y, z + 0.15 * s), M('orange'), scale=(1.3, 1.0, 0.45))
    for dy in (-0.032, 0.032):
        sphere(0.009 * s, (x + 0.105 * s, y + dy * s, z + 0.175 * s), M('ink'))
    sphere(0.04 * s, (x - 0.1 * s, y, z + 0.1 * s), M('yellow'), scale=(1.0, 0.8, 0.9))
    group([o for o in (body,)], pivot=(x, y, z))


def p_II6(x, y, z):
    W, D, H = 0.48, 0.24, 0.13
    m = M('w2')
    box((W, D, 0.012), (x, y, z + 0.006), m, bevel=0.003)
    box((W, 0.012, H), (x, y - D / 2, z + H / 2), m, bevel=0.003)
    box((W, 0.012, H), (x, y + D / 2, z + H / 2), m, bevel=0.003)
    box((0.012, D, H), (x - W / 2, y, z + H / 2), m, bevel=0.003)
    box((0.012, D, H), (x + W / 2, y, z + H / 2), m, bevel=0.003)
    lid = box((W, D, 0.012), (x, y + D / 2 + 0.006, z + H + D / 2), m, bevel=0.003)
    lid.rotation_euler = (PI / 2 + math.radians(15), 0, 0)
    lid.location = (x, y + D / 2 + 0.03, z + H + D / 2 - 0.01)
    rod((x - 0.12, y, z + H + 0.02), (x + 0.12, y, z + H + 0.02), 0.008, M('brass'))
    for dx in (-0.12, 0.12):
        rod((x + dx, y, z + H - 0.01), (x + dx, y, z + H + 0.02), 0.006, M('brass'))
    # tools poking out
    rod((x - 0.15, y + 0.03, z + 0.05), (x - 0.05, y - 0.02, z + 0.26), 0.01, M('wood'))
    box((0.1, 0.03, 0.03), (x - 0.05, y - 0.02, z + 0.27), M('steel'), bevel=0.005)
    rod((x + 0.05, y + 0.05, z + 0.04), (x + 0.15, y + 0.02, z + 0.24), 0.009, M('lamp'))
    rod((x + 0.15, y + 0.02, z + 0.24), (x + 0.19, y + 0.01, z + 0.31), 0.004, M('steel'))
    rod((x + 0.0, y - 0.06, z + 0.04), (x + 0.04, y - 0.06, z + 0.22), 0.012, M('steel'))
    cyl(0.025, 0.02, (x + 0.04, y - 0.06, z + 0.23), M('steel'), bevel=0.004)


def p_IIE(x, y, z):
    """Library shelves with a rolling ladder, kept right of center."""
    for i, sx in enumerate((-0.05, 0.62)):
        cx = x + sx
        box((0.64, 0.36, 1.7), (cx, 1.3, 0.85), M('wood_dark'), bevel=0.01)
        for k in range(4):
            sz = 0.25 + k * 0.38
            box((0.58, 0.32, 0.022), (cx, 1.27, sz), M('wood'), bevel=0.004)
            bx = cx - 0.26
            j = 0
            while bx < cx + 0.24:
                w = 0.028 + ((i * 7 + k * 5 + j * 3) % 4) * 0.007
                h = 0.22 + ((i + k + j * 2) % 3) * 0.03
                col = ('w2', 'w3', 'w1', 'paper_deep', 'ink_soft', 'lamp')[(i + k * 2 + j) % 6]
                box((w, 0.22, h), (bx + w / 2, 1.22, sz + 0.011 + h / 2), M(col), bevel=0.003)
                bx += w + 0.004
                j += 1
    lx = x + 0.3
    for dx in (-0.17, 0.17):
        rod((lx + dx, 0.72, 0.0), (lx + dx, 1.08, 1.68), 0.016, M('wood'))
        cyl(0.026, 0.02, (lx + dx, 0.72, 0.026), M('brass'), rot=(0, PI / 2, 0))
    for k in range(6):
        t = (k + 1) / 7
        rod((lx - 0.17, 0.72 + 0.36 * t, 1.68 * t), (lx + 0.17, 0.72 + 0.36 * t, 1.68 * t), 0.012, M('wood'))
    rod((x - 0.45, 1.1, 1.68), (x + 1.05, 1.1, 1.68), 0.011, M('brass'))


def p_III1(x, y, z):
    pts = [(x - 0.3, y - 0.05), (x + 0.25, y + 0.1), (x + 0.8, y - 0.05)]
    for px, py in pts:
        cyl(0.13, 0.035, (px, py, 0.0175), M('brass'), bevel=0.01)
        cyl(0.025, 0.9, (px, py, 0.47), M('brass'), bevel=0)
        sphere(0.04, (px, py, 0.95), M('brass'))
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        n = 16
        prev = None
        for k in range(n + 1):
            t = k / n
            p = Vector((ax + (bx - ax) * t, ay + (by - ay) * t, 0.88 - 0.22 * math.sin(PI * t)))
            if prev is not None:
                rod(prev, p, 0.022, M('rope'), verts=16)
            sphere(0.022, p, M('rope'))
            prev = p


def p_III2(x, y, z):
    # small frames drift in from the left and funnel down into a glass box
    bx, by, bz = x + 0.12, y, z
    box((0.2, 0.2, 0.2), (bx, by, bz + 0.1), M('glass'), bevel=0.006)
    sphere(0.03, (bx, by, bz + 0.06), M('glow_soft'))
    frames = [(-0.32, 0.05, 0.42, 20), (-0.2, -0.02, 0.34, -12), (-0.08, 0.04, 0.27, 15), (0.02, -0.03, 0.21, -8), (0.1, 0.0, 0.15, 5),
              (-0.36, -0.05, 0.25, -25), (-0.25, 0.08, 0.5, 8)]
    cols = ['w1', 'w2', 'w3', 'lamp', 'paper_deep', 'w2', 'w1']
    for k, (fx, fy, fz, rz) in enumerate(frames):
        s = 0.07 + (k % 3) * 0.012
        f = box((s, 0.012, s * 0.8), (0, 0, 0), M('brass'), bevel=0.003)
        c = box((s - 0.016, 0.014, s * 0.8 - 0.016), (0, -0.001, 0), M(cols[k]), bevel=0)
        group([f, c], rot=(math.radians(10), math.radians(rz), math.radians(rz * 0.6)), loc=(x + fx, y + fy, z + fz))
    cyl(0.012, 0.3, (bx, by + 0.1, bz + 0.25), M('brass'), bevel=0)


def p_III3(x, y, z):
    # a simple figure; the spot behind casts its shadow as a field of dots on the plinth top
    fx, fy = x - 0.06, y + 0.08
    cyl(0.05, 0.012, (fx, fy, z + 0.006), M('ink'))
    cyl(0.032, 0.17, (fx, fy, z + 0.1), M('ink_soft'), bevel=0.01)
    sphere(0.032, (fx, fy, z + 0.215), M('ink_soft'))
    # the dotted shadow, stretching toward the viewer and right
    for i in range(11):
        for j in range(4):
            t = i / 10
            px = fx + 0.03 + t * 0.26
            py = fy - 0.02 - t * 0.2 + (j - 1.5) * (0.018 - 0.006 * t)
            if i > 8 and j in (0, 3):
                continue
            cyl(0.0065, 0.003, (px + (j - 1.5) * 0.006, py, z + 0.0015), M('ink'), verts=16, bevel=0)


def portrait(x, y, z, rz=0.0):
    f = box((0.2, 0.025, 0.26), (0, 0, 0), M('brass'), bevel=0.006)
    c = box((0.16, 0.027, 0.22), (0, -0.001, 0), M('w3'), bevel=0)
    head = sphere(0.035, (0, -0.016, 0.03), M('paper_lift'), scale=(1, 0.3, 1.2))
    sh = sphere(0.06, (0, -0.016, -0.075), M('ink_soft'), scale=(1, 0.3, 0.7))
    leg = box((0.02, 0.06, 0.12), (0, 0.04, -0.07), M('brass'), bevel=0.003)
    leg.rotation_euler = (math.radians(20), 0, 0)
    return group([f, c, head, sh, leg], rot=(math.radians(-8), 0, rz), loc=(x, y, z + 0.13))


def p_III4(x, y, z):
    portrait(x - 0.13, y, z, math.radians(8))
    portrait(x + 0.13, y, z, math.radians(-8))


def p_III5(x, y, z):
    # a water drop and a lightbulb, side by side
    dx = x - 0.12
    sphere(0.075, (dx, y, z + 0.075), M('water'))
    cone(0.0735, 0.0, 0.13, (dx, y, z + 0.075 + 0.065 + 0.02), M('water'), verts=48)
    bx = x + 0.12
    cyl(0.03, 0.05, (bx, y, z + 0.025), M('steel'), bevel=0.004)
    for k in range(3):
        torus(0.031, 0.003, (bx, y, z + 0.012 + k * 0.014), M('steel'))
    cone(0.032, 0.05, 0.05, (bx, y, z + 0.075), M('glass'))
    sphere(0.075, (bx, y, z + 0.15), M('glass'))
    rod((bx - 0.01, y, z + 0.06), (bx - 0.01, y, z + 0.14), 0.002, M('steel'))
    rod((bx + 0.01, y, z + 0.06), (bx + 0.01, y, z + 0.14), 0.002, M('steel'))
    rod((bx - 0.01, y, z + 0.14), (bx + 0.01, y, z + 0.14), 0.0025, M('glow'))
    sphere(0.02, (bx, y, z + 0.14), M('glow_soft'))


def p_III6(x, y, z):
    f = box((0.42, 0.03, 0.3), (0, 0, 0), M('wood_dark'), bevel=0.008)
    p = box((0.36, 0.032, 0.24), (0, -0.001, 0), M('brass'), bevel=0.004)
    lines = [box((0.26 - (k % 2) * 0.06, 0.034, 0.008), (0, -0.002, 0.07 - k * 0.035), M('ink'), bevel=0) for k in range(5)]
    t = box((0.14, 0.034, 0.016), (0, -0.002, 0.1), M('w3'), bevel=0)
    group([f, p, t] + lines, rot=(math.radians(-12), 0, 0), loc=(x, y + 0.04, z + 0.16))
    box((0.3, 0.12, 0.012), (x, y + 0.06, z + 0.006), M('wood_dark'), bevel=0.003)


def p_IIIE(x, y, z):
    """A judge's bench with a gavel, right of center."""
    bx = x + 0.3
    box((1.3, 0.6, 1.1), (bx, 1.05, 0.55), M('wood_dark'), bevel=0.015)
    box((1.38, 0.7, 0.05), (bx, 1.02, 1.125), M('wood'), bevel=0.01)
    for k in range(3):
        box((0.36, 0.02, 0.75), (bx - 0.42 + k * 0.42, 0.74, 0.52), M('wood'), bevel=0.01)
    box((0.4, 0.025, 0.1), (bx, 0.735, 0.99), M('brass'), bevel=0.004)
    gz = 1.15
    cyl(0.06, 0.022, (bx + 0.3, 0.86, gz + 0.011), M('wood'), bevel=0.005)
    cyl(0.035, 0.14, (bx + 0.28, 0.86, gz + 0.058), M('wood'), rot=(0, PI / 2, 0), bevel=0.006)
    rod((bx + 0.28, 0.86, gz + 0.058), (bx + 0.08, 0.72, gz + 0.025), 0.011, M('wood'))
    box((0.5, 0.12, 0.9), (bx, 1.44, 1.75), M('w3'), bevel=0.01)
    cyl(0.1, 0.03, (bx, 1.37, 1.8), M('brass'), rot=(PI / 2, 0, 0), bevel=0.006)


ROOMS = {
    'I.1': p_I1, 'I.2': p_I2, 'I.3': p_I3, 'I.4': p_I4, 'I.5': p_I5, 'I.6': p_I6, 'I.E': p_IE,
    'II.1': p_II1, 'II.2': p_II2, 'II.3': p_II3, 'II.4': p_II4, 'II.5': p_II5, 'II.6': p_II6, 'II.E': p_IIE,
    'III.1': p_III1, 'III.2': p_III2, 'III.3': p_III3, 'III.4': p_III4, 'III.5': p_III5, 'III.6': p_III6, 'III.E': p_IIIE,
}
NO_PLINTH = {'I.E', 'II.E', 'III.1', 'III.E'}


def build(rid):
    wing = len(rid.split('.')[0])
    top = gallery(wing, plinth=rid not in NO_PLINTH)
    ROOMS[rid](PX, PY, top)
    return wing


def render_room(rid, test=False):
    G.reset()
    G.use_cycles(samples=32, res=(960, 750) if test else (1920, 1500), transparent=False)
    build(rid)
    room_camera()
    return G.save('img/rooms/%s.webp' % rid, quality=78, alpha=False)


def render_card(rid, test=False):
    G.reset()
    G.use_cycles(samples=48, res=(300, 300) if test else (600, 600), transparent=False)
    build(rid)
    if rid in NO_PLINTH:
        G.fit_camera(az=12, el=10, lens=50, margin=0.8, lo=Vector((PX - 1.0, 0.2, 0)), hi=Vector((PX + 1.0, 1.4, 2.0)))
    else:
        G.fit_camera(az=16, el=16, lens=60, margin=0.85, lo=Vector((PX - 0.34, -0.3, 0.98)), hi=Vector((PX + 0.34, 0.3, 1.5)))
    return G.save('img/cards/%s.webp' % rid, quality=80, alpha=False)

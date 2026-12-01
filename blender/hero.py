"""Hero objects: the Black Box (four latch states) and the three wing objects."""
import math
from mathutils import Matrix, Vector
from gallery import M, open_box, box, cyl, cone, sphere, torus, rod, group, plinth, spot

PI = math.pi


def black_box(n_open, x=0.0, y=0.0, z=0.0):
    """Matte black cube with three brass latches; n_open latches flipped up.
    At 3 the lid lifts and warm light and a glass structure show inside."""
    top = plinth((x, y, z), w=0.76, d=0.76, h=0.16)
    S, lid_h, t = 0.5, 0.1, 0.024
    body_h = S - lid_h
    fy = y - S / 2
    zb = top
    ink = M('ink')
    # Hollow body so the inside can glow when the lid opens.
    open_box((S, S, body_h), (x, y, zb + body_h / 2), ink, t=t, bevel=0.008)
    zs = zb + body_h  # seam
    lid = [box((S + 0.012, S + 0.012, lid_h), (x, y, zs + lid_h / 2), ink, bevel=0.012)]
    # Brass trim band at the lid's lower edge
    lid.append(box((S + 0.016, S + 0.016, 0.008), (x, y, zs + 0.004), M('brass_dull'), bevel=0.002))
    hasps = []
    for i, lx in enumerate((-0.15, 0.0, 0.15)):
        is_open = i < n_open
        # catch on the body
        box((0.05, 0.006, 0.03), (x + lx, fy - 0.003, zs - 0.03), M('brass'), bevel=0.002)
        torus(0.011, 0.0035, (x + lx, fy - 0.009, zs - 0.03), M('brass'), rot=(PI / 2, 0, 0))
        # plate and hinge on the lid
        lid.append(box((0.07, 0.006, 0.05), (x + lx, fy - 0.009, zs + 0.05), M('brass'), bevel=0.002))
        hz = zs + 0.034
        lid.append(cyl(0.008, 0.056, (x + lx, fy - 0.016, hz), M('brass'), rot=(0, PI / 2, 0), bevel=0.001))
        hasp = box((0.042, 0.006, 0.085), (x + lx, fy - 0.016, hz - 0.0425), M('brass'), bevel=0.002)
        g = group([hasp], pivot=(x + lx, fy - 0.016, hz), rot=(math.radians(-158) if is_open else 0, 0, 0))
        lid.append(g)
        # a small lamp-colored jewel on each hasp shows the wing it belongs to
        jewel = sphere(0.009, (x + lx, fy - 0.022, hz - 0.068), M(('w1', 'w2', 'w3')[i]))
        jewel.parent = g
        jewel.matrix_parent_inverse = Matrix.Translation(Vector((x + lx, fy - 0.016, hz))).inverted()
        hasps.append(g)
    if n_open >= 3:
        # inside: warm core and a small glass lattice rising above the rim
        sphere(0.05, (x, y + 0.02, zs - 0.05), M('glow'))
        for (px, py, pz) in ((-0.12, 0.0, 0.0), (0.12, 0.04, 0.02), (0.0, -0.1, 0.03), (-0.04, 0.12, 0.05), (0.1, -0.12, 0.0)):
            p = (x + px, y + py, zs + pz)
            sphere(0.028, p, M('glass'))
            rod(p, (x, y + 0.02, zs - 0.05), 0.006, M('glass_frost'))
        spot('inner', (x, y, zb + 0.06), (x, y, zs + 1), 60, angle=120, blend=1, color='#FFB463', radius=0.1)
        lg = group([o for o in lid if o.parent is None], pivot=(x, y + S / 2, zs), rot=(math.radians(-10), 0, 0))
        lg.location.z += 0.012
    return top


def lattice(x=0.0, y=0.0, z=0.0, layers=(3, 4, 2), w=0.46, h=0.34, base=True, r=0.034):
    """Wing I: a glass neural net sculpture on a black base."""
    zc = z + 0.06 + h / 2 + 0.04
    if base:
        box((w + 0.06, 0.2, 0.03), (x, y, z + 0.015), M('ink'), bevel=0.006)
    pts = []
    for li, n in enumerate(layers):
        lx = x - w / 2 + w * li / (len(layers) - 1)
        col = []
        for k in range(n):
            lz = zc + (k - (n - 1) / 2) * (h / 3.2)
            ly = y + 0.035 * math.sin(li * 2.1 + k * 1.3)
            col.append((lx, ly, lz))
        pts.append(col)
    for a, b in zip(pts, pts[1:]):
        for p in a:
            for q in b:
                rod(p, q, 0.0045, M('glass_frost'), verts=12)
    lit = {(0, 1), (1, 0), (1, 2), (2, 1)}
    for li, col in enumerate(pts):
        for k, p in enumerate(col):
            sphere(r, p, M('glass'))
            if (li, k) in lit:
                sphere(r * 0.38, p, M('glow'))
    if base:
        for col in (pts[0], pts[-1]):
            lowp = min(col, key=lambda p: p[2])
            rod((lowp[0], y, z + 0.03), lowp, 0.006, M('brass'))
    return pts


def notebook(x, y, z, rot=0.0, ink='ink_soft', cover='w2', w=0.34, d=0.24):
    objs = [box((w, d, 0.008), (x, y, z + 0.004), M(cover), bevel=0.003)]
    for s in (-1, 1):
        pg = box((w / 2 - 0.008, d - 0.012, 0.012), (x + s * (w / 4 - 0.002), y, z + 0.014), M('card'), bevel=0.004)
        pg.rotation_euler = (0, s * math.radians(-3), 0)
        objs.append(pg)
        for k in range(7):
            ln = box((w / 2 - 0.05, 0.0025, 0.0006), (x + s * (w / 4 - 0.002), y + d / 2 - 0.04 - k * 0.024, z + 0.0207 + 0.0), M(ink), bevel=0)
            ln.rotation_euler = (0, s * math.radians(-3), 0)
            objs.append(ln)
    return group(objs, pivot=(x, y, z), rot=(0, 0, rot))


def desk_lamp(x, y, z, target, cone_len=0.1):
    from mathutils import Vector
    cyl(0.07, 0.02, (x, y, z + 0.01), M('brass'), bevel=0.004)
    elbow = Vector((x - 0.02, y + 0.03, z + 0.32))
    rod((x, y, z + 0.02), elbow, 0.008, M('brass'))
    sphere(0.014, elbow, M('brass'))
    head = Vector((x - 0.15, y - 0.02, z + 0.36))
    rod(elbow, head, 0.007, M('brass'))
    sphere(0.012, head, M('brass'))
    d = (Vector(target) - head).normalized()
    c = head + d * (cone_len / 2 + 0.01)
    sh = cone(0.075, 0.012, cone_len, c, M('brass'), fill='NOTHING')
    sh.rotation_mode = 'QUATERNION'
    sh.rotation_quaternion = Vector((0, 0, -1)).rotation_difference(d)
    sh.modifiers.new('solid', 'SOLIDIFY').thickness = 0.003
    # remove the open end cap so the bulb shows: use a glow disc instead
    sphere(0.024, head + d * (cone_len * 0.75), M('glow'))
    spot('lamp', head + d * 0.05, target, 25, angle=70, blend=0.6, color='#FFC27A', radius=0.03)


def lamp_notebook(x=0.0, y=0.0, z=0.0):
    """Wing II: a brass desk lamp over an open notebook."""
    notebook(x - 0.06, y - 0.03, z, rot=math.radians(-8))
    desk_lamp(x + 0.2, y + 0.1, z, (x - 0.06, y - 0.03, z))


def scale(x=0.0, y=0.0, z=0.0, left='glass', right='paper', span=0.24):
    """Wing III: a balance scale, a glass cube on one pan and a paper stack on the other."""
    cyl(0.1, 0.022, (x, y, z + 0.011), M('brass'), bevel=0.005)
    cyl(0.06, 0.02, (x, y, z + 0.032), M('brass'), bevel=0.004)
    H = 0.46
    cyl(0.011, H, (x, y, z + 0.04 + H / 2), M('brass'), bevel=0)
    bz = z + 0.04 + H
    sphere(0.02, (x, y, bz + 0.02), M('brass'))
    box((2 * span + 0.03, 0.016, 0.016), (x, y, bz), M('brass'), bevel=0.004)
    pz = z + 0.2
    for s, what in ((-1, left), (1, right)):
        px = x + s * span
        sphere(0.012, (px, y, bz), M('brass'))
        cyl(0.095, 0.01, (px, y, pz), M('brass'), bevel=0.003)
        for k in range(3):
            a = k * 2 * PI / 3 + PI / 6
            rod((px, y, bz - 0.01), (px + 0.085 * math.cos(a), y + 0.085 * math.sin(a), pz + 0.004), 0.0022, M('brass'), verts=8)
        if what == 'glass':
            box((0.095, 0.095, 0.095), (px, y, pz + 0.005 + 0.0475), M('glass'), bevel=0.006)
            sphere(0.016, (px, y, pz + 0.0525), M('glow'))
        else:
            for k in range(9):
                c = box((0.12, 0.085, 0.0075), (px, y, pz + 0.009 + k * 0.0078), M('card' if k % 2 else 'paper_lift'), bevel=0.0015)
                c.rotation_euler = (0, 0, math.radians((k * 37 % 11) - 5))

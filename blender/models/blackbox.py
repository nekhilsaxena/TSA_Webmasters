"""The Black Box, the rotunda centerpiece: models/blackbox.glb.

Four nodes dress the code model in js/museum/blackbox.js (which keeps the animation and the glow):
  bb_pedestal  statuary marble plinth: gilt base, framed panels, cornice, oxblood velvet cushion  (slot: root)
  bb_body      black lacquer chest: fielded panels in brass frames, brass bands, corner beads, keepers (slot: root)
  bb_lid       stepped lacquer lid, brass lip, an aperture medallion, three hinge barrels          (slot: the lid group, y = TOP)
  bb_hasp      one brass latch plate with a raised border, badge bezel and catch                   (slot: each latch pivot)
Sizes are three.js units and match the code model (TOP = 2.02, latches at x = -0.48, 0, 0.48).

Run: D:/Blender/blender.exe -b --python blender/models/blackbox.py
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import P, reset, block, cylinder, frame, on_four_sides, join, principled, gold, marble, bake, export  # noqa: E402

TOP = 2.02
LATCH_X = (-0.48, 0.0, 0.48)

reset()
GOLD = gold('bb_gold', '#D4AF52', 0.2)
MARBLE = marble('bb_marble', '#F2EDE3', '#A89F90', scale=2.4, rough=0.16)
LACQUER = principled('bb_lacquer', '#050506', rough=0.2, coat=1.0, coat_rough=0.03)
VELVET = principled('bb_velvet', '#3A1016', rough=0.9, sheen=1.0)

# ---------------------------------------------------------------- pedestal (root origin, floor at y = 0)
ped = [
    block('base1', (2.16, 0.06, 2.16), (0, 0.03, 0), GOLD, 0.012),
    block('base2', (2.09, 0.035, 2.09), (0, 0.0775, 0), GOLD, 0.008),
    block('foot', (2.06, 0.06, 2.06), (0, 0.125, 0), MARBLE, 0.022, 4, 0.7),
    block('shaft', (2.0, 0.645, 2.0), (0, 0.4775, 0), MARBLE, 0.01),
    block('cornice', (2.06, 0.04, 2.06), (0, 0.82, 0), MARBLE, 0.016, 4, 0.75),
    block('band', (2.04, 0.012, 2.04), (0, 0.846, 0), GOLD, 0.003),
    block('cap', (2.1, 0.03, 2.1), (0, 0.867, 0), MARBLE, 0.01, 3),
    block('cushion', (1.66, 0.042, 1.66), (0, 0.903, 0), VELVET, 0.018, 4, 0.6),
]
ped += on_four_sides(lambda k: frame(f'pf{k}', 1.56, 0.5, 0.028, 0.02, (0, 0.4775, 1.004), GOLD, bevel=0.006))
for sx in (-1, 1):
    for sz in (-1, 1):
        ped.append(cylinder(f'bead{sx}{sz}', 0.02, 0.6, (sx * 0.998, 0.4775, sz * 0.998), 'y', GOLD, 16))
pedestal = join('bb_pedestal', ped)

# ---------------------------------------------------------------- body (root origin, from y = 0.925 to TOP)
body = [
    block('core', (1.48, TOP - 0.925, 1.48), (0, (TOP + 0.925) / 2, 0), LACQUER, 0.03, 4),
    block('plinth', (1.52, 0.06, 1.52), (0, 0.955, 0), LACQUER, 0.016, 3, 0.7),
    block('low', (1.505, 0.03, 1.505), (0, 0.995, 0), GOLD, 0.005),
    block('high', (1.505, 0.022, 1.505), (0, TOP - 0.055, 0), GOLD, 0.004),
]
body += on_four_sides(lambda k: [block(f'field{k}', (1.14, 0.7, 0.03), (0, 1.47, 0.745), LACQUER, 0.014, 2, 0.25)]
                      + frame(f'bf{k}', 1.2, 0.76, 0.016, 0.014, (0, 1.47, 0.742), GOLD, bevel=0.004))
for sx in (-1, 1):
    for sz in (-1, 1):
        body.append(cylinder(f'edge{sx}{sz}', 0.026, 0.9, (sx * 0.735, 1.475, sz * 0.735), 'y', GOLD, 16))
        body.append(block(f'shoe{sx}{sz}', (0.1, 0.1, 0.1), (sx * 0.72, 1.035, sz * 0.72), GOLD, 0.012))
for x in LATCH_X:
    body.append(block(f'keeper{x}', (0.12, 0.045, 0.04), (x, TOP - 0.25, 0.765), GOLD, 0.008))
body_node = join('bb_body', body)

# ---------------------------------------------------------------- lid (lid-group origin: y = 0 is TOP)
lid = [
    block('slab', (1.54, 0.16, 1.54), (0, 0.08, 0), LACQUER, 0.04, 4, 0.6),
    block('lip', (1.555, 0.026, 1.555), (0, 0.022, 0), GOLD, 0.005),
    block('tier', (1.28, 0.05, 1.28), (0, 0.18, 0), LACQUER, 0.022, 3, 0.6),
    cylinder('medal', 0.2, 0.016, (0, 0.212, 0), 'y', GOLD, 48, 0.004),
    cylinder('iris', 0.15, 0.012, (0, 0.224, 0), 'y', LACQUER, 48, 0.003),
    cylinder('pupil', 0.06, 0.014, (0, 0.232, 0), 'y', GOLD, 32, 0.004),
]
for x in LATCH_X:
    lid.append(cylinder(f'barrel{x}', 0.032, 0.26, (x, 0.13, 0.79), 'x', GOLD, 20, 0.004))
    for e in (-1, 1):
        lid.append(cylinder(f'knuckle{x}{e}', 0.038, 0.03, (x + e * 0.145, 0.13, 0.79), 'x', GOLD, 20, 0.004))
lid_node = join('bb_lid', lid)

# ---------------------------------------------------------------- hasp (pivot origin: the hinge line)
hasp = [
    block('plate', (0.19, 0.42, 0.028), (0, -0.2, 0.022), GOLD, 0.012, 3),
    cylinder('bezel', 0.086, 0.022, (0, -0.19, 0.044), 'z', GOLD, 40, 0.005),
    block('catch', (0.08, 0.035, 0.045), (0, -0.39, 0.045), GOLD, 0.009),
]
hasp += frame('hb', 0.15, 0.38, 0.01, 0.008, (0, -0.2, 0.038), GOLD, bevel=0.003)
hasp_node = join('bb_hasp', hasp)
# Bake with every part where it sits on the closed box, so each one gets the others' shade
lid_node.location = P(0, TOP, 0)
hasp_node.location = P(0, TOP + 0.13, 0.79)
for o in (pedestal, body_node, lid_node, hasp_node):
    bake(o)
lid_node.location = hasp_node.location = (0, 0, 0)
export('blackbox', [pedestal, body_node, lid_node, hasp_node])

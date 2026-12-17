"""Dig comics models: models/dig-crew.glb and models/dig-<set>.glb. Node contracts in dig_crew.py and dig_sets.py.

Run: blender -b --python blender/models/dig.py -- crew trench cave fossils camp drill assay
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dig_crew  # noqa: E402
import dig_sets  # noqa: E402
import dig_set_cave  # noqa: E402
import dig_set_fossils  # noqa: E402
import dig_set_camp  # noqa: E402
import dig_set_drill  # noqa: E402
import dig_set_assay  # noqa: E402

BUILD = {'crew': dig_crew.crew, 'trench': dig_sets.trench, 'cave': dig_set_cave.cave, 'fossils': dig_set_fossils.fossils, 'camp': dig_set_camp.camp, 'drill': dig_set_drill.drill, 'assay': dig_set_assay.assay}
for name in sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['crew']:
    BUILD[name]()

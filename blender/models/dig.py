"""Dig comics models: models/dig-crew.glb and, later, models/dig-<set>.glb. Node contract in dig_crew.py.

Run: blender -b --python blender/models/dig.py -- crew
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dig_crew  # noqa: E402

BUILD = {'crew': dig_crew.crew}
for name in sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['crew']:
    BUILD[name]()

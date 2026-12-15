"""Build offline.json: every file the service worker (sw.js) saves for use without Wi-Fi.

Run from the repo root after adding or removing site files:  python tools/offline.py
Lists the pages, css/, js/, data/ and img/, plus the exact three.js files the 3D museum imports
from the CDN and the Google Fonts stylesheet, so the museum also works offline after one visit.
"""
import json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
THREE = 'https://cdn.jsdelivr.net/npm/three@0.170.0/'
FONTS = re.compile(r'href="(https://fonts\.googleapis\.com/css2[^"]+)"')

files = sorted(p.name for p in ROOT.glob('*.html')) + ['manifest.webmanifest']
for folder in ('css', 'js', 'data', 'img'):
    files += sorted(p.relative_to(ROOT).as_posix() for p in (ROOT / folder).rglob('*') if p.is_file())

addons = set()
for p in (ROOT / 'js').rglob('*.js'):
    addons |= set(re.findall(r"(?:from |import\()'three/addons/([^']+)'", p.read_text(encoding='utf-8')))
remote = [THREE + 'build/three.module.min.js'] + [THREE + 'examples/jsm/' + a for a in sorted(addons)]
remote += sorted(set(FONTS.findall((ROOT / 'index.html').read_text(encoding='utf-8'))))

(ROOT / 'offline.json').write_text(json.dumps({'files': files, 'remote': remote}, indent=1) + '\n', encoding='utf-8')
print(f'offline.json: {len(files)} files, {len(remote)} remote')

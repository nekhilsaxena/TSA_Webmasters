"""Rebuild data/worklog.json from git history: one entry per day with the work done.
Run from the repo root before submitting:  python tools/worklog.py
"""
import json, subprocess, collections

out = subprocess.run(['git', 'log', '--no-merges', '--date=short', '--format=%ad\t%s'],
                     capture_output=True, text=True, encoding='utf-8', check=True).stdout
days = collections.OrderedDict()
for line in reversed(out.strip().splitlines()):
    date, subject = line.split('\t', 1)
    days.setdefault(date, []).append(subject.strip())

log = [{'date': d, 'commits': len(s), 'work': list(dict.fromkeys(s))} for d, s in days.items()]
with open('data/worklog.json', 'w', encoding='utf-8', newline='\n') as f:
    json.dump(log, f, ensure_ascii=False, indent=2)
    f.write('\n')
print(f'{len(log)} days, {sum(e["commits"] for e in log)} commits')

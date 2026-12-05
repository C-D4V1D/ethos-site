#!/usr/bin/env python3
"""Keeps dated register snapshots for the "View as of" menu.

For every UTC day before today that has register.json commits, writes
history/register-YYYY-MM-DD.json from the LAST commit of that day (real git history,
nothing invented). Existing snapshot files are never rewritten or deleted (that also
keeps the one-off backfill of 3-4 Dec 2026, made from the mi-platform-data export history).
Then rebuilds history/index.json (newest first) from the files present.
Run by .github/workflows/register-history.yml; vm2's push script is unchanged.
"""
import json, os, subprocess, datetime

ROOT = subprocess.check_output(['git', 'rev-parse', '--show-toplevel'], text=True).strip()
os.chdir(ROOT)
H = 'history'
os.makedirs(H, exist_ok=True)
today = datetime.datetime.now(datetime.timezone.utc).date().isoformat()

log = subprocess.check_output(['git', 'log', '--format=%H %cI', '--', 'register.json'], text=True).split('\n')
last_per_day = {}
for line in log:                       # newest first, so the first hit per day is that day's last commit
    if not line.strip():
        continue
    sha, iso = line.split(' ', 1)
    day = datetime.datetime.fromisoformat(iso.replace('Z', '+00:00')).astimezone(datetime.timezone.utc).date().isoformat()
    last_per_day.setdefault(day, sha)

made = []
for day, sha in sorted(last_per_day.items()):
    if day >= today:
        continue                       # today is still changing: the live register.json is "Latest"
    out = f'{H}/register-{day}.json'
    if os.path.exists(out):
        continue
    raw = subprocess.check_output(['git', 'show', f'{sha}:register.json'])
    json.loads(raw)                    # must be valid
    with open(out, 'wb') as f:
        f.write(raw)
    made.append(day)

snaps = []
for name in sorted(os.listdir(H), reverse=True):
    if not (name.startswith('register-') and name.endswith('.json')):
        continue
    day = name[len('register-'):-len('.json')]
    try:
        d = json.load(open(f'{H}/{name}', encoding='utf-8'))
    except Exception:
        continue
    m = d.get('meta', {})
    c = m.get('counts', {})
    snaps.append({'date': day, 'asof': m.get('asof', ''), 'file': f'/{H}/{name}',
                  'from': m.get('_snapshot_from', 'ethos-site register.json, last update of the day'),
                  'counts': {k: c[k] for k in ('Projects', 'Investments', 'Figures', 'Sources') if k in c}})

idx = {'note': 'Daily register snapshots: the last register update of each UTC day. Latest = /register.json.',
       'snapshots': snaps}
old = None
if os.path.exists(f'{H}/index.json'):
    old = json.load(open(f'{H}/index.json', encoding='utf-8'))
if old != idx:
    json.dump(idx, open(f'{H}/index.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('new snapshots:', made or 'none', '| total:', len(snaps))

#!/usr/bin/env python3
"""files.json: every file of the game with its fingerprint, size and download size (the site sends some kinds zipped), for players' saved copies (sw.js).
Run it after the last commit and before every publish:  python3 tools/offline_list.py --commit
--check only says whether the list fits the last commit."""
import hashlib, json, os, re, subprocess, sys, zlib

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
git = lambda *a: subprocess.run(['git', *a], capture_output=True, text=True, check=True).stdout
# in the repo but not used by the game: not worth a place on players' devices
UNUSED = re.compile(r'^assets/(sky/afternoon|drivers/(crew|race_car_driver)\.glb|crew/crew_v[34]\.|ui/cars_top/)')
ZIPPED = ('.glb', '.bin', '.hdr', '.js', '.json', '.html')
files = {}
for row in git('ls-tree', '-r', '-l', '-z', 'HEAD').split('\0'):
    if not row: continue
    info, path = row.split('\t'); _, kind, sha, size = info.split()
    if kind == 'blob' and (path in ('index.html', 'manifest.webmanifest', 'news.json') or path.startswith(('src/', 'lib/', 'assets/'))) and '/.' not in path and not UNUSED.match(path):
        blob = subprocess.run(['git', 'cat-file', 'blob', sha], capture_output=True, check=True).stdout if path.endswith(ZIPPED) else None
        files[path] = [sha[:12], int(size)] + ([len(zlib.compress(blob, 6))] if blob else [])
v = hashlib.sha1(json.dumps(files, sort_keys=True).encode()).hexdigest()[:10]
text = json.dumps({'v': v, 'f': files}, separators=(',', ':'))
try: same = git('show', 'HEAD:files.json') == text
except subprocess.CalledProcessError: same = False
if '--check' in sys.argv:
    print('files.json fits the last commit' if same else 'files.json is OLD: run python3 tools/offline_list.py --commit'); sys.exit(not same)
open('files.json', 'w').write(text)
print(f'{len(files)} files, {sum(f[1] for f in files.values()) / 1e6:.0f} MB, {sum(f[-1] for f in files.values()) / 1e6:.0f} MB to download, version {v}' + (', unchanged' if same else ''))
if '--commit' in sys.argv and not same:
    git('add', 'files.json'); git('commit', '-q', '-m', 'File list for players\' saved copies', '--', 'files.json'); print('committed')

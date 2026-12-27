#!/usr/bin/env python3
"""files.json: every file of the game with its fingerprint and size, for players' saved copies (sw.js).
Run it after the last commit and before every publish:  python3 tools/offline_list.py --commit
--check only says whether the list fits the last commit."""
import hashlib, json, os, subprocess, sys

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
git = lambda *a: subprocess.run(['git', *a], capture_output=True, text=True, check=True).stdout
files = {}
for row in git('ls-tree', '-r', '-l', '-z', 'HEAD').split('\0'):
    if not row: continue
    info, path = row.split('\t'); _, kind, sha, size = info.split()
    if kind == 'blob' and (path in ('index.html', 'manifest.webmanifest') or path.startswith(('src/', 'lib/', 'assets/'))) and '/.' not in path:
        files[path] = [sha[:12], int(size)]
v = hashlib.sha1(json.dumps(files, sort_keys=True).encode()).hexdigest()[:10]
text = json.dumps({'v': v, 'f': files}, separators=(',', ':'))
try: same = git('show', 'HEAD:files.json') == text
except subprocess.CalledProcessError: same = False
if '--check' in sys.argv:
    print('files.json fits the last commit' if same else 'files.json is OLD: run python3 tools/offline_list.py --commit'); sys.exit(not same)
open('files.json', 'w').write(text)
print(f'{len(files)} files, {sum(s for _, s in files.values()) / 1e6:.0f} MB, version {v}' + (', unchanged' if same else ''))
if '--commit' in sys.argv and not same:
    git('add', 'files.json'); git('commit', '-q', '-m', 'File list for players\' saved copies', '--', 'files.json'); print('committed')

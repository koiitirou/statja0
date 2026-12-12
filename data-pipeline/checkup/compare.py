"""out（または --out で指定した場所）と live（公開中のコピー）を比べ、違いの種類ごとに数える。"""
import json
import os
import sys
from collections import Counter

DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
BASE = os.path.join(DATA, 'checkup')


def walk(a, b, path, diffs):
    if isinstance(a, dict) and isinstance(b, dict):
        for k in set(a) | set(b):
            if k not in a or k not in b:
                diffs.append((path + '/' + str(k), '片方に無い', a.get(k), b.get(k)))
            else:
                walk(a[k], b[k], path + '/' + str(k), diffs)
    elif isinstance(a, list) and isinstance(b, list):
        if len(a) != len(b):
            diffs.append((path, '長さ', len(a), len(b)))
        for i, (x, y) in enumerate(zip(a, b)):
            walk(x, y, f'{path}[{i}]', diffs)
    elif a != b:
        diffs.append((path, '値', a, b))


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    a = sys.argv[1:]
    out = a[a.index('--out') + 1] if '--out' in a else os.path.join(BASE, 'out')
    live = os.path.join(BASE, 'live')
    for d in ('ph2', 'kub'):
        for f in sorted(os.listdir(os.path.join(live, d))):
            if not os.path.exists(os.path.join(out, d, f)):
                continue
            diffs = []
            walk(json.load(open(os.path.join(out, d, f), encoding='utf-8')),
                 json.load(open(os.path.join(live, d, f), encoding='utf-8')), '', diffs)
            kinds = Counter(k for _, k, _, _ in diffs)
            print(d, f, dict(kinds), [x for x in diffs[:3]])

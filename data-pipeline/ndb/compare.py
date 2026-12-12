"""作った JSON（out/）と、今サイトに出ている JSON（live/）を比べる。

    python compare.py <outフォルダ> [件数の上限]
フォルダごとに「片方にしか無いファイル」「中身が違うファイル」の数と、違いの例を出す。
数は 1e-6 までの差を同じとみなす。
"""
import json
import os
import sys

DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
LIVE = os.path.join(DATA, 'ndb', 'live')


def diff(a, b, path, out, limit=3):
    if len(out) >= limit:
        return
    if isinstance(a, dict) and isinstance(b, dict):
        for k in list(a.keys() | b.keys()):
            if k not in a or k not in b:
                out.append(f'{path}.{k}: 片方に無い')
            else:
                diff(a[k], b[k], f'{path}.{k}', out, limit)
    elif isinstance(a, list) and isinstance(b, list):
        if len(a) != len(b):
            out.append(f'{path}: 長さ {len(a)} / {len(b)}')
            return
        for i, (x, y) in enumerate(zip(a, b)):
            diff(x, y, f'{path}[{i}]', out, limit)
    elif isinstance(a, (int, float)) and isinstance(b, (int, float)) and not isinstance(a, bool):
        if abs(a - b) > 1e-6 * max(1, abs(a), abs(b)):
            out.append(f'{path}: {a!r} / {b!r}')
    elif a != b:
        out.append(f'{path}: {a!r} / {b!r}')


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    out_dir = sys.argv[1]
    cap = int(sys.argv[2]) if len(sys.argv) > 2 else 10**9
    for sub in ('path_ndb', 'shohou', 'prescription'):
        mine = set(os.listdir(os.path.join(out_dir, sub)))
        live = {f for f in os.listdir(os.path.join(LIVE, sub)) if f.startswith('sum_')}
        both = sorted(mine & live)[:cap]
        bad, shown = 0, 0
        kinds = {}
        for f in both:
            with open(os.path.join(out_dir, sub, f), encoding='utf-8') as fh:
                a = json.load(fh)
            with open(os.path.join(LIVE, sub, f), encoding='utf-8') as fh:
                b = json.load(fh)
            d = []
            diff(a, b, '', d)
            if d:
                bad += 1
                import re
                key = re.sub(r'\[\d+\]', '[]', d[0].split(':')[0])
                key = re.sub(r'tab\.\d+', 'tab.Y', key)
                kinds[key] = kinds.get(key, 0) + 1
                if shown < 6:
                    shown += 1
                    print('   ', f, d[:3])
        print(f'{sub}: こちらだけ {len(mine - live)}、サイトだけ {len(live - mine)}、比べた {len(both)}、違い {bad}')
        for k, v in sorted(kinds.items(), key=lambda x: -x[1])[:12]:
            print('      ', v, k)
        if mine - live:
            print('    こちらだけの例', sorted(mine - live)[:4])
        if live - mine:
            print('    サイトだけの例', sorted(live - mine)[:4])

"""out/ と live/（公開中のコピー）を比べ、違いを数える。

    python compare.py --fetch     # 公開中データを live/ に取得（時間がかかる）
    python compare.py [out] [-v N]
"""
import glob
import json
import os
import re
import subprocess
import sys
from collections import Counter

DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
BASE = os.path.join(DATA, 'medical')
FOLDERS = ['medical', 'medical_ts', 'medical_month', 'medical_pr2', 'medical_pt', 'medical_cat', 'medical_sub', 'medical_tree']


def diff(a, b, path, out):
    if type(a) != type(b) and not (isinstance(a, (int, float)) and isinstance(b, (int, float))):
        out.append((path, a, b))
    elif isinstance(a, dict):
        for k in sorted(set(a) | set(b)):
            if k not in a or k not in b:
                out.append((f'{path}/{k}', a.get(k, '<無>'), b.get(k, '<無>')))
            else:
                diff(a[k], b[k], f'{path}/{k}', out)
    elif isinstance(a, list):
        if len(a) != len(b):
            out.append((path + '/#len', len(a), len(b)))
        for i, (x, y) in enumerate(zip(a, b)):
            diff(x, y, f'{path}/{i}', out)
    elif a != b:
        out.append((path, a, b))


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    args = sys.argv[1:]
    if '--fetch' in args:
        for f in FOLDERS:
            os.makedirs(os.path.join(BASE, 'live', f), exist_ok=True)
            subprocess.run(f'gsutil -m -q cp "gs://statapi1/{f}/*.json" "{os.path.join(BASE, "live", f)}/"', shell=True)
            print(f, len(os.listdir(os.path.join(BASE, 'live', f))), flush=True)
        sys.exit()
    v = int(args[args.index('-v') + 1]) if '-v' in args else 6
    out = next((a for a in args if not a.startswith('-') and not a.isdigit()), 'out')
    for f in FOLDERS:
        new = {os.path.basename(p) for p in glob.glob(os.path.join(BASE, out, f, '*.json'))}
        old = {os.path.basename(p) for p in glob.glob(os.path.join(BASE, 'live', f, '*.json'))}
        same, pat, ex = 0, Counter(), {}
        for n in sorted(new & old):
            a = json.load(open(os.path.join(BASE, 'live', f, n), encoding='utf-8'))
            b = json.load(open(os.path.join(BASE, out, f, n), encoding='utf-8'))
            if a == b:
                same += 1
                continue
            ds = []
            diff(a, b, '', ds)
            for p, x, y in ds:
                k = re.sub(r'/\d+', '/*', p)
                pat[k] += 1
                ex.setdefault(k, f'{n} {p}: live={json.dumps(x, ensure_ascii=False)[:60]} / out={json.dumps(y, ensure_ascii=False)[:60]}')
        print(f'[{f}] 同じ {same} / 両方にある {len(new & old)}（live だけ {len(old - new)}、out だけ {len(new - old)}）')
        for k, c in pat.most_common(v):
            print(f'    {c:>7} 件  {k}   例 {ex[k]}')

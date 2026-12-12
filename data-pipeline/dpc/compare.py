"""作ったデータ（out）を、公開中のデータ（live）と突き合わせる。

    python compare.py --fetch          # 公開中データを live/ に取得（gsutil が必要。初回と、公開後の控え直しに）
    python compare.py                  # out_compat（R の再現）と live を比べる
    python compare.py out              # out（不具合を直した版）と live を比べる
    python compare.py out -v 20        # 違いの例を多めに表示
JSON として読み込んで比べる（数値の 1 と 1.0、キーの順番の違いは無視）。
"""
import glob
import json
import os
import subprocess
import sys
from collections import Counter

DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
BASE = os.path.join(DATA, 'dpc')
REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
BUCKET = 'gs://statapi1'
LINKS = ['dpc_ssg_list2.json', 'dpc_alternative_path.json', 'hospital_ssg_list.json', 'bed_path.json', 'path1.json']


def fetch():
    import shutil
    for d in ('retable', 'hospital3', 'rank'):
        os.makedirs(os.path.join(BASE, 'live', d), exist_ok=True)
        subprocess.run(f'gsutil -m -q cp "{BUCKET}/{d}/*.json" "{os.path.join(BASE, "live", d)}/"', shell=True, check=False)
    os.makedirs(os.path.join(BASE, 'live', 'link'), exist_ok=True)
    for n in LINKS:
        shutil.copy(os.path.join(REPO, 'public', 'comp', 'data', 'link', n), os.path.join(BASE, 'live', 'link', n))


def diff(a, b, path, out, limit=200000):
    """違う場所（パス）を out に集める"""
    if len(out) >= limit:
        return
    if isinstance(a, dict) and isinstance(b, dict):
        for k in a.keys() | b.keys():
            if k not in a:
                out.append((path + '/' + k, '<なし>', b[k]))
            elif k not in b:
                out.append((path + '/' + k, a[k], '<なし>'))
            else:
                diff(a[k], b[k], path + '/' + k, out, limit)
    elif isinstance(a, list) and isinstance(b, list):
        if len(a) != len(b):
            out.append((path + '#len', len(a), len(b)))
        for i, (x, y) in enumerate(zip(a, b)):
            diff(x, y, f'{path}/{i}', out, limit)
    elif a != b:
        out.append((path, a, b))


def norm_path(p):
    import re
    return re.sub(r'/\d+(?=/|$)', '/*', p)


def load(p):
    with open(p, encoding='utf-8') as f:
        return json.load(f)


def compare(out_name, verbose=6):
    for d in ('retable', 'hospital3', 'rank', 'link'):
        mine = {os.path.basename(p): p for p in glob.glob(os.path.join(BASE, out_name, d, '*.json'))}
        live = {os.path.basename(p): p for p in glob.glob(os.path.join(BASE, 'live', d, '*.json'))}
        both = sorted(mine.keys() & live.keys())
        same, kinds, examples = 0, Counter(), {}
        for n in both:
            a, b = load(live[n]), load(mine[n])
            if a == b:
                same += 1
                continue
            ds = []
            diff(a, b, '', ds, 2000)
            for p, x, y in ds:
                k = norm_path(p)
                kinds[k] += 1
                examples.setdefault(k, []).append((n, p, x, y))
        print(f'[{d}] 同じ {same} / 両方にある {len(both)}（live だけ {len(live.keys() - mine.keys())}、out だけ {len(mine.keys() - live.keys())}）')
        for k, c in kinds.most_common(verbose):
            n, p, x, y = examples[k][0]
            print(f'   {c:>7} 件  {k}   例 {n} {p}: live={json.dumps(x, ensure_ascii=False)[:70]} / out={json.dumps(y, ensure_ascii=False)[:70]}')
        only = sorted(mine.keys() - live.keys())
        if only:
            print('   out だけ:', only[:8])


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    a = sys.argv[1:]
    if '--fetch' in a:
        fetch()
    else:
        v = int(a[a.index('-v') + 1]) if '-v' in a else 6
        names = [x for x in a if not x.startswith('-') and not x.isdigit()]
        compare(names[0] if names else 'out_compat', v)

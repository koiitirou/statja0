"""作った野菜・果物の JSON を、公開中の JSON（<データ置き場>/prefecture/live/）と比べる。

    python build.py --asof-live && python compare.py out_check   # 計算が同じか（公開中の最新年まで）
    python compare.py                                              # 最新まで作ったものとの違い
"""
import glob
import json
import os
import sys
from collections import Counter

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
BASE = os.path.join(DATA, 'vegetable')
LIVE = os.path.join(DATA, 'prefecture', 'live')


def diff(a, b, path=''):
    """違う所の (キーのパス, 公開中, 作ったもの) を並べる。年・都道府県の番号は * にまとめる。"""
    if type(a) is not type(b):
        return [(path, a, b)]
    if isinstance(a, dict):
        out = []
        for k in sorted(set(a) | set(b)):
            if k not in a or k not in b:
                out.append((path + '/' + ('*' if k.isdigit() else k), a.get(k, '（無し）'), b.get(k, '（無し）')))
            else:
                out += diff(a[k], b[k], path + '/' + ('*' if k.isdigit() else k))
        return out
    if isinstance(a, list):
        if len(a) != len(b):
            return [(path + '（数）', len(a), len(b))]
        out = []
        for x, y in zip(a, b):
            out += diff(x, y, path + '[]')
        return out
    return [] if a == b else [(path, a, b)]


def compare(out, folder, files, verbose):
    same, kinds, examples, missing = 0, Counter(), {}, 0
    for f in files:
        lp, np = os.path.join(LIVE, folder, f), os.path.join(BASE, out, folder, f)
        if not os.path.exists(np):
            missing += 1
            continue
        a, b = json.load(open(lp, encoding='utf-8')), json.load(open(np, encoding='utf-8'))
        ds = diff(a, b)
        if not ds:
            same += 1
        for p in {d[0] for d in ds}:
            kinds[p] += 1
        for d in ds:
            examples.setdefault(d[0], (f, str(d[1])[:60], str(d[2])[:60]))
    print(f'{folder}: 同じ {same} / {len(files)}（作っていないもの {missing}）')
    for p, n in kinds.most_common(verbose):
        print(f'   {n:4d} ファイル  {p}  例 {examples[p]}')


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    args = sys.argv[1:]
    v = int(args[args.index('-v') + 1]) if '-v' in args else 12
    out = next((a for a in args if not a.startswith('-') and not a.isdigit()), 'out')
    items = sorted(os.path.basename(p) for p in glob.glob(os.path.join(LIVE, 'yasaijson', '*.json')))
    compare(out, 'yasaijson', items, v)
    compare(out, 'pr2cur', ['fruit.json', 'vegetable.json'], v)
    compare(out, 'pr2info', sorted(os.path.basename(p) for p in glob.glob(os.path.join(LIVE, 'pr2info', '*_fruit.json'))
                                   + glob.glob(os.path.join(LIVE, 'pr2info', '*_vegetable.json'))), v)

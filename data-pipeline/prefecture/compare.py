"""out/ と live/（公開中のコピー）を比べ、違いを種類ごとに数える。

    python compare.py --fetch         # 公開中データを live/ に取得（時間がかかる）
    python compare.py [out_check] [-v N]
違いの分け方（項目ごと。元の値＝線グラフ用の県別の値で見分ける）:
    同じ           … 全部同じ（def.tml を配列に直した所だけは違いに数えない）
    年が増えた     … 公開中にある年の値は同じで、新しい年が加わった
    値が改定された … 公開中にある年の値が e-Stat 側で変わった（年が減った場合も含む）
    名前・単位が e-Stat 側で変わった … 元の値も年も同じで、項目名か単位だけが違う
    計算違い       … 元の値も年も同じなのに、ほかの所が違う（これは 0 でなければならない）
計算が合っているかは、公開中の最新年までで止めて作ったもの（build.py --asof-live → out_check/）で確かめる。
"""
import glob
import json
import os
import re
import subprocess
import sys
from collections import Counter

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..'))
DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
BASE = os.path.join(DATA, 'prefecture')
FOLDERS = ['pr2json2', 'pr2cur', 'pr2info']
SKIP = ('fruit.json', 'vegetable.json')  # 野菜・果物（作物統計）は対象外
PATH_JSON = ('pr2_path.json', os.path.join(REPO, 'components', 'pr2_path', 'pr2_path.json'))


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


def load(p):
    return json.load(open(p, encoding='utf-8'))


def fix_tml(d):
    """公開中の def.tml が文字（年が1つだけ）のとき配列にそろえる。直したら True。"""
    if isinstance(d, dict) and isinstance(d.get('def'), dict) and isinstance(d['def'].get('tml'), str):
        d['def']['tml'] = [d['def']['tml']]
        return True
    return False


def raw_values(d):
    """{年: {県: 値}}（平均は計算で作るので除く）"""
    return {str(r['y']): {k: v for k, v in r.items() if k not in ('y', '平均')} for r in d['lin']['data']}


NAME_PATHS = re.compile(r'^/def/(tl\d|ut\d)$|^/tab/[^/]+/columns/\d+/Header$')


def classify(live, new, ds):
    """ds は _int と _ssg の違いの一覧 [(場所, live, out)]。"""
    a, b = raw_values(live), raw_values(new)
    if a == b:
        if ds and all(NAME_PATHS.match(p) for p, _, _ in ds):
            return '名前・単位が e-Stat 側で変わった'
        return '計算違い'
    if set(a) < set(b) and all(a[y] == b[y] for y in a):
        return '年が増えた'
    return '値が改定された'


def report(title, counts, pat, ex, v):
    print(title)
    for k, c in counts.items():
        print(f'  {k}: {c}')
    for kind in pat:
        print(f'  -- {kind} の違いの場所（多い順）')
        for k, c in pat[kind].most_common(v):
            print(f'    {c:>8} 件  {k}   例 {ex[kind, k]}')


def add(pat, ex, kind, name, ds):
    for p, x, y in ds:
        k = re.sub(r'/(\d+|s\d\d)(?=/|$)', '/*', p)
        pat.setdefault(kind, Counter())[k] += 1
        ex.setdefault((kind, k), f'{name} {p}: live={json.dumps(x, ensure_ascii=False)[:50]} / out={json.dumps(y, ensure_ascii=False)[:50]}')


def compare_items(out, v, folder='pr2json2', suffix=('_int.json', '_ssg.json')):
    new = {os.path.basename(p) for p in glob.glob(os.path.join(BASE, out, folder, '*.json'))}
    old = {os.path.basename(p) for p in glob.glob(os.path.join(BASE, 'live', folder, '*.json'))}
    counts, pat, ex = Counter(), {}, {}
    tml_fixed = 0
    codes = sorted({n.rsplit('_', 1)[0] for n in new & old})
    for code in codes:
        fi, fs = code + suffix[0], code + suffix[1]
        if fi not in new or fi not in old:
            continue
        li, ni = load(os.path.join(BASE, 'live', folder, fi)), load(os.path.join(BASE, out, folder, fi))
        tml_fixed += fix_tml(li)
        pairs = [(fi, li, ni)]
        if fs in new and fs in old:
            ls, ns = load(os.path.join(BASE, 'live', folder, fs)), load(os.path.join(BASE, out, folder, fs))
            fix_tml(ls)
            pairs.append((fs, ls, ns))
        if all(a == b for _, a, b in pairs):
            counts['同じ'] += 1
            continue
        dss = []
        for n, a, b in pairs:
            ds = []
            diff(a, b, '', ds)
            dss.append((n, ds))
        kind = classify(li, ni, [x for _, ds in dss for x in ds])
        counts[kind] += 1
        for n, ds in dss:
            add(pat, ex, kind, n, ds)
    report(f'[{folder}] 項目ごと（_int と _ssg の組）: 両方にある {len(codes)}'
           f'（live だけのファイル {len(old - new)}、out だけのファイル {len(new - old)}）', counts, pat, ex, v)
    print(f'  def.tml を配列に直した項目（違いに数えない）: {tml_fixed}')


def compare_plain(out, folder, v, skip=()):
    new = {os.path.basename(p) for p in glob.glob(os.path.join(BASE, out, folder, '*.json'))}
    old = {os.path.basename(p) for p in glob.glob(os.path.join(BASE, 'live', folder, '*.json')) if not p.endswith(skip)}
    same, pat, ex = 0, {}, {}
    for n in sorted(new & old):
        a, b = load(os.path.join(BASE, 'live', folder, n)), load(os.path.join(BASE, out, folder, n))
        if a == b:
            same += 1
            continue
        ds = []
        diff(a, b, '', ds)
        add(pat, ex, '違い', n, ds)
    print(f'[{folder}] 同じ {same} / 両方にある {len(new & old)}（live だけ {len(old - new)}、out だけ {len(new - old)}）')
    for k, c in pat.get('違い', Counter()).most_common(v):
        print(f'    {c:>8} 件  {k}   例 {ex["違い", k]}')


def compare_path(out, v, base=None, path_json=None):
    name, repo = path_json or PATH_JSON
    p = os.path.join(base or BASE, out, name)
    if not os.path.exists(p):
        return
    a, b = load(repo), load(p)
    ds = []
    diff(a, b, '', ds)
    print(f'[{name}] リポジトリのものと' + ('同じ' if not ds else f'違う（{len(ds)} か所）'))
    for path, x, y in ds[:v]:
        print(f'    {path}: repo={json.dumps(x, ensure_ascii=False)[:60]} / out={json.dumps(y, ensure_ascii=False)[:60]}')


def fetch(base, folders):
    for f in folders:
        os.makedirs(os.path.join(base, 'live', f), exist_ok=True)
        subprocess.run(f'gsutil -m -q cp "gs://statapi1/{f}/*.json" "{os.path.join(base, "live", f)}/"', shell=True)
        print(f, len(os.listdir(os.path.join(base, 'live', f))), flush=True)


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    args = sys.argv[1:]
    if '--fetch' in args:
        fetch(BASE, FOLDERS + ['yasaijson'])
        sys.exit()
    v = int(args[args.index('-v') + 1]) if '-v' in args else 6
    out = next((a for a in args if not a.startswith('-') and not a.isdigit()), 'out')
    compare_items(out, v)
    compare_plain(out, 'pr2cur', v, SKIP)
    compare_plain(out, 'pr2info', v, tuple('_' + s for s in SKIP))
    compare_path(out, v)

"""out/ と live/（公開中のコピー）を比べ、違いを種類ごとに数える（分け方は prefecture/compare.py と同じ）。

    python compare.py --fetch         # 公開中データを live/ に取得（1.5GB ほど。時間がかかる）
    python compare.py [out_check] [-v N]
    python compare.py [out] --values  # 同じ年・同じ市区町村の値がどれだけ同じかだけを数える
計算が合っているかは、公開中と同じ年までで止めて作ったもの（build.py --asof-live → out_check/）で確かめる。
"""
import importlib.util
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('pref_compare', os.path.join(HERE, '..', 'prefecture', 'compare.py'))
pc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pc)

BASE = os.path.join(pc.DATA, 'city')
FOLDERS = ['citjson2', 'citcur', 'citinf2', 'citinfo']
PATH_JSON = ('cit_path.json', os.path.join(pc.REPO, 'components', 'cit_path', 'cit_path.json'))


def raw_values(d):
    """{年: {市区町村コード: 値}}"""
    return {y: {r['s'][0]: r['v'][0] for r in t['data']} for y, t in d['tab'].items()}


def values(out):
    """e-Stat の今の値と公開中の値を、同じ年・同じ市区町村どうしで比べる（区の再編などでどれだけ変わったかを見る）。"""
    import glob
    import json
    items = same_years = cells = equal = only_live = only_out = 0
    changed = {}
    for p in sorted(glob.glob(os.path.join(BASE, out, 'citjson2', '*_int.json'))):
        lp = os.path.join(BASE, 'live', 'citjson2', os.path.basename(p))
        if not os.path.exists(lp):
            continue
        a, b = raw_values(pc.load(lp)), raw_values(pc.load(p))
        items += 1
        same_years += list(a) == list(b)
        for y in set(a) & set(b):
            for c in set(a[y]) | set(b[y]):
                if c not in b[y]:
                    only_live += 1
                elif c not in a[y]:
                    only_out += 1
                else:
                    cells += 1
                    x, z = a[y][c], b[y][c]
                    if x == z or str(x) == str(z):
                        equal += 1
                    else:
                        changed[c[:2]] = changed.get(c[:2], 0) + 1
    print(f'[値の比較] 項目 {items}、年の並びが同じ項目 {same_years}')
    print(f'  同じ年・同じ市区町村の値 {cells} のうち同じ {equal}（{equal / max(cells, 1) * 100:.2f}%）')
    print(f'  公開中にだけある市区町村×年 {only_live}、今のデータにだけある {only_out}')
    top = sorted(changed.items(), key=lambda kv: -kv[1])[:8]
    print('  値が違う所の多い都道府県コード:', '、'.join(f'{k} {v}' for k, v in top))


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    args = sys.argv[1:]
    if '--fetch' in args:
        pc.fetch(BASE, FOLDERS)
        sys.exit()
    pc.BASE, pc.raw_values = BASE, raw_values
    v = int(args[args.index('-v') + 1]) if '-v' in args else 6
    out = next((a for a in args if not a.startswith('-') and not a.isdigit()), 'out')
    if '--values' in args:
        values(out)
        sys.exit()
    pc.compare_items(out, v, folder='citjson2')
    for f in ('citcur', 'citinf2', 'citinfo'):
        pc.compare_plain(out, f, v)
    pc.compare_path(out, v, base=BASE, path_json=PATH_JSON)

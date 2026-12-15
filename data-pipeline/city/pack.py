"""公開用の軽い形に詰め直す（build.py の出力 out/ → pub/）。計算はしない。値は1つも変えない。

    python pack.py            # out/ から pub/ を作り、元に戻せることを全ファイルで確かめる
作るもの（<STATJA_DATA_DIR>/city/pub/）:
    citjson2/<項目コード>_int.json   全部の年。市区町村ごとの列に並べ替えた形（下の「詰めた形」）
    citjson2/<項目コード>_ssg.json   最新年だけ。どのページも読まない shi（全市区町村の名簿）を外したもの
    citcur/<分野>.json               どのページも読まない ref（同じ名簿）を外したもの
citinf2 は out/ のままアップロードする。citinfo はどのページも読まないのでアップロードしない。

詰めた形（_int.json）:
    {"def":…, "val":…, "ref":…, "fmt":2,
     "codes":[市区町村コード…], "nm":[市区町村名…], "cols":[表の列の定義],
     "tab":{"<年>":{"r":[順位…], "v":[値…], "p":[棒の長さ…], "d":[前年比…]}}}
    r・v・p・d は codes と同じ並び。その年の表に無い市区町村は r が null。
    表の行の並びは「順位の小さい順、同じ順位はコードの順」で元に戻る（components/data/function/city_retable.js の unpack）。
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build as cb  # noqa: E402

BASE = cb.BASE
dump = cb.dump


def pack_int(d):
    names = {}
    for t in d['tab'].values():
        for x in t['data']:
            names[x['s'][0]] = x['s'][1]
    codes = sorted(names)
    idx = {c: i for i, c in enumerate(codes)}
    cols = next(iter(d['tab'].values()))['columns']
    tab = {}
    for y, t in d['tab'].items():
        r, v, p, dd = ([None] * len(codes) for _ in range(4))
        for x in t['data']:
            i = idx[x['s'][0]]
            r[i], v[i], p[i], dd[i] = x['r'], x['v'][0], x['v'][1], x['d']
        tab[y] = {'r': r, 'v': v, 'p': p, 'd': dd}
    return {'def': d['def'], 'val': d['val'], 'ref': d['ref'], 'fmt': 2,
            'codes': codes, 'nm': [names[c] for c in codes], 'cols': cols, 'tab': tab}


def unpack_int(c):
    """city_retable.js の unpack と同じ。確認用。"""
    tab = {}
    for y, t in c['tab'].items():
        ids = sorted((i for i in range(len(c['codes'])) if t['r'][i] is not None), key=lambda i: (t['r'][i], i))
        tab[y] = {'columns': c['cols'],
                  'data': [{'r': t['r'][i], 's': [c['codes'][i], c['nm'][i]], 'v': [t['v'][i], t['p'][i]], 'd': t['d'][i]} for i in ids]}
    return {'def': c['def'], 'val': c['val'], 'tab': tab, 'ref': c['ref']}


def main():
    src, out = os.path.join(BASE, 'out'), os.path.join(BASE, 'pub')
    for f in ('citjson2', 'citcur'):
        os.makedirs(os.path.join(out, f), exist_ok=True)
    n = before = after = 0
    for name in sorted(os.listdir(os.path.join(src, 'citjson2'))):
        p = os.path.join(src, 'citjson2', name)
        d = json.load(open(p, encoding='utf-8'))
        d.pop('shi', None)
        q = os.path.join(out, 'citjson2', name)
        if name.endswith('_int.json'):
            c = pack_int(d)
            # 詰めたものを読み直して元に戻し、元と同じになることを確かめる
            back = unpack_int(json.loads(json.dumps(c, ensure_ascii=False)))
            if back != d:
                raise SystemExit(f'元に戻らない: {name}')
            dump(c, q)
        else:
            dump(d, q)
        before += os.path.getsize(p)
        after += os.path.getsize(q)
        n += 1
    for name in sorted(os.listdir(os.path.join(src, 'citcur'))):
        d = json.load(open(os.path.join(src, 'citcur', name), encoding='utf-8'))
        dump({'cur': d['cur']}, os.path.join(out, 'citcur', name))
    print(f'citjson2 {n} ファイル: {before / 1e6:.0f} MB → {after / 1e6:.0f} MB（_int は全ファイルで元に戻ることを確認）')
    print('出力:', out)


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    main()

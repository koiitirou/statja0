"""世界ランキングの JSON を作る（以前の R スクリプト world.R と同じ形）。

    python build.py              # <DATA>/world/raw から <DATA>/world/out に作る
    python build.py --asof-live  # 公開中の最新年までで止めて out_check に作る（照合用）
    python build.py SP_POP_TOTL  # 指標を指定
作るもの:
    out/wo2/<指標>_int.json・_ssg.json        指標ごとの順位表（全年／最新年）
    out/rn3/・out/rn3_100/・out/rn4/<国>_ja.json・_en.json   国ごとの一覧（値・順位。rn3_100 は先頭100件）
    out/components/wor_path.json              ページの一覧（リポジトリ components/wor/ に置く）
    out/components/world_ranking_ja.json・_en.json   入口ページの一覧（同上）
指標の名前・単位・分野は seed/indicators.json.gz（公開中のデータから写したもの）。国の名前・色は components/wor/location_df10.json。
取得できなかった指標・年単位でない指標は、公開中の控え（live/）のファイルをそのまま引き継ぐ（項目は減らさない）。
"""
import gzip
import importlib.util
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..'))
DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
BASE = os.path.join(DATA, 'world')
RAW = os.path.join(BASE, 'raw')
LIVE = os.path.join(BASE, 'live')

_spec = importlib.util.spec_from_file_location('pref_build', os.path.join(HERE, '..', 'prefecture', 'build.py'))
pb = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(pb)
rchar, format2, rround, jnum, dump = pb.rchar, pb.format2, pb.rround, pb.jnum, pb.dump

COUNTRIES = set()   # 国として扱うコード（一覧の country。地域の合計などは入れない）
STATIC = ['tlj', 'tle', 'tld', 'tlg']
STATIC2 = ['utj', 'ute', 'utm', 'tpj', 'tpe', 'te2', 'url', 'tpd', 'idj', 'ide']
STATIC3 = ['oid', 'ova', 'oes', 'oja', 'dsc', 'dsj']


API_ORDER = set()   # 同じ値・値なしの国を API の並び順（国名順）のままにする指標。ほかは国コード3文字の順


def load_sources():
    # 公開中の JSON の並びから指標ごとに割り出した一覧（776 指標）。world.R を動かした時期によって並びが2通りある
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'seed', 'api_order.json.gz')
    API_ORDER.update(json.load(gzip.open(p, 'rt', encoding='utf-8')))


def load_material():
    seed = json.load(gzip.open(os.path.join(HERE, 'seed', 'indicators.json.gz'), 'rt', encoding='utf-8'))
    loc = json.load(open(os.path.join(REPO, 'components', 'wor', 'location_df10.json'), encoding='utf-8'))
    path = json.load(open(os.path.join(REPO, 'components', 'wor', 'wor_path.json'), encoding='utf-8'))
    COUNTRIES.update(path['country'])
    return seed, loc, path


def plusminus(s):
    """world.R の plusminus（色の印）。"""
    try:
        v = float(s)
    except (TypeError, ValueError):
        return 'ne1'
    if math.isnan(v):
        return 'ne1'
    return 'pl1' if v > 0 else ('mi1' if v < 0 else 'ne1')


def chr_or_blank(v):
    """数を文字に。NA・NaN は ""。"""
    if v is None or (isinstance(v, float) and math.isnan(v)):
        return ''
    return rchar(float(v))


def read_raw(g, loc):
    """raw/<指標>.json.gz → {年(int): {国: 値 or None}}（国は一覧にあるものだけ、API の並び順）。年単位の行が無ければ None。"""
    p = os.path.join(RAW, g + '.json.gz')
    if not os.path.exists(p):
        return None
    rows = json.load(gzip.open(p, 'rt', encoding='utf-8'))
    data, order = {}, []
    iso3 = {v['iso3']: k for k, v in loc.items()}
    for c, d, v in rows:
        c = iso3.get(c, c) if len(c) == 3 else c   # データベースによっては国コードが3文字
        if c not in loc or c not in COUNTRIES:
            continue
        if not (isinstance(d, str) and d.isdigit() and len(d) == 4):
            continue   # 「2011-21W」のような期間まとめの行は使わない（年単位の行だけ使う）
        if c not in order:
            order.append(c)
        data.setdefault(int(d), {})[c] = None if v is None else float(v)
    if not data:
        return None
    return data, order


def make_item(sd, raw, loc, tmax=None, api_order=False):
    """指標1つ分。戻り値は (def, 年ごとの表)。作れなければ None。"""
    data, order = raw
    if tmax is not None:
        data = {y: d for y, d in data.items() if y <= tmax}
    values = {v for d in data.values() for v in d.values()}
    if len(values) < 3:
        return None
    # 値が1つも無い国を外す → 値のある国が6未満の年を外す → 最新年に値のある国だけ残す
    present = {c for d in data.values() for c, v in d.items() if v is not None}
    years = sorted(y for y, d in data.items() if sum(1 for c, v in d.items() if c in present and v is not None) >= 6)
    if not years:
        return None
    last = data[years[-1]]
    # 並びの元は国コード3文字の順（R の wb_data と同じ。同じ値・値なしの国の並びに効く）
    # 並びの元は指標によって2通り（seed/api_order.json.gz にある指標は API の並び順のまま）
    keep = [c for c in order if c in present and last.get(c) is not None]
    if not api_order:
        keep.sort(key=lambda c: loc[c]['iso3'])
    keepset = set(keep)
    loc_order = [c for c in loc if c in keepset]
    allv = [data[y][c] for y in years for c in keep if data[y].get(c) is not None]
    vmx, vmn = max(allv), min(allv)
    tab, tml, prev = {}, [], None
    row_last = None
    for n, y in enumerate(years):
        d = data[y]
        cs = [c for c in keep if c in d]
        if not cs or all(d[c] is None for c in cs):
            continue
        vals = {c: d[c] for c in cs}
        # 値の大きい順（同じ値は元の並び順、値なしは最後）
        srt = sorted([c for c in cs if vals[c] is not None], key=lambda c: -vals[c]) + [c for c in cs if vals[c] is None]
        tml.append(y)
        nn = [vals[c] for c in srt if vals[c] is not None]
        # 順位（同じ値は同じ順位）。値の無い国は、値のある国の後ろに並び順で続く（R の rank と同じ）
        rank, k = {}, 0
        for c in srt:
            if vals[c] is not None:
                rank[c] = 1 + sum(1 for v in nn if v > vals[c])
            else:
                k += 1
                rank[c] = len(nn) + k
        pro, ran = {}, {}
        if prev is not None:
            pv, pr = prev
            difs = {c: (vals[c] - pv[c]) if (vals.get(c) is not None and pv.get(c) is not None) else None for c in cs}
            if any(v is not None for v in difs.values()):
                for c in cs:
                    if c in pr:
                        ran[c] = str(pr[c] - rank[c])
                    if difs[c] is None:
                        continue
                    b = pv[c]
                    if b == 0:
                        q = float('nan') if difs[c] == 0 else (float('inf') if difs[c] > 0 else float('-inf'))
                    else:
                        q = rround(difs[c] / b * 100, 2)
                    pro[c] = q
        mean = sum(nn) / len(nn)
        rows = []
        for c in srt:
            v = vals[c]
            a = 0 if v is None or vmx == vmn else jnum(rround((v - vmn) / (vmx - vmn) * 100, 2))
            if isinstance(a, float) and math.isnan(a):
                a = 0
            rows.append({'i': c, 'v': [chr_or_blank(None if v is None else format2(v, mean)), a, c],
                         'r': str(rank[c]) if c in rank else '', 'd': chr_or_blank(pro[c]) if c in pro else '', '_ran': ran.get(c)})
        row_last = rows
        tab[str(y)] = rows
        if n != len(years) - 1:
            prev = (vals, rank)
    if not tml or row_last is None:
        return None
    top = list(range(3)) + list(range(len(row_last) - 3, len(row_last))) if len(row_last) > 5 else list(range(len(row_last)))
    t = [row_last[i] for i in top]
    u = lambda x: x[0] if len(x) == 1 else x   # toJSON(auto_unbox=TRUE)
    df = {k: sd[k] for k in STATIC}
    df.update({'tmn': tml[0], 'tmx': tml[-1], 'tml': u(tml)})
    df.update({k: sd[k] for k in STATIC2})
    df.update({'vmx': jnum(vmx), 'vmn': jnum(vmn),
               'rre': u([loc[r['i']]['jpni'] for r in t]), 'rrn': u([loc[r['i']]['name'] for r in t]),
               'ral': u([r['v'][0] for r in t]), 'rmg': u([loc[r['i']]['logo'] for r in t]), 'rmo': u([r['i'] for r in t]),
               'rnk': u([r['r'] for r in t]), 'rpr': u([r['d'] for r in t]), 'rrc': u([plusminus(r['d']) for r in t]),
               'ran': u([r['_ran'] for r in t])})
    df.update({k: sd[k] for k in STATIC3})
    df['nrw'] = len(row_last)
    cols = {'columns_ja': [{'Header': '順位', 'accessor': 'r'}, {'Header': '国', 'accessor': 'i'}, {'Header': sd['tlj'], 'accessor': 'v'}, {'Header': '前年比', 'accessor': 'd'}],
            'columns_en': [{'header': 'Rank', 'accessorKey': 'r'}, {'header': 'Country', 'accessorKey': 'i'}, {'header': sd['tle'], 'accessorKey': 'v'}, {'header': 'Ch.', 'accessorKey': 'd'}]}
    out = {}
    for y, rows in tab.items():
        out[y] = {**cols, 'data': [{k: r[k] for k in ('i', 'v', 'r', 'd')} for r in rows]}
    return df, out


def si(x):
    """scales::label_number_si()（1つの数に使ったとき）: 整数に丸め、K・M・B・T を付ける。千の位の区切りは空白。"""
    try:
        v = float(x)
    except (TypeError, ValueError):
        return 'NA'
    a = abs(v)
    for lim, suf in ((1e12, 'T'), (1e9, 'B'), (1e6, 'M'), (1e3, 'K')):
        if a >= lim:
            return f'{int(rround(v / lim, 0)):,}'.replace(',', ' ') + suf
    return f'{int(rround(v, 0)):,}'.replace(',', ' ')


def make_lists(out, path, loc, wo2=None):
    """一覧（wor_path・world_ranking）と国ごとの一覧（rn4）を、作った _ssg.json から作る。並びは今の一覧のまま。"""
    wo2 = wo2 or os.path.join(out, 'wo2')
    comp = os.path.join(out, 'components')
    os.makedirs(comp, exist_ok=True)
    os.makedirs(os.path.join(out, 'rn4'), exist_ok=True)
    ssg = {}

    def get(g):
        if g not in ssg:
            ssg[g] = json.load(open(os.path.join(wo2, g + '_ssg.json'), encoding='utf-8'))
        return ssg[g]

    for x in path['path']:
        d = get(x['params']['category'])['def']
        x['params']['tmn'], x['params']['tmx'] = d['tmn'], d['tmx']
    dump(path, os.path.join(comp, 'wor_path.json'))

    topic_ja = {t['id1']: t['nm1'] for t in path['topic']}
    topic_en = {t['id1']: t['ne1'] for t in path['topic']}
    countries = path['country']
    cn = {lang: {c: [] for c in countries} for lang in ('ja', 'en')}
    for lang in ('ja', 'en'):
        fn = os.path.join(REPO, 'components', 'wor', f'world_ranking_{lang}.json')
        wr = json.load(open(fn, encoding='utf-8'))
        for item in wr['data']:
            g = item['t'][1]
            s = get(g)
            d = s['def']
            rows = s['tab'][str(d['tmx'])]['data']
            for k in ('c1', 'c2', 'c3', 'c4'):
                item.pop(k, None)
            item['y'] = d['tmx']
            for i, r in enumerate(rows[:4]):
                name = loc[r['i']]['jpni'] if lang == 'ja' else loc[r['i']]['ename']
                item[f'c{i + 1}'] = [name, r['i'], si(r['v'][0])]
            title = d['tlj'] if lang == 'ja' else d['tle']
            tp = (topic_ja if lang == 'ja' else topic_en).get(d['tpd'], '')
            for r in rows:
                if r['i'] in cn[lang]:
                    cn[lang][r['i']].append({'t': [title, tp], 'v': r['v'][0], 'r': [r['r'], d['tlg']], 'y': d['tmx']})
        dump(wr, os.path.join(comp, f'world_ranking_{lang}.json'))
    # 国ごとの一覧。rn3・rn3_100（先頭100件）は国別ページが読む形、rn4 は分野を統計名とまとめた形（world.R の最後の版）
    for d in ('rn3', 'rn3_100'):
        os.makedirs(os.path.join(out, d), exist_ok=True)
    col4 = {'ja': ('columns_ja', [{'Header': '統計', 'accessor': 't'}, {'Header': '値', 'accessor': 'v'}, {'Header': '順位', 'accessor': 'r'}, {'Header': '年度', 'accessor': 'y'}]),
            'en': ('columns', [{'header': 'Statistics', 'accessorKey': 't'}, {'header': 'Value', 'accessorKey': 'v'}, {'header': 'Rank', 'accessorKey': 'r'}, {'header': 'Year', 'accessorKey': 'y'}])}
    col3 = {'ja': ('columns_ja', [{'Header': '分類', 'accessor': 'c'}] + col4['ja'][1]),
            'en': ('columns', [{'header': 'Category', 'accessorKey': 'c'}] + col4['en'][1])}
    for c in countries:   # 1件も無い国は R と同じく {}（台湾）
        for lang in ('ja', 'en'):
            rows = cn[lang][c]
            dump({col4[lang][0]: col4[lang][1], 'data': rows or {}}, os.path.join(out, 'rn4', f'{c}_{lang}.json'))
            rows3 = [{'c': r['t'][1], 't': r['t'][0], 'v': r['v'], 'r': r['r'], 'y': r['y']} for r in rows]
            dump({col3[lang][0]: col3[lang][1], 'data': rows3 or {}}, os.path.join(out, 'rn3', f'{c}_{lang}.json'))
            dump({col3[lang][0]: col3[lang][1], 'data': rows3[:100] or {}}, os.path.join(out, 'rn3_100', f'{c}_{lang}.json'))


def main(args):
    asof = '--asof-live' in args
    only = [a for a in args if not a.startswith('--')]
    out = os.path.join(BASE, 'out_check' if asof else 'out')
    os.makedirs(os.path.join(out, 'wo2'), exist_ok=True)
    seed, loc, path = load_material()
    load_sources()
    made = carried = 0
    carried_ids = []
    for n, x in enumerate(path['path'], 1):
        g = x['params']['category']
        if only and g not in only:
            continue
        lp = os.path.join(LIVE, 'wo2', g + '_ssg.json')
        tmax = None
        if asof and os.path.exists(lp):
            tmax = json.load(open(lp, encoding='utf-8'))['def']['tmx']
        raw = read_raw(g, loc)
        item = make_item(seed[g], raw, loc, tmax, g in API_ORDER) if raw else None
        if item is not None and not asof and os.path.exists(lp):
            # 世界銀行側で最新年が消えた指標は、公開中のもの（新しい年まである）を残す
            if item[0]['tmx'] < json.load(open(lp, encoding='utf-8'))['def']['tmx']:
                item = None
        if item is None:
            # 作れない指標は公開中のファイルを引き継ぐ
            for suf in ('_ssg.json', '_int.json'):
                src = os.path.join(LIVE, 'wo2', g + suf)
                if os.path.exists(src):
                    with open(src, 'rb') as a, open(os.path.join(out, 'wo2', g + suf), 'wb') as b:
                        b.write(a.read())
            carried += 1
            carried_ids.append(g)
            continue
        df, tab = item
        dump({'def': df, 'tab': tab}, os.path.join(out, 'wo2', g + '_int.json'))
        dump({'def': df, 'tab': {str(df['tmx']): tab[str(df['tmx'])]}}, os.path.join(out, 'wo2', g + '_ssg.json'))
        made += 1
        if n % 500 == 0:
            print(f'  {n}/{len(path["path"])}', flush=True)
    print(f'作った指標 {made}  公開中のものを引き継いだ指標 {carried}')
    json.dump(carried_ids, open(os.path.join(out, 'carried.json'), 'w', encoding='utf-8'))
    if not only:
        make_lists(out, path, loc)
        print('一覧と国ごとの一覧を作りました')


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    main(sys.argv[1:])

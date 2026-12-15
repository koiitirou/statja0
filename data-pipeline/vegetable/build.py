"""野菜・果物（作物統計調査）の JSON を作る。

    python build.py              # 最新まで作る → <データ置き場>/vegetable/out/
    python build.py --asof-live  # 公開中の最新年までで作る（照合用）→ out_check/

作るもの: yasaijson/<表ID>_int.json・_ssg.json（品目ごと）、pr2cur/vegetable.json・fruit.json、
pr2info/<県>_vegetable.json・_fruit.json。品目の一覧はリポジトリの components/pr2_path/yasai_path.json
（URL になっている表ID は、その品目のいちばん古い年の表のもの）。
"""
import csv
import glob
import gzip
import importlib.util
import json
import math
import os
import re
import statistics
import sys
import unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))


def _load(name, *path):
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, *path))
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


pb = _load('prefecture_build', '..', 'prefecture', 'build.py')
dl = _load('vegetable_download', 'download.py')

REPO = pb.REPO
BASE = os.path.join(pb.DATA, 'vegetable')
RAW = os.path.join(BASE, 'raw')
LIVE = os.path.join(pb.DATA, 'prefecture', 'live')
PATH_JSON = os.path.join(REPO, 'components', 'pr2_path', 'yasai_path.json')
SHORT = {pb.short_name(n): i for i, n in enumerate(pb.TD_LT)}
MEASURE = re.compile(r'^(?:(.*)_)?(作付面積|結果樹面積|収穫面積|10a当たり収量|収穫量|出荷量)$')
# 収穫面積（s2）はパインアップルだけ。結果樹面積が無いときの代わりに使う
KEYS = {'作付面積': 's', '結果樹面積': 's', '収穫面積': 's2', '10a当たり収量': 'a', '収穫量': 'v', '出荷量': 'h'}


def nfkc(s):
    return unicodedata.normalize('NFKC', s)


def measure(s):
    """項目名が面積・収量・収穫量・出荷量なら照合結果を返す（「出荷量_計」は「出荷量」として読む）。"""
    s = nfkc(s)
    return MEASURE.match(s[:-2] if s.endswith('_計') else s)


def crop_key(*parts):
    """品目の名前を、年によって違う書き方（空白・「_」・「、」・末尾の「計」）をそろえた形にする。"""
    s = re.sub(r'[\s_、,]', '', nfkc(''.join(p for p in parts if p))).replace('うち温室メロン', '温室メロン')
    return s[:-1] if s.endswith('計') and len(s) > 1 else s


def is_ratio(prefix):
    """「対前年産比_収穫量」「前年産対比_収穫量」など、比のほうの項目か。"""
    return bool(re.search(r'対.*比|参考', prefix))


def area_index(name):
    """地域名 → 0（全国）・1〜47（都道府県）。地方（東北など）は None。"""
    name = nfkc(name).strip()
    if name.startswith('(全国農業地域)'):
        return None
    name = re.sub(r'^(\(都道府県\)|全国)_', '', name)  # 「全国_和歌山」という書き方の年がある
    if name == '全国':
        return 0
    return SHORT[name] if name in SHORT else SHORT.get(pb.short_name(name))


def read_table(sid, rest):
    """1つの表を読み、{品目キー: {'v'/'s'/'a'/'h': {地域番号: 値の文字}, 'unit': {...}}} を返す。

    表の形は3通り: 品目ごとの表（項目×地域）／全品目の表（項目×品目×地域、2019年産）／
    季節区分つきの表（地域×「季節_項目」、野菜の2021年産から）。"""
    with gzip.open(os.path.join(RAW, sid + '.csv.gz'), 'rt', encoding='utf-8', newline='') as f:
        rows = list(csv.reader(f))
    head, rows = rows[0], rows[1:]
    dims = [i + 1 for i, h in enumerate(head) if h.endswith('_code') and not h.startswith('time')]
    iu, iv = head.index('unit'), head.index('value')
    area = head.index('area_code') + 1 if 'area_code' in head else \
        next(d for d in dims if any(area_index(r[d]) is not None for r in rows[:5000]))
    others = [d for d in dims if d != area]
    prefixed = any((m := measure(r[d])) and m.group(1) and not is_ratio(m.group(1))
                   for r in rows[:2000] for d in others)
    name = rest.split(' ')[0] if prefixed else rest
    out = {}
    for r in rows:
        a = area_index(r[area])
        if a is None:
            continue
        extra, meas = [], None
        for d in others:
            m = measure(r[d])
            if m:
                pre = m.group(1) or ''
                if is_ratio(pre):
                    meas = None
                    break
                meas = KEYS[m.group(2)]
                extra.append(pre)
            else:
                extra.append(r[d])
        if not meas:
            continue
        e = out.setdefault(crop_key(name, *extra), {'unit': {}})
        e.setdefault(meas, {})[a] = r[iv]
        e['unit'].setdefault(meas, r[iu])
        if meas == 's':
            e['sname'] = next(nfkc(r[d]).split('_')[-1] for d in others if measure(r[d]))
    return out


def read_all():
    """取得した表を全部読み、{種類: {品目キー: {年: 表の中身}}} と {表ID: (種類, 品目キー, 年)} を返す。"""
    index = json.load(open(os.path.join(RAW, 'index.json'), encoding='utf-8'))
    data, where = {'fruit': {}, 'vegetable': {}}, {}
    for r in dl.base.read_list(RAW):
        sid, rest = r['TABLE_INF'], dl.title_rest(r)
        if rest is None or sid not in index:
            continue
        kind, year = dl.KINDS[r['TABULATION_SUB_CATEGORY1']][0], r['SURVEY_DATE'][:4]
        got = read_table(sid, rest)
        for k, e in got.items():
            data[kind].setdefault(k, {})[year] = e
        if len(got) == 1:
            where[sid] = (kind, next(iter(got)), year)
    return data, where


# ---------- 1品目 ----------

KIND = {'fruit': dict(ct1='kud', alp='X', nmj='果物', nme='fruit', nm2='果物'),
        'vegetable': dict(ct1='yas', alp='Y', nmj='野菜', nme='vegetable', nm2='野菜')}


def txt(x):
    """数 → 文字（R の as.character）。NA は ""。"""
    return '' if pb.is_na(x) else pb.rchar(x)


def columns(name):
    return [{'Header': '収穫量', 'columns': [
        {'Header': '順位', 'accessor': 'r'}, {'Header': '都道府県', 'accessor': 'p'}, {'Header': name, 'accessor': 'v'},
        {'Header': '前年比', 'accessor': 'd'}, {'Header': '前年差', 'accessor': 'f'}, {'Header': '順位差', 'accessor': 'n'}]},
        {'Header': '作付面積', 'accessor': 's'}, {'Header': '10a当たり収量', 'accessor': 'a'}, {'Header': '出荷量', 'accessor': 'h'}]


def make_item(sid, name, kind, years, palette, tmax=None):
    """1品目の JSON（int と ssg）を作る。years は {年: read_table の中身}。"""
    tml = sorted(y for y in years if 'v' in years[y] and (tmax is None or y <= tmax))
    val = {y: {m: [pb.num(years[y].get(m, {}).get(i)) for i in range(48)] for m in ('v', 's', 's2', 'a', 'h')} for y in tml}
    for y in tml:
        val[y]['s'] = [b if a is None else a for a, b in zip(val[y]['s'], val[y]['s2'])]
        if val[y]['v'][0] is None:  # 全国の行が無い表（パインアップルの古い年）は、県の合計
            got = [x for x in val[y]['v'][1:] if x is not None]
            val[y]['v'][0] = sum(got) if got else None
    empty = {y for y in tml if not any(v is not None for v in val[y]['v'][1:])}
    if len(empty) == len(tml):
        return None
    allv = [v for y in tml for v in val[y]['v'][1:] if v is not None]
    kept = [y for y in tml if y not in empty]
    allh = [v for y in tml for v in val[y]['h'][1:] if v is not None]
    mx, mn = max(allv), min(allv)
    tab, prev = {}, None
    for y in tml:
        v = val[y]['v']
        ok = [x for x in v[1:] if x is not None]
        if y in empty:  # 値が1つも無い年は出さないが、次の年の順位差はこの年（全県1位）と比べる
            prev = (v, [None] + [1] * 47)
            continue
        # 順位は、値の無い県を 0 として付ける（0 の県と同じ順位になる）。並びは値のある県が先
        z = [0.0 if x is None else x for x in v]
        rank = [None] + [1 + sum(1 for o in z[1:] if o > x) for x in z[1:]]
        order = sorted(range(1, 48), key=lambda i: (v[i] is None, rank[i], i))
        rows = []
        for i in order:
            p = 's%02d' % i
            pro = None if v[i] is None else pb.rround((v[i] - mn) / (mx - mn) * 100, 2) if mx > mn else float('nan')
            d = f = n = None
            if prev:
                pv, pr = prev
                # 前年差の丸め方は都道府県と同じ（R の format2）：その年の前年差の平均が 1000 以上なら整数、未満なら有効3桁。
                # 公開中の 21,031 個の前年差がすべてこの決まりで再現できる（+2576→2580、+111700 はそのまま、-226300→-226000）。
                difs = [v[k] - pv[k] for k in range(1, 48) if v[k] is not None and pv[k] is not None]
                dm = math.fsum(difs) / len(difs) if difs else 0.0
                if v[i] is not None and pv[i] is not None:
                    # 前年比はその丸めた差から計算する
                    f = pb.format2(v[i] - pv[i], dm)
                    d = pb.rround(f / pv[i] * 100, 2) if pv[i] != 0 else (float('nan') if f == 0 else float('inf') if f > 0 else float('-inf'))
                n = rank[i] - pr[i]
            rows.append([p, v[i], pro, d, f, n, val[y]['s'][i], val[y]['a'][i], val[y]['h'][i]])
        # R のデータフレームと同じく、値の無い県が1つでもある列は全体が文字になる
        c = [pb.col([r[j] for r in rows]) for j in range(1, 9)]
        c[4] = ['' if r[5] is None else str(r[5]) for r in rows]  # 順位差は常に文字
        data = [{'r': str(rank[int(r[0][1:])]), 'p': r[0], 'v': [c[0][k], c[1][k], r[0]], 'd': c[2][k], 'f': c[3][k],
                 'n': c[4][k], 's': c[5][k], 'a': c[6][k], 'h': c[7][k]} for k, r in enumerate(rows)]
        mean, med = statistics.fmean(ok), statistics.median(ok)
        tab[y] = {'def': {'tm': y, 'sv': pb.jnum(v[0]) if len(ok) == 47 and v[0] is not None else txt(v[0]),
                          'mn': pb.jnum(pb.format2(mean, mean)), 'md': pb.jnum(med),
                          'mx': pb.jnum(mx), 'mn.1': pb.jnum(mn)},
                  'columns': columns(name), 'data': data}
        prev = (v, rank)
    tml = kept
    last = tab[tml[-1]]
    top = last['data'][:3]
    u = years[tml[-1]]['unit']
    deff = {'cat': sid, 'tl1': name, 'ut0': u.get('v', ''), 'ut1': u.get('s', u.get('s2', '')), 'ut2': u.get('a', ''), 'ut3': 't',
            'uts': years[tml[-1]].get('sname', '結果樹面積' if kind == 'fruit' else '作付面積'), 'vmx': pb.jnum(max(allh)) if allh else '', 'vmn': pb.jnum(min(allh)) if allh else '',
            'sum': last['def']['sv'], 'mea': last['def']['mn'], 'med': last['def']['md'],
            'tml': tml, 'tmn': tml[0], 'tmx': tml[-1],
            'pre': [pb.TD_LT[int(x['p'][1:])] for x in top], 'val': [x['v'][0] for x in top], 'img': [x['p'] for x in top],
            'rnk': [x['r'] for x in top], 'rnd': [x['n'] for x in top], 'vlr': [x['d'] for x in top], 'vld': [x['f'] for x in top],
            **KIND[kind]}
    short = [pb.short_name(pb.TD_LT[int(x['p'][1:])]) for x in last['data']]
    lin = {'disable': ['平均'] + short[3:], 'color': palette}
    return {'def': deff, 'tab': tab, 'lin': lin}, {'def': deff, 'tab': {tml[-1]: last}}


def live_item(sid):
    p = os.path.join(LIVE, 'yasaijson', sid + '_int.json')
    return json.load(open(p, encoding='utf-8')) if os.path.exists(p) else None


def main(args):
    asof = '--asof-live' in args
    out = os.path.join(BASE, 'out_check' if asof else 'out')
    for f in ('yasaijson', 'pr2cur', 'pr2info'):
        os.makedirs(os.path.join(out, f), exist_ok=True)
    palette = json.load(open(os.path.join(HERE, 'seed', 'palette.json'), encoding='utf-8'))
    pathj = json.load(open(PATH_JSON, encoding='utf-8'))
    data, where = read_all()
    made, missing = {}, []
    for p in pathj['path']:
        sid, name = p['params']['yasai'], p['params']['nm']
        if sid not in where:
            missing.append(sid + ' ' + name)
            continue
        kind, key, _ = where[sid]
        tmax = None
        if asof:
            lv = live_item(sid)
            tmax = lv['def']['tmx'] if lv else None
        r = make_item(sid, name, kind, data[kind][key], palette, tmax)
        if r is None:
            missing.append(sid + ' ' + name)
            continue
        pb.dump(r[0], os.path.join(out, 'yasaijson', sid + '_int.json'))
        pb.dump(r[1], os.path.join(out, 'yasaijson', sid + '_ssg.json'))
        made[sid] = (kind, r[1])
    make_lists(out, pathj, made)
    print(f'作った品目 {len(made)}、一覧にあるのにデータが無い品目 {len(missing)} {missing}')
    print('出力:', out)


def make_lists(out, pathj, made):
    """分野の一覧（pr2cur）と県ごとの一覧（pr2info）。並びは yasai_path.json の refs の順。"""
    for alp, ref in pathj['refs'].items():
        kind = ref['params']['lnk']
        for c2, g in ref['params']['c2s'].items():
            urls = g['url'] if isinstance(g['url'], list) else [g['url']]
            cur, info = [], {('s%02d' % i): [] for i in range(1, 48)}
            for u in urls:
                if u not in made:
                    continue
                d, last = made[u][1]['def'], made[u][1]['tab'][made[u][1]['def']['tmx']]['data']
                pick = last[:3] + last[-1:]
                cur.append({'u': u, 'y': d['tmx'], 'n': d['ut0'], 'd': d['tl1'], 'i': [x['p'] for x in pick],
                            'v': [x['v'][0] for x in pick], 'r': [x['r'] for x in pick]})
                for x in last:
                    if x['v'][0] != '':
                        info[x['p']].append({'u': u, 'n': d['tl1'], 'r': x['r'], 'v': x['v'][0], 't': d['ut0'], 'i': d['tmx'],
                                             'c1': alp, 'c2': c2})
            ref = json.load(open(os.path.join(HERE, 'seed', 'ref.json'), encoding='utf-8'))
            pb.dump({'cur': cur, 'ref': ref}, os.path.join(out, 'pr2cur', kind + '.json'))
            for p, rows in info.items():
                pb.dump(rows, os.path.join(out, 'pr2info', f'{p}_{kind}.json'))


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    main(sys.argv[1:])

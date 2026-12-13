"""市区町村ランキングの JSON を作る（cit.R と同じ計算）。

    python build.py                # raw/ の全部の表から out/ に作る
    python build.py --asof-live    # 照合用。公開中の控え（live/）と同じ年までで止めて out_check/ に作る
    python build.py --from-live    # 計算の確認用。公開中の控えの元の値から作り直して out_check/ に作る
    python build.py 0000020201     # 表を指定（citjson2 だけ作る）
作るもの（<STATJA_DATA_DIR>/city/out/）:
    citjson2/<項目コード>_int.json   選んだ年の全部（表・値）
    citjson2/<項目コード>_ssg.json   最新年だけ
    citcur/<分野>.json               分野ごとの一覧（上位3・最下位）
    citinf2/<市区町村コード>.json    市区町村ごとの一覧（今のページが読む形）
    citinfo/<市区町村コード>.json    同じ内容の古い形（今のページは読まない）
    cit_path.json                    ページの一覧（リポジトリ components/cit_path/ に置くもの）
年の選び方（cit.R と同じ）: 年が 10 以上ある項目は、最後の3年と、それより前は5年おき（1番目・6番目・11番目…）。

都道府県（prefecture/build.py）との違い: 全国の行が無い。平均・中央値・順位は数値のまま。
前年比の "Inf"・"NaN" は "" にする（"-Inf" は残る）。線グラフ用のデータは入れない。
"""
import csv
import glob
import gzip
import importlib.util
import itertools
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('pref_build', os.path.join(HERE, '..', 'prefecture', 'build.py'))
pb = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pb)
num, rchar, format2, rround, jnum, col, plusminus, unit2, dump, unbox = (
    pb.num, pb.rchar, pb.format2, pb.rround, pb.jnum, pb.col, pb.plusminus, pb.unit2, pb.dump, pb.unbox)
TD_LT, TD_ET, REGIONS, REPO, short_name = pb.TD_LT, pb.TD_ET, pb.REGIONS, pb.REPO, pb.short_name

BASE = os.path.join(pb.DATA, 'city')

# 「主要」に入れる項目（cit.R の sum_data1。このうち市区町村データにあるものだけが載る）
SUM_DATA = ['A1101', 'A01201', 'A01101', 'A1304', 'A1305', 'A1306', 'A06601', 'A06602', 'A161001', 'A01601', 'A4103', 'A05204', 'A05101', 'A05201', 'A5301', 'A06202', 'A06205', 'A06301', 'A06302', 'A06304', 'A03401', 'A03402',
            'B1102', 'B01202', 'B4101', 'B4104', 'B4109',
            'C1111', 'C121101', 'C3101', 'C3107', 'C04605',
            'D110101', 'D2109', 'D310108', 'D02206',
            'E0110104', 'E0110105', 'E0110106', 'E9502',
            'F01102', 'F01301', 'F01503', 'F01201', 'F01202', 'F01203', 'F03101', 'F6501',
            'G4101', 'G6301', 'G7101',
            'H1100', 'H110202', 'H410302',
            'I1601', 'I1602', 'I910803',
            'J01101', 'J022011', 'J4004',
            'K04101', 'K04106', 'K06101',
            'L3110', 'L730202']


def load_seed():
    palette = json.load(open(os.path.join(HERE, 'seed', 'palette.json'), encoding='utf-8'))
    _, titles = pb.load_seed()
    return palette, titles


def color(palette, i):
    """i 番目（0 から）の色。公開中のデータから写した数より多いときは先頭に戻る。"""
    return palette[i % len(palette)]


def read_items(path):
    """表を項目コードごとに順に返す。(コード, [(項目名, 地域コード, 地域名, 時間コード, 単位, 値)])"""
    seen = set()
    with gzip.open(path, 'rt', encoding='utf-8', newline='') as f:
        rd = csv.reader(f)
        next(rd)
        for code, grp in itertools.groupby((r for r in rd if len(r) >= 10), key=lambda r: r[2]):
            code = code.replace('#', '')
            if code in seen:
                raise SystemExit(f'{path}: 項目 {code} の行が続いていない')
            seen.add(code)
            yield code, [(r[3].replace('#', ''), int(r[4]), r[5], int(r[6]), r[8], r[9]) for r in grp]


def pick_times(times):
    """年の間引き。times は時間コードの小さい順。"""
    if len(times) <= 9:
        return list(times)
    tt1, tt2 = times[:-3], times[-3:]
    return [tt1[0]] + [tt1[k * 5] for k in range(1, (len(tt1) - 1) // 5 + 1)] + tt2


def prefecture_ref(palette):
    ref = {}
    for i in range(1, 48):
        ref['s%02d' % i] = {'jiscode': '%02d' % i, 'td_name': TD_LT[i], 'td_et': TD_ET[i], 'td_sq': 's%02d' % i,
                            'short_name': short_name(TD_LT[i]), 'color': color(palette, i - 1),
                            'region': next(n for n, a, b in REGIONS if a <= i <= b)}
    return ref


def blank(s):
    """R の「NA・'Inf'・'NaN' を "" にする」を、文字の列に当てたもの。"""
    return '' if s is None or s in ('Inf', 'NaN') else s


def make_item(code, rows, cats1, titles, palette, want_tml=None, notes=None):
    """1項目の (int, ssg) を作る。want_tml を渡すと、その年の並びになる所までで止める（照合用）。"""
    if len({r[2] for r in rows}) < 10:
        return None
    if want_tml:
        cands = sorted({r[3] for r in rows if str(r[3])[:4] >= want_tml[-1]})
        best = None
        for cut in cands:
            sub = [r for r in rows if r[3] <= cut]
            got = build(code, sub, cats1, titles, palette, notes=None)
            if got and got[0]['def']['tml'] == want_tml:
                return got
            if best is None:
                best = got
        return best
    return build(code, rows, cats1, titles, palette, notes)


def build(code, rows, cats1, titles, palette, notes=None, thin=True, force_range=None):
    """thin=False は年を間引かない。force_range は (全年の最大, 全年の最小) を外から渡す（どちらも --from-live 用）。"""
    if not rows or len({r[2] for r in rows}) < 10:
        return None
    title3 = rows[0][0].split('_')[-1]
    title_link, title_txt = titles.get(title3, (title3, title3))
    allv = [v for v in (num(r[5]) for r in rows if r[1] != 0) if v is not None]
    if not allv:
        return None
    vmx, vmn = force_range or (max(allv), min(allv))
    by_time = {}
    for r in rows:
        by_time.setdefault(r[3], []).append(r)
    val_ls, tab_ls, tml = {}, {}, []
    past = None   # 1つ前に作った年の {市区町村コード: (値, 順位)}
    last = None
    for j, t in enumerate(pick_times(sorted(by_time)) if thin else sorted(by_time)):
        t1 = by_time[t]
        if all(num(r[5]) is None for r in t1):
            continue
        if len({r[2] for r in t1}) < 10:
            continue
        got = {}
        for r in t1:
            got.setdefault('%05d' % r[1], r)
        # 値の無い市区町村は、その年の順位表に入れない（区の再編で過去の値が無い新しい区などが
        # 「最下位」と表示されないように。cit.R は最後の順位として残していた）
        all_codes = sorted(got)
        all_t2 = [got[c] for c in all_codes]
        codes = [c for c in all_codes if num(got[c][5]) is not None]
        if len(codes) < 10:
            continue
        t2 = [got[c] for c in codes]
        value = [num(r[5]) for r in t2]
        okv = [v for v in value if v is not None]
        value_max, value_min = max(okv), min(okv)
        if vmx == vmn:
            area_pro = [None] * len(t2)
        else:
            area_pro = [None if v is None else rround((v - vmn) / (vmx - vmn) * 100, 2) for v in value]
        m = math.fsum(okv) / len(okv)
        s = sorted(okv)
        md = s[len(s) // 2] if len(s) % 2 else (s[len(s) // 2 - 1] + s[len(s) // 2]) / 2
        mean_v, median_v = format2(m, m), format2(md, md)
        # 順位（同じ値は同じ順位。値の無い所は、出てきた順に最後の順位）
        rank = [0] * len(t2)
        desc = sorted(okv, reverse=True)
        first = {}
        for k, v in enumerate(desc):
            first.setdefault(v, k + 1)
        n_na = 0
        for i, v in enumerate(value):
            if v is None:
                n_na += 1
                rank[i] = len(okv) + n_na
            else:
                rank[i] = first[v]
        time4 = str(t)[:4]
        last_dif = last_pro = last_ran = [''] * len(t2)
        if j != 0:
            if past is None:
                if notes is not None:
                    notes.append(f'{code} {time4}: 最初に選んだ年が使えず、あとの年から始まる（R では止まる所）')
            else:
                pv = [past.get(c, (None, None))[0] for c in codes]
                pr = [past.get(c, (None, None))[1] for c in codes]
                dif = [None if value[i] is None or pv[i] is None else value[i] - pv[i] for i in range(len(t2))]
                ok = [d for d in dif if d is not None]
                if ok:
                    dm = math.fsum(ok) / len(ok)
                    last_dif = ['' if d is None else rchar(format2(d, dm)) for d in dif]
                    last_pro = []
                    for i, d in enumerate(dif):
                        if d is None:
                            last_pro.append('')
                        elif pv[i] == 0:
                            sg = d * math.copysign(1.0, pv[i])
                            last_pro.append('' if d == 0 or sg > 0 else '-Inf')
                        else:
                            last_pro.append(blank(rchar(rround(d / pv[i] * 100, 2))))
                    last_ran = ['' if pr[i] is None else str(rank[i] - pr[i]) for i in range(len(t2))]
        u2 = unit2(t2[0][4])
        value_c, area_c = col(value), col(area_pro)
        order = sorted(range(len(t2)), key=lambda i: (value[i] is None, -(value[i] or 0)))
        data = [{'r': rank[i], 's': [codes[i], t2[i][2]], 'v': [value_c[i], area_c[i]], 'd': last_pro[i]} for i in order]
        tab = {'columns': [{'Header': '順位', 'accessor': 'r'}, {'Header': '市区町村', 'accessor': 's'},
                           {'Header': title_link, 'accessor': 'v'}, {'Header': '前年比', 'accessor': 'd'}],
               'data': data}
        val = {'tm': time4, 'sv': '', 'me': jnum(mean_v), 'md': jnum(median_v), 'mx': jnum(value_max), 'mn': jnum(value_min)}
        tab_ls[time4], val_ls[time4] = tab, val
        tml.append(time4)
        if any(v is None for v in value):  # 値の列が文字になった年は、次の年に数へ戻すので "-0" は 0 になる
            past = {c: (None if value[i] is None else value[i] if value[i] != 0 else 0.0, rank[i]) for i, c in enumerate(codes)}
        else:
            past = {c: (value[i], rank[i]) for i, c in enumerate(codes)}
        last = dict(all_t2=all_t2, all_codes=all_codes, t2=t2, codes=codes, order=order, value_c=value_c, rank=rank, last_pro=last_pro, last_ran=last_ran,
                    u2=u2, mean=jnum(mean_v), median=jnum(median_v), tab=tab, val=val)
    if last is None:
        return None
    c1 = next((c for c in cats1 if c['alpha'] == code[0]), None)
    if c1 is None:
        return None
    o, codes, t2 = last['order'], last['codes'], last['t2']
    top3 = o[:3] + o[-3:]
    d = {
        'cat': code, 'lnk': c1['link'], 'nam': c1['name'],
        'tl1': title3, 'tl2': title3, 'tl3': title_link, 'tl4': title_txt,
        'ut0': t2[o[0]][4], 'ut1': last['u2'], 'ut2': last['u2'], 'ad2': '平均との差',
        'vmx': jnum(vmx), 'vmn': jnum(vmn), 'sum': '', 'mea': last['mean'], 'med': last['median'],
        'tml': tml, 'tmn': tml[0], 'tmx': tml[-1],
        'pre': [t2[i][2] for i in top3],
        'val': [last['value_c'][i] for i in top3],
        'img': [codes[i] for i in top3],
        'rnk': [last['rank'][i] for i in top3],
        'lpr': [last['last_pro'][i] for i in top3],
        'prc': [plusminus(last['last_pro'][i]) for i in top3],
        'ran': [last['last_ran'][i] for i in top3],
    }
    shi = {}
    # 市区町村の一覧と色は、値の有る無しにかかわらず全部（色の並びを変えないため）
    for i, c in enumerate(last['all_codes']):
        p = int(c[:2])
        nm = last['all_t2'][i][2]
        e = {'jis': c, 'jln': nm, 'jsh': ' '.join(nm.split(' ')[1:])}
        if 0 <= p <= 47:
            e['tsq'], e['lng'] = 's%02d' % p, TD_LT[p]
        else:
            e['tsq'], e['lng'] = '', ''
        e['col'] = color(palette, i)
        shi[c] = e
    ref = prefecture_ref(palette)
    return ({'def': d, 'val': val_ls, 'tab': tab_ls, 'ref': ref, 'shi': shi},
            {'def': d, 'val': {tml[-1]: last['val']}, 'tab': {tml[-1]: last['tab']}, 'ref': ref, 'shi': shi})


# ---------- 一覧（cit_path / citcur / citinf2 / citinfo）----------

def make_lists(out, cats1):
    for f in ('citcur', 'citinf2', 'citinfo'):
        os.makedirs(os.path.join(out, f), exist_ok=True)
    jdir = os.path.join(out, 'citjson2')
    # R の list.files と同じ並び（項目コードの文字コード順。A1101 は A110101 より前）
    files = sorted(os.listdir(jdir), key=lambda f: f.rsplit('_', 1))
    ssg = [f[:-9] for f in files if f.endswith('_ssg.json')]

    def load(code):
        return json.load(open(os.path.join(jdir, code + '_ssg.json'), encoding='utf-8'))

    path, refs, sum2 = [], {}, []
    for c in cats1:
        mine = [x for x in ssg if c['alpha'] in x]
        if not mine:
            continue
        sum2 += [x for x in SUM_DATA if x in mine]
        for x in mine:
            path.append({'params': {'city': x, 'nm': load(x)['def']['tl1'], 'c1': c['alpha']}})
        refs[c['alpha']] = {'params': {'town': c['link'], 'nam': c['name'], 'url': unbox(mine)}}
    refs = {'Z': {'params': {'town': 'category', 'nam': '主要', 'url': unbox(sum2)}}, **refs}
    pref = json.load(open(os.path.join(jdir, files[0]), encoding='utf-8'))['shi']
    dump({'path': path, 'refs': refs, 'pref': pref}, os.path.join(out, 'cit_path.json'))

    first_a = next(x for x in ssg if cats1[0]['alpha'] in x)
    shi0 = load(first_a)['shi']
    groups = []   # [(分野の記号, town, 名前, [(コード, def, {市区町村コード: 行})])]
    for alpha, ref in refs.items():
        p = ref['params']
        urls = p['url'] if isinstance(p['url'], list) else [p['url']]
        cur, items = [], []
        for u in urls:
            s = load(u)
            d = s['def']
            cur.append({'u': u, 'y': d['tmx'], 'n': d['ut2'], 'd': d['tl1'],
                        'i': [d['img'][k] for k in (0, 1, 2, 5)], 'v': [d['val'][k] for k in (0, 1, 2, 5)],
                        'r': [d['rnk'][k] for k in (0, 1, 2, 5)]})
            items.append((u, d, {r['s'][0]: r for r in next(iter(s['tab'].values()))['data']}))
        dump({'cur': cur, 'ref': shi0}, os.path.join(out, 'citcur', p['town'] + '.json'))
        groups.append((alpha, p['town'], p['nam'], items))
    last_alpha = groups[-1][0]
    columns = [{'Header': '統計分類', 'accessor': 's'}, {'Header': '値', 'accessor': 'v'},
               {'Header': '順位', 'accessor': 'r'}, {'Header': '年度', 'accessor': 'y'}]
    for jis in shi0:
        data, cats, old = [], [], []
        for alpha, town, nam, items in groups:
            cur = []
            for u, d, rows in items:
                r = rows.get(jis)
                if nam not in cats:
                    cats.append(nam)
                # その項目に値が無い市区町村では、行を出さない
                if r:
                    data.append({'s': [d['tl1'], nam], 'v': r['v'][0], 'r': [r['r'], u], 'y': d['tmx']})
                    cur.append({'u': u, 'n': d['tl1'], 'r': r['r'], 'v': r['v'][0], 't': d['ut2'], 'i': d['tmx'], 'c1': last_alpha})
            old.append({'alp': alpha, 'town': town, 'nam': nam, 'cur': cur})
        dump({'columns': columns, 'data': data, 'category': unbox(cats)}, os.path.join(out, 'citinf2', jis + '.json'))
        dump(old, os.path.join(out, 'citinfo', jis + '.json'))
    return len(path), len(shi0)


def from_live(code, cats1, titles, palette):
    """公開中の控えの「元の値」（年・市区町村・値）だけを取り出し、同じ計算で作り直す（計算の確認用）。
    間引かれた年の値は控えに無いので、全年の最大・最小だけは控えの def.vmx / def.vmn を使う。"""
    d = json.load(open(os.path.join(BASE, 'live', 'citjson2', code + '_int.json'), encoding='utf-8'))
    f = d['def']
    rows = []
    for y, t in d['tab'].items():
        for r in t['data']:
            rows.append(('x_' + f['tl1'], int(r['s'][0]), r['s'][1], int(y + '100000'), f['ut0'], str(r['v'][0])))
    # def.vmx / def.vmn は小数4桁に丸めてあるので、同じ値が表にあれば丸める前の値を使う
    vals = [v for v in (num(r[5]) for r in rows) if v is not None]
    vmx, vmn = float(f['vmx']), float(f['vmn'])
    vmx = max([v for v in vals if round(v, 4) == vmx], default=vmx)
    vmn = min([v for v in vals if round(v, 4) == vmn], default=vmn)
    return build(code, rows, cats1, titles, palette, thin=False, force_range=(vmx, vmn))


def live_tml():
    out = {}
    for p in glob.glob(os.path.join(BASE, 'live', 'citjson2', '*_ssg.json')):
        t = json.load(open(p, encoding='utf-8'))['def']['tml']
        out[os.path.basename(p)[:-9]] = [t] if isinstance(t, str) else t
    return out


def main(args):
    asof = '--asof-live' in args
    if '--from-live' in args:
        return main_from_live()
    ids = [a for a in args if not a.startswith('-')]
    out = os.path.join(BASE, 'out_check' if asof else 'out')
    os.makedirs(os.path.join(out, 'citjson2'), exist_ok=True)
    cats1 = json.load(open(os.path.join(REPO, 'components', 'category1.json'), encoding='utf-8'))
    palette, titles = load_seed()
    tml = live_tml() if asof else {}
    index = json.load(open(os.path.join(BASE, 'raw', 'index.json'), encoding='utf-8'))
    made, notes = set(), []
    for sid in sorted(index):
        if ids and sid not in ids:
            continue
        n = 0
        for code, rows in read_items(os.path.join(BASE, 'raw', sid + '.csv.gz')):
            if asof and code not in tml:
                continue
            r = make_item(code, rows, cats1, titles, palette, tml.get(code), notes)
            if r is None:
                continue
            dump(r[0], os.path.join(out, 'citjson2', code + '_int.json'))
            dump(r[1], os.path.join(out, 'citjson2', code + '_ssg.json'))
            made.add(code)
            n += 1
        print(f'  {sid} {index[sid]["kind"]} {index[sid]["title"]}: {n} 項目', flush=True)
    for s in notes[:20]:
        print('  注意:', s)
    if ids:
        return
    kept = 0   # e-Stat から無くなった項目は、公開中の控えを引き継ぐ（項目を減らさない）
    for p in glob.glob(os.path.join(BASE, 'live', 'citjson2', '*.json')):
        n = os.path.basename(p)
        if n.rsplit('_', 1)[0] not in made:
            d = json.load(open(p, encoding='utf-8'))
            if isinstance(d['def'].get('tml'), str):
                d['def']['tml'] = [d['def']['tml']]
            dump(d, os.path.join(out, 'citjson2', n))
            kept += 1
    npath, ncity = make_lists(out, cats1)
    print(f'作った項目 {len(made)}、控えから引き継いだファイル {kept}、一覧の項目 {npath}、市区町村 {ncity}')
    print('出力:', out)


def main_from_live():
    out = os.path.join(BASE, 'out_check')
    os.makedirs(os.path.join(out, 'citjson2'), exist_ok=True)
    cats1 = json.load(open(os.path.join(REPO, 'components', 'category1.json'), encoding='utf-8'))
    palette, titles = load_seed()
    n = 0
    for p in sorted(glob.glob(os.path.join(BASE, 'live', 'citjson2', '*_int.json'))):
        code = os.path.basename(p)[:-9]
        r = from_live(code, cats1, titles, palette)
        if r is None:
            print('  作れない:', code)
            continue
        dump(r[0], os.path.join(out, 'citjson2', code + '_int.json'))
        dump(r[1], os.path.join(out, 'citjson2', code + '_ssg.json'))
        n += 1
    npath, ncity = make_lists(out, cats1)
    print(f'公開中の控えの値から作り直した項目 {n}、一覧の項目 {npath}、市区町村 {ncity}')
    print('出力:', out)


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    main(sys.argv[1:])

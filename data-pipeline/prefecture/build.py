"""都道府県ランキングの JSON を作る（pr2.R と同じ計算）。

    python build.py                # raw/ の全部の表から out/ に作る
    python build.py --asof-live    # 照合用。公開中の控え（live/）の最新年までで止めて out_check/ に作る
    python build.py 0000010101     # 表を指定（pr2json2 だけ作る）
作るもの（<STATJA_DATA_DIR>/prefecture/out/）:
    pr2json2/<項目コード>_int.json   全年（表・値・線グラフ）
    pr2json2/<項目コード>_ssg.json   最新年だけ
    pr2cur/<分野>.json               分野ごとの一覧（上位3・最下位）
    pr2info/<県>_<分野>.json         県ごとの一覧
    pr2_path.json                    ページの一覧（リポジトリ components/pr2_path/ に置くもの）
項目の一覧と表示する・しない（show）はリポジトリの components/pr2_path/link.csv、分野は components/category1.json。

R（jsonlite）の癖をそのまま写している所:
  - その年に欠損が1つでもあると、その年の値は全部「文字」になる（"12.3"）。
  - 平均・中央値・順位・前年比・前年差は文字。線グラフの欠損は "NA"。
  - 数値は小数4桁まで。
  - def.tml は、年が1つだけの項目で公開中は文字（"2017"）だが、ページが配列として読むので配列（["2017"]）にする。
"""
import csv
import glob
import gzip
import json
import math
import os
import sys
import unicodedata
from decimal import Decimal

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..'))
DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
BASE = os.path.join(DATA, 'prefecture')
NAN = float('nan')

TD_LT = ['全国', '北海道', '青森県', '岩手県', '宮城県', '秋田県', '山形県', '福島県', '茨城県', '栃木県', '群馬県', '埼玉県', '千葉県', '東京都', '神奈川県', '新潟県', '富山県', '石川県', '福井県', '山梨県', '長野県', '岐阜県', '静岡県', '愛知県', '三重県', '滋賀県', '京都府', '大阪府', '兵庫県', '奈良県', '和歌山県', '鳥取県', '島根県', '岡山県', '広島県', '山口県', '徳島県', '香川県', '愛媛県', '高知県', '福岡県', '佐賀県', '長崎県', '熊本県', '大分県', '宮崎県', '鹿児島県', '沖縄県']
TD_ET = ['Zenkoku', 'Hokkaido', 'Aomori', 'Iwate', 'Miyagi', 'Akita', 'Yamagata', 'Fukushima', 'Ibaraki', 'Tochigi', 'Gunma', 'Saitama', 'Chiba', 'Tokyo', 'Kanagawa', 'Niigata', 'Toyama', 'Ishikawa', 'Fukui', 'Yamanashi', 'Nagano', 'Gifu', 'Shizuoka', 'Aichi', 'Mie', 'Shiga', 'Kyoto', 'Osaka', 'Hyogo', 'Nara', 'Wakayama', 'Tottori', 'Shimane', 'Okayama', 'Hiroshima', 'Yamaguchi', 'Tokushima', 'Kagawa', 'Ehime', 'Kochi', 'Fukuoka', 'Saga', 'Nagasaki', 'Kumamoto', 'Oita', 'Miyazaki', 'Kagoshima', 'Okinawa']
REGIONS = (('北海道・東北', 1, 7), ('関東', 8, 14), ('中部', 15, 23), ('関西', 24, 30), ('中国・四国', 31, 39), ('九州・沖縄', 40, 47))


def short_name(x):
    return x if x in ('全国', '北海道') else x[:-1]


# ---------- R と同じ数の扱い ----------

def num(s):
    """as.numeric。数でなければ None（NA）。"""
    if s is None:
        return None
    try:
        v = float(s)
    except (TypeError, ValueError):
        return None
    return None if math.isnan(v) else v


def is_na(x):
    return x is None or (isinstance(x, float) and math.isnan(x))


def rchar(x):
    """as.character(数)。有効15桁、指数表記なし（options(scipen=999)）。"""
    if x is None:
        return None
    if math.isnan(x):
        return 'NaN'
    if math.isinf(x):
        return 'Inf' if x > 0 else '-Inf'
    if x == int(x) and abs(x) < 1e15:
        return str(int(x))
    return format(Decimal('%.15g' % x), 'f')


def signif3(x):
    """signif(x, 3)。R と同じく、10 の累乗を掛けてから偶数丸めする。"""
    if x == 0 or math.isinf(x) or math.isnan(x):
        return x
    sgn, a = (-1.0 if x < 0 else 1.0), abs(x)
    e10 = 2 - math.floor(math.log10(a))
    if e10 > 0:
        p = 10.0 ** e10
        return sgn * (round(a * p) / p)
    p = 10.0 ** (-e10)
    return sgn * (round(a / p) * p)


def format2(x, y):
    """R の format2: 目安 y が 1000 以上なら整数に、未満なら有効3桁に丸める。"""
    if x is None:
        return None
    if math.isnan(x) or math.isinf(x):
        return x
    return float(round(x)) if y >= 1000 else signif3(x)


def rround(x, d):
    """round(x, d)。R 4 と同じく、下と上の候補のうち近いほう（同じなら偶数）を選ぶ。"""
    if x is None or math.isnan(x) or math.isinf(x):
        return x
    if x < 0:
        return -rround(-x, d)
    p = 10.0 ** d
    x10 = p * x
    i = math.floor(x10)
    xd, xu = i / p, math.ceil(x10) / p
    du, dd = xu - x, x - xd
    return xd if (dd < du or (dd == du and i % 2 == 0)) else xu


def jnum(x):
    """toJSON の数（小数4桁まで）。NA は "NA"。"""
    if x is None:
        return 'NA'
    if isinstance(x, float):
        if math.isnan(x):
            return 'NaN'
        if math.isinf(x):
            return 'Inf' if x > 0 else '-Inf'
        if x == int(x):
            return int(x)
        r = round(x, 4)
        return int(r) if r == int(r) else r
    return x


def col(values):
    """データフレームの1列を JSON にするときの形。NA が1つでもあれば列全体が文字になり、NA は ""。"""
    if any(is_na(v) for v in values):
        return ['' if is_na(v) else rchar(v) for v in values]
    return [jnum(v) for v in values]


def plusminus(s):
    v = num(s) if s != '' else None
    if v is None:
        return 'ne1'
    return 'pl1' if v > 0 else 'mi1' if v < 0 else 'ne1'


_HALF_KANA = {}
for _c in range(0xFF61, 0xFFA0):
    _HALF_KANA.setdefault(unicodedata.normalize('NFKC', chr(_c)), chr(_c))


def halfwidth(s):
    """ICU の Fullwidth-Halfwidth（全角英数記号 → 半角、カタカナ → 半角カタカナ）。"""
    out = []
    for ch in s:
        o = ord(ch)
        if 0xFF01 <= o <= 0xFF5E:
            out.append(chr(o - 0xFEE0))
        elif ch == '\u3000':
            out.append(' ')
        elif ch in _HALF_KANA:
            out.append(_HALF_KANA[ch])
        elif 0x30A1 <= o <= 0x30FA:  # 濁点・半濁点つきのカタカナ
            d = unicodedata.normalize('NFD', ch)
            out.append(_HALF_KANA.get(d[0], d[0]) + ''.join({'\u3099': 'ﾞ', '\u309A': 'ﾟ'}.get(c, c) for c in d[1:]))
        else:
            out.append(ch)
    return ''.join(out)


def unit2(u):
    return halfwidth(u).replace('‐', '')


def dump(obj, path):
    with open(path, 'w', encoding='utf-8', newline='\n') as f:
        f.write(json.dumps(obj, ensure_ascii=False, separators=(',', ':')) + '\n')


def unbox(v):
    """toJSON(auto_unbox=TRUE): 長さ1の並びは1つの値になる。"""
    return v[0] if isinstance(v, list) and len(v) == 1 else v


# ---------- 材料 ----------

def load_seed():
    palette = json.load(open(os.path.join(HERE, 'seed', 'palette.json'), encoding='utf-8'))
    titles = {}
    with open(os.path.join(HERE, 'seed', 'titles.tsv'), encoding='utf-8', newline='') as f:
        for r in csv.DictReader(f, delimiter='\t'):
            titles[r['raw']] = (r['link'] or r['raw'], r['txt'] or r['raw'])
    return palette, titles


def read_table(path):
    """表を読み、項目コードごとの行に分ける。{コード: [(項目名, 地域コード, 地域名, 時間コード, 単位, 値)]}"""
    cats = {}
    with gzip.open(path, 'rt', encoding='utf-8', newline='') as f:
        rd = csv.reader(f)
        next(rd)
        for r in rd:
            if len(r) < 10:
                continue
            code = r[2].replace('#', '')
            cats.setdefault(code, []).append((r[3].replace('#', ''), int(r[4]), r[5], int(r[6]), r[8], r[9]))
    return cats


def prefecture_ref(palette):
    ref = {}
    for i in range(1, 48):
        ref['s%02d' % i] = {'jiscode': '%02d' % i, 'td_name': TD_LT[i], 'td_et': TD_ET[i], 'td_sq': 's%02d' % i,
                            'short_name': short_name(TD_LT[i]), 'color': palette[i]}
    return ref


# ---------- 1項目 ----------

def make_item(code, rows, cats1, titles, palette, tmax=None, notes=None):
    """1項目の (int, ssg) を作る。作れないときは None。tmax を渡すとその年までで止める（照合用）。"""
    if tmax:
        rows = [r for r in rows if str(r[3])[:4] <= tmax]
    if not rows:
        return None
    n_area = len({r[2] for r in rows})
    if n_area < 10 or n_area >= 50:
        return None
    title3 = rows[0][0].split('_')[-1]
    title_link, title_txt = titles.get(title3, (title3, title3))
    allv = [v for v in (num(r[5]) for r in rows if r[1] != 0) if v is not None]
    if not allv:
        return None
    vmx, vmn = max(allv), min(allv)

    by_time = {}
    for r in rows:
        by_time.setdefault(r[3], []).append(r)
    times = sorted(by_time)
    val_ls, tab_ls, lin_ls, tml = {}, {}, [], []
    past = None      # 1つ前に作った年の (値, 順位)。R と同じく行の位置で引き算する
    last = None
    for j, t in enumerate(times):
        t1 = by_time[t]
        if all(num(r[5]) is None for r in t1):
            continue
        if len({r[2] for r in t1}) < 10:
            continue
        got = {}
        for r in t1:
            got.setdefault('%05d' % r[1], r)
        jis = sorted(k[:2] for k in got)
        src = [got[k] for k in sorted(got)]
        t2 = [(jc, src[jis.index(jc)]) for jc in ('%02d' % i for i in range(48)) if jc in jis]
        codes = [jc for jc, _ in t2]
        if '00' not in codes:
            if notes is not None:
                notes.append(f'{code} {str(t)[:4]}: 全国の行が無い（R では止まる所）。この項目は作らない')
            return None
        value = [num(r[5]) for _, r in t2]
        nz = [i for i, jc in enumerate(codes) if jc != '00']
        nzv = [value[i] for i in nz if value[i] is not None]
        if not nzv:
            continue
        value_max, value_min = max(nzv), min(nzv)
        if vmx == vmn:
            area_pro = [None] * len(t2)
        else:
            area_pro = [None if v is None else rround((v - vmn) / (vmx - vmn) * 100, 2) for v in value]
        m = math.fsum(nzv) / len(nzv)
        s = sorted(nzv)
        md = s[len(s) // 2] if len(s) % 2 else (s[len(s) // 2 - 1] + s[len(s) // 2]) / 2
        mean_c, median_c = rchar(format2(m, m)), rchar(format2(md, md))
        rank = [None] * len(t2)
        n_na = 0
        for i in nz:  # rank(-値, ties.method='min')。値の無い県は、出てきた順に最下位から後ろの順位になる
            if value[i] is not None:
                rank[i] = 1 + sum(1 for k in nz if value[k] is not None and value[k] > value[i])
            else:
                n_na += 1
                rank[i] = len(nzv) + n_na
        time4 = str(t)[:4]
        last_dif = last_pro = last_ran = [''] * len(t2)
        if j != 0 and past is not None:
            pv, pr = past
            if len(pv) != len(t2) and notes is not None:
                notes.append(f'{code} {time4}: 前の年と行数が違う（{len(pv)} → {len(t2)}）')
            n = min(len(pv), len(t2))
            dif = [None if value[i] is None or pv[i] is None else value[i] - pv[i] for i in range(n)]
            dif += [None] * (len(t2) - n)
            ok = [d for d in dif if d is not None]
            if ok:
                dm = math.fsum(ok) / len(ok)
                last_dif = ['' if d is None else rchar(format2(d, dm)) for d in dif]
                last_pro = []
                for i, d in enumerate(dif):
                    if d is None:
                        last_pro.append('')
                    elif pv[i] == 0:  # 0 で割る。元の値が "-0.0" のときは符号が逆になる
                        sg = d * math.copysign(1.0, pv[i])
                        last_pro.append('NaN' if d == 0 else 'Inf' if sg > 0 else '-Inf')
                    else:
                        last_pro.append(rchar(rround(d / pv[i] * 100, 2)))
                last_ran = ['' if i >= n or rank[i] is None or pr[i] is None else str(rank[i] - pr[i]) for i in range(len(t2))]
        zen = value[codes.index('00')]
        u2 = unit2(t2[0][1][4])
        if zen is not None and value_max < zen:
            ad2, ut2, sv = '割合', '%', jnum(zen)
        else:
            ad2, ut2, sv = '平均との差', u2, ''
        value_c, area_c = col(value), col(area_pro)
        rank_c = ['' if r is None else str(r) for r in rank]
        order = sorted(nz, key=lambda i: (value[i] is None, -(value[i] or 0)))
        data = []
        for i in order:
            sq = 's' + codes[i]
            data.append({'r': rank_c[i], 'p': [TD_LT[int(codes[i])], sq], 'v': [value_c[i], area_c[i], sq],
                         'd': last_pro[i], 'f': last_dif[i], 'n': last_ran[i]})
        tab = {'columns': [{'Header': '順位', 'accessor': 'r'}, {'Header': '都道府県', 'accessor': 'p'},
                           {'Header': title_link, 'accessor': 'v'}, {'Header': '前年比', 'accessor': 'd'}],
               'data': data}
        val = {'tm': time4, 'sv': sv, 'mn': mean_c, 'md': median_c, 'mx': jnum(value_max), 'mn.1': jnum(value_min)}
        lin = {'y': int(time4), '平均': jnum(num(mean_c))}
        for i, jc in enumerate(codes):
            lin[short_name(TD_LT[int(jc)])] = jnum(value[i])
        tab_ls[time4], val_ls[time4] = tab, val
        lin_ls.append(lin)
        tml.append(time4)
        # 欠損のある年は値の列が文字になり、次の年に数へ戻すので "-0" は 0 になる
        pval = [None if x is None else x + 0.0 if x != 0 else 0.0 for x in value] if any(x is None for x in value) else value
        past = (pval, rank)
        last = dict(t2=t2, codes=codes, order=order, value_c=value_c, rank_c=rank_c, last_pro=last_pro,
                    last_ran=last_ran, u2=u2, ut2=ut2, ad2=ad2, sv=sv, mean=mean_c, median=median_c, tab=tab, val=val)
    if last is None:
        return None
    o, codes, t2 = last['order'], last['codes'], last['t2']
    top3 = o[:3] + o[-3:]
    c1 = next((c for c in cats1 if c['alpha'] == code[0]), None)
    if c1 is None:
        return None
    d = {
        'cat': code, 'lnk': c1['link'], 'nam': c1['name'],
        'tl1': title3, 'tl2': title3, 'tl3': title_link, 'tl4': title_txt,
        'ut0': t2[o[0]][1][4], 'ut1': last['u2'], 'ut2': last['ut2'], 'ad2': last['ad2'],
        'vmx': jnum(vmx), 'vmn': jnum(vmn), 'sum': last['sv'], 'mea': last['mean'], 'med': last['median'],
        'tml': tml, 'tmn': tml[0], 'tmx': tml[-1],
        'pre': [t2[i][1][2] for i in top3],
        'val': [last['value_c'][i] for i in top3],
        'img': ['s' + codes[i] for i in top3],
        'rnk': [last['rank_c'][i] for i in top3],
        'lpr': [last['last_pro'][i] for i in top3],
        'prc': [plusminus(last['last_pro'][i]) for i in top3],
        'ran': [last['last_ran'][i] for i in top3],
    }
    names = ['平均'] + [short_name(TD_LT[int(jc)]) for jc in codes]
    line = {'disable': ['平均', '全国'] + [short_name(TD_LT[int(codes[i])]) for i in o[3:]],
            'color': {n: palette[k] for k, n in enumerate(names)}, 'data': lin_ls}
    ref = prefecture_ref(palette)
    return ({'def': d, 'val': val_ls, 'tab': tab_ls, 'lin': line, 'ref': ref},
            {'def': d, 'val': {tml[-1]: last['val']}, 'tab': {tml[-1]: last['tab']}, 'ref': ref})


# ---------- 一覧（pr2_path / pr2cur / pr2info）----------

def read_links():
    with open(os.path.join(REPO, 'components', 'pr2_path', 'link.csv'), encoding='utf-8', newline='') as f:
        return list(csv.DictReader(f))


def make_path(cats1, links):
    path, refs, sub = [], {}, {}
    zurls = [r['url'] for r in links if r['alpha'] == 'Z']
    for h, c in enumerate(cats1):
        mine = [r for r in links if r['link'] == c['link']]
        c2s = {}
        for i, name1 in enumerate(dict.fromkeys(r['name1'] for r in mine)):
            ti = c['alpha'] + str(i + 1)
            ids = []
            for r in mine:
                if r['name1'] == name1 and r['show'] == 'T':
                    path.append({'params': {'id': r['url'], 'nm': r['name3'], 'c1': c['alpha'], 'c2': ti}})
                    ids.append(r['url'])
            c2s[ti] = {'nm2': name1, 'url': unbox(ids)}
        refs[c['alpha']] = {'params': {'lnk': c['link'], 'nam': c['name'], 'c2s': c2s}}
        sub['Z' + str(h + 1)] = {'nm2': c['name'], 'url': unbox([u for u in zurls if u[0] == c['alpha']])}
    refs = {'Z': {'params': {'lnk': 'category', 'nam': '主要', 'c2s': sub}}, **refs}
    pref = {}
    for i in range(1, 48):
        region = next(n for n, a, b in REGIONS if a <= i <= b)
        pref['s%02d' % i] = {'td_nm': '%02d' % i, 'td_lt': TD_LT[i], 'td_et': TD_ET[i], 'td_sq': 's%02d' % i,
                             'short_name': short_name(TD_LT[i]), 'region': region}
    return {'path': path, 'refs': refs, 'pref': pref}


def make_cur_info(out, pathj):
    """pr2cur/<分野>.json と pr2info/<県>_<分野>.json。最新年のファイル（_ssg）から作る。"""
    os.makedirs(os.path.join(out, 'pr2cur'), exist_ok=True)
    os.makedirs(os.path.join(out, 'pr2info'), exist_ok=True)
    pref = pathj['pref']
    missing = []
    for ref in pathj['refs'].values():
        lnk = ref['params']['lnk']
        cur, items = [], []
        for c2, g in ref['params']['c2s'].items():
            urls = g['url'] if isinstance(g['url'], list) else [g['url']]
            for u in urls:
                p = os.path.join(out, 'pr2json2', u + '_ssg.json')
                if not os.path.exists(p):
                    missing.append(u)
                    continue
                s = json.load(open(p, encoding='utf-8'))
                d = s['def']
                cur.append({'u': u, 'y': d['tmx'], 'n': d['ut1'], 'd': d['tl1'],
                            'i': [d['img'][k] for k in (0, 1, 2, 5)], 'v': [d['val'][k] for k in (0, 1, 2, 5)],
                            'r': [d['rnk'][k] for k in (0, 1, 2, 5)]})
                rows = {r['p'][1]: r for r in next(iter(s['tab'].values()))['data']}
                items.append((u, d, rows, c2))
        dump({'cur': cur, 'ref': pref}, os.path.join(out, 'pr2cur', lnk + '.json'))
        for sq in pref:
            info = []
            for u, d, rows, c2 in items:
                r = rows.get(sq)
                e = {'u': u, 'n': d['tl1']}
                if r is not None:
                    e['r'], e['v'] = r['r'], r['v'][0]
                e.update({'t': d['ut1'], 'i': d['tmx'], 'c1': c2[0], 'c2': c2})
                info.append(e)
            dump(info, os.path.join(out, 'pr2info', f'{sq}_{lnk}.json'))
    return missing


# ---------- 全体 ----------

def live_tmx():
    """公開中の控えの、項目ごとの最新年。"""
    out = {}
    for p in glob.glob(os.path.join(BASE, 'live', 'pr2json2', '*_ssg.json')):
        try:
            out[os.path.basename(p)[:-9]] = json.load(open(p, encoding='utf-8'))['def']['tmx']
        except Exception:
            pass
    return out


def main(args):
    asof = '--asof-live' in args
    ids = [a for a in args if not a.startswith('-')]
    out = os.path.join(BASE, 'out_check' if asof else 'out')
    os.makedirs(os.path.join(out, 'pr2json2'), exist_ok=True)
    cats1 = json.load(open(os.path.join(REPO, 'components', 'category1.json'), encoding='utf-8'))
    palette, titles = load_seed()
    tmx = live_tmx() if asof else {}
    index = json.load(open(os.path.join(BASE, 'raw', 'index.json'), encoding='utf-8'))
    made, notes = set(), []
    for sid in sorted(index):
        if ids and sid not in ids:
            continue
        cats = read_table(os.path.join(BASE, 'raw', sid + '.csv.gz'))
        n = 0
        for code, rows in cats.items():
            if asof and code not in tmx:
                continue
            r = make_item(code, rows, cats1, titles, palette, tmx.get(code), notes)
            if r is None:
                continue
            dump(r[0], os.path.join(out, 'pr2json2', code + '_int.json'))
            dump(r[1], os.path.join(out, 'pr2json2', code + '_ssg.json'))
            made.add(code)
            n += 1
        print(f'  {sid} {index[sid]["kind"]} {index[sid]["title"]}: {n} 項目', flush=True)
    for s in notes[:20]:
        print('  注意:', s)
    if ids:
        return
    # e-Stat から無くなった項目は、公開中の控えをそのまま引き継ぐ（項目を減らさない）
    kept = 0
    for p in glob.glob(os.path.join(BASE, 'live', 'pr2json2', '*.json')):
        n = os.path.basename(p)
        if n.rsplit('_', 1)[0] not in made:
            d = json.load(open(p, encoding='utf-8'))
            if isinstance(d['def'].get('tml'), str):
                d['def']['tml'] = [d['def']['tml']]
            dump(d, os.path.join(out, 'pr2json2', n))
            kept += 1
    pathj = make_path(cats1, read_links())
    dump(pathj, os.path.join(out, 'pr2_path.json'))
    missing = make_cur_info(out, pathj)
    print(f'作った項目 {len(made)}、控えから引き継いだファイル {kept}、一覧にあるのにデータが無い項目 {len(missing)} {missing[:10]}')
    print('出力:', out)


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    main(sys.argv[1:])

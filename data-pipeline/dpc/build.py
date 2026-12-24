"""cache から、サイトが読む JSON 一式を作る（dpc2.R の後半に相当）。

    python build.py                 # 既定: R スクリプトの不具合を直した版
    python build.py --compat        # R スクリプトの出力をそのまま再現（公開中データとの突き合わせ用）
    python build.py --out out_test  # 出力先を変える（<STATJA_DATA_DIR>/dpc/ の下）
出力: <STATJA_DATA_DIR>/dpc/out/
    retable/<did>_ssg.json, <did>_all.json     病気ごとの病院ランキング
    hospital3/<fid>_ssg.json, <fid>_int.json   病院ごとのページ
    rank/<年度>_<名前>.json, <名前>.json        病床数・救急車などのランキング
    link/*.json                                一覧（サイトの public/comp/data/link/ に置くもの）
--compat と既定の違い（README の「R スクリプトから直した点」）:
    1. ランキングと病院一覧の都道府県を、正しい行から取る
    2. 病床数の列を、位置ではなく見出しで対応づける（2024年度から列が1つ増えたため）
    3. MDC別の患者数・在院日数ランキングを出力する（R では病院の対応づけ列が無く、空になっていた）。
       全疾患の患者数（patient_m00）と、二次医療圏の名前（ntn）も以前の版と同じように入れる
    4. 病院ページの救急車などの値を、行の位置ではなく病院の番号で対応づける
"""
import copy
import glob
import hashlib
import json
import math
import os
import pickle
import re
import sys
import unicodedata
from collections import Counter, defaultdict

DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
BASE = os.path.join(DATA, 'dpc')
CACHE = os.path.join(BASE, 'cache')
SEED = os.path.join(BASE, 'seed')
REF_YEAR = 2021          # 病院の番号（fid＝URL）の元にする年度。変えると URL が変わるので動かさない

TD_LT = ["全国", "北海道", "青森県", "岩手県", "宮城県", "秋田県", "山形県", "福島県", "茨城県", "栃木県", "群馬県", "埼玉県", "千葉県", "東京都", "神奈川県", "新潟県", "富山県", "石川県", "福井県", "山梨県", "長野県", "岐阜県", "静岡県", "愛知県", "三重県", "滋賀県", "京都府", "大阪府", "兵庫県", "奈良県", "和歌山県", "鳥取県", "島根県", "岡山県", "広島県", "山口県", "徳島県", "香川県", "愛媛県", "高知県", "福岡県", "佐賀県", "長崎県", "熊本県", "大分県", "宮崎県", "鹿児島県", "沖縄県"]
TD_ET = ["Zenkoku", "Hokkaido", "Aomori", "Iwate", "Miyagi", "Akita", "Yamagata", "Fukushima", "Ibaraki", "Tochigi", "Gunma", "Saitama", "Chiba", "Tokyo", "Kanagawa", "Niigata", "Toyama", "Ishikawa", "Fukui", "Yamanashi", "Nagano", "Gifu", "Shizuoka", "Aichi", "Mie", "Shiga", "Kyoto", "Osaka", "Hyogo", "Nara", "Wakayama", "Tottori", "Shimane", "Okayama", "Hiroshima", "Yamaguchi", "Tokushima", "Kagawa", "Ehime", "Kochi", "Fukuoka", "Saga", "Nagasaki", "Kumamoto", "Oita", "Miyazaki", "Kagoshima", "Okinawa"]
NIC_A = ['神経系', '眼科', '耳鼻科', '呼吸器科', '循環器系', '消化器系', '整形外科', '皮膚科', '乳腺系', '内分泌代謝', '泌尿器系', '産婦人科', '血液・免疫', '新生児', '小児科', '外傷・中毒', '精神科', 'その他']   # 病気一覧用（R の呼び方。--compat のときだけ使う）
NIC_B = ['神経系', '眼科', '耳鼻科', '呼吸器系', '循環器系', '消化器系', '整形外科', '皮膚科', '乳腺系', '内分泌系', '泌尿器系', '産婦人科', '血液系', '新生児', '小児科', '外傷など', '精神科', 'その他']       # 病院ページ・MDC一覧用
HEADER = {'ll': '合計', '01': '手術(01)', '02': '手術(02)', '03': '手術(03)', '04': '手術(04)', '05': '手術(05)', '06': '手術(06)', '07': '手術(07)', '97': 'その他手術', 'on': '手術なし'}
KZ = ['non', 'yes', 'all', 'd97', 'd01', 'd02', 'd03', 'd04', 'd05', 'd06']
BED_POS = {'sts': 3, 'dpi': 6, 'dpb': 7, 'dpk': 8, 'dpp': 9, 'bre': 10, 'bti': 11, 'bps': 12, 'bry': 13, 'bke': 14, 'bll': 15, 'tst': 16}   # R の X3, X6… （1始まり）
BED_HEAD = {'sts': '市町村番号', 'dpi': '病院類型', 'dpb': 'DPC算定病床数', 'dpk': 'DPC算定病床の入院基本料', 'dpp': 'DPC算定病床割合', 'bre': '回復期リハビリテーション', 'bti': '地域包括ケア', 'bps': '精神病床数', 'bry': '療養病床数', 'bke': '結核病床数', 'bll': '病床総数', 'tst': '提出月数'}


def col(h, a):
    return {'Header': h, 'accessor': a}


def two(title, cols):
    return [col('都道府県', 'shn'), col('病院名', 'hs2'), {'Header': title, 'columns': [col(h, a) for h, a in cols]}]


BED_COLUMNS = [col('順位', 'bnk'), col('都道府県', 'shn'), col('病院名', 'hs2'),
               {'Header': '病床数(ベッド数)', 'columns': [col('総病床', 'bll'), col('DPC病床', 'dpb'), col('リハビリ', 'bre'), col('地域包括', 'bti'), col('精神科', 'bps'), col('療養', 'bry'), col('結核', 'bke')]}]
EE = [
    dict(mdc='ambulance', table='ambulance', mdn='救急車搬送による入院数', sub=0, nsmall=[1, 1], multi=[1, 100],
         cols=['amn', 'amr'], names=[['救急車による搬送1カ月当たりの数'], ['救急車による搬送の率']],
         columns=two('救急車搬送による入院', [('月平均数', 'amn'), ('割合', 'amr')])),
    dict(mdc='emergent', table='emergent', mdn='予定外・救急入院数', sub=0, nsmall=[1] * 4, multi=[1, 100, 1, 100],
         cols=['e1n', 'e1r', 'e2n', 'e2r'], names=[['予定外入院1カ月当たりの数'], ['予定外入院の率'], ['救急医療入院1カ月当たりの数'], ['救急医療入院の率']],
         columns=[col('都道府県', 'shn'), col('病院名', 'hs2'),
                  {'Header': '予定外入院', 'columns': [col('月平均数', 'e1n'), col('割合', 'e1r')]},
                  {'Header': '救急医療入院', 'columns': [col('月平均数', 'e2n'), col('割合', 'e2r')]}]),
    dict(mdc='outcome', table='outcome', mdn='退院時転帰', sub=1, nsmall=[2] * 7, multi=[100] * 7,
         cols=['o01', 'o02', 'o03', 'o04', 'o05', 'o06', 'o07'],
         names=[['治癒・軽快'], ['寛解'], ['不変'], ['増悪'], ['医療資源を最も投入した傷病による死亡'], ['医療資源を最も投入した傷病以外による死亡'], ['その他']],
         columns=two('退院時転帰', [('治癒・軽快', 'o01'), ('寛解', 'o02'), ('不変', 'o03'), ('増悪', 'o04'), ('医療資源病名による死亡', 'o05'), ('医療資源病名以外の死亡', 'o06'), ('その他', 'o07')])),
    dict(mdc='readmission', table='readmission', mdn='再入院の状況', sub=1, nsmall=[2] * 5, multi=[100] * 5,
         cols=['r01', 'r02', 'r03', 'r04', 'r05'],
         names=[['再入院'], ['同一疾患での4週間以内の再入院'], ['同一疾患での4週間を超えての再入院', '同一疾患での4週間以降の再入院'],
                ['異なる疾患での4週間以内の再入院'], ['異なる疾患での4週間を超えての再入院', '異なる疾患での4週間以降の再入院']],
         columns=two('再入院率', [('全て', 'r01'), ('同一疾患・4週以内', 'r02'), ('同一疾患・4週超', 'r03'), ('別疾患・4週以内', 'r04'), ('別疾患・4週超', 'r05')])),
    dict(mdc='referrel', table='referrel', mdn='他院よりの紹介入院数', sub=0, nsmall=[1, 1], multi=[1, 100],
         cols=['rfn', 'rfr'], names=[['他院よりの紹介あり1カ月当たりの数'], ['他院よりの紹介ありの率']],
         columns=two('他院よりの紹介による入院', [('月平均数', 'rfn'), ('割合', 'rfr')])),
    dict(mdc='route', table='route', mdn='入院経路', sub=1, nsmall=[2] * 5, multi=[100] * 5,
         cols=['h01', 'h02', 'h03', 'h04', 'h05'],
         names=[['家庭からの入院'], ['他の病院・診療所の病棟からの転院'], ['介護施設・福祉施設に入所中'], ['院内で出生'], ['その他']],
         columns=two('入院経路の割合', [('家庭', 'h01'), ('転院', 'h02'), ('介護・福祉施設', 'h03'), ('院内出生', 'h04'), ('その他', 'h05')])),
    dict(mdc='discharge', table='discharge', mdn='退院先', sub=1, nsmall=[2] * 9, multi=[100] * 9,
         cols=['d01', 'd02', 'd03', 'd04', 'd05', 'd06', 'd07', 'd08', 'd09'],
         names=[['家庭への退院(当院に通院)'], ['家庭への退院(他院への通院)'], ['家庭への退院(その他)'], ['他の病院・診療所への転院'], ['介護老人保健施設に入所'],
                ['介護老人福祉施設に入所'], ['社会福祉施設、有料老人ホーム等に入所'], ['終了(死亡等)'], ['その他']],
         columns=two('退院先の割合', [('家庭・当院通院', 'd01'), ('家庭・他院通院', 'd02'), ('家庭・その他', 'd03'), ('転院', 'd04'), ('介護老人保健施設', 'd05'), ('介護老人福祉施設', 'd06'), ('有料老人ホーム等', 'd07'), ('死亡・終了', 'd08'), ('その他', 'd09')])),
]
APN_FROM = [('ambulance', 'amn', 'amr'), ('emergent', 'e1n', 'e1r'), ('emergent', 'e2n', 'e2r'), ('referrel', 'rfn', 'rfr')]


# ---------- R と同じ振る舞いをさせるための小道具 ----------
def nm(s):
    """見出しの照合用（全角半角・空白・改行のゆれを無くす）"""
    return '' if s is None else re.sub(r'[\s.]+', '', unicodedata.normalize('NFKC', str(s)))


def blank(v):
    return v is None or (isinstance(v, str) and v.strip() == '')


def num(v):
    if blank(v) or isinstance(v, bool):
        return None
    if isinstance(v, (int, float)):
        return float(v)
    try:
        return float(str(v).strip())
    except ValueError:
        return None


def code(v):
    """告示番号など（文字として扱う）"""
    if blank(v):
        return None
    if isinstance(v, float) and v.is_integer():
        return str(int(v))
    return str(v)


def is_numstr(v):
    return num(v) is not None


def rchar(x):
    """R の as.character(数値)"""
    if x is None:
        return None
    if isinstance(x, str):
        return x
    if isinstance(x, float) and math.isinf(x):
        return 'Inf' if x > 0 else '-Inf'
    if float(x).is_integer() and abs(x) < 1e15:
        return str(int(x))
    return '%.15g' % x


def jnum(x):
    """jsonlite の数値出力（小数4桁まで。丸め方も jsonlite の modp_dtoa に合わせる）"""
    if x is None:
        return None
    x = float(x)
    if math.isinf(x) or math.isnan(x):
        return None
    if x.is_integer():
        return int(x)
    sign, x = (-1, -x) if x < 0 else (1, x)
    whole = int(x)
    tmp = (x - whole) * 10000
    frac = int(tmp)
    diff = tmp - frac
    if diff > 0.5 or (diff == 0.5 and (frac == 0 or frac & 1)):
        frac += 1
    y = round(sign * (whole + frac / 10000), 4)
    return int(y) if y.is_integer() else y


def fmt_vec(vals, nsmall):
    """R の format(x, nsmall=) をベクトルに使ったとき（桁をそろえて右寄せ）。None はそのまま。"""
    s = [None if v is None else f'{v:.{nsmall}f}' for v in vals]
    w = max((len(x) for x in s if x is not None), default=0)
    return [None if x is None else x.rjust(w) for x in s]


def fmt1(x):
    return None if x is None else f'{rnd(x, 1):.1f}'


def rnd(x, d):
    """R (4.0以降) の round(x, d)。10進で見てちょうど半分のときは偶数側へ丸める。"""
    if x is None:
        return None
    if d == 0:
        return float(round(x))
    sgn, x = (-1.0, -x) if x < 0 else (1.0, x)
    p = 10.0 ** d
    x10 = p * x
    i10 = math.floor(x10)
    xd, xu = i10 / p, math.ceil(x10) / p
    du, dd = xu - x, x - xd
    return sgn * (xd if (dd < du or (dd == du and i10 % 2 == 0)) else xu)


def sum1(xs):
    """NA を除いた合計（全部 NA なら None）。R の sum は拡張精度で足すので、誤差の出ない fsum を使う。"""
    xs = [x for x in xs if x is not None]
    return math.fsum(xs) if xs else None


def typed(vals):
    """R で NA を '' に置き換えた列の型: NA が1つでもあれば列全体が文字、無ければ数値のまま。"""
    if any(v is None for v in vals):
        return ['' if v is None else rchar(v) for v in vals]
    return [jnum(v) if isinstance(v, (int, float)) else v for v in vals]


def min_rank_desc(vals):
    """rank(-x, ties.method='min')。None は最後（1つずつ別の順位）。"""
    idx = [i for i, v in enumerate(vals) if v is not None]
    srt = sorted(vals[i] for i in idx)
    n = len(srt)
    out = [None] * len(vals)
    import bisect
    for i in idx:
        out[i] = n - bisect.bisect_right(srt, vals[i]) + 1
    k = n
    for i, v in enumerate(vals):
        if v is None:
            k += 1
            out[i] = k
    return out


def order_desc(keys):
    """R の order(x, decreasing=TRUE)（同値は元の順、NA は最後）"""
    a = [i for i, k in enumerate(keys) if k is not None]
    b = [i for i, k in enumerate(keys) if k is None]
    return sorted(a, key=lambda i: -keys[i]) + b


def order_asc(keys):
    a = [i for i, k in enumerate(keys) if k is not None]
    b = [i for i, k in enumerate(keys) if k is None]
    return sorted(a, key=lambda i: keys[i]) + b


def wavg(pairs):
    """重みつき平均。pairs は (重み, 値)。どちらかが無い組は除く。重みの合計が 0 なら None。"""
    ps = [(w, v) for w, v in pairs if w is not None and v is not None]
    n = math.fsum(w for w, _ in ps)
    return math.fsum(w * v for w, v in ps) / n if ps and n else None


def dup_groups(fids):
    """同じ病院（fid）が2行以上あるものだけ {fid: [行番号…]}"""
    g = defaultdict(list)
    for i, f in enumerate(fids):
        if f is not None:
            g[f].append(i)
    return {f: idx for f, idx in g.items() if len(idx) > 1}


def dump(obj, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))


def unbox(xs):
    """R のベクトル -> JSON（長さ1はそのまま値、それ以外は配列）"""
    return xs[0] if len(xs) == 1 else xs


# ---------- 本体 ----------
class Build:
    def __init__(self, compat=False, out='out', until=None):
        self.compat = compat
        self.out = os.path.join(BASE, out)
        years = sorted(int(os.path.basename(p)[:4]) for p in glob.glob(os.path.join(CACHE, '*.pkl')))
        if until:
            years = [y for y in years if y <= until]
        self.years = years
        self.last = years[-1]
        self.c = {}
        for y in years:
            with open(os.path.join(CACHE, f'{y}.pkl'), 'rb') as f:
                self.c[y] = pickle.load(f)
        seed = lambda n: json.load(open(os.path.join(SEED, n), encoding='utf-8'))
        self.iryoken = seed('iryoken.json')
        self.logo = seed('logo.json')
        self.icd = seed('icd.json')
        self.alt = seed('disease_name.json')
        self.td = []
        for i, name in enumerate(TD_LT):
            short = name if name in ('全国', '北海道') else name[:-1]
            self.td.append({'jiscode': f'{i:02d}', 'td_name': name, 'td_et': TD_ET[i], 'td_sq': f's{i:02d}', 'short_name': short, 'logo_url': self.logo.get(TD_ET[i])})
        self.td_by_short = {t['short_name']: t for t in self.td}

    # --- 施設概要表 ---
    def fac_rows(self, y):
        """R の read.xlsx(colNames=TRUE) で読んだ行（見出しの次から。空行は除く）"""
        rows = self.c[y]['facility']['rows']
        n = len(rows[0])
        return [list(r) + [None] * (n - len(r)) for r in rows[1:] if any(not blank(c) for c in r)]

    @staticmethod
    def dedup(rows):
        cnt = Counter(code(r[0]) for r in rows)
        return [r for r in rows if not (cnt[code(r[0])] > 1 and code(r[1]) == '-')]

    def make_facility0(self):
        last = self.last
        base = self.dedup(self.fac_rows(last))
        fac = [{'row': r, 'y': {last: code(r[0]), last - 1: code(r[1])}} for r in base]
        for y in reversed(self.years[:-1]):
            fc1 = self.dedup(self.fac_rows(y))
            first = {}
            for i, f in enumerate(fac):
                first.setdefault(f['y'].get(y), i)
                f['y'][y - 1] = '-'
            for r in fc1:
                i = first.get(code(r[0]))
                if i is not None and code(r[0]) is not None:
                    fac[i]['y'][y - 1] = code(r[1])
        return [f for f in fac if is_numstr(f['row'][0])]

    def make_fid_table(self):
        """病院の番号（fid）の表。REF_YEAR の告示番号を fid とし、以後に現れた病院は 900001 から順に振る。"""
        df = [{'c': [code(x) for x in r[:6]], 'fid': code(r[0]), 'y': {REF_YEAR: code(r[0])}} for r in self.fac_rows(REF_YEAR) if is_numstr(r[0])]
        for t in range(REF_YEAR + 1, self.last + 1):
            fc1 = [[code(x) for x in r[:6]] for r in self.fac_rows(t) if is_numstr(r[0])]
            fc2 = [r for r in fc1 if is_numstr(r[1])]
            fc3 = [r for r in fc1 if not is_numstr(r[1])]
            last_fid = df[-1]['fid']
            nxt = 900001 if len(last_fid) == 5 else int(last_fid) + 1
            new = [{'c': r, 'fid': str(nxt + i), 'y': {t: r[0]}} for i, r in enumerate(fc3)]
            prev = defaultdict(list)
            for i, d in enumerate(df):
                prev[d['y'].get(t - 1, '-')].append(i)
                d['y'][t] = '-'
            extra = []
            for r in fc2:
                nums = prev.get(r[1], [])
                if len(nums) > 1:      # 通番が同じ行が複数 → 市町村番号で1つに決める
                    by3 = [i for i in nums if df[i]['c'][2] == r[2]]
                    nums = by3[:1]
                if len(nums) == 1:
                    df[nums[0]]['y'][t] = r[0]
                else:                  # 引き継ぎ元が無い → 新しい番号を振る（古い URL は残す）
                    extra.append(r)
            base = (900001 if len(last_fid) == 5 else int(last_fid) + 1) + len(fc3)
            new += [{'c': r, 'fid': str(base + i), 'y': {t: r[0]}} for i, r in enumerate(extra)]
            for d in new:
                for yy in range(REF_YEAR, t):
                    d['y'][yy] = '-'
            df += new
        return df

    def assign_fid(self, fac, df):
        L, P = self.last, self.last - 1

        def first_index(keys):
            m = {}
            for i, k in enumerate(keys):
                m.setdefault(k, i)
            return m
        k3 = first_index([(d['y'].get(L), d['y'].get(P), d['c'][2]) for d in df])
        k2 = first_index([(d['y'].get(L), d['c'][2]) for d in df])
        k1 = first_index([(d['y'].get(L), d['y'].get(P)) for d in df])
        cnt = Counter(d['y'].get(L) for d in df)
        clean = first_index([d['y'].get(L) for d in df if not (cnt[d['y'].get(L)] > 1 and d['c'][1] != '-')])
        clean_rows = [d for d in df if not (cnt[d['y'].get(L)] > 1 and d['c'][1] != '-')]
        for f in fac:
            r = [code(x) for x in f['row'][:3]]
            i = k3.get((r[0], r[1], r[2]))
            if i is None:
                i = k2.get((r[0], r[2]))
            if i is None:
                i = k1.get((r[0], r[1]))
            if i is not None:
                f['fid'] = df[i]['fid']
            else:
                j = clean.get(r[0])
                f['fid'] = clean_rows[j]['fid'] if j is not None else None
        miss = [f['row'][0] for f in fac if f['fid'] is None]
        if miss:
            print('注意: 番号（fid）が決まらない病院があります:', miss[:10])

    def make_facility2(self, fac):
        fids = [f['fid'] for f in fac if f['fid'] is not None]
        if len(set(fids)) != len(fids):
            fac = sorted(fac, key=lambda f: (f['fid'] is None, f['fid'] or '', code(f['row'][1]) == '-'))
            seen, out = set(), []
            for f in fac:
                if f['fid'] in seen:
                    continue
                seen.add(f['fid'])
                out.append(f)
            fac = out
        return fac

    # --- 年度ごとの表に出てくる病院 → その年度の行を facility0 の行に対応づける ---
    def match_hosp(self, y, fac0):
        cur = [f['y'].get(y) for f in fac0]
        prev = [f['y'].get(y - 1, '-') for f in fac0]
        first, allidx, by_prev = {}, defaultdict(list), defaultdict(list)
        for i, k in enumerate(cur):
            first.setdefault(k, i)
            allidx[k].append(i)
            by_prev[prev[i]].append(i)
        oldest = (y == self.years[0])
        out = []
        for v1, x2, x3 in self.c[y]['hosp']:
            i = first.get(v1) if v1 is not None else None
            n = allidx.get(v1, [])
            if len(n) > 1 and not oldest:
                if x2 is None:
                    n = [j for j in n if prev[j] == '-']
                else:
                    n = by_prev.get(x2, [])
                i = n[0] if n else None
            out.append(None if i is None else fac0[i])
        return out

    def fid_for(self, y, x1, x2):
        """ある年度の告示番号（と通番）-> fid（施設概要表・救急車などの表で共通の対応づけ）"""
        m = self._cur.get(y)
        if m is None:
            first, allidx = {}, defaultdict(list)
            for i, f in enumerate(self.fac2):
                first.setdefault(f['y'].get(y), i)
                allidx[f['y'].get(y)].append(i)
            m = self._cur[y] = (first, allidx)
        first, allidx = m
        i = first.get(x1)
        n = allidx.get(x1, [])
        if len(n) > 1 and y != self.years[0]:
            n = [j for j in n if self.fac2[j]['y'].get(y - 1) == x2]
            if n:
                i = n[0]
        return None if i is None else self.fac2[i]['fid']

    # --- 救急車などの表 ---
    def info_table(self, y, e):
        rows = [list(r) for r in self.c[y][e['table']]['rows'] if any(not blank(c) for c in r)]
        head = rows[e['sub']]
        if e['sub'] == 0:                 # 結合された見出しを右へ埋める
            head = list(head)
            for i in range(1, len(head)):
                if blank(head[i]):
                    head[i] = head[i - 1]
        names = [nm(h) for h in head]
        idx = []
        for alts in e['names']:
            hit = [i for i, n in enumerate(names) if n in [nm(a) for a in alts]]
            if not hit:
                raise RuntimeError(f"{y}年度 {e['table']}: 列「{alts[0]}」が見つかりません")
            idx.append(hit[-1])           # 同じ名前の列が年度ごとに並ぶ → 最後（最新年度）
        data = [r for r in rows if is_numstr(r[0])]
        raw = {c: [num(r[i]) if i < len(r) else None for r in data] for c, i in zip(e['cols'], idx)}
        t = {'X1': [code(r[0]) for r in data], 'X2': [code(r[1]) for r in data], 'raw': raw}
        for c, mul, ns in zip(e['cols'], e['multi'], e['nsmall']):
            t[c] = fmt_vec([rnd(v * mul, ns) if v is not None else None for v in raw[c]], ns)
        t['fid'] = [self.fid_for(y, a, b) for a, b in zip(t['X1'], t['X2'])]
        return t

    def make_info(self, y):
        info = {e['mdc']: self.info_table(y, e) for e in EE}
        merged = {} if self.compat else self.merge_info(y, info)
        n = len(info['ambulance']['X1'])
        apn = [None] * n
        for tb, a, b in APN_FROM:
            ra, rb = info[tb]['raw'][a], info[tb]['raw'][b]
            for i in range(n):
                if apn[i] is None and i < len(ra) and ra[i] is not None and rb[i] is not None:
                    if rb[i] == 0:
                        apn[i] = math.inf if ra[i] > 0 else None
                    else:
                        apn[i] = rnd(ra[i] / rb[i], 0)
        info['ambulance']['apn'] = typed(apn) if any(v is None for v in apn) else apn
        for t in info.values():
            t['byfid'] = {}
            for i, f in enumerate(t['fid']):
                t['byfid'].setdefault(f, i)
            t['byfid'].update(merged)
        return info

    def merge_info(self, y, info):
        """年度の途中で移転・統合した病院（同じ fid が2行）を、その年度の1病院としてまとめた行を表の末尾に足す。
        月あたりの数は「件数の合計 ÷ 月数の合計」、割合は患者数（月あたりの患者数 × 月数）で重みをつけた平均。
        返り値は {fid: 足した行の番号}。"""
        base = info['ambulance']
        dups = dup_groups(base['fid'])
        if not dups:
            return {}
        if any(t['fid'] != base['fid'] for t in info.values()):
            print(f'注意: {y}年度は救急車などの表の並びがそろっていないので、移転・統合した病院をまとめていません')
            return {}
        fl = self.fac_list[y]
        months = {(a, b): num(m) for a, b, m in zip(fl['X1'], fl['X2'], fl['months'])}
        merged = {}
        for f, idx in dups.items():
            m = [months.get((base['X1'][i], base['X2'][i])) for i in idx]
            if any(x is None or x <= 0 for x in m):
                m = [1.0] * len(idx)
            pat = []                          # 行ごとの患者数（月あたりの患者数 × 月数）
            for i, mm in zip(idx, m):
                v = None
                for tb, a, b in APN_FROM:
                    ra, rb = info[tb]['raw'][a][i], info[tb]['raw'][b][i]
                    if ra is not None and rb:
                        v = ra / rb * mm
                        break
                pat.append(v)
            w = pat if all(x is not None for x in pat) else m
            permonth = {a for _, a, _ in APN_FROM}
            for e in EE:
                t = info[e['mdc']]
                for c in e['cols']:
                    v = [t['raw'][c][i] for i in idx]
                    t['raw'][c].append(wavg(list(zip(m if c in permonth else w, v))))
                t['X1'].append(base['X1'][idx[0]])
                t['X2'].append('-')
                t['fid'].append(f)
            merged[f] = len(base['fid']) - 1
        for e in EE:
            t = info[e['mdc']]
            for c, mul, ns in zip(e['cols'], e['multi'], e['nsmall']):
                t[c] = fmt_vec([rnd(v * mul, ns) if v is not None else None for v in t['raw'][c]], ns)
        return merged

    # --- 施設概要表（年度ごと・病院ページと病床ランキング用） ---
    def make_facility_list(self, y):
        raw = self.c[y]['facility']['rows']
        head = [nm(h) for h in raw[0]]
        rows = self.fac_rows(y)
        if len(raw[0]) == 15:             # 2016年度は都道府県の列が無い → 4列目に空の列を入れる
            rows = [r[:3] + [None] + r[3:] for r in rows]
            head = head[:3] + [''] + head[3:]
        rows = [r for r in rows if is_numstr(r[0])]
        pos = dict(BED_POS)
        if not self.compat:
            for k, h in BED_HEAD.items():
                hit = [i for i, x in enumerate(head) if nm(h) in x]
                if not hit and k == 'tst':
                    hit = [i for i, x in enumerate(head) if '年度' in x]
                if hit:
                    pos[k] = hit[0] + 1
        out = {'rows': rows, 'X1': [code(r[0]) for r in rows], 'X2': [code(r[1]) for r in rows]}
        for k, p in pos.items():
            v = [r[p - 1] if p - 1 < len(r) else None for r in rows]
            if k in ('sts', 'dpi', 'dpk'):
                out[k] = [code(x) for x in v]
            else:
                out[k] = [num(x) if num(x) is not None else code(x) for x in v]
        out['fid'] = [self.fid_for(y, a, b) for a, b in zip(out['X1'], out['X2'])]
        out['byfid'] = defaultdict(list)
        for i, f in enumerate(out['fid']):
            out['byfid'][f].append(i)
        if not self.compat:
            # 年度の途中で移転・統合した病院は、移転の前と後の2行がある → 病床数などは新しいほう（通番が「-」の行）を使う
            out['months'] = list(out['tst'])      # 行ごとの提出月数（まとめる前）。救急車などの表をまとめるときの重み
            for f, idx in out['byfid'].items():
                if f is not None and len(idx) > 1:
                    keep = next((i for i in idx if out['X2'][i] == '-'), idx[-1])
                    ms = [num(out['months'][i]) for i in idx]
                    if all(m is not None for m in ms):
                        out['tst'][keep] = math.fsum(ms)      # 提出月数は前と後の合計
                    out['byfid'][f] = [keep]
        return out

    # --- 病気ごとのランキング ---
    def category(self, y):
        rows = self.c[y]['category']['rows']
        head = [nm(h) for h in rows[0]]
        zc = head.index('在院日数')
        kc = head.index('件数')
        return [(code(r[0]), r[1], num(r[kc]), num(r[zc]), code(r[3]), r[4]) for r in rows[1:] if not blank(r[0])]

    def summary(self, cat, did):
        rows = [r for r in cat if r[0][:6] == did]

        def one(label, rs):
            k = sum1([r[2] for r in rs])
            kz = sum1([r[2] * r[3] for r in rs if r[2] is not None and r[3] is not None])
            z = fmt1(kz / k) if (k and kz is not None) else None
            return {'手術分類': label, '件数': jnum(k), '在院日数': z}
        out = []
        for sur in sorted({r[0][8:10] for r in rows}):
            rs = [r for r in rows if r[0][8:10] == sur]
            parts = str(rs[0][1]).split('　')
            sun = parts[1] if len(parts) > 1 else 'NA'
            label = {'00': '合計', '99': '手術なし', '97': 'その他手術', 'xx': '手術なし'}.get(sur, f'手術({sur}) {sun}')
            out.append(one(label, rs))
        out.append(one('合計', rows))
        return out

    @staticmethod
    def merge_same_fid(rows):
        """同じ年度に同じ病院（fid）が2行以上あるとき1行にまとめる。
        厚労省の表は、年度の途中で移転・統合した病院を、移転の前と後の2行に分けて載せている（告示番号は同じ）。
        件数は足し、在院日数は件数で重みをつけた平均にする。名前は新しいほう（通番が「-」の行）。"""
        groups = defaultdict(list)
        for r in rows:
            groups[r['fid']].append(r)
        if len(groups) == len(rows):
            return rows
        out = []
        for g in groups.values():
            if len(g) == 1:
                out.append(g[0])
                continue
            base = dict(next((r for r in g if r['X2'] is None), g[0]))
            k, z = {}, {}
            for c in dict.fromkeys(c for r in g for c in list(r['k']) + list(r['z'])):
                ks = [r['k'].get(c) for r in g if r['k'].get(c) is not None]
                if ks:
                    k[c] = sum(ks)
                kz = [(r['k'][c], r['z'][c]) for r in g if r['k'].get(c) is not None and r['z'].get(c) is not None]
                n = sum(a for a, _ in kz)
                if kz and n:
                    z[c] = sum(a * b for a, b in kz) / n
            base['k'], base['z'] = k, z
            out.append(base)
        return out

    def run_disease(self):
        L = self.last
        blocks = {}
        for y in self.years:
            d = {}
            for b in self.c[y]['sum']:
                if b['did'] not in d or b['fol'] < d[b['did']]['fol']:
                    d[b['did']] = b
            blocks[y] = d
        cats = {y: self.category(y) for y in self.years}
        cat_last = cats[L]
        idx_trend = {}
        mdc_name = {}
        for r in cat_last:
            if r[4] is not None and r[5] is not None:
                mdc_name.setdefault('c' + r[4], r[5])
        self.mdc_name = mdc_name
        fac2_by_fid = {f['fid']: f for f in self.fac2}
        hosp_acc = {y: defaultdict(list) for y in self.years}
        self.dg_ref = []
        seen = set()
        for b in self.c[L]['sum']:
            key = (b['did'], b['dis'], 'c' + b['did'][:2])
            if key not in seen:
                seen.add(key)
                self.dg_ref.append(key)
        self.done_did = []
        for did in sorted({b['did'] for b in self.c[L]['sum']}):
            table_list, time_list, last = {}, [], None
            for y in self.years:
                b = blocks[y].get(did)
                if b is None:
                    continue
                time_list.append(y)
                nid = 'c' + did[:2]
                rows = []
                for r in b['rows']:
                    f0 = self.hmatch[y][r['i']]
                    if f0 is None or f0.get('fid') is None or f0['fid'] not in fac2_by_fid:
                        continue
                    v1, x2, x3 = self.c[y]['hosp'][r['i']]
                    f2 = fac2_by_fid[f0['fid']]
                    short = code(f2['row'][3])
                    if short is None:
                        continue
                    rows.append({'X1': code(f0['row'][0]), 'X2': x2, 'X3': x3, 'V1': v1, 'fid': f0['fid'], 'k': dict(r['k']), 'z': dict(r['z']), 'short': short})
                if not rows:
                    continue
                if not self.compat:
                    rows = self.merge_same_fid(rows)
                rows = [rows[i] for i in order_desc([r['k']['all'] for r in rows])]
                rk = min_rank_desc([r['k']['all'] for r in rows])
                by_pre = defaultdict(list)
                for i, r in enumerate(rows):
                    r['id'] = i + 1
                    r['rank_id'] = rk[i]
                    by_pre[r['short']].append(i)
                for short, idx in by_pre.items():
                    if short in self.td_by_short and short != '全国':
                        for i, p in zip(idx, min_rank_desc([rows[i]['k']['all'] for i in idx])):
                            rows[i]['rank_id_pre'] = p
                if b['fol'] != 'st0':
                    for r in rows:
                        r['k'] = {'all': r['k'].get('all')}
                        r['z'] = {'all': r['z'].get('all')}
                nid_name = mdc_name.get(nid)
                for r in rows:
                    hosp_acc[y][r['fid']].append({'did': did, 'dis': b['dis'], 'nid': nid, 'nid_name': nid_name, 'rank_id': r['rank_id'], 'rank_id_pre': r.get('rank_id_pre'),
                                                  'k': r['k'], 'z': r['z']})
                kcols = [c for c in KZ if any(r['k'].get(c) is not None for r in rows)]
                zcols = [c for c in KZ if any(r['z'].get(c) is not None for r in rows)]
                zf = {c: fmt_vec([rnd(r['z'].get(c), 1) for r in rows], 1) for c in zcols}
                ks = {c: [rchar(r['k'].get(c)) for r in rows] for c in kcols}
                has97 = 'd97' in kcols or 'd97' in zcols
                kshow = sorted(c for c in kcols if not (has97 and c == 'yes'))
                zshow = sorted(c for c in zcols if not (has97 and c == 'yes'))
                kn = [c[-2:] for c in kshow]
                zn = [c[-2:] for c in zshow]
                data = []
                for i, r in enumerate(rows):
                    js = {'ran': r['rank_id'], 'pre': r['short'], 'hkj': [r['X3'], r['fid']]}
                    for c, n in zip(kshow, kn):
                        js['k' + n] = ks[c][i] or ''
                    for c, n in zip(zshow, zn):
                        js['z' + n] = zf[c][i] or ''
                    data.append(js)
                klist = [{'Header': HEADER.get(n, []), 'accessor': 'k' + n} for n in kn]
                zlist = [{'Header': HEADER.get(n, []), 'accessor': 'z' + (zn[i] if i < len(zn) else 'NA')} for i, n in enumerate(kn)]
                columns = [{'Header': '順位', 'accessor': 'ran'},
                           {'Header': '都道府県', 'accessor': 'pre', 'id': 'prefecture', 'filter': 'includes', 'disableSortBy': 'true', 'Filter': 'SelectColumnFilter'},
                           {'Header': '病院名', 'accessor': 'hkj'},
                           {'Header': '治療実績(件数)', 'columns': klist}, {'Header': '在院日数(日)', 'columns': zlist}]
                r0 = rows[0]
                td = self.td_by_short.get(r0['short'], {})
                d = {}
                for k in ('X1', 'X2', 'X3', 'V1', 'fid'):
                    if any(r[k] is not None for r in rows):
                        d[k] = r0[k] or ''
                for c in kcols:
                    d['件数_' + c] = ks[c][0] or ''
                for c in zcols:
                    d['在院日数_' + c] = zf[c][0] or ''
                d.update({'did': did, 'dis': b['dis'], 'fol': b['fol'], 'nid': nid, 'tim': str(y)})
                if nid_name is not None:
                    d['nid_name'] = nid_name
                d['kokuji'] = r0['X1'] or ''
                if any(r['X2'] is not None for r in rows):
                    d['kokuji2'] = r0['X2'] or ''
                d['short_name'] = r0['short']
                for k in ('jiscode', 'td_name', 'td_et', 'td_sq', 'logo_url'):
                    if td.get(k) is not None:
                        d[k] = td[k]
                d['id'] = '1'
                d['rank_id'] = str(r0['rank_id'])
                if r0.get('rank_id_pre') is not None:
                    d['rank_id_pre'] = str(r0['rank_id_pre'])
                top = rows[:3]
                d['rank123_pre'] = [r['X3'] for r in top]
                d['rank123_val'] = [rchar(r['k']['all']) for r in top]
                d['rank123_rnk'] = [r['rank_id'] for r in top]
                d['rank123_kok'] = [r['fid'] for r in top]
                last = {'table': {'columns': columns, 'data': data}, 'summary': self.summary(cats[y], did), 'definition': d}
                table_list[str(y)] = [last]
            if not time_list or last is None:
                continue
            dump(table_list, os.path.join(self.out, 'retable', f'{did}_all.json'))
            idx_trend[did] = {y: t[0]['summary'][-1] for y, t in table_list.items()}
            ssg = {'table': last['table'], 'summary': last['summary'], 'definition': dict(last['definition'])}
            ssg['definition'].update({'time_list1': [{'value': y} for y in time_list], 'time_min1': time_list[0], 'time_max1': time_list[-1]})
            dump(ssg, os.path.join(self.out, 'retable', f'{did}_ssg.json'))
            self.done_did.append(did)
        self.hosp_acc = hosp_acc
        self.cat_last = cat_last
        self.idx_trend = idx_trend

    # --- 一覧（link） ---
    def run_link(self):
        # 病気一覧の診断分類の名前は、病院ページ・MDC一覧と同じ呼び方にそろえる（R は別の呼び方だった）
        nicA = {f'c{i + 1:02d}': n for i, n in enumerate(NIC_A if self.compat else NIC_B)}
        cat = [r for r in self.cat_last if re.match(r'^[0-9]', r[0] or '')]
        by_did = defaultdict(list)
        for r in cat:
            by_did[r[0][:6]].append(r)

        def kz(rs):
            k = sum1([r[2] for r in rs])
            s = sum1([r[2] * r[3] for r in rs if r[2] is not None and r[3] is not None])
            return jnum(k), (fmt1(s / k) if (k and s is not None) else None)
        ref = defaultdict(list)
        for did, dis, nid in self.dg_ref:
            ref[did].append((dis, nid))
        one = []
        for did in sorted(self.done_did):
            if did not in ref:
                continue
            dis = unbox([d for d, _ in ref[did]])
            nid = unbox([n for _, n in ref[did]])
            n0 = ref[did][0][1]
            p = {'did': did, 'dis': dis, 'di2': [d for d, _ in ref[did]] + [did], 'nid': nid, 'nis': self.mdc_name.get(n0), 'nic': nicA.get(n0), 'icd': self.icd.get(did, '')}
            rs = by_did.get(did, [])
            p['kll'], p['kes'], p['kon'], p['zll'], p['zes'], p['zon'] = None, '', '', None, '', ''
            p['kll'], p['zll'] = kz(rs)
            if any('99' in r[0][8:10] for r in rs):
                p['kes'], p['zes'] = kz([r for r in rs if r[0][8:10] != '99'])
                p['kon'], p['zon'] = kz([r for r in rs if r[0][8:10] == '99'])
            one.append({'params': {k: p[k] for k in ('did', 'dis', 'di2', 'nid', 'nis', 'nic', 'icd', 'kll', 'kes', 'kon', 'zll', 'zes', 'zon')}})
        key = [x['params']['kes'] if isinstance(x['params']['kes'], (int, float)) else 0 for x in one]
        order = sorted(range(len(one)), key=lambda i: key[i])[::-1]       # R の rev(order(x))
        dump([one[i] for i in order], os.path.join(self.out, 'link', 'dpc_ssg_list2.json'))
        if not self.compat:
            # 病気名一覧（/dpc）の「推移」用：全国の件数と在院日数を年度ごとに。ページには入れず、ブラウザで読む
            ys = [str(y) for y in self.years]
            dids = [x['params']['did'] for x in one]

            def series(key, conv):
                return {d: [conv(self.idx_trend[d][y][key]) if y in self.idx_trend.get(d, {}) else None for y in ys] for d in dids}
            dump({'years': [int(y) for y in ys],
                  'kll': series('件数', lambda v: v),
                  'zll': series('在院日数', lambda v: None if v is None else float(v))},
                 os.path.join(self.out, 'retable', 'list_kll.json'))
            dump({'year': int(ys[-1]), 'years': [int(y) for y in ys]}, os.path.join(self.out, 'link', 'dpc_index.json'))
        if not self.icd:
            print('注意: seed/icd.json が空です（病名の言い換え一覧 icd が空欄になります）')
        new = [d for d in self.done_did if d not in self.icd]
        if new:
            print(f'注意: seed/icd.json に無い分類が {len(new)} 件あります（icd は空欄）: {new[:8]}')
        # 別名ページ
        first_did = {}
        for did, dis, nid in self.dg_ref:
            first_did.setdefault(dis, did)
        alt = []
        for a in self.alt:
            did = first_did.get(a['dis'])
            if did is None:
                continue
            alt.append({'params': {'did': did, 'dis': a['dis'], 'dcat': a['dcat'], 'dext': a['dext'],
                                   'dhsh': hashlib.md5(a['dext'].encode('utf-8')).hexdigest(), 'icdis': self.icd.get(did, '')}})
        dump(alt, os.path.join(self.out, 'link', 'dpc_alternative_path.json'))
        bed = [{'params': {'bed': 'bed', 'mdc': 'bed', 'mdn': '病床数', 'columns': BED_COLUMNS}}]
        bed += [{'params': {'bed': e['mdc'], 'mdc': e['mdc'], 'mdn': e['mdn'], 'columns': e['columns']}} for e in EE]
        dump(bed, os.path.join(self.out, 'link', 'bed_path.json'))
        dump([{'params': {'mdc': f'm{i + 1:02d}', 'mdn': n}} for i, n in enumerate(NIC_B)], os.path.join(self.out, 'link', 'path1.json'))

    # --- 病院の一覧（最新年度の表に出てくる病院） ---
    def make_dg_ref2(self):
        L = self.last
        fac2_idx = {f['fid']: i for i, f in enumerate(self.fac2)}
        raw_rows = self.fac_rows(L)       # R の facility1（整理前の表）
        out, seen, at = [], set(), {}
        for (v1, x2, x3), f0 in zip(self.c[L]['hosp'], self.hmatch[L]):
            x1 = code(f0['row'][0]) if f0 else None
            fid = f0['fid'] if f0 else None
            key = (x1, x3, fid)
            if key in seen:
                continue
            seen.add(key)
            if fid is None or fid not in fac2_idx:
                continue
            i = fac2_idx[fid]
            if self.compat:               # R の不具合: 整理後の行番号で、整理前の表を引いている
                short = code(raw_rows[i][3]) if i < len(raw_rows) else None
            else:
                short = code(self.fac2[i]['row'][3])
            td = self.td_by_short.get(short, {})
            o = {'X1': x1, 'X3': x3, 'fid': fid, 'kokuji': x1, 'short_name': short, 'td_sq': td.get('td_sq')}
            if not self.compat:           # 移転・統合で2行ある病院は1つにする。名前は新しいほう（通番が無い行）
                j = at.get(fid)
                if j is not None:
                    if x2 is None:
                        out[j] = o
                    continue
                at[fid] = len(out)
            out.append(o)
        a = [i for i, r in enumerate(out) if r['td_sq'] is not None]
        b = [i for i, r in enumerate(out) if r['td_sq'] is None]
        return [out[i] for i in sorted(a, key=lambda i: out[i]['td_sq']) + b]

    # --- MDC別の患者数・在院日数 ---
    def mdc_patient(self, y):
        def pairs(name):
            rows = [list(r) for r in self.c[y][name]['rows'] if any(not blank(c) for c in r)]
            out, i = [], 0
            while i < len(rows) - 1:
                r = rows[i]
                if is_numstr(r[0]) and nm(r[3]) == '無し' and nm(rows[i + 1][3]) == '有り':
                    out.append((code(r[0]), code(r[1]), [num(x) for x in r[4:22]], [num(x) for x in rows[i + 1][4:22]]))
                    i += 2
                else:
                    i += 1
            return out
        cnt, pro = pairs('mdc_patient'), pairs('mdc_proportion')
        fids = [self.fid_for(y, a, b) for a, b, _, _ in cnt]
        dups = {} if self.compat else dup_groups(fids)
        if dups:                           # 移転・統合で2行ある病院: 患者数は足し、構成比率は患者数で重みをつけた平均
            same = len(pro) == len(cnt)
            drop = set()
            for f, idx in dups.items():
                k = idx[-1]
                tot = [[sum1(cnt[i][s]) for i in idx] for s in (2, 3)]
                if same:
                    pro[k] = (pro[k][0], pro[k][1]) + tuple(
                        [wavg([(tot[s - 2][n], pro[i][s][j] if j < len(pro[i][s]) else None) for n, i in enumerate(idx)]) for j in range(18)] for s in (2, 3))
                cnt[k] = (cnt[k][0], cnt[k][1]) + tuple(
                    [sum1([cnt[i][s][j] if j < len(cnt[i][s]) else None for i in idx]) for j in range(18)] for s in (2, 3))
                drop |= set(idx[:-1])
            keep = [i for i in range(len(cnt)) if i not in drop]
            cnt = [cnt[i] for i in keep]
            fids = [fids[i] for i in keep]
            if same:
                pro = [pro[i] for i in keep]
        t = {'fid': fids}
        tot = []
        for j in range(18):
            m = f'{j + 1:02d}'
            non = [c[2][j] if j < len(c[2]) else None for c in cnt]
            yes = [c[3][j] if j < len(c[3]) else None for c in cnt]
            t['all' + m] = [(a or 0) + (b or 0) for a, b in zip(non, yes)]
            t['yes' + m], t['non' + m] = yes, non
        tot = [sum(t[f'all{j + 1:02d}'][i] for j in range(18)) for i in range(len(cnt))]
        for j in range(18):
            m = f'{j + 1:02d}'
            t['alp' + m] = [a / s if s else None for a, s in zip(t['all' + m], tot)]
            t['yep' + m] = [p[3][j] if j < len(p[3]) else None for p in pro] if len(pro) == len(cnt) else [None] * len(cnt)
            t['nop' + m] = [p[2][j] if j < len(p[2]) else None for p in pro] if len(pro) == len(cnt) else [None] * len(cnt)
        # 全疾患（m00）: 以前の版の出力にあった「すべての MDC の合計」
        for p in ('all', 'yes', 'non'):
            t[p + '00'] = [sum1([t[f'{p}{j + 1:02d}'][i] for j in range(18)]) for i in range(len(cnt))]
        for p in ('alp', 'yep', 'nop'):
            t[p + '00'] = [None] * len(cnt)
        t['byfid'] = {}
        for i, f in enumerate(t['fid']):
            t['byfid'].setdefault(f, i)
        return t

    def zain_mdc(self, y):
        tables = self.c[y]['zain_mdc']['tables']
        dd = ['num', 'me0', 'me1', 'in0', 'me2', 'in1']
        t, base = {}, None
        for tb in tables:
            rows = [list(r) for r in tb if any(not blank(c) for c in r)]
            head = list(rows[0])
            for i in range(1, len(head)):
                if blank(head[i]):
                    head[i] = head[i - 1]
            head = [nm(h) for h in head]
            data = [r for r in rows if is_numstr(r[0])]
            if base is None:
                base = data
                t['fid'] = [self.fid_for(y, code(r[0]), code(r[1])) for r in data]
                dups = {} if self.compat else dup_groups(t['fid'])
            elif len(data) != len(base):
                continue
            for j in range(19):
                key = '全MDC' if j == 0 else f'MDC{j:02d}'
                cols = [i for i, h in enumerate(head) if key in h]
                if len(cols) < 6:
                    continue
                for d, i in zip(dd, cols[:6]):
                    v = [num(r[i]) if i < len(r) else None for r in data]
                    if d == 'num':         # 移転・統合で2行ある病院: 件数は足し、ほかは件数で重みをつけた平均（末尾に足す）
                        numv = v
                        v = v + [sum1([v[k] for k in g]) for g in dups.values()]
                    else:
                        v = v + [wavg([(numv[k], v[k]) for k in g]) for g in dups.values()]
                    t[f'{d}{j:02d}'] = v if d == 'num' else fmt_vec([rnd(x, 2) for x in v], 2)
        t['byfid'] = {}
        for i, f in enumerate(t['fid']):
            t['byfid'].setdefault(f, i)
        for n, f in enumerate(dups):
            t['byfid'][f] = len(t['fid']) + n
        return t

    # --- ランキング（rank） ---
    def run_rank(self):
        L = self.last
        for y in self.years:
            base = self.dg_ref2
            fl, info = self.fac_list[y], self.info[y]
            numh = [fl['byfid'][r['fid']][0] if fl['byfid'].get(r['fid']) else None for r in base]
            cols = {}
            for k in BED_POS:
                cols[k] = [fl[k][i] if i is not None else None for i in numh]
            cols['bnk'] = min_rank_desc([num(x) for x in cols['bll']])
            cols['dpp'] = fmt_vec([rnd(num(v) * 100, 1) if num(v) is not None else None for v in cols['dpp']], 1)
            if not self.compat:
                mp, zm = self.mdc_patient(y), self.zain_mdc(y)
                for src in (mp, zm):
                    q = [src['byfid'].get(r['fid']) for r in base]
                    for k, v in src.items():
                        if k in ('fid', 'byfid'):
                            continue
                        vals = [v[i] if i is not None else None for i in q]
                        if k[:3] in ('alp', 'yep', 'nop'):
                            vals = fmt_vec([rnd(x * 100, 1) if x is not None else None for x in vals], 1)
                        cols[k] = vals
            jcols = {'bed_': ['bll', 'dpb', 'dpp', 'bre', 'bti', 'bps', 'bry', 'bke', 'tst', 'bnk', 'apn']}
            for j in range(1 if self.compat else 0, 19):
                jcols[f'patient_m{j:02d}'] = [f'{p}{j:02d}' for p in ('all', 'yes', 'non', 'alp', 'yep', 'nop')]
            for j in range(0, 19):
                jcols[f'zaiin_m{j:02d}'] = [f'{p}{j:02d}' for p in ('num', 'me0', 'me1', 'me2', 'in0', 'in1')]
            for e in EE:
                t = info[e['mdc']]
                q = [t['byfid'].get(r['fid']) for r in base]
                if e['mdc'] == 'ambulance':
                    cols['apn'] = [t['apn'][i] if i is not None else None for i in q]
                for c in e['cols']:
                    cols[c] = [t[c][i] if i is not None else None for i in q]
                jcols[e['mdc'] + '_'] = e['cols'] + ['apn']
            tcols = {k: typed(v) for k, v in cols.items()}
            for k, v in cols.items():     # 患者数は以前の版と同じく数値で出す（表の並べ替えが数の順になる）
                if k[:3] in ('all', 'yes', 'non', 'num'):
                    tcols[k] = ['' if x is None else jnum(x) for x in v]
            shn1 = list(dict.fromkeys(r['short_name'] for r in base))
            ntn = [''] * len(base)
            if not self.compat:       # 二次医療圏の名前（R の今の版では空になっていた）
                ntn = [(self.iryoken.get(fl['sts'][i]) or {}).get('niji_name') or '' if i is not None else '' for i in numh]
            for name, cs in jcols.items():
                vals = [[tcols[c][i] if c in tcols else '' for c in cs] for i in range(len(base))]
                keep = [i for i, v in enumerate(vals) if not (all(x == 0 or x == '0' for x in v) or all(x == '' for x in v))]
                if name in ('outcome_', 'route_', 'discharge_'):
                    order = keep
                elif cs[0].startswith('num'):
                    k = [num(vals[i][1]) for i in keep]
                    order = [keep[j] for j in order_asc(k)]
                else:
                    k = [num(vals[i][0]) for i in keep]
                    order = [keep[j] for j in order_desc(k)]
                rows = []
                for i in order:
                    r = base[i]
                    o = {'hs2': [r['X3'], r['fid']], 'shn': r['short_name'], 'tds': r['td_sq'], 'ntn': ntn[i]}
                    for c, v in zip(cs, vals[i]):
                        o[c[:3]] = v
                    rows.append(o)
                obj = {'row1': rows, 'time1': y, 'shn1': shn1, 'ntc1': None, 'time_list1': self.years}
                dump(obj, os.path.join(self.out, 'rank', f'{y}_{name}.json'))
                if y == L:
                    dump(obj, os.path.join(self.out, 'rank', f'{name}.json'))

    # --- 病院ごとのページ ---
    def kokuji_ref(self):
        ys, L = self.years, self.last
        fl = self.fac_list[L]
        n = len(fl['X1'])
        ref = [{L: fl['X1'][i], L - 1: fl['X2'][i]} for i in range(n)]
        for d in ref:
            for y in ys:
                d.setdefault(y, '-')
        for y in reversed(ys[1:-1]):
            t = self.fac_list[y]
            first, cnt = {}, Counter(t['X1'])
            for i, k in enumerate(t['X1']):
                first.setdefault(k, i)
            for d in ref:
                k = d[y]
                if k == '-':
                    d[y - 1] = '-'
                elif k is None or k not in first:
                    d[y - 1] = None
                elif cnt[k] > 1:
                    d[y - 1] = '-'
                else:
                    d[y - 1] = t['X2'][first[k]]
        out = []
        for i, d in enumerate(ref):
            row = fl['rows'][i]
            short = code(row[3])
            td = self.td_by_short.get(short, {})
            o = {str(y): d[y] for y in ys}
            o.update({'jiscode': td.get('jiscode'), 'td_name': td.get('td_name'), 'td_et': td.get('td_et'), 'td_sq': td.get('td_sq'), 'short_name': short,
                      'logo_url': td.get('logo_url'), 'X3': code(row[4]), 'shi_code': code(row[2]), 'fid': fl['fid'][i]})
            ir = self.iryoken.get(o['shi_code'])
            o['niji_name'], o['niji_code'], o['shi_name'] = (ir['niji_name'], ir['niji_code'], ir['shi_name']) if ir else (None, None, None)
            out.append(o)
        by = {}
        for o in out:
            by.setdefault(o['fid'], o)
        if not self.compat:               # 移転・統合で2行ある病院は、名前などは新しいほうの行（make_facility_list が選んだ行）。
            for f, idx in fl['byfid'].items():    # 年度ごとの告示番号は、前の年度へたどれる行（最初の行）のまま
                if f is not None and len(idx) == 1 and out[idx[0]] is not by.get(f):
                    by[f] = {**out[idx[0]], **{str(y): by[f][str(y)] for y in ys}}
        return by

    def run_hospital(self):
        nicB = {f'c{i + 1:02d}': n for i, n in enumerate(NIC_B)}
        kref = self.kokuji_ref()
        ys = self.years
        for f in self.fac2:
            fid = f['fid']
            if fid is None:
                continue
            basic, category = {}, {}
            b0, c0 = {}, None
            t_basic, t_cat = [], []
            did_list = dis_list = None
            for y in ys:
                acc = self.hosp_acc[y].get(fid)
                if acc:
                    t_cat.append(str(y))
                    zf = {c: fmt_vec([rnd(a['z'].get(c), 1) for a in acc], 1) for c in ('all', 'yes', 'non')}
                    ks = [rchar(a['k'].get('all')) for a in acc]
                    # 治療実績（合計）の多い順に3つ。R は件数を文字として並べていた（"52" が "205" より上）ので直した。
                    # 公開中（R と同じ並び）とはここだけ違う。ページ側も自分で数値順に選ぶ。
                    def _n(k):
                        try:
                            return float(k)
                        except (TypeError, ValueError):
                            return -1.0
                    kn = [_n(k) for k in ks]
                    top = sorted(range(len(acc)), key=lambda i: (-kn[i], i))[:3]
                    did_list = [acc[i]['did'] for i in top]
                    dis_list = [acc[i]['dis'] for i in top]
                    groups = list(dict.fromkeys(a['nid_name'] for a in acc))
                    cats = []
                    for g in groups:
                        for i, a in enumerate(acc):
                            if a['nid_name'] != g:
                                continue
                            cats.append({'nid': a['nid'], 'nid_name': a['nid_name'], 'nic': nicB.get(a['nid']), 'dis': a['dis'], 'did': a['did'], 'di2': [a['dis'], a['did']],
                                         'ran': a['rank_id'], 'rap': a['rank_id_pre'],
                                         'kll': ks[i] or '', 'kes': rchar(a['k'].get('yes')) or '', 'kon': rchar(a['k'].get('non')) or '',
                                         'zll': zf['all'][i] or '', 'zes': zf['yes'][i] or '', 'zon': zf['non'][i] or '', 'ark': a['rank_id'], 'prk': a['rank_id_pre']})
                    c0 = {'time': str(y), 'nics': list(dict.fromkeys(nicB.get(a['nid']) for a in acc)), 'categories': cats}
                    category[str(y)] = c0
                fl = self.fac_list[y]
                numt = fl['byfid'].get(fid, [])
                if numt:
                    t_basic.append(str(y))
                    b0 = copy.deepcopy(b0)
                    b0['bed'] = {k: unbox([jnum(fl[k][i]) if isinstance(fl[k][i], float) else fl[k][i] for i in numt]) for k in BED_POS}
                    for e in EE:
                        t = self.info[y][e['mdc']]
                        if self.compat:       # R: 施設概要表の行番号で、別の表を引いている
                            idx = [i if i < len(t['X1']) else None for i in numt]
                        else:
                            idx = [t['byfid'].get(fid)]
                        d = b0.setdefault(e['mdc'], {})
                        ks_ = (['apn'] if e['mdc'] == 'ambulance' else []) + e['cols']
                        for k in ks_:
                            d[k] = unbox([t[k][i] if i is not None else None for i in idx])
                        b0[e['mdc']] = {k: d[k] for k in ks_}
                    b0['time'] = str(y)
                    basic[str(y)] = b0
            d = dict(kref.get(fid) or {})
            d['kokuji'] = fid
            d['hospital'] = d.get('X3')
            if t_cat:
                d['time_category'] = t_cat
            if t_basic:
                d['time_basic'] = t_basic
            d['time_list2'] = [str(y) for y in ys]
            if did_list is not None:
                d['did_list1'], d['dis_list1'] = did_list, dis_list
            dump({'def': d, 'basic': basic, 'category': category}, os.path.join(self.out, 'hospital3', f'{fid}_int.json'))
            ssg = {'def': d, 'basic': {t_basic[-1]: b0} if t_basic else {}, 'category': {t_cat[-1]: c0} if t_cat else {}}
            dump(ssg, os.path.join(self.out, 'hospital3', f'{fid}_ssg.json'))

    def run_hospital_list(self):
        L = self.last
        fl, info = self.fac_list[L], self.info[L]
        base = self.dg_ref2
        numh = [fl['byfid'][r['fid']][0] if fl['byfid'].get(r['fid']) else None for r in base]
        cols = {k: [fl[k][i] if i is not None else None for i in numh] for k in ('bll', 'dpb')}
        for mdc, c in (('ambulance', 'apn'), ('ambulance', 'amn'), ('emergent', 'e1n'), ('emergent', 'e2n'), ('referrel', 'rfn')):
            t = info[mdc]
            if self.compat:
                q = [i if (i is not None and i < len(t['X1'])) else None for i in numh]
            else:
                q = [t['byfid'].get(r['fid']) for r in base]
            cols[c] = [t[c][i] if i is not None else None for i in q]
        tc = {k: typed(v) for k, v in cols.items()}
        apn = [num(v) or 0 for v in tc['apn']]
        order = sorted(range(len(base)), key=lambda i: apn[i])[::-1]
        out = []
        for i in order:
            r = base[i]
            out.append({'params': {'hospital': r['fid'], 'hsn': r['X3'], 'hs2': [r['X3'], r['fid']], 'short_name': r['short_name'], 'td_sq': r['td_sq'],
                                   'bll': tc['bll'][i], 'dpb': tc['dpb'][i], 'apn': tc['apn'][i], 'amn': tc['amn'][i], 'e1n': tc['e1n'][i], 'e2n': tc['e2n'][i], 'rfn': tc['rfn'][i]}})
        dump(out, os.path.join(self.out, 'link', 'hospital_ssg_list.json'))
        # 病院一覧の表に出す、入院患者数（月あたり）の年度ごとの推移。ページには入れず、ブラウザで読む
        trend = {}
        for r in base:
            v = []
            for y in self.years:
                t = self.info[y]['ambulance']
                i = t['byfid'].get(r['fid'])
                v.append(num(t['apn'][i]) if i is not None else None)
            trend[r['fid']] = v
        dump({'years': [str(y) for y in self.years], 'apn': trend}, os.path.join(self.out, 'hospital3', 'list_apn.json'))

    def run(self):
        say = lambda s: print(s, flush=True)
        fac0 = self.make_facility0()
        self.assign_fid(fac0, self.make_fid_table())
        self.fac2 = self.make_facility2(fac0)
        self._cur = {}
        self.hmatch = {y: self.match_hosp(y, fac0) for y in self.years}
        say(f'年度 {self.years[0]}〜{self.last} / 病院 {len(self.fac2)}')
        self.run_disease()
        say(f'retable: 病気 {len(self.done_did)}')
        self.run_link()
        self.fac_list = {y: self.make_facility_list(y) for y in self.years}
        self.info = {y: self.make_info(y) for y in self.years}
        self.dg_ref2 = self.make_dg_ref2()
        self.run_rank()
        say('rank: 完了')
        self.run_hospital()
        self.run_hospital_list()
        say(f'hospital3: 完了 → {self.out}')


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    a = sys.argv[1:]
    out = a[a.index('--out') + 1] if '--out' in a else ('out_compat' if '--compat' in a else 'out')
    until = int(a[a.index('--until') + 1]) if '--until' in a else None
    Build(compat='--compat' in a, out=out, until=until).run()

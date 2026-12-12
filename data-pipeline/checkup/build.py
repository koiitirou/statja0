"""cache.pkl から、サイトが読む特定健診の JSON を作る。

    python build.py [--until 2020] [--out <dir>]
出力（<STATJA_DATA_DIR>/checkup/out/）:
    ph2/<項目>_mean.json     都道府県×性×年齢階級の平均値（年度ごと）
    kub/<項目>_kubun.json    検査値の区分ごとの割合（％）
    summary_mean.json        全国の平均値（リポジトリの components/mdc/exp/ に置く）
"""
import json
import os
import pickle
import sys
import unicodedata
from decimal import ROUND_HALF_EVEN, Decimal

DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
BASE = os.path.join(DATA, 'checkup')

# 項目ID: (表示名, 単位, 平均値の小数桁)
ITEMS = {
    'bmi': ('BMI', 'kg/m2', 1), 'crc': ('腹囲', 'cm', 1), 'fbs': ('空腹時血糖(FBS)', 'mg/dL', 1),
    'h1c': ('HbA1c', '%', 2), 'sbp': ('収縮期血圧', 'mmHg', 1), 'dbp': ('拡張期血圧', 'mmHg', 1),
    'trg': ('中性脂肪', 'mg/dL', 1), 'hdl': ('HDL(善玉コレステロール)', 'mg/dL', 1),
    'ldl': ('LDL(悪玉コレステロール)', 'mg/dL', 1), 'ast': ('AST(GOT)', 'IU/L', 1), 'alt': ('ALT(GPT)', 'IU/L', 1),
    'gtp': ('γ-GTP', 'IU/L', 1), 'hgb': ('ヘモグロビン(Hgb)', 'g/dL', 1), 'zbs': ('随時血糖(BS)', 'mg/dL', 1),
    'cre': ('血清クレアチニン(Cre)', 'mg/dL', 2), 'gfr': ('eGFR(推算糸球体濾過量)', 'ml/分/1.73㎡', 1),
}
PREFS = ['全国', '北海道', '青森県', '岩手県', '宮城県', '秋田県', '山形県', '福島県', '茨城県', '栃木県', '群馬県', '埼玉県', '千葉県',
         '東京都', '神奈川県', '新潟県', '富山県', '石川県', '福井県', '山梨県', '長野県', '岐阜県', '静岡県', '愛知県', '三重県',
         '滋賀県', '京都府', '大阪府', '兵庫県', '奈良県', '和歌山県', '鳥取県', '島根県', '岡山県', '広島県', '山口県', '徳島県',
         '香川県', '愛媛県', '高知県', '福岡県', '佐賀県', '長崎県', '熊本県', '大分県', '宮崎県', '鹿児島県', '沖縄県']
AGES = ['40-44', '45-49', '50-54', '55-59', '60-64', '65-69', '70-74', '合計']
SET3 = ['#8DD3C7', '#FFFFB3', '#BEBADA', '#FB8072', '#80B1D3', '#FDB462', '#B3DE69', '#FCCDE5', '#D9D9D9', '#BC80BD']


def fmt(x, nd):
    if x is None:
        return 'NA'
    q = Decimal(float(x)).quantize(Decimal(1).scaleb(-nd), rounding=ROUND_HALF_EVEN)
    return format(q, 'f')


def clean(label):
    return unicodedata.normalize('NFKC', label).replace('~', '').replace('～', '')


def header():
    return [{'Header': '都道府県', 'accessor': 'p'},
            {'Header': '女性', 'columns': [{'Header': a, 'accessor': f'f{i + 1}'} for i, a in enumerate(AGES)]},
            {'Header': '男性', 'columns': [{'Header': a, 'accessor': f'm{i + 1}'} for i, a in enumerate(AGES)]}]


def build(until=None, out=None):
    with open(os.path.join(BASE, 'cache.pkl'), 'rb') as f:
        c = pickle.load(f)
    out = out or os.path.join(BASE, 'out')
    for d in ('ph2', 'kub'):
        os.makedirs(os.path.join(out, d), exist_ok=True)
    years = [y for y in sorted(c['mean']) if until is None or y <= until]
    summary = []
    for cid, (jpn, unt, nd) in ITEMS.items():
        # ---- 平均値
        num = lambda x: int(x) if float(x).is_integer() else x  # noqa: E731
        dat, fs, ms, nat = [], [], [], []
        for y in years:
            m = c['mean'][y].get(cid)
            # HbA1c の平均値は、公開中のデータに合わせて 2015年度から（2013・2014年度は元の表にはあるが載せていない）
            if not m or (cid == 'h1c' and y < 2015):
                continue
            yal = []
            for k, p in enumerate(PREFS):
                v = m.get(p)
                row = {'p': f's{k:02d}'}
                for i in range(8):
                    mv = float(v[i]) if v and v[i] is not None else None
                    fv = float(v[8 + i]) if v and v[8 + i] is not None else None
                    row[f'm{i + 1}'] = fmt(mv, nd)
                    row[f'f{i + 1}'] = fmt(fv, nd)
                    if mv is not None:
                        ms.append(float(fmt(mv, nd)))
                    if fv is not None:
                        fs.append(float(fmt(fv, nd)))
                yal.append(row)
            dat.append({'yrs': y, 'yal': yal})
            r0 = yal[0]
            nat.append({'yrs': str(y), 'val': [{'l': a, 'm': r0[f'm{i + 1}'], 'f': r0[f'f{i + 1}']} for i, a in enumerate(AGES)]})
        de = {'i_0': jpn, 'i_3': cid, 'unt': unt, 'hea': header(),
              'mnf': num(min(fs)), 'mxf': num(max(fs)), 'mnm': num(min(ms)), 'mxm': num(max(ms))}
        with open(os.path.join(out, 'ph2', f'{cid}_mean.json'), 'w', encoding='utf-8') as f:
            json.dump({'def': de, 'dat': dat}, f, ensure_ascii=False, separators=(',', ':'))
        nm = [float(v['m']) for yv in nat for v in yv['val']]
        nf = [float(v['f']) for yv in nat for v in yv['val']]
        summary.append({'def': {'i_0': jpn, 'i_3': cid, 'unt': unt},
                        'dat': {'pre': 's00', 'yal': nat, 'mnm': num(min(nm)), 'mxm': num(max(nm)),
                                'mnf': num(min(nf)), 'mxf': num(max(nf)),
                                'rem': nat[-1]['val'][7]['m'], 'ref': nat[-1]['val'][7]['f'],
                                'syr': nat[0]['yrs'], 'eyr': nat[-1]['yrs']}})
        # ---- 区分ごとの割合
        dat = []
        for y in years:
            # 第1回（2013年度）の分布は、公開中のデータに合わせて「受診時年齢での集計」を使う（再掲の行は除く）
            d = c['dist'][y].get(cid + '~') or c['dist'][y].get(cid)
            if not d:
                continue
            d = {p: [(clean(l), v) for l, v in lst if '再掲' not in l] for p, lst in d.items()}
            labels = [l for l, _ in next(iter(d.values()))]
            # 全国 = 元の表にある都道府県（判別不可を含む）の合計
            total = [[0.0] * 16 for _ in labels]
            for p, lst in d.items():
                for n, (_, vals) in enumerate(lst):
                    for i, v in enumerate(vals):
                        total[n][i] += float(v) if v is not None else 0.0
            yat = []
            for k, p in enumerate(PREFS):
                cnt = total if k == 0 else [[float(v) if v is not None else 0.0 for v in vals] for _, vals in d[p]]
                pat = []
                for s, off in (('f', 8), ('m', 0)):
                    for i, a in enumerate(AGES):
                        col = [cnt[n][off + i] for n in range(len(labels))]
                        tot = sum(col)
                        row = {'s': s, 'n': a}
                        # 最後の区分は「100 − ほかの区分の合計」で出す（合計がちょうど100になる。公開中のデータと同じ）
                        rest = Decimal(100)
                        for n in range(len(labels)):
                            if n < len(labels) - 1:
                                # 人数が1人もいない（すべて秘匿）ときは 0.0 … 100.0 になる。公開中のデータと同じ
                                row[f'c{n + 1}'] = fmt(col[n] / tot * 100, 1) if tot else '0.0'
                                rest -= Decimal(row[f'c{n + 1}'])
                            else:
                                row[f'c{n + 1}'] = format(rest, '.1f')
                        pat.append(row)
                yat.append({'pre': f's{k:02d}', 'pat': pat})
            tag = [{'key': f'c{n + 1}', 'tag': l, 'col': SET3[n % len(SET3)]} for n, l in enumerate(labels)]
            if cid == 'hdl':
                # HDL だけは凡例の並びが逆で、色も決め打ち（公開中のデータと同じ）
                tag = [{'key': t['key'], 'tag': t['tag'], 'col': col} for t, col in zip(tag[::-1], ['#000000', '#FFFFFF', '#FF0000'])]
            dat.append({'yat': yat, 'tag': tag, 'yrs': str(y)})
        with open(os.path.join(out, 'kub', f'{cid}_kubun.json'), 'w', encoding='utf-8') as f:
            json.dump({'def': {'i_0': jpn, 'i_3': cid, 'unt': unt}, 'dat': dat}, f, ensure_ascii=False, separators=(',', ':'))
    with open(os.path.join(out, 'summary_mean.json'), 'w', encoding='utf-8') as f:
        json.dump(summary, f, ensure_ascii=False, separators=(',', ':'))
    print(f'{years[0]}〜{years[-1]}年度: {len(ITEMS)} 項目 -> {out}')


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    a = sys.argv[1:]
    build(until=int(a[a.index('--until') + 1]) if '--until' in a else None,
          out=a[a.index('--out') + 1] if '--out' in a else None)

"""raw/<年度>/*.xlsx を読み、年度ごとの表に直して cache/<年度>.pkl に保存する。

1年度あたり 18 表（内服・外用・注射 × 外来院外・外来院内・入院 × 性年齢別・都道府県別）。
表の1行は dict（eid, enm, did, dnm, unt, dcl, dpr, gnr, sum と、値の列）。値は元の文字列のまま、"-" と空は None。
"""
import os
import pickle
import re
import sys

import openpyxl

DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
RAW = os.path.join(DATA, 'ndb', 'raw')
CACHE = os.path.join(DATA, 'ndb', 'cache')

PREFS = ['北海道', '青森県', '岩手県', '宮城県', '秋田県', '山形県', '福島県', '茨城県', '栃木県', '群馬県', '埼玉県', '千葉県',
         '東京都', '神奈川県', '新潟県', '富山県', '石川県', '福井県', '山梨県', '長野県', '岐阜県', '静岡県', '愛知県', '三重県',
         '滋賀県', '京都府', '大阪府', '兵庫県', '奈良県', '和歌山県', '鳥取県', '島根県', '岡山県', '広島県', '山口県', '徳島県',
         '香川県', '愛媛県', '高知県', '福岡県', '佐賀県', '長崎県', '熊本県', '大分県', '宮崎県', '鹿児島県', '沖縄県']
META = {'薬効分類': 'eid', '薬効分類名称': 'enm', '医薬品コード': 'did', '医薬品名': 'dnm', '単位': 'unt',
        '薬価基準収載医薬品コード': 'dcl', '薬価': 'dpr', '後発品区分': 'gnr', '総計': 'sum', '総計(処方数量)': 'sum'}


def norm(v):
    return re.sub(r'\s+', '', str(v)) if v is not None else ''


def read_sheet(ws, typ):
    rows = list(ws.iter_rows(values_only=True))
    hi = next(i for i, r in enumerate(rows[:10]) if r and norm(r[0]) == '薬効分類')
    head, sub = rows[hi], rows[hi + 1]
    meta, vals = {}, []
    sex = None
    for c, h in enumerate(head):
        h = norm(h)
        if h in META:
            meta[META[h]] = c
            continue
        if typ == 'sex':
            if h == '男':
                sex = '男性'
            elif h == '女':
                sex = '女性'
            age = norm(sub[c])
            if sex and '歳' in age:
                vals.append((c, f'{sex}_{age}'))
        else:
            name = norm(sub[c])
            if name in PREFS:
                vals.append((c, name))
    out = []
    eid = enm = None
    for r in rows[hi + 2:]:
        if r is None or all(x is None for x in r):
            continue
        d = {}
        for k, c in meta.items():
            v = r[c] if c < len(r) else None
            d[k] = None if v is None else str(v)
        # 薬効分類は結合セルなので、空の行は上の値を引き継ぐ
        if d.get('eid') is not None:
            eid = d['eid']
        else:
            d['eid'] = eid
        if d.get('enm') is not None:
            enm = d['enm']
        else:
            d['enm'] = enm
        d.setdefault('unt', '')  # 単位の列が無い年度は ''、列はあるが空のセルは None
        if d.get('did') is None:
            continue
        for c, name in vals:
            v = r[c] if c < len(r) else None
            d[name] = None if v is None or str(v).strip() in ('-', '') else str(v)
        out.append(d)
    return out, [n for _, n in vals]


def sheet_place(name):
    return 'out' if '院外' in name else 'inn' if '院内' in name else 'adm' if '入院' in name else None


def parse_year(year):
    folder = os.path.join(RAW, str(year))
    tables, cols = {}, {}
    for f in sorted(os.listdir(folder)):
        if not f.endswith('.xlsx'):
            continue
        kbn, place, typ = f[:-5].split('_')
        wb = openpyxl.load_workbook(os.path.join(folder, f), read_only=True)
        for sn in wb.sheetnames:
            p = place if place != 'all' else sheet_place(sn)
            if p is None:
                raise SystemExit(f'{year}/{f}: シート「{sn}」がどの区分か分かりません')
            key = f'{kbn}_{p}_{typ}'
            if key in tables:
                raise SystemExit(f'{year}/{f}: {key} が重複しています')
            tables[key], cols[key] = read_sheet(wb[sn], typ)
        wb.close()
    if len(tables) != 18:
        raise SystemExit(f'{year}: 表が {len(tables)} 個です（18 個のはず）')
    return {'tables': tables, 'cols': cols}


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    os.makedirs(CACHE, exist_ok=True)
    years = [int(a) for a in sys.argv[1:]] or sorted(int(d) for d in os.listdir(RAW) if d.isdigit())
    for y in years:
        dest = os.path.join(CACHE, f'{y}.pkl')
        if os.path.exists(dest) and not sys.argv[1:]:
            print(y, '読み込み済み')
            continue
        d = parse_year(y)
        with open(dest, 'wb') as f:
            pickle.dump(d, f)
        print(y, {k: len(v) for k, v in d['tables'].items() if k.endswith('sex')})

"""raw/<年度>/*.xlsx を読み、cache.pkl にまとめる。

    dist[年度][項目][都道府県] = [(検査値の区分, [男40-44 … 男70-74, 男中計, 女40-44 … 女中計]), …]   人数（文字列、"-" は None）
    mean[年度][項目][都道府県] = [男40-44 … 男中計, 女40-44 … 女中計]                               平均（文字列）
"""
import os
import pickle
import re
import sys
import unicodedata

import openpyxl

DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
RAW = os.path.join(DATA, 'checkup', 'raw')
CACHE = os.path.join(DATA, 'checkup', 'cache.pkl')

# サイトの項目ID -> 元ファイル・平均値の表での名前（NFKC でそろえ、空白を除いた先頭一致）
ITEMS = {
    'bmi': ['BMI'], 'crc': ['腹囲'], 'fbs': ['空腹時血糖'], 'h1c': ['HBA1C'], 'sbp': ['収縮期血圧'], 'dbp': ['拡張期血圧'],
    'trg': ['中性脂肪'], 'hdl': ['HDL'], 'ldl': ['LDL'], 'ast': ['GOT'], 'alt': ['GPT'], 'gtp': ['Γ-GT'],
    'hgb': ['ヘモグロビン'], 'zbs': ['随時血糖'], 'cre': ['血清クレアチニン'], 'gfr': ['EGFR'],
}


def key(s):
    return re.sub(r'[\s−‐－ー]+', lambda m: '-' if m.group(0).strip() else '', unicodedata.normalize('NFKC', str(s))).upper()


def item_of(name):
    k = key(name)
    for cid, pats in ITEMS.items():
        if any(k.startswith(p) for p in pats):
            return cid
    return None


def val(v):
    if v is None:
        return None
    s = str(v).strip()
    return None if s in ('-', '', '‐', '－') else s


def read(path):
    """-> {都道府県: [(検査値の区分 or 項目名, [男8個 + 女8個]), …]}（1列目は結合セルなので上の値を引き継ぐ）

    ヘモグロビンだけは男女で区分が違い、男の表と女の表が横に並ぶ（20列）。区分名は男のものを使う。
    """
    wb = openpyxl.load_workbook(path, read_only=True)
    ws = wb[wb.sheetnames[0]]
    rows = list(ws.iter_rows(values_only=True))
    wb.close()
    hi = next(i for i, r in enumerate(rows[:12]) if r and any(c is not None and '40' in str(c) and '歳' in str(c) for c in r))
    wide = len(rows[hi]) >= 20 and rows[hi][12] is not None and '40' in str(rows[hi][12])
    out, pref = {}, None
    for r in rows[hi + 2:]:
        if r is None or len(r) < 18 or r[1] is None:
            continue
        if r[0] is not None:
            pref = re.sub(r'\s+', '', str(r[0]))
        cells = (list(r[2:10]) + list(r[12:20])) if wide else list(r[2:18])
        out.setdefault(pref, []).append((re.sub(r'\s+', '', str(r[1])), [val(x) for x in cells]))
    return out


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    dist, mean = {}, {}
    for y in sorted(int(d) for d in os.listdir(RAW) if d.isdigit()):
        dist[y], mean[y] = {}, {}
        for f in sorted(os.listdir(os.path.join(RAW, str(y)))):
            name = f[:-5]
            p = os.path.join(RAW, str(y), f)
            # 「詳細_」付き（詳細情報レコード含む）は項目IDの後ろに +、第1回の「受診時年齢での集計」は ~ を付けて別に持つ
            plus = '+' if name.startswith('詳細_') else '~' if name.startswith('受診時_') else ''
            name = name.split('_', 1)[1] if plus else name
            if key(name).startswith('各項目の平均値'):
                for pref, lst in read(p).items():
                    for label, vals in lst:
                        cid = item_of(label)
                        if cid:
                            mean[y].setdefault(cid + plus, {})[pref] = vals
                continue
            cid = item_of(name)
            if cid:
                dist[y][cid + plus] = read(p)
        print(y, '分布', ' '.join(sorted(dist[y])), '/ 平均', ' '.join(sorted(mean[y])))
    with open(CACHE, 'wb') as f:
        pickle.dump({'dist': dist, 'mean': mean}, f)

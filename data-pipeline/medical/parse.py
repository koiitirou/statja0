"""医科診療行為の xlsx を読み、年度ごとに cache/<年度>.pkl にまとめる。

    python parse.py            # cache の無い年度だけ
    python parse.py 2024       # 指定した年度を読み直す
cache の中身: {区分: {種類: [行]}}。行 = {mid, nm, ten, bcd, bnm, sheet, tot, v:[値…]}（加算のシートは読まない）。
値は数値。'-'（少数のため非公表）は None。area は cols に二次医療圏のコードと名前を持つ。
"""
import glob
import os
import pickle
import re
import sys
from multiprocessing import Pool

import openpyxl

DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
BASE = os.path.join(DATA, 'medical')


def norm(c):
    return re.sub(r'\s+', '', str(c)) if c is not None else ''


def num(c):
    if c is None:
        return None
    if isinstance(c, (int, float)):
        return c
    s = str(c).replace(',', '').strip()
    if s in ('', '-', '‐', '－', '―'):
        return None
    try:
        return float(s) if '.' in s else int(s)
    except ValueError:
        return None


def read(path):
    wb = openpyxl.load_workbook(path, read_only=True)
    rows, cols = [], None
    for ws in wb:
        if '加算' in ws.title:
            continue
        c = None
        bcd = bnm = ''
        head = []
        for r in ws.iter_rows(values_only=True):
            if c is None:
                cells = [norm(x) for x in r]
                if '診療行為コード' in cells:
                    c = cells.index('診療行為コード')
                    head = [cells]
                continue
            mid = norm(r[c])
            if not re.fullmatch(r'\d{9}', mid):
                if len(head) < 3:
                    head.append([norm(x) for x in r])
                continue
            if c >= 2 and norm(r[c - 2]):
                bcd, bnm = norm(r[c - 2]), str(r[c - 1]).strip()
            rows.append({'mid': mid, 'nm': str(r[c + 1]).strip(), 'ten': num(r[c + 2]), 'bcd': bcd, 'bnm': bnm,
                         'sheet': ws.title, 'tot': num(r[c + 3]), 'v': [num(x) for x in r[c + 4:]]})
        if c is not None and cols is None and len(head) >= 2:
            cols = [h[c + 4:] for h in head]
    return rows, cols


def one(y):
    out = {}
    for p in sorted(glob.glob(os.path.join(BASE, 'raw', str(y), '*__*.xlsx'))):
        sec, kind = os.path.basename(p)[:-5].split('__')
        rows, cols = read(p)
        out.setdefault(sec, {})[kind] = {'rows': rows, 'cols': cols}
    os.makedirs(os.path.join(BASE, 'cache'), exist_ok=True)
    with open(os.path.join(BASE, 'cache', f'{y}.pkl'), 'wb') as f:
        pickle.dump(out, f)
    return y, len(out), sum(len(k['rows']) for s in out.values() for k in s.values())


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    years = sorted(int(os.path.basename(d)) for d in glob.glob(os.path.join(BASE, 'raw', '*')) if os.path.basename(d).isdigit())
    want = [int(a) for a in sys.argv[1:]] or [y for y in years if not os.path.exists(os.path.join(BASE, 'cache', f'{y}.pkl'))]
    with Pool(min(5, len(want) or 1)) as pool:
        for y, ns, nr in pool.imap_unordered(one, want):
            print(f'{y}年度: 区分 {ns}、行 {nr}', flush=True)

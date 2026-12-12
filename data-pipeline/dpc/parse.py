"""元の Excel を読み、集計しやすい形にして cache に保存する（dpc2.R の前半「_sum.txt を作る」部分に相当）。

    python parse.py            # まだ cache が無い年度だけ
    python parse.py 2024       # その年度を読み直す
出力: <STATJA_DATA_DIR>/dpc/cache/<年度>.pkl
    {'sum':   [ {did, dis, fol, rows:[{i, k:{...}, z:{...}}]} ],          疾患×病院（st0〜st2）。i は hosp の番号
     'hosp':  [(告示番号, 通番, 施設名)],                                   その年度の表に出てくる病院（出現順）
     'facility': {'header':[...], 'rows':[[...]]},                         施設概要表
     'category': {'header':[...], 'rows':[[...]]},                         診断群分類毎の集計（全体）
     'info': {...}, 'mdc_patient': {...}, 'zain_mdc': {...}}               その他の表（生の行）
"""
import glob
import math
import os
import pickle
import sys
from multiprocessing import Pool

import openpyxl

DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
SRC = os.path.join(DATA, 'dpc', 'src')
CACHE = os.path.join(DATA, 'dpc', 'cache')
FOLDERS = ['st0', 'st1', 'st2']
DCOLS = ['d97', 'd01', 'd02', 'd03', 'd04', 'd05', 'd06']
SKIP_CODE = ('97（輸血以外の再掲）', '07')   # R と同じく除外（'07' は2024年度から現れる列）


def find(path):
    """拡張子なしのパス -> 実在するファイル（.xlsx か .xls）"""
    for ext in ('.xlsx', '.xls'):
        if os.path.exists(path + ext):
            return path + ext
    raise FileNotFoundError(path + '.xlsx / .xls')


def sheet_rows(path, sheet=0):
    """シートの全行（タプルのリスト）。sheet は番号。2017年度までの .xls は xlrd で読む。"""
    if path.lower().endswith('.xls'):
        import xlrd
        wb = xlrd.open_workbook(path, on_demand=True)
        ws = wb.sheet_by_index(sheet)
        rows = [tuple(None if (c.ctype in (0, 6) or c.value == '') else c.value for c in ws.row(i)) for i in range(ws.nrows)]
        wb.release_resources()
        return rows
    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    ws = wb[wb.sheetnames[sheet]] if isinstance(sheet, int) else wb[sheet]
    rows = [tuple(r) for r in ws.iter_rows(values_only=True)]
    wb.close()
    return rows


def sheet_names(path):
    if path.lower().endswith('.xls'):
        import xlrd
        wb = xlrd.open_workbook(path, on_demand=True)
        n = wb.sheet_names()
        wb.release_resources()
        return n
    wb = openpyxl.load_workbook(path, read_only=True)
    n = list(wb.sheetnames)
    wb.close()
    return n


def num(v):
    """数値化。'-' や空は None。"""
    if v is None or isinstance(v, bool):
        return None
    if isinstance(v, (int, float)):
        return float(v)
    s = str(v).strip()
    if s in ('', '-'):
        return None
    try:
        return float(s)
    except ValueError:
        return None


def txt(v):
    if v is None:
        return None
    if isinstance(v, float) and v.is_integer():
        return str(int(v))
    s = str(v)
    return None if s == '-' else s


def sum1(xs):
    """NA を除いた合計（全部 NA なら None）。R の sum は拡張精度で足すので、誤差の出ない fsum を使う。"""
    xs = [x for x in xs if x is not None]
    return math.fsum(xs) if xs else None


def r15(x):
    """R の as.character(数値)（有効15桁）を経た値。"""
    return None if x is None else float('%.15g' % x)


def wmean(zs, ks):
    """在院日数の加重平均（R の make_zain）。分母は件数の合計（在院日数が欠けていても数える）。"""
    num_ = sum1([z * k for z, k in zip(zs, ks) if z is not None and k is not None])
    den = sum1(ks)
    if num_ is None or den is None or den == 0:
        return None
    return r15(num_ / den)


def parse_st(args):
    """疾患別×病院の1ファイル -> ブロック（疾患）のリスト"""
    fol, path = args
    rows = sheet_rows(path)
    hrow = next(i for i, r in enumerate(rows[:12]) if r and r[0] is not None and str(r[0]).strip() == '告示番号')
    ncol = max(len(r) for r in rows[:hrow + 1])
    head = [list(r) + [None] * (ncol - len(r)) for r in rows[:4]]
    head = [[txt(c) for c in r] for r in head]      # .xls では番号が数値で入っていることがある（150120.0 など）
    head[0] = [c.zfill(6) if (c and c.isdigit()) else c for c in head[0]]
    data = [r for r in rows[hrow + 1:] if any(c is not None for c in r)]
    starts = [c for c in range(3, ncol) if head[1][c] is not None]
    ends = starts[1:] + [ncol]
    out = []
    for c0, c1 in zip(starts, ends):
        did, dis = head[0][c0], head[1][c0]
        h = [r[c0:c1] for r in head]
        for r in h:                       # 見出しを左から埋める
            for i in range(1, len(r)):
                if r[i] is None:
                    r[i] = r[i - 1]
        kcols = [i for i in range(c1 - c0) if h[2][i] == '件数']
        zcols = [i for i in range(c1 - c0) if h[2][i] == '在院日数']
        codes_k = [h[3][i] for i in kcols]
        codes_z = [h[3][i] for i in zcols]
        brows = []
        for ri, r in enumerate(data):
            r = list(r) + [None] * (ncol - len(r))
            v = r[c0:c1]
            kv = [num(v[i]) for i in kcols]
            zv = [num(v[i]) for i in zcols]
            k, z = {}, {}
            if fol == 'st0':
                def pick(vals, codes, code):
                    return vals[codes.index(code)] if code in codes else None
                yes_i = [i for i, c in enumerate(codes_k) if c != '99' and c not in SKIP_CODE]
                all_i = [i for i, c in enumerate(codes_k) if c not in SKIP_CODE]
                k['non'] = pick(kv, codes_k, '99')
                k['yes'] = sum1([kv[i] for i in yes_i])
                k['all'] = sum1([kv[i] for i in all_i])
                z['non'] = pick(zv, codes_z, '99')
                z['yes'] = wmean([zv[i] for i in yes_i], [kv[i] for i in yes_i])
                z['all'] = wmean([zv[i] for i in all_i], [kv[i] for i in all_i])
                for i in yes_i:
                    k['d' + codes_k[i]] = kv[i]
                    z['d' + codes_k[i]] = zv[i]
            else:
                non_i = [i for i, c in enumerate(codes_k) if c == '手術なし']
                yes_i = [i for i, c in enumerate(codes_k) if c == '手術あり']
                k['non'] = sum1([kv[i] for i in non_i])
                k['yes'] = sum1([kv[i] for i in yes_i])
                k['all'] = sum1([k['non'], k['yes']])
                z['non'] = wmean([zv[i] for i in non_i], [kv[i] for i in non_i])
                z['yes'] = wmean([zv[i] for i in yes_i], [kv[i] for i in yes_i])
                z['all'] = wmean(zv, kv)
            if k['all'] is not None:      # 件数の無い行は後段でも使わないので持たない
                brows.append({'i': ri, 'k': {a: b for a, b in k.items() if b is not None},
                              'z': {a: b for a, b in z.items() if b is not None}})
        if brows:
            out.append({'did': did, 'dis': dis, 'fol': fol, 'rows': brows})
    hosp = [(txt(r[0]), txt(r[1]), txt(r[2])) for r in data]
    return out, hosp


def table(path, sheet=0):
    rows = sheet_rows(path, sheet)
    return {'rows': rows}


def parse_year(year, pool):
    jobs = []
    for fol in FOLDERS:
        for p in sorted(glob.glob(os.path.join(SRC, 'data', str(year), fol, '*.xls*'))):
            jobs.append((fol, p))
    blocks, hosp, seen = [], [], {}
    for bl, hs in pool.map(parse_st, jobs):
        # 病院（告示番号・通番・施設名）は年度内で1つの表にまとめ、各行はその番号で指す
        idx = []
        for h in hs:
            if h not in seen:
                seen[h] = len(hosp)
                hosp.append(h)
            idx.append(seen[h])
        for b in bl:
            for r in b['rows']:
                r['i'] = idx[r['i']]
            blocks.append(b)
    out = {'sum': blocks, 'hosp': hosp}
    out['facility'] = table(find(os.path.join(SRC, 'facility', str(year))), 0)
    out['category'] = table(find(os.path.join(SRC, 'category', str(year))), 2)
    out['ambulance'] = table(find(os.path.join(SRC, 'ambulance', str(year))), 0)
    out['emergent'] = table(find(os.path.join(SRC, 'emergent', str(year))), 0)
    out['outcome'] = table(find(os.path.join(SRC, 'outcome', str(year))), 0)
    out['readmission'] = table(find(os.path.join(SRC, 'readmission', str(year))), 1)
    out['referrel'] = table(find(os.path.join(SRC, 'referrel', str(year))), 0)
    out['route'] = table(find(os.path.join(SRC, 'route', str(year))), 0)
    out['discharge'] = table(find(os.path.join(SRC, 'route', str(year))), 1)
    out['mdc_patient'] = table(find(os.path.join(SRC, 'mdc_patient', str(year))), 0)
    out['mdc_proportion'] = table(find(os.path.join(SRC, 'mdc_patient', str(year))), 1)
    zp = find(os.path.join(SRC, 'zain_mdc', str(year)))
    names = sheet_names(zp)
    out['zain_mdc'] = {'sheets': names,
                       'tables': [sheet_rows(zp, i) for i in ([1] if len(names) < 4 else [1] + list(range(3, len(names))))]}
    os.makedirs(CACHE, exist_ok=True)
    with open(os.path.join(CACHE, f'{year}.pkl'), 'wb') as f:
        pickle.dump(out, f, protocol=pickle.HIGHEST_PROTOCOL)
    print(f'{year}年度: 疾患 {len({b["did"] for b in blocks})} / ファイル {len(jobs)}', flush=True)


def years_available():
    return sorted(int(os.path.basename(p)[:4]) for p in glob.glob(os.path.join(SRC, 'facility', '*.xls*')))


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    want = [int(a) for a in sys.argv[1:]]
    with Pool(6) as pool:
        for y in (want or years_available()):
            if not want and os.path.exists(os.path.join(CACHE, f'{y}.pkl')):
                continue
            parse_year(y, pool)

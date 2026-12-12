"""処方薬ランキングの JSON を作る（もとの R スクリプト prescription.R と同じ結果になるように書いたもの）。

    python build.py                 # cache にある全年度で作る
    python build.py --until 2023    # 2023年度までで作る（今のサイトのデータと突き合わせる検証用）

入力:  <DATA>/ndb/cache/<年度>.pkl（parse.py の出力）、<DATA>/ndb/seed/*.json（seed.py と names.py の出力）
出力:  <DATA>/ndb/out/shohou/        薬効・効能・疾患ごとのランキング（_ssg = 最新年度、_int = 全年度）
       <DATA>/ndb/out/prescription/  薬ごとのページ
       <DATA>/ndb/out/path_ndb/      ページ一覧
"""
import argparse
import hashlib
import json
import math
import os
import pickle
import re
import sys

import numpy as np

from parse import PREFS

DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
NDB = os.path.join(DATA, 'ndb')
PLACES = ['out', 'inn', 'adm']
KBNS = [('nai', '内服'), ('gai', '外用'), ('tyu', '注射')]
KBN_NAME = dict(KBNS)
SALES = {'out': 'slo', 'inn': 'sli', 'adm': 'sla'}
GENCOL = {'out': 'gut', 'inn': 'gnn', 'adm': 'gdm'}
BASE = ['sum', 'ps1', 'fsm', 'msm', 'ps2', 'out', 'inn', 'adm', 'gun', 'gut', 'gnn', 'gdm',
        'sls', 'slo', 'sli', 'sla', 'sgy', 'sgn']
B = {k: i for i, k in enumerate(BASE)}
TD_SQ = {p: 's%02d' % (i + 1) for i, p in enumerate(PREFS)}


# ---------- R と同じ書式にそろえるための小道具 ----------
def num(v):
    if v is None:
        return math.nan
    try:
        return float(v)
    except ValueError:
        return math.nan


def rround(x, d=0):
    """R の round（偶数丸め）。NaN はそのまま。"""
    if isinstance(x, float) and (math.isnan(x) or math.isinf(x)):
        return x
    r = round(x, d)
    return 0.0 if r == 0 else r


def nsmall2(x):
    return '%.2f' % x


def formatt(x):
    """R の format(x, big.mark=",")（有効7桁）。"""
    if isinstance(x, float) and math.isnan(x):
        return 'NA'
    ax = abs(x)
    intd = len(str(int(ax))) if ax >= 1 else 1
    dec = max(0, 7 - intd)
    s = ('%.' + str(dec) + 'f') % x
    if '.' in s:
        s = s.rstrip('0').rstrip('.')
    a, _, b = s.partition('.')
    a = '{:,}'.format(int(a)) if a not in ('-0',) else a
    return a + ('.' + b if b else '')


def jnum(x):
    """jsonlite と同じ数の出し方（小数は4桁まで、NA は "NA"）。"""
    if x is None:
        return None
    if isinstance(x, (int, np.integer)):
        return int(x)
    x = float(x)
    if math.isnan(x):
        return 'NA'
    if math.isinf(x):
        return 'Inf' if x > 0 else '-Inf'
    r = round(x, 4)
    if r == int(r) and abs(r) < 1e15:
        return int(r)
    return r


def plusminus(s):
    try:
        x = float(s)
    except (TypeError, ValueError):
        return 'ne1'
    if math.isnan(x):
        return 'ne1'
    return 'pl1' if x > 0 else 'mi1' if x < 0 else 'ne1'


def plus_pre(s):
    try:
        x = float(s)
    except (TypeError, ValueError):
        return ''
    return '+' if x > 0 else ''


def vec(xs):
    """R の vector_to_list（空なら ""）。"""
    return '' if len(xs) == 0 else list(xs)


def age_label(a):
    for k, v in (('以上', '+'), ('男性', ''), ('女性', ''), ('_', ''), ('～', '-'), ('歳', '')):
        a = a.replace(k, v)
    return a


def rank_avg(vals):
    """R の rank(-x)（同順位は平均）を偶数丸めしたもの。"""
    order = sorted(range(len(vals)), key=lambda i: -vals[i])
    rk = [0.0] * len(vals)
    i = 0
    while i < len(order):
        j = i
        while j + 1 < len(order) and vals[order[j + 1]] == vals[order[i]]:
            j += 1
        r = (i + j) / 2 + 1
        for k in range(i, j + 1):
            rk[order[k]] = r
        i = j + 1
    return [int(round(r)) for r in rk]


def fallback_color(k):
    """もとの配色で分からなかった番号に当てる色（番号ごとに決まった色。色相を黄金角でずらす）。"""
    import colorsys
    r, g, b = colorsys.hls_to_rgb((k * 0.61803398875) % 1.0, 0.55 + 0.1 * (k % 3 - 1), 0.6)
    return '#%02X%02X%02X' % (int(r * 255), int(g * 255), int(b * 255))


def dump(obj, path):
    with open(path, 'w', encoding='utf-8', newline='') as f:
        json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))
        f.write('\n')


def r_format_groups(X, target, n):
    """R は区分を足し合わせる前に、数の列を format()（有効7桁、まとまりの中で小数の桁をそろえる）で
    文字にしてから足している。その丸めを再現する。X: 行×列、target: 行がどのまとまりに入るか。"""
    ax = np.abs(X)
    ok = np.isfinite(X) & (ax > 0)
    e = np.zeros_like(X)
    e[ok] = np.floor(np.log10(ax[ok]))
    m = np.zeros_like(X)
    m[ok] = np.round(ax[ok] / 10.0 ** (e[ok] - 6))
    over = m >= 1e7
    m[over] /= 10
    e[over] += 1
    sig = np.full(X.shape, 7.0)
    mi = m.astype(np.int64)
    for _ in range(6):
        z = ok & (mi % 10 == 0) & (sig > 1)
        mi[z] //= 10
        sig[z] -= 1
    dec = np.where(ok, np.maximum(0, sig - 1 - e), 0)
    gdec = np.zeros((n, X.shape[1]))
    np.maximum.at(gdec, target, dec)
    d = gdec[target]
    p = 10.0 ** d
    return np.where(np.isfinite(X), np.round(X * p) / p, X)


# ---------- 読み込み ----------
def load(until):
    cache = os.path.join(NDB, 'cache')
    years = sorted(int(f[:-4]) for f in os.listdir(cache) if f.endswith('.pkl'))
    if until:
        years = [y for y in years if y <= until]
    data = {}
    for y in years:
        with open(os.path.join(cache, f'{y}.pkl'), 'rb') as f:
            data[y] = pickle.load(f)
    return years, data


def seed(name):
    with open(os.path.join(NDB, 'seed', name), encoding='utf-8') as f:
        return json.load(f)


# ---------- 本体 ----------
def build(until=None, out_dir=None, learn_palette=False):
    years, data = load(until)
    latest = years[-1]
    master = seed('generic_names.json')      # {dcm: 成分名}
    dc2base = seed('generic_ids.json')       # {成分名: 一般名ID（7桁）}
    kegg = seed('kegg.json')                 # {成分名: {kkn: [...], ksk: [...]}}
    palette = seed('palette.json')           # R の配色（300色。分からない番号は null）
    palette = [c or fallback_color(k) for k, c in enumerate(palette)]
    pref_ref = seed('prefecture_ref.json')   # 都道府県の定義（ページにそのまま入れる）
    out_dir = out_dir or os.path.join(NDB, 'out')
    for d in ('shohou', 'prescription', 'path_ndb'):
        os.makedirs(os.path.join(out_dir, d), exist_ok=True)

    # 年度ごとの値の列（性年齢の区切りは年度で違うことがある）
    ycols = {}
    for y in years:
        c = data[y]['cols']
        ycols[y] = list(c['nai_out_sex']) + list(c['nai_out_pre'])
    cidx = {y: {n: len(BASE) + i for i, n in enumerate(ycols[y])} for y in years}

    # --- 1. 区分（院外・院内・入院）ごとに、商品名の行と一般名の行を作る
    # 行の並びと属性は最新年度の表に合わせる（最新年度に無い薬は過去ぶんも載らない）
    rows = []          # 商品名・一般名の行（属性だけ）。place ごとに順に並ぶ
    vals = {y: [] for y in years}   # 行ごとの数値（年度別）
    dp2s = {y: [] for y in years}   # 行ごとの薬価の文字列（年度別）
    unknown_dcm = {}
    no_kegg = set()
    for place in PLACES:
        p_rows, p_start = [], len(rows)
        for kbn, _ in KBNS:
            for r in data[latest]['tables'][f'{kbn}_{place}_sex']:
                dcl = r.get('dcl')
                dcm = dcl[:7] if dcl else None
                dng = master.get(dcm, '') if dcm else ''
                if dcm and dcm not in master:
                    unknown_dcm[dcm] = r.get('dnm')
                base = dc2base.get(dng) if dng else None
                p_rows.append({
                    'eie': r['eid'], 'eid': f"{r['eid']}_{kbn}", 'enm': r['enm'], 'did': r['did'], 'dnm': r['dnm'],
                    'unt': r.get('unt') or None, 'dcl': dcl, 'gnr': r.get('gnr'), 'kbn': kbn, 'dng': dng,
                    'dc2': f'{base}_{kbn}' if base else None, 'ei2': 'ind', 'id2': r['did'], 'dn2': r['dnm'],
                    'i_1': r['did'], 'n_1': r['dnm'], 'i_2': '', 'n_2': '', 'e3d': f"{r['eid']}_{kbn}",
                    'dsm': '', 'dsd': '', 'kkn': '', 'ksk': '', 'place': place})
        # 一般名のまとまり（出てきた順）
        groups = {}
        for i, r in enumerate(p_rows):
            if r['dc2']:
                groups.setdefault(r['dc2'], []).append(i)
        g_rows = []
        for dc2, idx in groups.items():
            first = p_rows[idx[0]]
            dsm = ', '.join(p_rows[i]['dnm'] for i in idx)
            dsd = ', '.join(p_rows[i]['did'] for i in idx)
            for i in idx:
                p_rows[i]['dsm'], p_rows[i]['dsd'] = dsm, dsd
            ue, uk = [], []
            for i in idx:
                if p_rows[i]['eie'] not in ue:
                    ue.append(p_rows[i]['eie'])
                if p_rows[i]['kbn'] not in uk:
                    uk.append(p_rows[i]['kbn'])
            # R の paste は短いほうをくり返す（kbn は1種類なので eid ごとに付く）
            e3d = ', '.join(f'{ue[i]}_{uk[i % len(uk)]}' for i in range(max(len(ue), len(uk))))
            g = dict(first)
            g.update({'ei2': 'gen', 'id2': dc2, 'dn2': first['dng'], 'i_1': '', 'n_1': '', 'i_2': dc2,
                      'n_2': first['dng'], 'dsm': dsm, 'dsd': dsd, 'e3d': e3d, 'members': idx})
            # 効能・疾患（KEGG）は一般名の行の成分名で引き、同じ一般名IDの商品名にも同じものを付ける
            k = kegg.get(first['dng'])
            if first['dng'] not in kegg:
                no_kegg.add(first['dng'])
            g['kkn'] = ', '.join(k['kkn']) if k else ''
            g['ksk'] = ', '.join(k['ksk']) if k else ''
            for i in idx:
                p_rows[i]['kkn'], p_rows[i]['ksk'] = g['kkn'], g['ksk']
            g_rows.append(g)
        rows.extend(p_rows)
        rows.extend(g_rows)

        for y in years:
            t = data[y]['tables']
            ci = cidx[y]
            n_ind = len(p_rows)
            A = np.full((n_ind + len(g_rows), len(BASE) + len(ycols[y])), np.nan)
            dp = []
            k = 0
            sex_cols = data[y]['cols']['nai_out_sex']
            f_idx = [ci[c] for c in sex_cols if '女' in c]
            m_idx = [ci[c] for c in sex_cols if '男' in c]
            gnr1 = np.zeros(n_ind, dtype=bool)
            dpn = np.full(n_ind, np.nan)
            for kbn, _ in KBNS:
                sx = {r['did']: r for r in t[f'{kbn}_{place}_sex']}
                pr = {r['did']: r for r in t[f'{kbn}_{place}_pre']}
                scols = [(c, ci[c]) for c in data[y]['cols'][f'{kbn}_{place}_sex'] if c in ci]
                pcols = [(c, ci[c]) for c in data[y]['cols'][f'{kbn}_{place}_pre'] if c in ci]
                for r in data[latest]['tables'][f'{kbn}_{place}_sex']:
                    s, p = sx.get(r['did']), pr.get(r['did'])
                    row = A[k]
                    dpr = math.nan
                    if s is not None:
                        total, dpr = num(s.get('sum')), num(s.get('dpr'))
                        row[B['ps1']] = dpr * total
                        row[B['sum']] = total
                        for c, j in scols:
                            row[j] = num(s.get(c))
                    if p is not None:
                        for c, j in pcols:
                            row[j] = num(p.get(c))
                    if math.isnan(row[B['sum']]):
                        row[B['sum']] = 0.0
                    d2 = 'NA' if math.isnan(dpr) else nsmall2(rround(dpr, 2))
                    dp.append(d2)
                    dpn[k] = math.nan if d2 == 'NA' else float(d2)
                    gnr1[k] = p_rows[k]['gnr'] == '1'
                    k += 1
            ind = A[:n_ind]
            ind[:, B['fsm']] = np.round(np.nansum(ind[:, f_idx], axis=1))
            ind[:, B['msm']] = np.round(np.nansum(ind[:, m_idx], axis=1))
            ind[:, B['ps2']] = ind[:, B['ps1']]
            ind[:, B['sls']] = ind[:, B['sum']] * dpn
            ind[:, B['gun']] = 0.0
            ind[:, B['sgy']] = 0.0
            ind[:, B['sgn']] = 0.0
            vcols = [j for j in range(len(BASE), A.shape[1])]
            sumcols = [B['sum'], B['fsm'], B['msm'], B['sls']] + vcols
            for gi, g in enumerate(g_rows):
                idx = g['members']
                sub = ind[idx]
                row = A[n_ind + gi]
                row[sumcols] = np.nansum(sub[:, sumcols], axis=0)
                row[B['ps1']] = sub[0, B['ps1']]
                row[B['ps2']] = np.nansum(sub[:, B['ps1']])
                gm = gnr1[idx]
                row[B['gun']] = np.nansum(sub[gm, B['sum']])
                row[B['sgy']] = np.nansum(sub[gm, B['sum']] * dpn[idx][gm])
                row[B['sgn']] = row[B['sls']] - row[B['sgy']]
                dp.append('')
            A[:, B['out']] = A[:, B['inn']] = A[:, B['adm']] = 0.0
            A[:, B[place]] = A[:, B['sum']]
            A[:, B['slo']] = A[:, B['sli']] = A[:, B['sla']] = 0.0
            A[:, B[SALES[place]]] = A[:, B['sls']]
            A[:, B['gut']] = A[:, B['gnn']] = A[:, B['gdm']] = 0.0
            A[:, B[GENCOL[place]]] = A[:, B['gun']]
            vals[y].append(A)
            dp2s[y].extend(dp)

    if unknown_dcm:
        print(f'成分名の分からない薬価コードが {len(unknown_dcm)} 件あります（names.py で補えます）。例:',
              list(unknown_dcm.items())[:5])

    if no_kegg:
        print(f'効能・疾患の対応が無い一般名が {len(no_kegg)} 件あります。例:', sorted(no_kegg)[:5])

    # --- 2. 3区分を足し合わせる（id2 ごと。属性は最初に出てきた区分のもの）
    order, pos = [], {}
    for i, r in enumerate(rows):
        if r['id2'] not in pos:
            pos[r['id2']] = len(order)
            order.append(i)
    target = np.array([pos[r['id2']] for r in rows])
    M = [dict(rows[i]) for i in order]
    for m in M:
        m['_dsm'], m['_dsd'] = [], []
    for i, r in enumerate(rows):
        m = M[target[i]]
        for key, src in (('_dsm', r['dsm']), ('_dsd', r['dsd'])):
            for x in (src.split(', ') if src else []):
                if x not in m[key]:
                    m[key].append(x)
    V, DP = {}, {}
    for y in years:
        A = np.vstack(vals[y])
        A[:, :len(BASE)] = r_format_groups(A[:, :len(BASE)], target, len(M))
        S = np.zeros((len(M), A.shape[1]))
        np.add.at(S, target, np.nan_to_num(A, nan=0.0))
        V[y] = S
        DP[y] = [dp2s[y][i] for i in order]
    del vals
    n = len(M)
    id_index = {m['id2']: i for i, m in enumerate(M)}
    L = V[latest]

    def gum_of(y, i):
        s, g = V[y][i, B['sum']], V[y][i, B['gun']]
        if s == 0:
            return '' if g == 0 else 'Inf'
        return nsmall2(rround(g / s * 100, 2))

    # --- 3. 分類（薬効・効能・疾患）の一覧
    classes = []   # keguid, kegkbn, kegcl2, kegnam, kegurl, members
    seen = []
    for m in M:
        if m['eid'] not in seen:
            seen.append(m['eid'])
    for ue in seen:
        code, kbn = ue.split('_')
        mem = [i for i, m in enumerate(M) if ue in m['e3d']]
        nam = next(m['enm'] for m in M if m['eid'] == ue)
        classes.append({'keguid': ue, 'kegkbn': kbn, 'kegcl2': 'yak', 'kegnam': nam, 'kegurl': code, 'members': mem})
    for kbn, _ in KBNS:
        sub = [i for i, m in enumerate(M) if m['kbn'] == kbn]
        for key in ('kkn', 'ksk'):
            lists = {i: (M[i][key].split(', ') if M[i][key] else []) for i in sub}
            names = []
            known = set()
            for i in sub:
                for x in lists[i]:
                    if x not in known:
                        known.add(x)
                        names.append(x)
            byname = {}
            for i in sub:
                for x in set(lists[i]):
                    byname.setdefault(x, []).append(i)
            for x in names:
                url = hashlib.md5(x.encode('utf-8')).hexdigest()
                classes.append({'keguid': f'{url}_{kbn}', 'kegkbn': kbn, 'kegcl2': key, 'kegnam': x, 'kegurl': url,
                                'members': sorted(byname[x])})

    learned = {}
    # --- 4. 分類ごとのランキング
    for c in classes:
        for cls, cls_name in (('ind', '商品名'), ('gen', '一般名')):
            mem = [i for i in c['members'] if M[i]['ei2'] == cls]
            if not mem:
                continue
            allv = np.concatenate([V[y][mem, B['sum']] for y in years])
            vmx, vmn = float(allv.max()), float(allv.min())
            udng = []
            for i in mem:
                if M[i]['dng'] not in udng:
                    udng.append(M[i]['dng'])
            cidx_of = {d: k for k, d in enumerate(udng)}
            tabs = {}
            prev_rank = prev_sum = None
            for y in years:
                sums = [float(V[y][i, B['sum']]) for i in mem]
                rk = rank_avg(sums)
                recs = []
                for k, i in enumerate(mem):
                    m = M[i]
                    arp = rround((sums[k] - vmn) / (vmx - vmn) * 100, 2) if vmx != vmn else 0
                    sro, rif = '', None
                    if prev_sum is not None:
                        dif = sums[k] - prev_sum[k]
                        if prev_sum[k] != 0:
                            sro = nsmall2(rround(dif / prev_sum[k] * 100, 2))
                        elif dif < 0:
                            sro = '-Inf'
                        rif = str(-(rk[k] - prev_rank[k]))
                    ci_ = cidx_of[m['dng']]
                    lc2 = palette[ci_] if ci_ < len(palette) else None
                    if learn_palette:
                        learned.setdefault((c['keguid'], cls, y), {})[m['id2']] = ci_
                    recs.append({'rnk': rk[k], 'm': m, 'i': i, 'sum': rround(sums[k]), 'arp': arp, 'lc2': lc2,
                                 'sro': sro, 'rif': rif, 'dp2': '' if DP[y][i] == 'NA' else DP[y][i],
                                 'sls': float(V[y][i, B['sls']]), 'gum': gum_of(y, i)})
                recs.sort(key=lambda r: r['rnk'])
                out = []
                for r in recs:
                    m = r['m']
                    dpf = [r['sro'], plusminus(r['sro']), plus_pre(r['sro'])]
                    if cls == 'ind':
                        out.append({'rnk': r['rnk'], 'dnm': [m['dnm'], m['did']],
                                    'sum': [jnum(r['sum']), jnum(r['arp']), r['lc2']], 'dpf': dpf, 'dp2': r['dp2'],
                                    'sls': jnum(r['sls']), 'gn2': ['◯' if m['gnr'] == '1' else ''],
                                    'dng': [m['dng'], m['dc2']]})
                    else:
                        out.append({'rnk': r['rnk'], 'dnm': [m['dng'], m['dc2']],
                                    'sum': [jnum(r['sum']), jnum(r['arp']), r['lc2']], 'dpf': dpf,
                                    'sls': jnum(r['sls']), 'gum': r['gum']})
                if cls == 'ind':
                    cols = [('順位', 'rnk'), ('商品名', 'dnm'), ('処方数', 'sum'), ('前年比', 'dpf'), ('薬価', 'dp2'),
                            ('売上', 'sls'), ('後発', 'gn2'), ('一般名', 'dng')]
                else:
                    cols = [('順位', 'rnk'), ('一般名', 'dnm'), ('処方数', 'sum'), ('前年比', 'dpf'), ('売上', 'sls'),
                            ('後発率', 'gum')]
                tabs[str(y)] = {'columns': [{'Header': h, 'accessor': a} for h, a in cols], 'data': out}
                prev_rank, prev_sum, last = rk, sums, recs
            top = last[:3]
            url1 = f"sum_{c['keguid']}"
            d = {'enm': c['kegnam'], 'eid': c['keguid'], 'e2n': cls_name, 'e2d': cls, 'shn': '合計', 'shd': 'sum',
                 'url': url1, 'tmn': years[0], 'tmx': latest, 'tml': years, 'vmx': jnum(vmx), 'vmn': jnum(vmn),
                 'rre': [r['m']['dn2'] for r in top], 'ral': [jnum(r['sum']) for r in top],
                 'rnk': [r['rnk'] for r in top], 'rpr': [r['sro'] for r in top],
                 'rrc': [plusminus(r['sro']) for r in top], 'ran': [r['rif'] for r in top],
                 'kbn': c['kegkbn'], 'kbd': KBN_NAME[c['kegkbn']], 'unt': last[-1]['m']['unt'], 'keg': c['kegcl2']}
            dump({'def': d, 'tab': tabs}, os.path.join(out_dir, 'shohou', f'{url1}_{cls}_int.json'))
            dump({'def': d, 'tab': tabs[str(latest)]}, os.path.join(out_dir, 'shohou', f'{url1}_{cls}_ssg.json'))

    # --- 5. 薬ごとのページ
    ref_pairs = []
    for m in M:
        if (m['e3d'], m['enm']) not in ref_pairs:
            ref_pairs.append((m['e3d'], m['enm']))
    cls_by = {}
    for c in classes:
        cls_by.setdefault(c['kegkbn'], []).append(c)
    ind_index = {m['i_1']: i for i, m in enumerate(M) if m['ei2'] == 'ind'}
    for i, m in enumerate(M):
        dat, pre = [], []
        mxs, pmax, pmin = [], [], []
        for y in years:
            S = V[y][i]
            ci = cidx[y]
            sexc = [c for c in ycols[y] if '歳' in c]
            ages = []
            for c in sexc:
                a = c.split('_')[1]
                if a not in ages:
                    ages.append(a)
            fv = [S[ci[c]] for c in sexc if '女' in c]
            mv = [S[ci[c]] for c in sexc if '男' in c]
            tsex = float(sum(S[ci[c]] for c in sexc))
            pp = rround(float(S[B['sum']]))
            if tsex > 0:
                mp0 = rround(max(fv + mv) / tsex * 100)
                mxs.append(((mp0 + 1) // 2) * 2 + 2)
            dt = []
            for j in range(len(ages) - 1, -1, -1):
                dt.append({'l': age_label(ages[j]), 'm': jnum(rround(float(mv[j]))),
                           'n': jnum(rround(100 * float(mv[j]) / tsex, 1)) if tsex > 0 else '',
                           'f': jnum(rround(float(fv[j]))),
                           'g': jnum(rround(100 * float(fv[j]) / tsex, 1) * -1) if tsex > 0 else ''})
            gun = rround(float(S[B['gun']]))
            dat.insert(0, {'yrs': y, 'val': {
                'pp': jnum(pp), 'pf': formatt(pp), 'sp': jnum(tsex), 'sf': formatt(tsex),
                'ms': jnum(S[B['msm']]), 'fs': jnum(S[B['fsm']]), 'dp': DP[y][i],
                'ou': jnum(S[B['out']]), 'nn': jnum(S[B['inn']]), 'ad': jnum(S[B['adm']]),
                'gy': jnum(gun), 'gn': jnum(float(S[B['sum']]) - gun), 'dt': dt, 'sl': jnum(S[B['sls']]),
                'so': jnum(S[B['slo']]), 'si': jnum(S[B['sli']]), 'sa': jnum(S[B['sla']]),
                'sn': jnum(S[B['sgn']]), 'sy': jnum(S[B['sgy']])}})
            prec = [c for c in ycols[y] if c in TD_SQ]
            pv = [float(S[ci[c]]) for c in prec]
            tpre = float(sum(pv))
            pmax.append(max(pv))
            pmin.append(min(pv))
            pdt = [{'l': TD_SQ[c], 'm': jnum(rround(v)), 'n': jnum(rround(100 * v / tpre, 1)) if tpre > 0 else ''}
                   for c, v in zip(prec, pv)]
            if m['ei2'] == 'gen':
                sh = [jnum(rround(float(V[y][ind_index[x], B['sum']]))) for x in m['_dsd'] if x in ind_index]
                if len(sh) == 1:
                    sh = sh[0]
            else:
                sh = [{}]
            pre.insert(0, {'yrs': y, 'val': {'pp': jnum(pp), 'pf': formatt(pp), 'rp': jnum(tpre), 'rf': formatt(tpre),
                                             'dt': pdt, 'sh': sh}})
        gen = m['ei2'] == 'gen'
        kk = m['kkn'].split(', ') if m['kkn'] else []
        ks = m['ksk'].split(', ') if m['ksk'] else []

        def ids(names):
            out = []
            for x in names:
                hit = next((c['kegurl'] for c in cls_by.get(m['kbn'], []) if c['kegnam'] == x), None)
                out.append(hit)
            return vec(out)
        e3 = []
        for x in m['e3d'].split(', '):
            if x not in e3:
                e3.append(x)
        e2m = [nm for (e, nm) in ref_pairs if e in e3]
        d = {'shd': 'sum', 'shn': '合計', 'id2': m['id2'], 'dn2': m['dn2'], 'eid': m['eid'], 'enm': m['enm'],
             'e2d': e3, 'e2m': e2m, 'dp2': '' if gen else DP[latest][i], 'gnr': '' if gen else m['gnr'],
             'unt': m['unt'], 'did': '' if gen else m['did'], 'dcl': '' if gen else m['dcl'], 'dc2': m['dc2'],
             'dng': m['dng'], 'i_1': m['i_1'], 'n_1': m['n_1'], 'i_2': m['i_2'], 'n_2': m['n_2'],
             'dsm': list(m['_dsm']), 'dsd': list(m['_dsd']), 'kbn': m['kbn'], 'kbd': KBN_NAME[m['kbn']],
             'ei2': m['ei2'], 'cls': '一般名' if gen else '商品名', 'ksk': vec(ks), 'ksd': ids(ks), 'kkn': vec(kk),
             'kkd': ids(kk), 'mx': jnum(max(mxs)) if mxs else '-Inf', 'mx1': jnum(rround(max(pmax))),
             'mn1': jnum(rround(min(pmin))), 'sls': jnum(L[i, B['sls']]), 'slo': jnum(L[i, B['slo']]),
             'sli': jnum(L[i, B['sli']]), 'sla': jnum(L[i, B['sla']]), 'sgy': jnum(L[i, B['sgy']]),
             'sgn': jnum(L[i, B['sgn']])}
        dump({'def': d, 'dat': dat, 'pre': pre, 'ref': pref_ref},
             os.path.join(out_dir, 'prescription', f"sum_{m['id2']}.json"))

    # --- 6. ページ一覧
    lsum = [rround(float(L[i, B['sum']])) for i in range(n)]
    by_eid = {}
    for i, m in enumerate(M):
        by_eid.setdefault(m['eid'], []).append(i)
    o1 = []
    for ue, idx in by_eid.items():
        asc = sorted(range(len(idx)), key=lambda k: lsum[idx[k]])
        o1.extend(idx[k] for k in reversed(asc))
    o2 = [i for kbn, _ in KBNS for i in o1 if M[i]['kbn'] == kbn]
    path = [{'params': {'eid': f"sum_{M[i]['eid']}", 'ei2': M[i]['ei2'], 'id2': f"sum_{M[i]['id2']}",
                        'dn2': M[i]['dn2']}} for i in o2]
    epath = [{'params': {'eid': f"sum_{c['kegurl']}_{c['kegkbn']}", 'enm': f"{c['kegnam']}（{KBN_NAME[c['kegkbn']]}）",
                         'cl2': c['kegcl2'], 'kbn': c['kegkbn']}} for c in classes]
    dump({'epath': epath, 'ei2': {'ind': '商品名', 'gen': '一般名'}, 'sh4': {'shd': 'sum', 'shn': '合計'}, 'path': path},
         os.path.join(out_dir, 'path_ndb', 'sum_prescription_path.json'))
    print(f'{years[0]}〜{latest}年度: 薬 {n} 件（商品名 {sum(m["ei2"] == "ind" for m in M)}、一般名 '
          f'{sum(m["ei2"] == "gen" for m in M)}）、分類 {len(classes)} 件 -> {out_dir}')
    if learn_palette:
        live = os.path.join(NDB, 'live', 'shohou')
        for (uid, cls, y), m_ in learned.items():
            f = os.path.join(live, f'sum_{uid}_{cls}_ssg.json')
            if y != latest or not os.path.exists(f):
                continue
            with open(f, encoding='utf-8') as fh:
                for r in json.load(fh)['tab']['data']:
                    k = m_.get(r['dnm'][1])
                    if k is not None and k < len(palette) and isinstance(r['sum'][2], str):
                        palette[k] = r['sum'][2]
        with open(os.path.join(NDB, 'seed', 'palette.json'), 'w') as fh:
            json.dump(palette, fh)
        print('配色: 分かった色', sum(1 for c in palette if c), '/', len(palette))
    return learned


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    ap = argparse.ArgumentParser()
    ap.add_argument('--until', type=int)
    ap.add_argument('--out')
    ap.add_argument('--learn', action='store_true', help='今のサイトのデータから棒の色を読み取って seed/palette.json に保存する')
    a = ap.parse_args()
    build(a.until, a.out, a.learn)

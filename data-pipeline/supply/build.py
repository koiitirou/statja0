"""raw/*.xlsx（日ごとの供給状況）から、サイトが読む JSON を out/supply/ に作る。

now.json          更新した時刻、最新の数字、1週間前〜最初の記録の数字（marks）、処方数でみた影響、改善・悪化した成分の上位、成分の一覧、直近3回の変化
moved.json        改善・悪化した成分の全件（/supply/better と /supply/worse がブラウザで読む）
log.json          記録ごとの変化。直近20回まで（/supply/changes がブラウザで読む）
days.json         記録のある日の一覧（成分ファイルを毎日書き換えずに済むよう、ブラウザはこちらの日付を使う）
trend.json        日ごとの品目数と、now.json に出る成分の推移（ブラウザで読む）
drug/<成分>.json  品目ごとの状況の移り変わり（推移はブラウザで読み、今の状況だけページ作成時に使う。成分は処方薬ページの ID と同じ）

状況の文字： 0 通常出荷 / 1 限定出荷 / 2 供給停止 / 3 薬価削除による限定・停止 / - 一覧に無い・記入なし
「供給不足」は 1 と 2 の合計。3 は販売終了に向かう品目なので分けて数える。
"""
import glob
import gzip
import json
import os
import re
import shutil
import sys
import unicodedata
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone

import openpyxl

DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
RAW = os.path.join(DATA, 'supply', 'raw')
PARSED = os.path.join(DATA, 'supply', 'parsed', 'v1')  # read() の結果の控え。read() を変えたら v を上げる
NDB_MAP = os.path.join(DATA, 'supply', 'ndb_map.json')  # drug_pages() の結果の控え。処方薬の出力が無い環境で使う
OUT = os.path.join(DATA, 'supply', 'out', 'supply')
NDB = os.path.join(DATA, 'ndb', 'out')
FORM = {'内': 'nai', '外': 'gai', '注': 'tyu'}


def norm(s):
    return re.sub(r'\s', '', unicodedata.normalize('NFKC', '' if s is None else str(s)))


def iso(d):
    return f'20{d[:2]}-{d[2:4]}-{d[4:]}'


def day(v):
    """Excel の日付（日付型・通し番号・文字）を YYYY-MM-DD に。読めなければ None"""
    if isinstance(v, (date, datetime)):
        return v.strftime('%Y-%m-%d')
    s = norm(v)
    if re.fullmatch(r'\d{5}(\.0)?', s):
        return (date(1899, 12, 30) + timedelta(days=int(float(s)))).isoformat()
    m = re.match(r'(20\d\d)[-/.年](\d{1,2})[-/.月](\d{1,2})', s)
    return f'{m[1]}-{int(m[2]):02}-{int(m[3]):02}' if m else None


def code(status, reason):
    if '通常' in status:
        return '0'
    c = '1' if '限定' in status else '2' if '停止' in status else '-'
    return '3' if c != '-' and '薬価削除' in reason else c


def read(path):
    """YJコード → (状況, 品名, 会社, 剤形, 状況の文字, 理由, 解除見込み, 成分名, 状況を更新した日)。YJコードの列が無い古い形式は None"""
    rows = list(openpyxl.load_workbook(path, data_only=True).worksheets[0].iter_rows(values_only=True))
    h = next((i for i, r in enumerate(rows[:15]) if any('YJ' in norm(x) for x in r)), None)
    if h is None:
        return None
    head = [norm(x) for x in rows[h]]

    def col(*w):
        i = next((i for i, x in enumerate(head) if all(k in x for k in w)), None)
        if i is None:
            raise RuntimeError(f'{path}: 列 {w} が見つからない')
        return i

    yj, st, rs, nm, mk, kb, ing, pr = (col('YJ'), col('出荷対応', '状況'), col('理由'), col('品名'), col('製造販売', '名'), col('薬剤区分'), col('成分名'), col('見込み'))
    # 「出荷対応」の情報を更新した日。2025年7月のファイルから有る
    up = next((i for i, x in enumerate(head) if '更新した日' in x and '以外' not in x), None)
    out = {}
    for r in rows[h + 1:]:
        if not r[yj]:
            continue
        s, q, k = norm(r[st]), norm(r[rs]), norm(r[kb])
        form = next((v for c, v in FORM.items() if c in k), None)
        clean = lambda x: '' if x.strip('-ー－—') == '' else x
        reason = clean(re.sub(r'^\d+[.．]', '', q))
        out[norm(r[yj])] = (code(s, q), str(r[nm]).strip(), norm(r[mk]), form, re.sub(r'^\d', '', s), reason,
                            clean(re.sub(r'^[ア-エ][.．]', '', norm(r[pr]))), str(r[ing] or '').strip(), day(r[up]) if up is not None else None)
    return out


def read_cached(d):
    """read() を、控えがあればそこから返す（Excel の読み込みは1つ数秒かかるため）"""
    p = os.path.join(PARSED, f'{d}.json.gz')
    if os.path.exists(p):
        with gzip.open(p, 'rt', encoding='utf-8') as f:
            o = json.load(f)
    else:
        o = read(os.path.join(RAW, f'{d}.xlsx'))
        os.makedirs(PARSED, exist_ok=True)
        with gzip.open(p, 'wt', encoding='utf-8') as f:
            json.dump(o, f, ensure_ascii=False)
    # 同じ文字が何百日分も並ぶので、1つにまとめてメモリを抑える
    one = lambda x: sys.intern(x) if isinstance(x, str) else x
    return o and {one(k): tuple(one(x) for x in v) for k, v in o.items()}


def recorded():
    """記録のある日（Excel か控えのどちらかがあるもの）"""
    return sorted({os.path.basename(p)[:6] for p in glob.glob(os.path.join(RAW, '*.xlsx')) + glob.glob(os.path.join(PARSED, '*.json.gz'))})


def drug_pages():
    if not glob.glob(os.path.join(NDB, 'shohou', 'sum_*_ind_ssg.json')):
        j = json.load(open(NDB_MAP, encoding='utf-8'))
        return {(n, f): tuple(v) for n, f, *v in j['prod']}, j['ings']
    prod, ings = from_ndb()
    dump(NDB_MAP, {'prod': [[*k, *v] for k, v in prod.items()], 'ings': ings})
    return prod, ings


def from_ndb():
    """処方薬ランキング（最新年度）から、品名 → (成分ID, 商品ID, 処方数) と、成分ID → 情報"""
    prod, ings = {}, {}
    for p in glob.glob(os.path.join(NDB, 'shohou', 'sum_*_ind_ssg.json')):
        m = re.search(r'sum_(\d{3})_(nai|gai|tyu)_ind_ssg', p)
        if not m:
            continue
        j = json.load(open(p, encoding='utf-8'))
        for r in j['tab']['data']:
            gid = r['dng'][1]
            prod[(norm(r['dnm'][0]), m.group(2))] = (gid, r['dnm'][1], r['sum'][0] or 0)
            g = ings.setdefault(gid, {'name': r['dng'][0], 'cls': j['def']['enm'], 'q': 0})
            g['q'] += r['sum'][0] or 0
    for gid, g in ings.items():
        p = os.path.join(NDB, 'prescription', f'sum_{gid}.json')
        g['page'] = os.path.exists(p)
        if g['page']:
            g['unit'] = json.load(open(p, encoding='utf-8'))['def'].get('unt') or ''
    return prod, ings


def dump(path, o):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(o, f, ensure_ascii=False, separators=(',', ':'))


def main():
    snap = {}
    for d in recorded():
        s = read_cached(d)
        if s is None:
            print('YJコードの列が無いので使わない', d)
        elif len(s) < 10000:
            raise RuntimeError(f'{d}: 品目が {len(s)} 件しか無い')
        else:
            snap[d] = s
    days = sorted(snap)
    first, last = days[0], days[-1]
    now = snap[last]
    prod, ings = drug_pages()

    # YJコード → 成分ID。コード先頭7桁、品名、同じ先頭7桁の仲間の順に探す
    link, kin = {}, {}
    for d in days:
        for yj, v in snap[d].items():
            if yj in link or not v[3]:
                continue
            k = f'{yj[:7]}_{v[3]}'
            hit = prod.get((norm(v[1]), v[3]))
            gid = k if k in ings else hit[0] if hit else None
            if gid:
                link[yj] = gid
                kin[k] = gid
    for d in days:
        for yj, v in snap[d].items():
            if yj not in link and f'{yj[:7]}_{v[3]}' in kin:
                link[yj] = kin[f'{yj[:7]}_{v[3]}']

    count = lambda s, c: sum(v[0] == c for v in s.values())
    trend = [[iso(d), count(snap[d], '1'), count(snap[d], '2'), count(snap[d], '3'), len(snap[d])] for d in days]
    both = set.intersection(*(set(snap[d]) for d in days))
    short = lambda c: c in '12'
    panel = [len(both), sum(short(snap[first][y][0]) for y in both), sum(short(now[y][0]) for y in both)]

    # 成分ごと
    by = {d: defaultdict(list) for d in days}
    for d in days:
        for yj, v in snap[d].items():
            if yj in link:
                by[d][link[yj]].append(v[0])
    ser = lambda g: [[sum(short(c) for c in by[d][g]), len(by[d][g])] for d in days]
    members = defaultdict(list)
    for yj, v in now.items():
        if yj in link:
            members[link[yj]].append((yj, v))
    rows = []
    for g, ms in members.items():
        i = ings[g]
        vol = [((prod.get((norm(v[1]), v[3])) or (0, 0, 0))[2], short(v[0])) for _, v in ms]
        got = sum(q for q, _ in vol)
        # 処方数の9割以上を品目に割り当てられたときだけ、割合を出す
        share = round(sum(q for q, b in vol if b) / got * 100, 1) if got and 0.9 <= got / i['q'] <= 1.1 else None
        a = by[first][g]
        rows.append({'id': g if i['page'] else None, 'g': g, 'n': i['name'], 'c': i['cls'], 'f': g[-3:], 'q': i['q'], 'u': i.get('unit', ''),
                     's': share, 'a': [sum(short(c) for c in a), len(a)], 'b': [sum(short(v[0]) for _, v in ms), len(ms)]})
    solid = [r for r in rows if r['u'] in ('錠', 'カプセル') and r['s'] is not None and r['q'] >= 5e7 and r['b'][1] >= 5]
    impact = sorted((r for r in solid if r['s'] > 0), key=lambda r: -r['q'] * r['s'])[:10]
    rate = lambda x: x[0] / x[1]
    moved = [r for r in rows if r['q'] >= 5e7 and r['a'][1] >= 5 and r['b'][1] >= 5 and r['id']]
    better = sorted((r for r in moved if rate(r['b']) < rate(r['a'])), key=lambda r: rate(r['b']) - rate(r['a']))[:8]
    worse = sorted((r for r in moved if rate(r['b']) > rate(r['a'])), key=lambda r: rate(r['a']) - rate(r['b']))[:8]

    # 供給不足の品目が、2024年度の処方数でどれだけを占めるか（錠数など）。処方数の9割以上を品目に割り当てられないときは None
    def volume(d):
        o = defaultdict(lambda: [0, 0])
        for yj, v in snap[d].items():
            if yj in link:
                q = (prod.get((norm(v[1]), v[3])) or (0, 0, 0))[2]
                o[link[yj]][0] += q
                o[link[yj]][1] += q if short(v[0]) else 0
        return {g: round(b) if 0.9 <= a / ings[g]['q'] <= 1.1 else None for g, (a, b) in o.items() if ings[g]['q']}

    # 1週間前・1か月前・3か月前・半年前・1年前に一番近い記録と、最初の記録と比べる（上の better と worse は前の版の画面のため）
    to_d = lambda d: date(2000 + int(d[:2]), int(d[2:4]), int(d[4:]))
    near = []
    for back in (7, 30, 91, 182, 365):
        d = min(days[:-1], key=lambda x: abs((to_d(last) - to_d(x)).days - back))
        if d not in near:
            near.append(d)
    near = sorted({*near, first}, reverse=True)
    vb = volume(last)
    diff = lambda r: rate(r['b']) - rate(r['a'])
    full = []
    for d in near:
        va = volume(d)
        L = [{**r, 'a': [sum(short(c) for c in by[d][r['g']]), len(by[d][r['g']])], 'v': [va.get(r['g']), vb.get(r['g'])]} for r in rows if by[d][r['g']]]
        full.append({'from': iso(d), 'better': sorted((r for r in L if diff(r) < 0), key=lambda r: (diff(r), -r['q'])),
                     'worse': sorted((r for r in L if diff(r) > 0), key=lambda r: (-diff(r), -r['q']))})
    # 最初の画面には、処方数と品目数が少なくないものだけを出す
    main8 = lambda L: [r for r in L if r['q'] >= 5e7 and r['id'] and r['a'][1] >= 5 and r['b'][1] >= 5][:8]
    periods = [{'from': x['from'], 'better': main8(x['better']), 'worse': main8(x['worse'])} for x in full]

    # 記録ごとの変化（新しい順）。間が空きすぎた記録どうしは比べない
    log = []
    for x, d in reversed(list(zip(days, days[1:]))):
        if len(log) >= 20 or (to_d(d) - to_d(x)).days > 14:
            break
        items = []
        for yj, v in snap[d].items():
            p = snap[x].get(yj)
            if not p or p[0] == v[0] or p[0] not in '012' or v[0] not in '012':
                continue
            g = link.get(yj)
            items.append({'k': 'stop' if v[0] == '2' else 'back' if v[0] == '0' else 'limit' if p[0] == '0' else 'ease', 'i': ings[g]['name'] if g else v[7] or v[1],
                          'n': v[1], 'm': v[2], 'p': p[4], 's': v[4], 'r': v[5], 'id': g if g and ings[g]['page'] else None, 'q': ings[g]['q'] if g else 0})
        items.sort(key=lambda o: (-o['q'], o['i'], o['n']))
        log.append({'d': iso(d), 'from': iso(x), 'items': [{k: v for k, v in o.items() if k != 'q'} for o in items]})

    # 直近の変化：6日以上前で一番近い記録と比べる
    prev = next((d for d in reversed(days[:-1]) if (to_d(last) - to_d(d)).days >= 6), days[0])
    chg = {'from': iso(prev), 'down': [], 'up': []}
    for yj, v in now.items():
        p = snap[prev].get(yj)
        if not p or '-' in (p[0], v[0]) or p[0] == v[0]:
            continue
        g = link.get(yj)
        o = {'n': v[1], 'm': v[2], 'p': p[4], 's': v[4], 'r': v[5], 'id': g if g and ings[g]['page'] else None}
        if v[0] in '12' and p[0] in '01' and v[0] > p[0]:
            chg['down'].append(o)
        elif p[0] in '12' and (v[0] == '0' or (p[0] == '2' and v[0] == '1')):
            chg['up'].append(o)

    if os.path.isdir(OUT):
        shutil.rmtree(OUT)
    lst = sorted((r for r in rows if r['b'][0]), key=lambda r: (-rate(r['b']), -r['b'][1]))
    pub = lambda L: [{k: v for k, v in r.items() if k != 'g'} for r in L]
    dump(os.path.join(OUT, 'now.json'), {
        'date': iso(last), 'first': iso(first), 'now': trend[-1][1:], 'was': trend[0][1:], 'panel': panel,
        'impact': pub(impact), 'better': pub(better), 'worse': pub(worse), 'list': pub(lst), 'change': chg,
        'at': datetime.now(timezone(timedelta(hours=9))).strftime('%Y-%m-%dT%H:%M'), 'marks': [{'from': iso(d), 'v': trend[days.index(d)][1:]} for d in near],
        'log': log[:3], 'moved': [{'from': x['from'], 'better': pub(x['better']), 'worse': pub(x['worse'])} for x in periods]})
    dump(os.path.join(OUT, 'log.json'), log)
    dump(os.path.join(OUT, 'moved.json'), [{'from': x['from'], 'better': pub(x['better']), 'worse': pub(x['worse'])} for x in full])
    dump(os.path.join(OUT, 'days.json'), [iso(d) for d in days])
    dump(os.path.join(OUT, 'trend.json'), {'all': trend, 'ing': {r['id']: ser(r['g']) for r in better + worse + [r for x in periods for r in x['better'] + x['worse']]}})

    def runs(yj):
        """[[始まった日, 状況, 日付が確かなら1], …]。記録の間の変化は、更新した日があればその日、無ければ気づいた記録の日"""
        o, before = [], None
        for d in days:
            v = snap[d].get(yj)
            c = v[0] if v else '-'
            if not o or o[-1][1] != c:
                u = v[8] if v else None
                sure = bool(before and u and before < u <= iso(d))
                o.append([u if sure else iso(d), c, int(sure)])
            before = iso(d)
        return o

    old = defaultdict(list)  # 今の一覧に無い品目（過去の数を合わせるため）
    for yj, g in link.items():
        if yj not in now:
            v = next(snap[d][yj] for d in reversed(days) if yj in snap[d])
            old[g].append({'n': v[1], 'm': v[2], 'h': runs(yj)})
    n = exact = changes = 0
    for g, ms in members.items():
        if not ings[g]['page']:
            continue
        items = []
        for yj, v in ms:
            hit = prod.get((norm(v[1]), v[3]))
            items.append([hit[2] if hit else -1, {'y': yj, 'n': v[1], 'm': v[2], 'id': hit[1] if hit else None, 's': v[4], 'r': v[5], 'p': v[6],
                                                  'h': runs(yj)}])
            changes += len(items[-1][1]['h']) - 1
            exact += sum(x[2] for x in items[-1][1]['h'])
        items.sort(key=lambda x: (-x[0], x[1]['n']))
        dump(os.path.join(OUT, 'drug', f'{g}.json'), {'name': ings[g]['name'], 'days': [iso(d) for d in days], 'items': [x[1] for x in items], 'old': old[g]})
        n += 1

    bad = [y for y, v in now.items() if short(v[0])]
    print(f'{iso(first)}〜{iso(last)} の {len(days)} 時点')
    print('最新', trend[-1], '最初', trend[0], '同じ品目', panel)
    print(f'成分ページへの対応 {sum(y in link for y in now) / len(now):.1%}、供給不足の品目では {sum(y in link for y in bad) / len(bad):.1%}')
    print(f'状況の変化 {changes} 回のうち、日付が確かなもの {exact} 回')
    print('成分ファイル', n, '一覧', len(lst), '変化', chg['from'], len(chg['down']), len(chg['up']))
    return {'days': days, 'trend': trend, 'linked': sum(y in link for y in now) / len(now), 'files': n}


if __name__ == '__main__':
    main()

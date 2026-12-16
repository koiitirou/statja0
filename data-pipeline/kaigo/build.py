"""介護DBオープンデータ（厚生労働省）の Excel を、ページ用の JSON に直す。

入力：<置き場>/kaigo/raw/*.xlsx と <置き場>/kaigo/files.json（fetch.py が作る）
出力：<置き場>/kaigo/out/kaigo/
  index.json            項目の一覧・全国の推移・見出しに使う数字
  item/<id>.json        項目ごと：都道府県別・性年齢別・要介護度別 × 年
  flow.json             2017・2018年度の人が、その後どの要介護度になったか（表3-A）と、更新申請の前回→今回（表3-18）
  area/<保険者番号>.json 保険者ごと：申請件数・要介護度の内訳 × 年
  areas.json            保険者の一覧
値の決まり：null は「表に数字が無い」（- で伏せられた小さな数）。0 は本当の 0。
元の表は 1 の位を四捨五入してあるので、内訳の合計と総数は少しずれる。
"""
import json, os, re, sys
import openpyxl

DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
RAW = os.path.join(DATA, 'kaigo', 'raw')
OUT = os.path.join(DATA, 'kaigo', 'out', 'kaigo')
PATH_JSON = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'components', 'kaigo', 'kaigo_path.json')
Z = str.maketrans('０１２３４５６７８９', '0123456789')


def txt(x):
    return '' if x is None else re.sub(r'\s+', ' ', str(x)).strip()


def num(x):
    if isinstance(x, bool) or x is None:
        return None
    if isinstance(x, (int, float)):
        return round(x, 2) if isinstance(x, float) and x != int(x) else int(x)
    return None


def load():
    """(表番号, 年度) → 行の一覧"""
    files = json.load(open(os.path.join(DATA, 'kaigo', 'files.json'), encoding='utf-8'))
    tabs = {}
    for o in files:
        for sh in o.get('sheets', []):
            m = re.match(r'(\d{4})年度_表(\d+-[\dA]+)', sh)
            # 表3-A は第4回（1〜6年後）が新しいので、第3回の分は使わない
            if not m or (o['round'] == 3 and m.group(2) == '3-A'):
                continue
            tabs[(m.group(2), int(m.group(1)))] = (o['file'], sh)
    books = {}
    res = {}
    for k, (f, sh) in tabs.items():
        if f not in books:
            books[f] = openpyxl.load_workbook(os.path.join(RAW, f), data_only=True)
        res[k] = [list(r) for r in books[f][sh].iter_rows(values_only=True)]
    # 2017年度の表1-7は、元の Excel で「短期記憶・不詳」のあとに空の列（0）が1つ多く、値が右へ1列ずれている。
    # 同じ年の表2-7（性年齢別）の総数と比べて、ずれているときだけ直す。
    a, b2 = res[('1-7', 2017)], res[('2-7', 2017)]
    ia, ib = next(r for r in a if '総数' in map(txt, r) and num(r[5])), next(r for r in b2 if '総数' in map(txt, r) and num(r[5]))
    if ia[10] == 0 and ia[11] == ib[10]:
        for r in a:
            if num(r[5]) is not None:
                del r[10]
        assert ia[5:34] == ib[5:34], '表1-7（2017年度）の列のずれを直せなかった'
    return res


def header(rows):
    """見出しの行から、列番号 → (大見出し, 小見出し)。総数の列番号も返す"""
    i = next(i for i, r in enumerate(rows) if any(txt(c).startswith('総数') for c in r))
    g, o = [txt(c) for c in rows[i]], [txt(c) for c in rows[i + 1]]
    t = next(j for j, c in enumerate(g) if c.startswith('総数'))
    cols, cur = {}, ''
    for j in range(t + 1, len(g)):
        if g[j]:
            cur = g[j]
        if cur and (g[j] or o[j]):
            cols[j] = (cur, o[j])
    return i, t, cols


def body(rows, i, t, kind):
    """表側 → 行。kind: pref / age / level"""
    sex = '総数'
    for r in rows[i + 1:]:
        if num(r[t]) is None and txt(r[t]) != '-':
            continue
        lab = [txt(c) for c in r[:t]]
        if kind == 'pref':
            code, name = next(((lab[j], lab[j + 1]) for j in range(len(lab) - 1) if re.fullmatch(r'\d{2}', lab[j])), (None, None))
            if code:
                yield code, name, r
            elif '総数' in lab:
                yield '00', '総数', r
        elif kind == 'age':
            s = next((x for x in lab if x in ('男性', '女性')), None)
            a = next((x for x in lab if '歳' in x), None)
            if s:
                sex = s
            if a and '再掲' in a:
                continue
            if a and re.match('95|100', a):  # 第4回から「95〜99歳」「100歳以上」に分かれたので、前の年に合わせて足す
                a = '95歳以上'
            key = f"{sex}|{a or '総数'}"
            yield key, key, r
        else:
            k = next((x for x in lab if x), None)
            if k:
                yield k.translate(Z), k.translate(Z), r


GROUPS = [
    # (分野のid, 分野名, 説明, [(都道府県, 性年齢, 要介護度) の表番号])
    ('nintei', '認定の結果', '申請した人が、どの要介護度と判定されたか', ['5', '3', '4', '6', '1', '2', '16']),
    ('jiritsu', '自立度・認知症', '寝たきりの度合いと、認知症の度合い', ['15', '14']),
    ('iken', '主治医の意見書', 'かかりつけの医師が書いた、記憶や判断の力', ['7']),
    ('karada', '体の動き', 'まひ、寝返り、歩行など（認定調査の第1群）', ['8']),
    ('seikatsu', '生活の動作', '食事、トイレ、着替えなど（第2群）', ['9']),
    ('ninchi', '記憶・理解', '意思の伝達、短期記憶、徘徊など（第3群）', ['10']),
    ('kodo', '行動・気持ち', '作り話、昼夜逆転、介護に抵抗など（第4群）', ['11']),
    ('shakai', '社会生活', '薬の内服、金銭の管理、買い物など（第5群）', ['12']),
    ('iryo', '特別な医療', '点滴、透析、経管栄養など（過去14日間）', ['13']),
]
NAMES = {'1': '申請の種類', '2': '申請したときの居場所', '3': '一次判定（コンピューター判定）', '4': '一次判定（認知症加算のあと）', '5': '要介護度（二次判定）',
         '6': '介護にかかる手間の時間', '14': '寝たきり度（障害高齢者の自立度）', '15': '認知症の度合い（認知症高齢者の自立度）', '16': '介護サービスを使った人の割合'}


def clean(s):
    s = s.translate(Z)
    s = re.sub(r'意見書「\s*(.+?)」', r'\1（主治医意見書）', s)
    return re.sub(r'\s+', ' ', s).replace('（ ', '（').strip()


UNK = ('不詳', '記載なし', '判断不能', '行っていない', 'その他')


def focus(iid, name, o):
    """その項目で「注目する割合」：ことばと、足し合わせる選択肢の番号"""
    rest = [i for i in range(1, len(o)) if o[i] not in UNK]
    has = lambda *w: [i for i, x in enumerate(o) if any(x.startswith(k) for k in w)]
    fixed = {
        '5': ('要介護3以上と判定された人', has('要介護3', '要介護4', '要介護5')), '3': ('一次判定で要介護3以上だった人', has('要介護3', '要介護4', '要介護5')),
        '4': ('一次判定（認知症加算のあと）で要介護3以上だった人', has('要介護3', '要介護4', '要介護5')), '1': ('更新の申請', has('更新申請')), '16': ('認定のあと介護サービスを使った人', [0]),
        '6': ('手間の時間が50分以上の人', [i for i, x in enumerate(o) if re.match(r'(50|60|70|80|90|100|110)分以上|120分', x)]),
        '2': ('医療機関から申請した人', has('医療機関')), '15': ('日常生活に支障がある認知症の人（Ⅱa以上）', has('Ⅱ', 'Ⅲ', 'Ⅳ', 'Ｍ')),
        '7-5': ('主治医の意見書で、日常生活に支障がある認知症の人（Ⅱa以上）', has('Ⅱ', 'Ⅲ', 'Ⅳ', 'Ｍ')), '14': ('ベッドの上での生活が中心の人（B1以上）', has('Ｂ', 'Ｃ')),
        '12-3': ('日常の意思決定が難しい人', has('日常的に困難', 'できない')), '9-12': ('外出が週1回より少ない人', rest), '8-19': ('視力が弱い人', rest), '8-20': ('耳が聞こえにくい人', rest),
        '7-1': ('短期記憶に問題がある人', rest), '7-2': ('認知能力に困難がある人', rest), '7-3': ('意思の伝達に困難がある人', rest), '7-4': ('食事が全面介助の人', rest),
        '10-8': ('徘徊がある人', rest), '10-9': ('外出して戻れないことがある人', rest),
    }
    if iid in fixed:
        return fixed[iid]
    if o[0] == 'ない':
        return (f'「{name}」がある人', rest)
    if o[0] == '介助されていない':
        return (f'「{name}」に見守りや介助が必要な人' if '見守り等' in o else f'「{name}」に介助が必要な人', rest)
    if o[0] == 'できる':
        return (f'「{name}」がひとりではできない人' if len(rest) > 1 else f'「{name}」ができない人', rest)
    raise ValueError((iid, name, o))


def share(v, idx, pct):
    if pct:
        return v[1]
    if not v[0] or all(v[i + 1] is None for i in idx):
        return None
    return round(sum(v[i + 1] or 0 for i in idx) / v[0] * 100, 2)


def write(path, obj):
    p = os.path.join(OUT, path)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))


PREF = {}


def build_items(T, years):
    items = []
    for gid, gname, gdesc, tabs in GROUPS:
        for tb in tabs:
            data = {}
            opts = {}
            merged = {}
            for kind, n in (('pref', 1), ('age', 2), ('level', 3)):
                for y in years:
                    rows = T.get((f'{n}-{tb}', y))
                    if not rows:
                        continue
                    i, t, cols = header(rows)
                    if tb == '6':  # 時間の区分は、最初の「合計」だけを使う
                        cols = {j: c for j, c in cols.items() if c[0] == '合計'}
                    simple = tb in NAMES
                    for key, name, r in body(rows, i, t, kind):
                        first = True
                        for j, (g, o) in cols.items():
                            if j >= len(r):
                                continue
                            gg = NAMES[tb] if simple else clean(g)
                            oo = clean(o) if (o and (not simple or tb == '6')) else clean(g)
                            if simple and tb != '6' and o:
                                continue
                            opts.setdefault(gg, [])
                            if oo not in opts[gg]:
                                opts[gg].append(oo)
                            d = data.setdefault(gg, {}).setdefault(kind, {}).setdefault(key, {}).setdefault(str(y), {})
                            v = num(r[j])
                            if kind == 'age' and key.endswith('95歳以上') and y >= 2023 and tb != '16':
                                seen = merged.setdefault((gg, key, y), {})
                                seen[oo] = None if v is None and seen.get(oo) is None else (seen.get(oo) or 0) + (v or 0)
                                d[oo] = seen[oo]
                                if first:
                                    merged[('t', gg, key, y, id(r))] = num(r[t])
                                d['総数'] = sum(x or 0 for q, x in merged.items() if q[0] == 't' and q[1:4] == (gg, key, y))
                                continue
                            if kind == 'age' and key.endswith('95歳以上') and tb == '16' and d.get(oo) is not None and v is not None:
                                w0, w1 = d['総数'], num(r[t])  # 割合は人数で重みをつけて平均する
                                d[oo], d['総数'] = round((d[oo] * w0 + v * w1) / (w0 + w1), 2), w0 + w1
                                continue
                            d[oo] = v
                            d['総数'] = num(r[t])
            for k, g in enumerate(opts):
                o = opts[g]
                iid = f'{tb}' if len(opts) == 1 else f'{tb}-{k + 1}'
                cut = {kind: {key: {y: [v.get('総数')] + [v.get(x) for x in o] for y, v in ys.items()} for key, ys in dd.items()} for kind, dd in data[g].items()}
                # どの年も0か空の選択肢は落とす
                keep = [q for q in range(len(o)) if any((v[q + 1] or 0) > 0 for v in cut['pref']['00'].values())]
                mean = {y: v[o.index('平均値（分）') + 1] for y, v in cut['pref']['00'].items()} if '平均値（分）' in o else None
                keep = [q for q in keep if o[q] != '平均値（分）']
                o2 = [o[q] for q in keep]
                cut = {kd: {key: {y: [v[0]] + [v[q + 1] for q in keep] for y, v in ys.items()} for key, ys in dd.items()} for kd, dd in cut.items()}
                pct = tb == '16'
                lab, idx = focus(iid, g, o2)
                # 「不詳」が1割を超える年は、割合の比較に使わない
                skip = [int(y) for y, v in cut['pref']['00'].items() if '不詳' in o2 and (v[o2.index('不詳') + 1] or 0) > v[0] * 0.1]
                fs = {code: [None if y in skip or str(y) not in ys else share(ys[str(y)], idx, pct) for y in years] for code, ys in cut['pref'].items()}
                order = sorted((c for c in fs if c != '00' and fs[c][-1] is not None), key=lambda c: -fs[c][-1])
                for c in fs:
                    if c != '00':
                        PREF.setdefault(c, {})[iid] = [fs[c], order.index(c) + 1 if c in order else None]
                it = {'id': iid, 'g': gid, 'name': g, 'focus': lab, 'fi': idx, 'skip': skip, 'mean': mean, 'opts': o2, 'unit': '%' if tb == '16' else ('件' if tb == '1' else '人'), 'years': years}
                write(f'item/{iid}.json', {**it, **cut})
                items.append({**it, 'all': cut['pref']['00'], 'f': fs['00'], 'hi': order[0], 'lo': order[-1], 'hv': fs[order[0]][-1], 'lv': fs[order[-1]][-1]})
    return items


def main():
    T = load()
    years = sorted({y for (t, y) in T if t == '1-5'})
    items = build_items(T, years)
    print('項目', len(items), '年度', years)

    # 施設の利用者（介護レセプト）
    fac = {}
    for y in years:
        rows = T[('8-1', y)]
        i, t, cols = header(rows)
        for code, name, r in body(rows, i, t, 'pref'):
            for j, (g, o) in cols.items():
                if j < len(r):
                    fac.setdefault(g, {}).setdefault(code, {}).setdefault(str(y), {})[clean(o)] = num(r[j])
    prefs = {code: name for code, name, r in body(T[('1-5', years[-1])], *header(T[('1-5', years[-1])])[:2], 'pref')}
    for c, v in PREF.items():
        write(f'pref/{c}.json', {'code': c, 'name': prefs[c], 'years': years, 'items': v, 'facility': {g: {y: q.get('総数') for y, q in d.get(c, {}).items()} for g, d in fac.items()}})
    write('facility.json', {'years': years, 'prefs': prefs, 'data': fac})

    # 追跡（表3-A）
    flow = {}
    for base in (2017, 2018):
        rows = T[('3-A', base)]
        hi = next(i for i, r in enumerate(rows) if '要支援1' in [txt(c).translate(Z) for c in r])
        h = [clean(txt(c)) for c in rows[hi]]
        t = next(j for j, c in enumerate(h) if c.startswith('総数'))
        end = h.index('非該当')  # 右側に同じ見出しの「割合」の表が並んでいるので、人数の表だけを使う
        dest = [(j, h[j]) for j in range(t + 1, end + 1)]
        k, tab = None, {}
        for r in rows[hi + 1:]:
            m = next((re.search(r'(\d)年後', txt(c).translate(Z)) for c in r if re.search(r'\d年後', txt(c).translate(Z))), None)
            if m and num(r[t]) is None:
                k = m.group(1)
                continue
            lab = next((txt(c).translate(Z) for c in r[:t] if txt(c)), None)
            if k and lab and num(r[t]) is not None:
                tab.setdefault(k, {})[lab] = [num(r[t])] + [num(r[j]) for j, _ in dest]
        flow[str(base)] = {'dest': [d for _, d in dest], 'after': tab, 'notes': [txt(next(c for c in r if c)) for r in rows if any('注' in txt(c)[:3] or '※' in txt(c)[:3] for c in r)]}
    # 更新申請での前回→今回（表3-18）
    renew = {}
    for y in years:
        rows = T[('3-18', y)]
        i, t, cols = header(rows)
        for now, _, r in body(rows, i, t, 'level'):
            for j, (g, o) in cols.items():
                if o and j < len(r) and ('更新' in g or '区分変更' in g):
                    renew.setdefault(str(y), {}).setdefault('更新' if '更新' in g else '区分変更', {}).setdefault(clean(o), {})[now] = num(r[j])
    write('flow.json', {'flow': flow, 'renew': renew, 'years': years})

    # 保険者
    areas = {}
    for tb, key in (('4-5', 'level'), ('4-1', 'apply')):
        for y in years:
            rows = T[(tb, y)]
            i, t, cols = header(rows)
            for r in rows[i + 1:]:
                lab = [txt(c) for c in r[:t]]
                code = next((x for x in lab if re.fullmatch(r'\d{6}', x)), None)
                if not code:
                    continue
                a = areas.setdefault(code, {'code': code, 'name': lab[lab.index(code) + 1], 'pref': next((x for x in lab if re.search('[都道府県]$', x) and x != lab[lab.index(code) + 1]), '')})
                a.setdefault(key, {})[str(y)] = [num(r[t])] + [num(r[j]) for j in cols]
                a.setdefault('cols', {})[key] = [clean(g) for g, _ in cols.values()]
    cols = next(iter(areas.values()))['cols']
    for a in areas.values():
        assert a.pop('cols') == cols
        write(f"area/{a['code']}.json", {**a, 'cols': cols, 'years': years})
    write('areas.json', {'cols': cols, 'years': years, 'list': [{'c': a['code'], 'n': a['name'], 'p': a['pref'], 'v': [(a.get('level', {}).get(str(y)) or [None])[0] for y in years]} for a in areas.values()]})
    write('index.json', {'years': years, 'prefs': prefs, 'groups': [{'id': a, 'name': b, 'desc': c} for a, b, c, _ in GROUPS], 'items': items})
    # サイト内検索とサイトマップ用の一覧（リポジトリに入れる）
    gn = {g[0]: g[1] for g in GROUPS}
    path = {
        'items': [[x['id'], x['name'], gn[x['g']]] for x in items],
        'prefs': {c: n for c, n in prefs.items() if c != '00'},
        'areas': [[a['code'], a['name'], a['pref']] for a in areas.values()],
    }
    with open(PATH_JSON, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(path, f, ensure_ascii=False, separators=(',', ':'))
    print('保険者', len(areas), '施設', list(fac))


if __name__ == '__main__':
    main()

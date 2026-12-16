"""家計調査の表（fetch.py が保存したもの）を、ページ用の JSON に直す。

出力：<置き場>/kakei/out/kakei/
  index.json       項目の一覧・全国の推移・毎年の1位の市
  item/<id>.json   項目ごと：全国（二人以上・勤労者・1985年からの旧集計）と52市 × 年
  city/<c>.json    市ごと：全項目の金額と順位 × 年
と、リポジトリの components/kakei/kakei_path.json（サイト内検索とサイトマップ用の一覧）
値の決まり：null は、その年に調査・集計が無いもの。0 は本当の 0（買った世帯が無い）。
順位は金額の多い順で、同じ額は同じ順位。avg3 は最新3年の平均。
"""
import glob, json, os, re, statistics as st

DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
RAW = os.path.join(DATA, 'kakei', 'raw')
OUT = os.path.join(DATA, 'kakei', 'out', 'kakei')
PATH_JSON = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'components', 'kakei', 'kakei_path.json')
GROUPS = [('01', '食料'), ('02', '住居'), ('03', '光熱・水道'), ('04', '家具・家事用品'), ('05', '被服・履物'), ('06', '保健医療'), ('07', '交通・通信'), ('08', '教育'), ('09', '教養娯楽'), ('10', 'その他の支出'), ('00', '消費支出の合計と世帯のようす'), ('11', '財・サービスの区分'), ('12', '別の分け方の集計')]
PREF = '北海道 青森県 岩手県 宮城県 秋田県 山形県 福島県 茨城県 栃木県 群馬県 埼玉県 千葉県 東京都 神奈川県 新潟県 富山県 石川県 福井県 山梨県 長野県 岐阜県 静岡県 愛知県 三重県 滋賀県 京都府 大阪府 兵庫県 奈良県 和歌山県 鳥取県 島根県 岡山県 広島県 山口県 徳島県 香川県 愛媛県 高知県 福岡県 佐賀県 長崎県 熊本県 大分県 宮崎県 鹿児島県 沖縄県'.split()


def num(s):
    if s in ('-', '***', 'X'):
        return None
    v = float(s)
    return int(v) if v == int(v) else v


def name(s):
    """「371 ぎょうざ」「1.1.2 パン」の番号を外し、「(2014年までは…)」は注記に分ける"""
    s = re.sub(r'^(?:\d{1,2}(?:[.･]\d{1,2})+|[0-9][0-9A-Z]{2}(?:[-,][0-9][0-9A-Z]{2})*|\d{1,2})\s+', '', s).strip()
    m = re.search(r'\((\d{4}年までは.*)\)$', s)
    return (s[:m.start()], m.group(1)) if m else (s, '')


def rank(v):
    o = sorted((x for x in v if x is not None), reverse=True)
    return [None if x is None else o.index(x) + 1 for x in v]


def corr(a, b):
    p = [(x, y) for x, y in zip(a, b) if x is not None and y is not None]
    if len(p) < 20:
        return None
    x, y = rank([q[0] for q in p]), rank([q[1] for q in p])
    return None if len(set(x)) < 3 or len(set(y)) < 3 else st.correlation(x, y)


def write(f, d):
    p = os.path.join(OUT, f)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'w', encoding='utf-8', newline='\n') as h:
        json.dump(d, h, ensure_ascii=False, separators=(',', ':'))


def main():
    with open(os.path.join(RAW, 'meta.json'), encoding='utf-8') as f:
        cls = {o['@id']: o['CLASS'] for o in json.load(f)['CLASS_INF']['CLASS_OBJ']}
    V, unit = {}, {}
    for p in glob.glob(os.path.join(RAW, 'data_*.json')):
        with open(p, encoding='utf-8') as f:
            for x in json.load(f)['VALUE']:
                V[(x['@cat01'], x['@cat02'], x['@area'], int(x['@time'][:4]))] = num(x['$'])
                unit[x['@cat01']] = x['@unit']
    years = list(range(2000, max(k[3] for k in V) + 1))
    old = list(range(1985, 2000))
    n = len(years)
    cities = []
    for a in cls['area']:
        m = re.match(r'(\d{2})(\d{3}) (.+)', a['@name'])
        if m:
            cities.append({'a': a['@code'], 'c': m.group(1) + m.group(2), 'n': m.group(3), 'p': PREF[int(m.group(1)) - 1], 'k': m.group(1)})
    seen = set()
    for c in cities:  # 表の並びでは、県庁所在地が先、ほかの政令指定都市が後。福岡県だけは福岡市が県庁所在地
        c['m'] = c['k'] not in seen and c['n'] != '北九州市'
        seen |= {c['k']} if c['m'] else set()
    assert len(cities) == 52 and sum(c['m'] for c in cities) == 47
    byc = {c['c']: [] for c in cities}
    items = []
    for x in cls['cat01']:
        i = x['@code']
        nm, note = name(x['@name'])
        g = i[:2] if i[:2] not in ('12', '13', '14') else '12'
        s = lambda c2, a, ys: [V.get((i, c2, a, y)) for y in ys]
        nat, M = s('03', '00000', years), [s('03', c['a'], years) for c in cities]
        R = list(zip(*[rank([r[j] for r in M]) for j in range(n)]))
        a3 = [round(st.mean(r[-3:]), 1) if None not in r[-3:] else None for r in M]
        r3 = rank(a3)
        n3 = round(st.mean(nat[-3:]), 1) if None not in nat[-3:] else None
        # 1位の市（同額や 0 円だけの年は無し）
        king = []
        for j in range(n):
            t = [k for k in range(52) if R[k][j] == 1]
            king.append(t[0] if len(t) == 1 and M[t[0]][j] else None)
        cs = [c for c in (corr([r[j - 1] for r in M], [r[j] for r in M]) for j in range(n - 5, n)) if c is not None]
        stab = round(st.mean(cs), 2) if cs else None
        items.append({'id': i, 'n': nm, 'note': note, 'g': g, 'lv': int(x['@level']), 'up': x.get('@parentCode', ''), 'u': unit[i], 'nat': nat, 'old': s('01', '00000', old), 'king': king, 'k3': r3.index(1) if r3.count(1) == 1 and max(v or 0 for v in a3) > 0 else None, 'stab': stab})
        write(f'item/{i}.json', {**{k: items[-1][k] for k in ('id', 'n', 'note', 'g', 'lv', 'up', 'u', 'nat', 'old', 'king', 'stab')}, 'years': years, 'oldYears': old, 'work': s('04', '00000', years), 'city': M, 'avg3': a3, 'r3': r3, 'n3': n3})
        for c, v, r, a, q in zip(cities, M, R, a3, r3):
            byc[c['c']].append({'id': i, 's': v, 'r': list(r), 'a3': a, 'r3': q, 'n3': n3})
    C = [{k: c[k] for k in ('c', 'n', 'p', 'k', 'm')} for c in cities]
    for c in C:
        write(f"city/{c['c']}.json", {**c, 'years': years, 'rows': byc[c['c']]})
    write('index.json', {'years': years, 'oldYears': old, 'groups': GROUPS, 'cities': C, 'items': items})
    os.makedirs(os.path.dirname(PATH_JSON), exist_ok=True)
    gn = dict(GROUPS)
    with open(PATH_JSON, 'w', encoding='utf-8', newline='\n') as f:
        json.dump({'items': [[x['id'], x['n'], gn[x['g']]] for x in items], 'cities': [[c['c'], c['n'], c['p']] for c in C]}, f, ensure_ascii=False, separators=(',', ':'))
    print('項目', len(items), '市', len(C), '年', years[0], years[-1])


if __name__ == '__main__':
    main()

"""地域のトップページ（/prefecture /city /world）の読みものと図のデータを作る。

文の数字・県名・順位は、すべて公開中のランキングと同じデータから差し込む。手で書くのは言い回しだけで、
データが新しくなって1位が入れ替わっても正しい文になる形にしてある（理由や評価は書かない）。
都道府県・市区町村・世界・野菜のデータを更新したら、最後にこれを動かして components/top/*.json をコミットする。
"""
import json
import os
import re

BASE = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
HERE = os.path.dirname(os.path.abspath(__file__))
COMP = os.path.join(HERE, '..', '..', 'components')


def load(*p):
    for f in p:
        if os.path.exists(f):
            return json.load(open(f, encoding='utf-8'))
    raise FileNotFoundError(p)


def num(x):
    try:
        return float(x)
    except (TypeError, ValueError):
        return None


def yen(v):
    """円を、読みやすい単位にする"""
    if abs(v) >= 1e12:
        return f'{v / 1e12:,.1f}兆円'
    if abs(v) >= 1e8:
        return f'{v / 1e8:,.0f}億円'
    return f'{v / 1e4:,.1f}万円' if abs(v) >= 1e5 else f'{v:,.0f}円'


UNIT = {'m2': '㎡', 'km2': '平方km', '％': '%', 'ﾄﾝ': 't', '所': 'か所'}


def fmt(v, u=''):
    u = UNIT.get(u, u)
    if u in ('円', '千円', '百万円'):
        return yen(v * {'円': 1, '千円': 1e3, '百万円': 1e6}[u])
    if u.startswith('千') and len(u) > 1:  # 千人 など
        v, u = v * 1e3, u[1:]
    if u == 'ドル':
        return f'{v / 1e12:,.1f}兆ドル' if v >= 1e12 else f'{v / 1e8:,.0f}億ドル' if v >= 1e9 else f'{v:,.0f}ドル'
    if abs(v) >= 1e8:
        return f'{v / 1e8:,.1f}億{u}'
    if abs(v) >= 1e5:
        return f'{v / 1e4:,.0f}万{u}'
    s = f'{v:,.0f}' if abs(v) >= 1000 or v == int(v) else f'{v:,.1f}' if abs(v) >= 10 else f'{v:,.2f}'.rstrip('0').rstrip('.')
    return s + u


class Item:
    """1つのランキング。rows は [(記号, 値)] の大きい順。値の無い所は入れない"""

    def __init__(self, code, label, href, unit, year, rows):
        self.code, self.label, self.href, self.unit, self.year = code, label, href, unit, str(year)
        self.rows = sorted(rows, key=lambda r: -r[1])
        self.val = dict(self.rows)

    def rank(self, k):
        return 1 + sum(v > self.val[k] for v in self.val.values()) if k in self.val else None

    def text(self, v):
        return fmt(v, self.unit)


def segments(tpl, items, place):
    """{コード|言葉} はランキングへのリンク、{コード.1} などは差し込み（下の表）。
    .1 .2 .3 = 1位〜3位の場所、.z = 最下位の場所、.1v .zv = その値、.x = 1位÷最下位、.n = 数、.y = 年
    .r@他のコード.1 = 他のランキングの1位の場所が、このランキングで何位か"""
    out = []

    def add(t, h=None):
        if h is None and out and 'h' not in out[-1]:
            out[-1]['t'] += t
        else:
            out.append({'t': t, **({'h': h} if h else {})})

    for part in re.split(r'(\{[^}]+\})', tpl):
        if not part.startswith('{'):
            if part:
                add(part)
            continue
        part = part[1:-1]
        if '|' in part:
            c, w = part.split('|')
            add(w, items[c].href)
            continue
        c, f = part.split('.', 1)
        it = items[c]
        pick = lambda i, w: i.rows[-1 if w == 'z' else int(w) - 1]
        if f.startswith('r@'):
            o, w = f[2:].split('.')
            r = it.rank(pick(items[o], w)[0])
            if r is None:
                raise ValueError(f'{part}: 値が無い')
            add(f'{r}位')
        elif f == 'x':
            add(f'{it.rows[0][1] / it.rows[-1][1]:.1f}倍')
        elif f == 'y':
            add(f'{it.year}年')
        elif f == 'n':
            add(str(len(it.rows)))
        elif f.endswith('v'):
            add(it.text(pick(it, f[:-1])[1]))
        else:
            add(*place(pick(it, f)[0]))
    return out


def save(name, o):
    p = os.path.join(COMP, 'top', name + '.json')
    with open(p, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(o, f, ensure_ascii=False, separators=(',', ':'))
    print(name, f'{os.path.getsize(p) / 1024:.0f}KB')


# ---------------------------------------------------------------- 都道府県
PREF = {k: v for k, v in load(os.path.join(COMP, 'pr2_path', 'pr2_path.json'))['pref'].items()}


def pref_item(code, label):
    d = load(f'{BASE}/prefecture/out/pr2json2/{code}_ssg.json')
    y = list(d['tab'])[-1]
    rows = [(x['p'][1], num(x['v'][0])) for x in d['tab'][y]['data']]
    return Item(code, label, f'/prefecture/category/{code}', d['def']['ut1'] or '', y, [r for r in rows if r[1] is not None])


def yasai_item(code, label):
    d = load(f'{BASE}/prefecture/live/yasaijson/{code}_ssg.json')
    y = list(d['tab'])[-1]
    rows = [(x['p'], num(x['v'][0])) for x in d['tab'][y]['data']]
    return Item(code, label, f'/prefecture/vegetable/{code}', d['def']['ut0'], y, [r for r in rows if r[1]])


P_THEMES = [
    ('weather', '天気', '雨の多い県は、晴れの日が少ない？',
     '{B4109|降水量}がいちばん多いのは{B4109.1}で、1年間に{B4109.1v}。いちばん少ない{B4109.z}（{B4109.zv}）の{B4109.x}です。'
     'では晴れは少ないのかというと、{B4109.1}の{B4108|日照時間}は全国{B4108.r@B4109.1}でした。'
     '{B4106|雨の降った日}が多いのは{B4106.1}（{B4106.1v}）と{B4106.2}（{B4106.2v}）。'
     '{B4101|平均気温}は、いちばん高い{B4101.1}が{B4101.1v}、いちばん低い{B4101.z}が{B4101.zv}です。',
     [('B4109', '降水量'), ('B4106', '雨の降った日'), ('B4108', '日照時間'), ('B4101', '平均気温')],
     '県ごとに1か所の観測地点の値です。'),
    ('home', '住まい', 'いちばん広い家に住んでいるのは何県？',
     '{H2130|1住宅あたりの広さ}は、{H2130.1}の{H2130.1v}が全国1位。{H2130.z}の{H2130.zv}と比べると{H2130.x}の広さです。'
     '{H2130.1}は{H01301|持ち家の割合}でも全国{H01301.r@H2130.1}です。'
     '{H01403|マンションなど共同住宅の割合}が高いのは{H01403.1}（{H01403.1v}）、{H01403.2}（{H01403.2v}）。'
     '{H01405|空き家の割合}は{H01405.1}が{H01405.1v}で最も高く、{A06205|ひとり暮らしの世帯の割合}は{A06205.1}が{A06205.1v}で最も高くなっています。',
     [('H2130', '1住宅あたりの広さ'), ('H01301', '持ち家の割合'), ('H01405', '空き家の割合'), ('A06205', 'ひとり暮らしの世帯の割合')], ''),
    ('town', '町の風景', '銭湯・図書館・公園が多いのは？',
     '人口あたりで比べると、{H06121|公衆浴場}がいちばん多いのは{H06121.1}、{G01104|図書館}は{G01104.1}、{I14101|薬局}は{I14101.1}です。'
     '{H06130|飲食店}は{H06130.1}が人口千人あたり{H06130.1v}で1位、最も少ない{H06130.z}の{H06130.x}あります。'
     '{H08101|1人あたりの公園の広さ}は{H08101.1}が{H08101.1v}で1位、{H08101.z}は{H08101.zv}でした。',
     [('H06121', '公衆浴場（人口10万人あたり）'), ('H06130', '飲食店（人口千人あたり）'), ('G01104', '図書館（人口100万人あたり）'), ('H08101', '1人あたりの公園の広さ')], ''),
    ('work', '仕事と通勤', '共働きの多い県、となりの市へ通う県',
     '{F01503|共働きの世帯の割合}は{F01503.1}（{F01503.1v}）、{F01503.2}（{F01503.2v}）、{F01503.3}（{F01503.3v}）の順に高く、最も低いのは{F01503.z}（{F01503.zv}）です。'
     '{F02701|ほかの市区町村へ通勤する人の割合}は{F02701.1}が{F02701.1v}で1位、{F02701.z}は{F02701.zv}。'
     '{F01201|農林漁業で働く人の割合}は{F01201.1}が、{F01202|製造業や建設業などで働く人の割合}は{F01202.1}がいちばん高くなっています。',
     [('F01503', '共働きの世帯の割合'), ('F02701', 'ほかの市区町村へ通勤する人の割合'), ('F01201', '農林漁業で働く人の割合'), ('F01202', '製造業や建設業などで働く人の割合')], ''),
    ('health', '健康と子ども', '子どもが多く生まれるのは？ 診療所が多いのは？',
     '{A4103|合計特殊出生率}は{A4103.1}の{A4103.1v}が最も高く、{A4103.z}の{A4103.zv}が最も低くなっています。'
     '{I0910105|人口10万人あたりの診療所の数}は{I0910105.1}が1位。その{I0910105.1}の{I15106|1人あたりの医療費}は全国{I15106.r@I0910105.1}です。'
     '{I15106|医療費}がいちばん高いのは{I15106.1}で{I15106.1v}、{I10105|病院の平均在院日数}がいちばん長いのは{I10105.1}で{I10105.1v}でした。',
     [('A4103', '合計特殊出生率'), ('I0910105', '診療所の数（人口10万人あたり）'), ('I15106', '1人あたりの医療費'), ('I10105', '病院の平均在院日数')], ''),
    ('travel', '旅と自然', '外国人が泊まる県、宝物の多い県',
     '{G7102|外国人の延べ宿泊者数}は{G7102.1}（{G7102.1v}）、{G7102.2}（{G7102.2v}）、{G7102.3}（{G7102.3v}）の順。'
     '{G4101|重要文化財}は{G4101.1}が{G4101.1v}で最も多く、2位は{G4101.2}（{G4101.2v}）です。'
     '{B01202|森林の割合}がいちばん高いのは{B01202.1}で、面積の{B01202.1v}が森林。{G310215|公営のキャンプ場}は{G310215.1}に{G310215.1v}あります。',
     [('G7102', '外国人の延べ宿泊者数'), ('G4101', '重要文化財の数'), ('B01202', '森林の割合'), ('G310215', '公営のキャンプ場')], ''),
]
# 県ごとの「全国1位」に使う項目。大きいほど上の順位になるもののうち、名前だけで意味の分かるもの
P_POOL = [
    ('B4107', '雪の降った日'), ('B4104', '快晴の日'), ('B1103', '人が住める土地の広さ'), ('B01301', '人が住める土地の割合'), ('B01204', '自然公園の割合'),
    ('A1101', '人口'), ('A01201', '人口密度'), ('A6108', '昼と夜の人口比'), ('A06601', '婚姻率'), ('A06202', '核家族の割合'),
    ('C3101', '農業産出額'), ('C310701', '田の面積'), ('C310702', '畑の面積'), ('C3121', '漁獲量'), ('C3122', '養殖の収獲量'), ('C3401', '製造品出荷額'),
    ('C04401', '従業者1人あたりの製造品出荷額'), ('C04605', '1人あたりの銀行預金'), ('C5703', '食料の物価'), ('C5705', '光熱・水道の物価'), ('C5710', '教育の物価'),
    ('E4701', '高校卒業者の進学率'), ('E0610102', '大学の数（人口あたり）'), ('E6102', '大学の数'), ('E08101', '専修学校の数（人口あたり）'),
    ('F04101', '転職率'), ('F6301', '労働日数'), ('F03304', '高校新卒の求人倍率'), ('F01203', 'サービス業などで働く人の割合'),
    ('G1201', '公民館の数'), ('G01101', '公民館の数（人口あたり）'), ('G01107', '博物館の数（人口あたり）'), ('G1501', '博物館の数'), ('G4102', '史跡・名勝・天然記念物'), ('G4201', '宗教団体の数'),
    ('G6230', '献血者数'), ('G7101', '延べ宿泊者数'), ('G7105', '客室稼働率'), ('G320111', '民間のゴルフ場'), ('G710103', '旅館に泊まった人'), ('C3805', '簡易宿所の数'),
    ('H2140', '1住宅あたりの敷地'), ('H01401', '一戸建ての割合'), ('H06127', '小売店の数（人口あたり）'), ('H06131', '大型小売店の数（人口あたり）'),
    ('H5614', 'ごみのリサイクル率'), ('H5411', '下水道の普及率'), ('H5702', '1人あたりのエネルギー消費'), ('H06401', '道路の密度'), ('H610701', '理容所の数'),
    ('I12201', '保健師の数（人口あたり）'), ('I0910103', '病院の数（人口あたり）'), ('I0910106', '歯科診療所の数（人口あたり）'), ('I3301', '食料自給率'), ('I6100', '医師の数'),
    ('K330502', '自動車保険の普及率'), ('K01302', '消防吏員の数（人口あたり）'), ('C3705', '民鉄を使う人'), ('C3707', '船を使う人'), ('D110101', '市町村の数'), ('J520120', '国民年金の納付率'),
]
Y_POOL = ['みかん', 'りんご', '日本なし', '西洋なし', 'かき', 'びわ', 'もも', 'すもも', 'おうとう', 'うめ', 'ぶどう', 'くり', 'パインアップル', 'キウイフルーツ', 'だいこん', 'にんじん', 'ばれいしょ', 'さといも', 'やまのいも',
          'はくさい', 'キャベツ', 'ほうれんそう', 'レタス', 'ねぎ', 'たまねぎ', 'きゅうり', 'なす', 'トマト', 'ピーマン', 'いちご', 'メロン', 'すいか', 'れんこん', 'ごぼう', 'にんにく', 'しょうが', 'にら', 'みつば', 'しゅんぎく',
          'ブロッコリー', 'カリフラワー', 'セルリー', 'アスパラガス', 'かぼちゃ', 'スイートコーン', 'えだまめ', 'さやえんどう', 'そらまめ', 'らっかせい', 'かんしょ', 'こまつな', 'チンゲンサイ', 'みずな', 'ふき', 'たけのこ', 'らっきょう', 'オクラ', 'ししとう']
# 全国の値の移り変わり
P_SINCE = [('A1303', '65歳以上の人口'), ('A810105', 'ひとり暮らしの世帯'), ('A4103', '合計特殊出生率'), ('E2501', '小学生の数'), ('C3102', '農家の数'), ('H06121', '公衆浴場（人口10万人あたり）'), ('I14101', '薬局（人口10万人あたり）'), ('C3801', '旅館・ホテルの数'), ('G7102', '外国人の延べ宿泊者数')]


def prefecture():
    items = {c: pref_item(c, w) for t in P_THEMES for c, w in t[4]}
    for t in P_THEMES:
        for c in re.findall(r'\{([A-Z]\w+)[|.]', t[3]) + re.findall(r'@([A-Z]\w+)\.', t[3]):
            items.setdefault(c, pref_item(c, ''))
    place = lambda k: (PREF[k]['td_lt'], f'/prefecture/info/{k}/category')
    order = sorted(PREF)
    strip = lambda i, w: {'n': w, 'h': i.href, 'y': i.year, 'v': [i.val.get(k) for k in order],
                          't': [i.text(i.val[k]) if k in i.val else None for k in order]}
    themes = [{'id': a, 'tab': b, 'q': q, 'p': segments(t, items, place), 'rows': [strip(items[c], w) for c, w in L], 'note': note} for a, b, q, t, L, note in P_THEMES]

    # 県ごとに、全国1位（無ければ上の順位）の項目を、分野が重ならないように選ぶ
    pool = [(items.get(c) or pref_item(c, w), w, c[0]) for c, w in P_POOL + [x for t in P_THEMES for x in t[4]]]
    names = {re.sub(r' 計$', '', p['params']['nm']): p['params']['yasai'] for p in load(os.path.join(COMP, 'pr2_path', 'yasai_path.json'))['path']}
    miss = [n for n in Y_POOL if n not in names]
    if miss:
        print('野菜・果物の一覧に無い名前（使わない）:', miss)
    pool += [(yasai_item(names[n], n), f'{n}の収穫量', 'Y') for n in Y_POOL if n in names]
    best = {}
    for k in order:
        L = sorted(((i.rank(k), 0 if g == 'Y' else 1, n, i, w, g) for n, (i, w, g) in enumerate(pool) if k in i.val), key=lambda x: x[:3])
        pick, used = [], {}
        for cap in (1, 2, 9):  # まず分野が違うものから
            for r in L:
                if len(pick) < 5 and r not in pick and r[0] <= (3 if cap < 9 else 47) and used.get(r[5], 0) < cap:
                    pick.append(r)
                    used[r[5]] = used.get(r[5], 0) + 1
        pick.sort(key=lambda x: x[:3])
        best[k] = [{'n': w, 'h': i.href, 'r': r, 't': i.text(i.val[k]), 'y': i.year} for r, _, _, i, w, _ in pick]

    since = []
    for c, w in P_SINCE:
        d = load(f'{BASE}/prefecture/out/pr2json2/{c}_int.json')
        s = [(int(x['y']), num(x.get('全国'))) for x in d['lin']['data']]
        s = [x for x in s if x[1] is not None]
        u = d['def']['ut1']
        since.append({'n': w, 'h': f'/prefecture/category/{c}', 's': s, 'a': fmt(s[0][1], u), 'b': fmt(s[-1][1], u)})
    save('prefecture', {'prefs': [{'k': k, 'n': PREF[k]['td_lt'], 's': PREF[k]['short_name'], 'best': best[k]} for k in order], 'themes': themes, 'since': since})


# ---------------------------------------------------------------- 市区町村
MIN_POP = 10000
C_THEMES = [
    ('move', '人の動き', '昼と夜で、人口が大きく変わる町',
     '{A01302|昼夜間人口比率}は、夜の人口を100としたときの昼の人口です。1位の{A01302.1}は{A01302.1v}、2位は{A01302.2}（{A01302.2v}）。'
     '反対に最も低いのは{A01302.z}の{A01302.zv}でした。'
     '{A05307|転入超過率}がいちばん高いのは{A05307.1}（{A05307.1v}）、{A01202|住める土地1平方kmあたりの人口}がいちばん多いのは{A01202.1}（{A01202.1v}）です。',
     [('A01302', '昼夜間人口比率'), ('A05307', '転入超過率'), ('A01202', '住める土地1平方kmあたりの人口')]),
    ('family', '家族のかたち', '結婚していない人が多い町、夫婦ふたりの町',
     '{A161001|15歳以上で結婚したことのない人の割合}は{A161001.1}が{A161001.1v}で1位、{A161001.2}が{A161001.2v}で2位。'
     '{A06302|高齢の夫婦だけで暮らす世帯の割合}は{A06302.1}（{A06302.1v}）、{A06304|65歳以上のひとり暮らしの割合}は{A06304.1}（{A06304.1v}）がいちばん高くなっています。'
     '{A06202|核家族の割合}の1位は{A06202.1}（{A06202.1v}）です。',
     [('A161001', '結婚したことのない人の割合'), ('A06302', '高齢の夫婦だけの世帯の割合'), ('A06202', '核家族の割合')]),
    ('shop', '店と医療', '飲食店と診療所が集まる町',
     '{H06130|人口千人あたりの飲食店}は{H06130.1}が{H06130.1v}で1位、続いて{H06130.2}（{H06130.2v}）、{H06130.3}（{H06130.3v}）。'
     '{I0910105|人口10万人あたりの診療所}でも、{H06130.1}は全国{I0910105.r@H06130.1}です。'
     '{H06127|小売店}の1位は{H06127.1}（{H06127.1v}）、{G01104|図書館}の1位は{G01104.1}でした。',
     [('H06130', '飲食店（人口千人あたり）'), ('I0910105', '診療所（人口10万人あたり）'), ('H06127', '小売店（人口千人あたり）')]),
    ('work', '仕事と所得', '所得の高い町、ものづくりの町、農業の町',
     '{D02206|納税者1人あたりの課税所得}は{D02206.1}が{D02206.1v}で1位、{D02206.2}（{D02206.2v}）、{D02206.3}（{D02206.3v}）と続きます。'
     '{F01202|製造業や建設業などで働く人の割合}がいちばん高いのは{F01202.1}（{F01202.1v}）、{F01201|農林漁業で働く人の割合}は{F01201.1}（{F01201.1v}）。'
     '{F02701|ほかの市区町村へ通勤する人の割合}は{F02701.1}が{F02701.1v}で最も高くなっています。',
     [('D02206', '納税者1人あたりの課税所得'), ('F01202', '製造業や建設業などで働く人の割合'), ('F01201', '農林漁業で働く人の割合')]),
]


# 市区町村ごとの「全国上位」に使う項目。大きいほど上の順位になるもののうち、名前だけで意味の分かるもの（分野, コード, 名前）
C_POOL = [
    ('A', 'A1101', '人口'), ('A', 'A01202', '住める土地1平方kmあたりの人口'), ('A', 'A05101', '人口の増える割合'), ('A', 'A05307', '転入超過率'),
    ('M', 'A01302', '昼夜間人口比率'), ('M', 'F02701', 'ほかの市区町村へ通勤する人の割合'), ('M', 'F02702', 'ほかの市区町村から通勤してくる人の割合'),
    ('N', 'A03504', '15歳未満の人の割合'), ('N', 'A03506', '65歳以上の人の割合'), ('N', 'A01601', '外国人の数（人口10万人あたり）'), ('N', 'A4101', '生まれた子どもの数'), ('N', 'A9101', '婚姻の件数'),
    ('S', 'A161001', '結婚したことのない人の割合'), ('S', 'A06202', '核家族の割合'), ('S', 'A06302', '高齢の夫婦だけの世帯の割合'), ('S', 'A06304', '65歳以上のひとり暮らしの割合'),
    ('B', 'B1102', '面積'), ('B', 'C3107', '耕地の面積'),
    ('C', 'C3401', '製造品出荷額'), ('C', 'C04505', '従業者1人あたりの商品販売額'),
    ('D', 'D02206', '納税者1人あたりの課税所得'), ('D', 'D2201', '財政力指数'),
    ('E', 'E2501', '小学生の数'), ('E', 'G01101', '公民館（人口100万人あたり）'), ('E', 'G01104', '図書館（人口100万人あたり）'),
    ('F', 'F01201', '農林漁業で働く人の割合'), ('F', 'F01202', '製造業や建設業などで働く人の割合'), ('F', 'F01203', 'サービス業などで働く人の割合'), ('F', 'F0350303', '働く人のうち65歳以上の割合'),
    ('H', 'H01301', '持ち家の割合'), ('H', 'H02103', '1住宅あたりの延べ面積'), ('H', 'H5614', 'ごみのリサイクル率'),
    ('K', 'H06127', '小売店（人口千人あたり）'), ('K', 'H06130', '飲食店（人口千人あたり）'), ('K', 'H06131', '大型小売店（人口10万人あたり）'),
    ('I', 'I0910103', '病院（人口10万人あたり）'), ('I', 'I0910105', '診療所（人口10万人あたり）'), ('I', 'I6100', '医師の数'),
]
C_FIRST = 's13'  # 最初に出す都道府県（ページに入れる）。ほかは押したときに public/top/city/ から読む


def city():
    pop, name = {}, {}

    def get(code, label):
        d = load(f'{BASE}/city/out/citjson2/{code}_ssg.json')
        y = list(d['tab'])[-1]
        rows = [(x['s'][0], num(x['v'][0])) for x in d['tab'][y]['data']]
        name.update({x['s'][0]: x['s'][1] for x in d['tab'][y]['data']})
        return Item(code, label, f'/city/category/{code}', d['def']['ut1'] or '', y, [r for r in rows if r[1] is not None])

    pop = get('A1101', '').val
    items = {}
    for t in C_THEMES:
        for c in [x for x, _ in t[4]] + re.findall(r'\{([A-Z]\w+)[|.]', t[3]):
            if c not in items:
                i = get(c, '')
                items[c] = Item(c, '', i.href, i.unit, i.year, [r for r in i.rows if pop.get(r[0], 0) >= MIN_POP])
    short = lambda k: ' '.join(name[k].split(' ')[-2:]) if name[k].count(' ') > 1 else name[k]
    place = lambda k: (short(k), f'/city/cinfo/{k}')

    def bars(i, w):
        L = [i.val[k] for k in i.val]
        mid = sorted(L)[len(L) // 2]
        return {'n': w, 'h': i.href, 'y': i.year, 'rows': [{'n': short(k), 'h': f'/city/cinfo/{k}', 'v': v, 't': i.text(v)} for k, v in i.rows[:5]], 'mid': {'v': mid, 't': i.text(mid)}}

    # 市区町村ごとに、全国で上の順位の項目を、分野が重ならないように選ぶ（順位はランキングのページと同じく、すべての市区町村の中で数える）
    CP = load(os.path.join(COMP, 'cit_path', 'cit_path.json'))['pref']
    pool = [(get(c, w), w, g) for g, c, w in C_POOL]
    ranks = []
    for i, _, _ in pool:  # 同じ値は同じ順位
        r, last, o = {}, None, 0
        for n, (k, v) in enumerate(i.rows):
            if v != last:
                o, last = n + 1, v
            r[k] = o
        ranks.append(r)
    by = {}
    for k in sorted(CP):
        L = sorted((ranks[n][k], n, g) for n, (i, w, g) in enumerate(pool) if k in i.val)
        pick, used = [], {}
        for cap in (1, 2, 9):  # まず分野が違うものから
            for r in L:
                if len(pick) < 5 and r not in pick and used.get(r[2], 0) < cap:
                    pick.append(r)
                    used[r[2]] = used.get(r[2], 0) + 1
        if pick:
            by.setdefault(CP[k]['tsq'], []).append([k, CP[k]['jsh'], [[n, r, pool[n][0].text(pool[n][0].val[k])] for r, n, _ in sorted(pick)]])
    out = os.path.join(HERE, '..', '..', 'public', 'top', 'city')
    os.makedirs(out, exist_ok=True)
    for q, L in by.items():
        with open(os.path.join(out, q + '.json'), 'w', encoding='utf-8', newline='\n') as f:
            json.dump(L, f, ensure_ascii=False, separators=(',', ':'))
    print('市区町村', sum(len(L) for L in by.values()), '都道府県', len(by), '最大', max(os.path.getsize(os.path.join(out, q + '.json')) for q in by) // 1024, 'KB')
    # 最初に選んでおく市区町村：その都道府県で人口のいちばん多いところ（政令指定都市の区は除く。東京の区は入れる）
    big = {q: max(range(len(L)), key=lambda n: pop.get(L[n][0], 0) if ' ' not in L[n][1] and L[n][1] != '特別区部' else 0) for q, L in by.items()}

    save('city', {'prefs': [{'k': q, 'n': PREF[q]['td_lt'], 's': PREF[q]['short_name'], 'd': big[q]} for q in sorted(by)],
                  'pool': [{'n': w, 'h': i.href, 'y': i.year, 'all': len(i.rows)} for i, w, _ in pool],
                  'first': C_FIRST, 'cs': by[C_FIRST],
                  'themes': [{'id': a, 'tab': b, 'q': q, 'p': segments(t, items, place), 'bars': [bars(items[c], w) for c, w in L]} for a, b, q, t, L in C_THEMES]})

# ---------------------------------------------------------------- 世界
W_SHOW = ['JP', 'US', 'CN', 'KR', 'IN', 'DE', 'GB', 'FR']
W_THEMES = [
    ('people', '人口', '日本の人口は世界で何位？',
     '日本の{SP_POP_TOTL|総人口}は{SP_POP_TOTL.JPv}で、世界{SP_POP_TOTL.JPr}。1位は{SP_POP_TOTL.1}（{SP_POP_TOTL.1v}）、2位は{SP_POP_TOTL.2}（{SP_POP_TOTL.2v}）です。'
     '{EN_URB_LCTY|最大の都市圏の人口}では、日本は{EN_URB_LCTY.JPr}（{EN_URB_LCTY.JPv}）。'
     '{SP_POP_65UP_TO_ZS|65歳以上の割合}は{SP_POP_65UP_TO_ZS.JPr}、{SP_DYN_TFRT_IN|合計特殊出生率}は{SP_DYN_TFRT_IN.n}の国・地域のうち{SP_DYN_TFRT_IN.JPr}でした。',
     [('SP_POP_TOTL', '総人口', '人'), ('EN_URB_LCTY', '最大の都市圏の人口', '人'), ('EN_POP_DNST', '人口密度（1平方kmあたり）', '人'), ('SP_POP_65UP_TO_ZS', '65歳以上の割合', '%'), ('SP_DYN_TFRT_IN', '合計特殊出生率', '')]),
    ('life', '寿命と健康', '長生きの国はどこ？',
     '{SP_DYN_LE00_IN|平均寿命}がいちばん長いのは{SP_DYN_LE00_IN.1}の{SP_DYN_LE00_IN.1v}、日本は{SP_DYN_LE00_IN.JPv}で{SP_DYN_LE00_IN.JPr}です。'
     '男女で分けると、{SP_DYN_LE00_FE_IN|女性の平均寿命}は{SP_DYN_LE00_FE_IN.JPr}（{SP_DYN_LE00_FE_IN.JPv}）、{SP_DYN_LE00_MA_IN|男性の平均寿命}は{SP_DYN_LE00_MA_IN.JPr}（{SP_DYN_LE00_MA_IN.JPv}）。'
     '{SH_PRV_SMOK|たばこを吸う人の割合}は、{SH_PRV_SMOK.n}の国・地域のうち{SH_PRV_SMOK.JPr}（{SH_PRV_SMOK.JPv}）です。',
     [('SP_DYN_LE00_IN', '平均寿命', '歳'), ('SP_DYN_LE00_FE_IN', '女性の平均寿命', '歳'), ('SP_DYN_LE00_MA_IN', '男性の平均寿命', '歳'), ('SH_PRV_SMOK', 'たばこを吸う人の割合', '%')]),
    ('money', '経済', '国全体では上位、1人あたりでは？',
     '日本の{NY_GDP_MKTP_CD|GDP（国内総生産）}は{NY_GDP_MKTP_CD.JPv}で世界{NY_GDP_MKTP_CD.JPr}。{NY_GDP_PCAP_CD|1人あたりのGDP}にすると{NY_GDP_PCAP_CD.JPv}で、{NY_GDP_PCAP_CD.JPr}になります。'
     '1人あたりの1位は{NY_GDP_PCAP_CD.1}（{NY_GDP_PCAP_CD.1v}）。'
     '{SL_UEM_TOTL_ZS|失業率}は{SL_UEM_TOTL_ZS.JPv}で、高いほうから数えて{SL_UEM_TOTL_ZS.n}の国・地域のうち{SL_UEM_TOTL_ZS.JPr}、{FP_CPI_TOTL_ZG|物価の上昇率}は{FP_CPI_TOTL_ZG.JPv}で{FP_CPI_TOTL_ZG.JPr}です。',
     [('NY_GDP_MKTP_CD', 'GDP（国内総生産）', 'ドル'), ('NY_GDP_PCAP_CD', '1人あたりのGDP', 'ドル'), ('FP_CPI_TOTL_ZG', '物価の上昇率', '%'), ('SL_UEM_TOTL_ZS', '失業率', '%')]),
    ('earth', '国土とエネルギー', '日本は広い？ 森は多い？',
     '日本の{AG_SRF_TOTL_K2|面積}は世界{AG_SRF_TOTL_K2.JPr}。{AG_LND_FRST_ZS|森林の割合}は{AG_LND_FRST_ZS.JPv}で{AG_LND_FRST_ZS.JPr}です。1位は{AG_LND_FRST_ZS.1}（{AG_LND_FRST_ZS.1v}）です。'
     '{EN_ATM_CO2E_PC|1人あたりの二酸化炭素の排出量}は{EN_ATM_CO2E_PC.y}の時点で{EN_ATM_CO2E_PC.JPr}（{EN_ATM_CO2E_PC.JPv}）、1位は{EN_ATM_CO2E_PC.1}（{EN_ATM_CO2E_PC.1v}）でした。',
     [('AG_SRF_TOTL_K2', '面積', '平方km'), ('AG_LND_FRST_ZS', '森林の割合', '%'), ('EN_ATM_CO2E_PC', '1人あたりの二酸化炭素の排出量', 't')]),
]


# 国ごとの「世界上位」に使う項目（分野, コード, 名前, 単位）。大きいほど上の順位になるもののうち、名前だけで意味の分かるもの。
# 最新の年に値のある国が150より少ない項目は使わない（動かしたときに知らせる）
W_POOL = [
    ('A', 'SP_POP_GROW', '人口の増加率', '%'), ('A', 'SP_URB_TOTL_IN_ZS', '都市に住む人の割合', '%'), ('A', 'SP_RUR_TOTL_ZS', '農村に住む人の割合', '%'),
    ('A', 'SP_POP_0014_TO_ZS', '14歳以下の割合', '%'), ('A', 'SM_POP_TOTL', '移民の数', '人'), ('A', 'SM_POP_TOTL_ZS', '移民の割合', '%'),
    ('B', 'SH_ALC_PCAP_LI', '1人あたりのアルコール消費量', 'リットル'),
    ('C', 'NY_GDP_MKTP_KD_ZG', '経済成長率', '%'), ('C', 'BX_KLT_DINV_CD_WD', '外国からの直接投資', 'ドル'),
    ('D', 'NV_AGR_TOTL_ZS', 'GDPに占める農林水産業の割合', '%'), ('D', 'NV_IND_TOTL_ZS', 'GDPに占める工業の割合', '%'), ('D', 'NV_SRV_TOTL_ZS', 'GDPに占めるサービス業の割合', '%'),
    ('E', 'MS_MIL_XPND_CD', '軍事費', 'ドル'), ('E', 'MS_MIL_XPND_GD_ZS', '軍事費（GDP比）', '%'), ('E', 'MS_MIL_TOTL_P1', '軍人の数', '人'),
    ('F', 'AG_LND_FRST_K2', '森林の面積', '平方km'), ('F', 'AG_LND_AGRI_ZS', '農地の割合', '%'), ('F', 'AG_LND_ARBL_ZS', '耕地の割合', '%'),
    ('F', 'ER_PTD_TOTL_ZS', '自然保護区の割合', '%'), ('F', 'AG_LND_PRCP_MM', '年間の降水量', 'mm'), ('F', 'ER_H2O_INTR_PC', '1人あたりの水資源', '立方m'),
    ('G', 'AG_PRD_CREL_MT', '穀物の生産量', 't'), ('G', 'AG_YLD_CREL_KG', '穀物の収量（1ヘクタールあたり）', 'kg'), ('G', 'ER_FSH_PROD_MT', '漁業・養殖の生産量', 't'), ('G', 'ER_FSH_AQUA_MT', '養殖の生産量', 't'),
    ('H', 'IT_CEL_SETS_P2', '携帯電話の契約数（100人あたり）', '件'), ('H', 'IT_NET_BBND_P2', '固定ブロードバンドの契約数（100人あたり）', '件'),
    ('H', 'IP_JRN_ARTC_SC', '科学論文の数', '本'), ('H', 'EG_ELC_RNEW_ZS', '再生可能エネルギーによる発電の割合', '%'),
    ('I', 'SL_TLF_CACT_ZS', '労働参加率', '%'), ('I', 'SL_TLF_CACT_FE_ZS', '女性の労働参加率', '%'), ('I', 'SL_TLF_TOTL_IN', '労働力人口', '人'), ('I', 'SG_GEN_PARL_ZS', '女性議員の割合', '%'),
    ('I', 'SL_AGR_EMPL_ZS', '農林水産業で働く人の割合', '%'), ('I', 'SL_IND_EMPL_ZS', '工業で働く人の割合', '%'), ('I', 'SL_SRV_EMPL_ZS', 'サービス業で働く人の割合', '%'),
    ('J', 'IS_AIR_DPRT', '航空機の出発回数', '回'),
]
# 読みものの図の項目のうち、「世界上位」に使うもの（高いことが良くない意味になるものは外す）と、その分野
W_POOL_THEME = {'SP_POP_TOTL': 'A', 'EN_URB_LCTY': 'A', 'EN_POP_DNST': 'A', 'SP_POP_65UP_TO_ZS': 'A', 'SP_DYN_TFRT_IN': 'A', 'SP_DYN_LE00_IN': 'B', 'SP_DYN_LE00_FE_IN': 'B', 'SP_DYN_LE00_MA_IN': 'B',
                'NY_GDP_MKTP_CD': 'C', 'NY_GDP_PCAP_CD': 'C', 'AG_SRF_TOTL_K2': 'F', 'AG_LND_FRST_ZS': 'F'}
W_SHORT = {'US': 'アメリカ', 'GB': 'イギリス', 'CN': '中国', 'KR': '韓国'}


def world():
    W = load(os.path.join(COMP, 'wor', 'wor_path.json'))
    P = W['country']
    pages = {x for t in W['topic'] for x in t['itm']}

    def get(c, u):
        d = load(f'{BASE}/world/out/wo2/{c}_ssg.json')
        y = list(d['tab'])[-1]
        rows = [(x['i'], num(x['v'][0])) for x in d['tab'][y]['data'] if x['i'] in P]
        return Item(c, '', f'/world/{c}', u, y, [r for r in rows if r[1] is not None])

    unit = {c: u for t in W_THEMES for c, _, u in t[4]}
    items = {}
    for c in unit:
        items[c] = get(c, unit[c])
        if len(items[c].rows) < 150:
            print('国の数が少ない:', c, items[c].year, len(items[c].rows))
    place = lambda k: (P[k]['jpn'], f'/country/{k}')
    name = lambda k: W_SHORT.get(k, P[k]['jpn'])

    def fill(t):  # {コード.JPr} {コード.JPv} は日本の順位と値
        t = re.sub(r'\{(\w+)\.JPr\}', lambda m: f"{items[m[1]].rank('JP')}位", t)
        return re.sub(r'\{(\w+)\.JPv\}', lambda m: items[m[1]].text(items[m[1]].val['JP']), t)

    # 国ごとに、世界で上の順位の項目を、分野が重ならないように選ぶ
    pool = [(items[c], w, W_POOL_THEME[c]) for t in W_THEMES for c, w, _ in t[4] if c in W_POOL_THEME]
    for g, c, w, u in W_POOL:
        i = get(c, u)
        if c not in pages:
            print('ランキングのページが無い（使わない）:', c)
        elif len(i.rows) < 150:
            print('国の数が少ない（世界上位には使わない）:', c, i.year, len(i.rows))
        else:
            pool.append((i, w, g))
    best = {}
    for k in P:
        L = sorted(((i.rank(k), n, i, g) for n, (i, w, g) in enumerate(pool) if k in i.val), key=lambda x: x[:2])
        pick, used = [], {}
        for cap in (1, 2, 9):  # まず分野が違うものから
            for r in L:
                if len(pick) < 5 and r not in pick and used.get(r[3], 0) < cap:
                    pick.append(r)
                    used[r[3]] = used.get(r[3], 0) + 1
        pick.sort(key=lambda x: x[:2])
        best[k] = [[n, r, i.text(i.val[k])] for r, n, i, _ in pick]
    # 国の並び：五十音の行（aka）ごと。項目が1つも無い国は出さない
    order = sorted((k for k in P if best[k]), key=lambda k: ('アカサタナハマヤラワ'.index(P[k]['aka']), P[k]['jpn']))

    def row(i, w):
        k, v = i.rows[0]
        return {'n': w, 'h': i.href, 'y': i.year, 'all': len(i.rows), 'top': [P[k]['jpn'], f'/country/{k}', i.text(v)],
                'r': [i.rank(c) for c in order], 't': [i.text(i.val[c]) if c in i.val else None for c in order]}

    save('world', {'cs': [{'k': k, 'n': name(k), 'a': P[k]['aka'], 'b': best[k]} for k in order],
                   'pool': [{'n': w, 'h': i.href, 'y': i.year, 'all': len(i.rows)} for i, w, _ in pool],
                   'show': [order.index(c) for c in W_SHOW],
                   'themes': [{'id': a, 'tab': b, 'q': q, 'p': segments(fill(t), items, place), 'rows': [row(items[c], w) for c, w, _ in L]} for a, b, q, t, L in W_THEMES]})


if __name__ == '__main__':
    prefecture()
    city()
    world()

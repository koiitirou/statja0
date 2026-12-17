"""X に出す「薬の供給」の文章と画像を作る（投稿はしない）。

python post.py <出力フォルダ> [日数]   手元の記録から、直近の日数分の見本を作る

文章は新着（前の記録からの変化）。画像はスマホ向けの縦長（3:4）を2枚：1枚目は新着の一覧、2枚目は全体の品目数と影響の大きい薬。
変化が無かった日は、影響の大きい薬から1つを選んで、1枚目でその推移を紹介する。
2枚にしているのは、4枚だと X の一覧で上下が切り取られやすいため。
書くのは厚生労働省の一覧にある事実だけ。買いだめや代わりの薬には触れない。
"""
import json
import os
import re
import sys
import unicodedata
from datetime import date
from functools import lru_cache

from PIL import Image, ImageDraw, ImageFont

import build

# 太さを変えられる字体なら1つでよい。太さごとに分かれているときは POST_FONT_BOLD も指定する
FONT = os.environ.get('POST_FONT', 'C:/Windows/Fonts/NotoSansJP-VF.ttf')
BOLD = os.environ.get('POST_FONT_BOLD')
URL = 'https://statja.com/supply'
LIMIT = 280  # X の数え方で、全角は2、半角は1、リンクは長さによらず23
INK, SUB, LINE, BG = '#111827', '#5b6474', '#dfe5ee', '#f4f6fa'
RED, AMBER, GREEN, BLUE = '#c22f3d', '#b76e00', '#2f8f5b', '#3451d1'

nf = lambda n: f'{n:,}'
md = lambda s: f'{int(s[5:7])}/{int(s[8:10])}'
yen = lambda s: unicodedata.normalize('NFKC', s).strip()
STRENGTH = re.compile(r'[\d.,]+\s*(?:万?単位|mg|μg|g|mL|%|mol|mEq|KI)(?:/[\d.,]*\s*(?:mL|g|L|V%))*', re.I)


def weight(s):
    """X の文字数の数え方"""
    n = 0
    for part in re.split(r'(https?://\S+)', s):
        if part.startswith('http'):
            n += 23
        else:
            n += sum(1 if c <= 0x10FF or 0x2000 <= c <= 0x200D or 0x2010 <= c <= 0x201F or 0x2032 <= c <= 0x2037 else 2 for c in map(ord, part))
    return n


FORMS = re.compile(r'(?:腸溶|口腔内崩壊|徐放|速崩|OD|DS|LA|CR|SR|XR|ER)*(?:錠|カプセル|細粒|顆粒|散|ドライシロップ|シロップ|内用|経口|内服|点眼|点鼻|点耳|点滴|静注|筋注|皮下注|注射|注|軟膏|クリーム|ローション|ゲル|テープ|パップ|パッチ|貼付|外用|吸入|坐剤|坐薬|注腸|配合|液|ゼリー|エアゾール|スプレー|フォーム|キット|シリンジ|バッグ|消毒|糖衣|用).*$')


def generic(name, ing):
    """成分名を名前にした品目か（「会社名」付きか、成分名で始まるもの）。そうでなければ独自の商品名"""
    return '「' in name or ing[:4] in name or not ing


class Brands:
    """同じ成分の、独自の商品名を探す。YJコードの先頭9桁が成分・剤形・規格、8桁が成分・剤形、7桁が成分"""

    def __init__(self, b, prod):
        self.by = {}
        for yj, v in b.items():
            name = yen(v[1])
            if v[0] == '-' or generic(name, yen(v[7])):
                continue
            q = (prod.get((build.norm(v[1]), v[3])) or (0, 0, 0))[2]
            short = FORMS.sub('', STRENGTH.sub('', name)).strip(' -・')
            if re.match(r'[ァ-ヴA-Za-z][^(]+$', short):  # 生食・乳糖のような一般の名前は使わない
                for n in (9, 8, 7):
                    g = self.by.setdefault(yj[:n], {})
                    g[short] = g.get(short, 0) + q

    def find(self, code):
        for n in (9, 8, 7):
            g = self.by.get(code[:n])
            if g and len(code) >= n:
                return max(g, key=lambda k: (g[k], k))
        return None


def news(a, b, prod):
    """前の記録 a から b への変化。規格違いは1つにまとめ、処方数の多い順に並べる"""
    out = {'stop': {}, 'limit': {}, 'back': {}}
    for yj, v in b.items():
        p = a.get(yj)
        if not p or p[0] == v[0] or p[0] not in '012' or v[0] not in '012':
            continue
        kind = 'stop' if v[0] == '2' else 'back' if v[0] == '0' else 'limit' if p[0] == '0' else None
        if not kind:  # 供給停止 → 限定出荷。件数が少ないので見出しを立てない
            continue
        name = yen(v[1])
        base = re.sub(r'\s+', ' ', STRENGTH.sub('', name)).strip()
        g = out[kind].setdefault((base, v[2]), {'names': [], 'q': 0, 'reason': v[5], 'yj': []})
        g['names'].append(name)
        g['yj'].append(yj)
        g['q'] += (prod.get((build.norm(v[1]), v[3])) or (0, 0, 0))[2]
    res, brands = {}, Brands(b, prod)

    def note(g):
        """商品名なら成分名を、成分名の品目なら知られた商品名を添える。止まっていない商品と取り違えないよう「同成分」と書く"""
        ing = yen(b[g['yj'][0]][7])
        if not generic(g['names'][0], ing):
            return f'一般名：{ing}' if len(ing) <= 20 else ''
        x = brands.find(g['yj'][0])
        return f'{x}と同成分' if x else ''

    for k, gs in out.items():
        rows = [{'name': g['names'][0] if len(g['names']) == 1 else f"{base}（{len(g['names'])}規格）", 'n': len(g['names']), 'q': g['q'], 'reason': g['reason'], 'note': note(g)}
                for (base, _), g in gs.items()]
        res[k] = sorted(rows, key=lambda r: (-r['q'], r['name']))
    return res


# 広く使われている「出荷調整」を主にし、厚労省の区分名「限定出荷」を添える。絞っている（出荷調整）と止まっている（供給停止）は混ぜず、合わせて言うときは「供給不足」と書く
HEAD = {'stop': '供給停止', 'limit': '出荷調整（限定出荷）', 'back': '出荷改善'}
LABEL = {**HEAD, 'stop': '供給停止（出荷停止）'}  # 画像の見出し
MARK = {'stop': '🔴', 'limit': '🟡', 'back': '🟢'}
TITLE, TAG = '【薬の出荷調整・供給停止】', '#薬不足'


def news_text(now, before, chg):
    """280 に収まるだけ、成分名・商品名の添え書きと品名を入れる"""
    total = lambda t: t[1] + t[2]
    d = total(now) - total(before)
    top = f"{TITLE}{md(now[0])}\n供給不足は計{nf(total(now))}品目（前回比{'±0' if d == 0 else f'{d:+d}'.replace('-', '−')}）"
    kinds = [k for k in HEAD if chg[k]]
    show, noted, tag = {k: 1 for k in kinds}, set(), []

    def body():
        parts = [top]
        for k in kinds:
            rows = chg[k]
            n = sum(r['n'] for r in rows)
            rest = n - sum(r['n'] for r in rows[:show[k]])
            ls = [f'{MARK[k]}{HEAD[k]} {n}品目'] + [r['name'] + (f"（{r['note']}）" if (k, i) in noted else '') for i, r in enumerate(rows[:show[k]])]
            if rest and show[k]:
                ls[-1] += f' ほか{rest}'
            parts.append('\n'.join(ls))
        return '\n\n'.join(parts) + '\n\n' + '\n'.join([*tag, URL])

    fits = lambda: weight(body()) <= LIMIT
    for k in reversed(kinds):  # 名前が長すぎるときは、回復から順に件数だけにする
        if not fits():
            show[k] = 0

    def annotate(k, i):
        if chg[k][i]['note']:
            noted.add((k, i))
            if not fits():
                noted.discard((k, i))

    # 停止 → 限定 → 改善の順に、まず1つ目の添え書き、次にタグ、次に品名を1つずつ足す
    for k in kinds:
        if show[k]:
            annotate(k, 0)
    tag.append(TAG)
    if not fits():
        tag.clear()
    more = True
    while more:
        more = False
        for k in kinds:
            if 0 < show[k] < len(chg[k]):
                show[k] += 1
                if fits():
                    more = True
                    annotate(k, show[k] - 1)
                else:
                    show[k] -= 1
    return body()


# ---- 画像 ----
W, H = 1200, 1600  # 3:4。スマホの一覧に2枚並べても切り取られにくい


@lru_cache(None)
def font(size, bold=False):
    f = ImageFont.truetype(BOLD if bold and BOLD else FONT, size)
    if not BOLD:
        f.set_variation_by_axes([700 if bold else 450])
    return f


def put(d, xy, s, size, width, bold=False, low=30, fill=INK):
    """幅に収まるまで字を小さくして書く。それでも長ければ末尾を省く"""
    z = size
    while z > low and d.textlength(s, font=font(z, bold)) > width:
        z -= 1
    f = font(z, bold)
    if d.textlength(s, font=f) > width:
        while d.textlength(s + '…', font=f) > width:
            s = s[:-1]
        s += '…'
    d.text((xy[0], xy[1] + (size - z) * 0.8), s, font=f, fill=fill)


def frame(title, sub):
    im = Image.new('RGB', (W, H), '#ffffff')
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, W, 216), fill=BLUE)
    put(d, (56, 34), title, 76, W - 112, True, 44, '#ffffff')
    put(d, (56, 144), sub, 38, W - 112, fill='#e3e8fb')
    d.rectangle((0, H - 112, W, H), fill=BG)
    d.text((56, H - 94), '出典：厚生労働省「医療用医薬品供給状況」', font=font(27), fill=SUB)
    d.text((56, H - 56), '「NDBオープンデータ」を加工', font=font(27), fill=SUB)
    d.text((W - 56, H - 82), '統計リアル statja.com', font=font(38, True), fill=BLUE, anchor='ra')
    return im, d


jd = lambda s: f'{int(s[:4])}年{int(s[5:7])}月{int(s[8:])}日'
COLOR = {'stop': RED, 'limit': AMBER, 'back': GREEN}


def news_image(now, before, chg, path):
    """1枚目：前の記録から変わった品目"""
    im, d = frame('薬の出荷状況  今回の変化', f'{jd(now[0])}（{md(before[0])}の記録と比較）')
    kinds = [k for k in HEAD if chg[k]]
    high = lambda r: 102 if r['note'] else 66
    show, left = {k: 0 for k in kinds}, H - 112 - 250 - len(kinds) * 118
    more = True
    while more:  # 見出しごとに1つずつ、入るだけ足す
        more = False
        for k in kinds:
            if show[k] < len(chg[k]) and high(chg[k][show[k]]) <= left:
                left -= high(chg[k][show[k]])
                show[k] += 1
                more = True
    y = 250
    for k in kinds:
        n = sum(r['n'] for r in chg[k])
        d.rounded_rectangle((40, y, W - 40, y + 76), 14, fill=COLOR[k])
        d.text((64, y + 38), LABEL[k], font=font(46, True), fill='#ffffff', anchor='lm')
        d.text((W - 64, y + 38), f'{n}品目', font=font(46, True), fill='#ffffff', anchor='rm')
        y += 88
        rest = n - sum(r['n'] for r in chg[k][:show[k]])
        for i, r in enumerate(chg[k][:show[k]]):
            tail = f'ほか{rest}品目' if rest and i == show[k] - 1 else ''
            put(d, (64, y), r['name'], 44, W - 128 - (d.textlength(tail, font=font(34)) + 24 if tail else 0))
            if tail:
                d.text((W - 64, y + 10), tail, font=font(34), fill=SUB, anchor='ra')
            if r['note']:
                put(d, (64, y + 56), r['note'], 31, W - 128, low=24, fill=SUB)
            y += high(r)
        y += 30
    im.save(path, quality=90)


def total_image(trend, marks, impact, path):
    """2枚目：全体の品目数の推移と、影響の大きい薬"""
    now, total = trend[-1], lambda t: t[1] + t[2]
    im, d = frame('薬の供給不足  全体の状況', f'{jd(now[0])}時点  合計{nf(total(now))}品目（全{nf(now[4])}品目中）')
    # 1か月前に一番近い記録
    o = lambda t: date.fromisoformat(t).toordinal()
    old = min(marks, key=lambda x: abs(o(now[0]) - o(x['from']) - 30))
    for x, name, i, c in ((40, '出荷調整（限定出荷）', 1, AMBER), (612, '供給停止（出荷停止）', 2, RED)):
        d.rounded_rectangle((x, 246, x + 548, 486), 18, fill=BG)
        d.text((x + 30, 264), name, font=font(40, True), fill=c)
        d.text((x + 30, 312), nf(now[i]), font=font(96, True), fill=INK)
        d.text((x + 42 + d.textlength(nf(now[i]), font=font(96, True)), 370), '品目', font=font(38), fill=SUB)
        v = now[i] - old['v'][i - 1]
        d.text((x + 30, 432), f"{md(old['from'])}より{'±0' if v == 0 else f'{v:+,}'.replace('-', '−')}", font=font(34), fill=SUB)
    # 推移
    a = trend[0]
    d.text((56, 520), f'{int(a[0][:4])}年{int(a[0][5:7])}月からの推移', font=font(42, True), fill=INK)
    x0, x1, y0, y1 = 140, 1000, 900, 610
    X = lambda t: x0 + (o(t) - o(a[0])) / (o(now[0]) - o(a[0])) * (x1 - x0)
    top = -(-max(max(t[1], t[2]) for t in trend) // 1000) * 1000
    Y = lambda v: y0 - v / top * (y0 - y1)
    for v in range(0, top + 1, 1000):
        d.line((x0, Y(v), x1, Y(v)), fill=LINE, width=2)
        d.text((x0 - 14, Y(v)), nf(v), font=font(30), fill=SUB, anchor='rm')
    for yy in range(int(a[0][:4]) + 1, int(now[0][:4]) + 1):
        d.text((X(f'{yy}-01-01'), y0 + 14), f'{yy}年', font=font(30), fill=SUB, anchor='ma')
    for i, c, name in ((1, AMBER, '出荷調整'), (2, RED, '供給停止')):
        pts = [(X(t[0]), Y(t[i])) for t in trend]
        d.line(pts, fill=c, width=7, joint='curve')
        d.ellipse((pts[-1][0] - 10, pts[-1][1] - 10, pts[-1][0] + 10, pts[-1][1] + 10), fill=c)
        d.text((x1 + 22, pts[-1][1]), name, font=font(34, True), fill=INK, anchor='lm')
    # 影響の大きい薬
    d.text((56, 980), '影響する量の多い薬', font=font(42, True), fill=INK)
    d.text((56, 1036), 'いま供給不足の品目の、1年間の処方量（年換算）と割合', font=font(31), fill=SUB)
    y = 1092
    for r in impact[:5]:
        q = r['q'] * r['s'] / 100
        tail = (f'{q / 1e8:.1f}億' if q >= 1e8 else f'{nf(round(q / 1e4))}万') + f"{r['u']}/年（{r['s']:.0f}%）"
        d.text((W - 56, y), tail, font=font(38, True), fill=INK, anchor='ra')
        put(d, (56, y), yen(r['n']), 40, W - 136 - d.textlength(tail, font=font(38, True)))
        d.rounded_rectangle((56, y + 54, W - 56, y + 68), 7, fill='#e9edf3')
        d.rounded_rectangle((56, y + 54, 56 + max(14, (W - 112) * r['s'] / 100), y + 68), 7, fill=BLUE)
        y += 78
    im.save(path, quality=90)


def series(folder, gid, days):
    """成分の、日ごとの [供給不足の品目数, 全品目数]"""
    j = json.load(open(os.path.join(folder, 'drug', f'{gid}.json'), encoding='utf-8'))
    out = []
    for day in days:
        cs = []
        for i in j['items'] + j['old']:
            c = '-'
            for x in i['h']:
                if x[0] <= day:
                    c = x[1]
            if c != '-':
                cs.append(c)
        out.append([day, sum(c in '12' for c in cs), len(cs)])
    return j['name'], out


def pick_text(now, r, name, s, brand):
    a, b = s[0], s[-1]
    ym = f'{int(a[0][:4])}年{int(a[0][5:7])}月'
    x, y = b[1] - a[1], b[1] * a[2] - a[1] * b[2]  # 品目数と割合の両方が同じ向きに動いたときだけ、改善・悪化と書く
    move = '当時より出荷は改善しています。' if x < 0 and y < 0 else '当時より出荷は悪化しています。' if x > 0 and y > 0 else ''
    return (f"{TITLE}今日の薬\n{yen(name)}" + (f'（商品名：{brand}など）' if brand else '') + f"\n{yen(r['c'])}\n\n"
            f"供給不足（出荷調整と供給停止の計）は{b[2]}品目中{b[1]}品目（{md(now[0])}時点）。{ym}は{a[2]}品目中{a[1]}品目でした。{move}\n\n"
            f"{TAG}\nhttps://statja.com/ndb/prescription/sum_{r['id']}")


def pick_image(now, r, name, s, path):
    """1枚目（変化が無かった日）：影響の大きい薬1つの推移"""
    im, d = frame(yen(name), f'{jd(now[0])}時点の出荷状況')
    a, b = s[0], s[-1]
    put(d, (56, 250), yen(r['c']), 36, W - 112, fill=SUB)
    d.text((56, 306), '供給不足の品目（出荷調整＋供給停止）', font=font(42, True), fill=INK)
    d.text((56, 366), str(b[1]), font=font(150, True), fill=AMBER)
    d.text((76 + d.textlength(str(b[1]), font=font(150, True)), 466), f'/ {b[2]}品目中', font=font(54, True), fill=INK)
    d.text((56, 560), f"2024年度の処方数の{r['s']:.0f}%を占めていた品目です", font=font(38), fill=INK)
    x0, x1, y0, y1 = 130, 1010, 1330, 740
    d.text((56, 650), '供給不足の品目数の推移', font=font(42, True), fill=INK)
    o = lambda t: date.fromisoformat(t).toordinal()
    X = lambda t: x0 + (o(t) - o(a[0])) / (o(b[0]) - o(a[0])) * (x1 - x0)
    top = max(v[1] for v in s)
    step = next(k for k in (1, 2, 5, 10, 20, 50, 100) if top / k <= 4)
    top = step * -(-top // step) or step
    Y = lambda v: y0 - v / top * (y0 - y1)
    for v in range(0, top + 1, step):
        d.line((x0, Y(v), x1, Y(v)), fill=LINE, width=2)
        d.text((x0 - 16, Y(v)), str(v), font=font(32), fill=SUB, anchor='rm')
    for yy in range(int(a[0][:4]) + 1, int(b[0][:4]) + 1):
        d.text((X(f'{yy}-01-01'), y0 + 16), f'{yy}年', font=font(32), fill=SUB, anchor='ma')
    pts = [(X(v[0]), Y(v[1])) for v in s]
    d.line(pts, fill=AMBER, width=8, joint='curve')
    for p in pts:
        d.ellipse((p[0] - 8, p[1] - 8, p[0] + 8, p[1] + 8), fill=AMBER)
    d.text((pts[-1][0] + 22, pts[-1][1]), f'{b[1]}品目', font=font(44, True), fill=INK, anchor='lm')
    d.text((56, 1410), f'{int(a[0][:4])}年{int(a[0][5:7])}月は{a[2]}品目中{a[1]}品目。点が記録のある日です', font=font(34), fill=SUB)
    im.save(path, quality=90)


def make(folder, a, b, prod, stem, day):
    """build.py の出力 folder と、前と今の記録から、(文章, [(画像の場所, 画像の説明), …]) を返す。画像は stem_1.jpg と stem_2.jpg。変化が無ければ day で選んだ薬を紹介する"""
    load = lambda n: json.load(open(os.path.join(folder, n), encoding='utf-8'))
    now, trend, days = load('now.json'), load('trend.json')['all'], load('days.json')
    chg = news(a, b, prod)
    p1, p2 = f'{stem}_1.jpg', f'{stem}_2.jpg'
    if any(chg.values()):
        news_image(trend[-1], trend[-2], chg, p1)
        text = news_text(trend[-1], trend[-2], chg)
    else:
        rows = [r for r in now['impact'] if r['id']]
        r = rows[day.toordinal() % len(rows)]
        name, s = series(folder, r['id'], days)
        pick_image(trend[-1], r, name, s, p1)
        text = pick_text(trend[-1], r, name, s, Brands(b, prod).find(r['id'][:7]))
    total_image(trend, now['marks'], now['impact'], p2)
    t = trend[-1]
    alt = (f'{jd(t[0])}時点の出荷調整（限定出荷）は{nf(t[1])}品目、供給停止は{nf(t[2])}品目。供給不足の品目が1年間の処方数に占める割合：'
           + '、'.join(f"{yen(r['n'])} {r['s']:.0f}%" for r in now['impact'][:5]))
    return text, [(p1, text.split('https://')[0].strip()), (p2, alt)]


def main():
    out, n = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 3
    os.makedirs(out, exist_ok=True)
    every = build.recorded()
    prod = build.drug_pages()[0]
    build.OUT = os.path.join(out, '_build')  # サイト用の出力を上書きしない
    for d in every[-n:]:
        use = every[:every.index(d) + 1]
        build.recorded = lambda: use
        build.main()
        a, b = build.read_cached(use[-2]), build.read_cached(d)
        day = date.fromisoformat(build.iso(d))
        texts = {'': make(build.OUT, a, b, prod, os.path.join(out, d), day)[0]}
        if d == every[-1]:  # 変化が無かった日の見本
            texts['_none'] = make(build.OUT, b, b, prod, os.path.join(out, f'{d}_none'), day)[0]
        for k, t in texts.items():
            open(os.path.join(out, f'{d}{k}.txt'), 'w', encoding='utf-8').write(t)
            print(f'--- {d}{k} 文字数 {weight(t)}/{LIMIT}\n{t}\n')


if __name__ == '__main__':
    main()

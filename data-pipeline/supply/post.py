"""X に出す「薬の供給」の文章と画像を作る（投稿はしない）。

python post.py <出力フォルダ> [日数]   手元の記録から、直近の日数分の見本を作る

文章は新着（前の記録からの変化）。画像はスマホ向けの縦長（3:4）：1枚目は新着の一覧、2枚目からは同じ分類の薬の出荷状況（成分が多ければ分けて、合わせて4枚まで）。
変化が無かった日は、影響の大きい薬から1つを選んで、1枚目で「1か月前からどう変わったか」と推移、最近変わった品目を紹介する。
2枚目からを分類の一覧にしているのは、全体の品目数の画像だと毎回ほぼ同じになるため。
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


NAME = {'0': '通常出荷', '1': '出荷調整', '2': '供給停止'}


def news(a, b, prod, ings=None):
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
        g = out[kind].setdefault((base, v[2]), {'names': [], 'q': 0, 'reason': v[5], 'yj': [], 'move': f'{NAME[p[0]]} → {NAME[v[0]]}'})
        g['names'].append(name)
        g['yj'].append(yj)
        hit = prod.get((build.norm(v[1]), v[3]))
        g['q'] += (hit or (0, 0, 0))[2]
        if hit and ings and hit[0] in ings:
            g['cls'], g['ing'] = ings[hit[0]]['cls'], ings[hit[0]]['name']
    res, brands = {}, Brands(b, prod)

    def note(g):
        """商品名なら成分名を、成分名の品目なら知られた商品名を添える。止まっていない商品と取り違えないよう「同成分」と書く"""
        ing = yen(b[g['yj'][0]][7])
        if not generic(g['names'][0], ing):
            return f'一般名：{ing}' if len(ing) <= 20 else ''
        x = brands.find(g['yj'][0])
        return f'{x}と同成分' if x else ''

    for k, gs in out.items():
        rows = [{'name': g['names'][0] if len(g['names']) == 1 else f"{base}（{len(g['names'])}規格）", 'n': len(g['names']), 'q': g['q'], 'reason': g['reason'], 'note': note(g), 'cls': g.get('cls'), 'ing': g.get('ing'), 'move': g['move']}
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
    high = lambda r: 102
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
            put(d, (64, y + 56), r['move'] + (f"  ／  {r['note']}" if r['note'] else ''), 31, W - 128, low=24, fill=SUB)
            y += high(r)
        y += 30
    im.save(path, quality=90)


ROWS = 9  # 分類の一覧の1枚に並べる成分の数
FORM = {'nai': '内服', 'gai': '外用', 'tyu': '注射'}
o = lambda t: date.fromisoformat(t).toordinal()
signed = lambda v: '±0' if v == 0 else f'{v:+,}'.replace('-', '−')


def month_ago(folder, now, moved):
    """1か月前に一番近い記録の日と、成分のその日の供給不足の品目数を返す関数"""
    m = min(moved, key=lambda x: abs(o(now) - o(x['from']) - 30))
    since, changed = m['from'], {(r['n'], r['f']): r['a'][0] for r in m['better'] + m['worse']}

    def was(r):
        if r['id']:  # 成分ファイルがあれば、品目ごとの記録から数える
            return series(folder, r['id'], [since])[1][0][1]
        return changed.get((r['n'], r['f']), r['b'][0])  # 無ければ、割合が変わった成分の一覧から（載っていなければ変わっていない）

    return since, was


def cat_rows(lst, cat):
    """同じ分類で、いま供給不足の品目がある成分。処方数の多い順"""
    rows = sorted((r for r in lst if r['c'] == cat), key=lambda r: (-r['q'], r['n']))
    names = [r['n'] for r in rows]
    return [{**r, 'label': yen(r['n']) + (f"（{FORM.get(r['f'], '')}）" if names.count(r['n']) > 1 else '')} for r in rows]


def cat_images(t, cat, rows, since, was, stem, first, pages, focus=()):
    """2枚目から：同じ分類の薬の出荷状況を pages 枚に分ける。全部は載らないときは、変わった成分を先に並べる。戻り値は [(画像の場所, 説明), …]"""
    cut = pages * ROWS < len(rows)
    if cut:
        rows = [r for r in rows if r['n'] in focus] + [r for r in rows if r['n'] not in focus]
    order = f'のうち{pages * ROWS}成分' if cut else '（処方数の多い順）'
    out = []
    for k in range(pages):
        part = rows[k * ROWS:(k + 1) * ROWS]
        im, d = frame(f'{yen(cat)}の出荷状況', f"{jd(t[0])}時点  供給不足のある{len(rows)}成分{order}" + (f'  {k + 1}/{pages}' if pages > 1 else ''))
        d.text((56, 244), '供給不足（出荷調整＋供給停止）の品目数', font=font(34, True), fill=INK)
        d.text((W - 56, 248), f'{md(since)}との差', font=font(30), fill=SUB, anchor='ra')
        y = 306
        for r in part:
            on = r['n'] in focus
            if on:
                d.rounded_rectangle((40, y - 8, W - 40, y + 112), 14, fill='#eef2fd')
            n, m = r['b']
            v = n - was(r)
            tail = f'{n} / {m}品目'
            d.text((W - 250, y), tail, font=font(40, True), fill=INK, anchor='ra')
            d.text((W - 56, y + 4), signed(v), font=font(38, True), fill=RED if v > 0 else GREEN if v < 0 else SUB, anchor='ra')
            put(d, (56, y), r['label'], 42, W - 330 - d.textlength(tail, font=font(40, True)), bold=bool(on))
            d.rounded_rectangle((56, y + 70, W - 56, y + 90), 10, fill='#e9edf3')
            d.rounded_rectangle((56, y + 70, 56 + max(20, (W - 112) * n / m), y + 90), 10, fill=AMBER)
            y += 128
        path = f'{stem}_{first + k}.jpg'
        im.save(path, quality=90)
        alt = f"{yen(cat)}で供給不足の品目がある成分（{jd(t[0])}時点、供給不足の品目数/全品目数）：" + '、'.join(f"{r['label']} {r['b'][0]}/{r['b'][1]}" for r in part)
        out.append((path, alt))
    return out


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


def recent(j, since):
    """since より後に状況が変わった品目（新しい順）。[(日, 品名, 会社, 今の状況の文字)]"""
    out = []
    for i in j['items']:
        h = i['h']
        if len(h) > 1 and h[-1][0] > since and h[-1][1] in '012':
            out.append((h[-1][0], yen(i['n']), i['m'], h[-1][1]))
    return sorted(out, key=lambda x: (x[0], x[1]), reverse=True)


def pick_facts(folder, r, days, since):
    """紹介する薬の、今と1か月前の品目数、内訳、最近変わった品目"""
    j = json.load(open(os.path.join(folder, 'drug', f"{r['id']}.json"), encoding='utf-8'))
    name, s = series(folder, r['id'], days)
    old = next(v for v in s if v[0] == since) if any(v[0] == since for v in s) else s[0]
    last = [i['h'][-1][1] for i in j['items']]
    return {'name': name, 's': s, 'old': old, 'limit': last.count('1'), 'stop': last.count('2'), 'moves': recent(j, since)}


def pick_text(now, r, f, brand):
    b, a = f['s'][-1], f['old']
    v = b[1] - a[1]
    move = f"{md(a[0])}の{a[1]}品目から" + (f'{v}品目増えました。' if v > 0 else f'{-v}品目減りました。' if v < 0 else '変わっていません。')
    head = f"{TITLE}今日の薬\n{yen(f['name'])}" + (f'（商品名：{brand}など）' if brand else '') + f"\n{yen(r['c'])}\n\n"
    body = f"供給不足は{b[2]}品目中{b[1]}品目（出荷調整{f['limit']}・供給停止{f['stop']}、{md(now[0])}時点）。{move}\n\n"
    link = f"https://statja.com/ndb/prescription/sum_{r['id']}"
    t = head + body + f'{TAG}\n{link}'
    return t if weight(t) <= LIMIT else head + body + link


STATUS = {'0': ('通常出荷に', GREEN), '1': ('出荷調整に', AMBER), '2': ('供給停止に', RED)}


def pick_image(now, r, f, path):
    """1枚目（変化が無かった日）：影響の大きい薬1つ。1か月前からどう変わったか、内訳、推移、最近変わった品目"""
    im, d = frame(yen(f['name']), f'{jd(now[0])}時点の出荷状況')
    s, a, b = f['s'], f['old'], f['s'][-1]
    v = b[1] - a[1]
    c = RED if v > 0 else GREEN if v < 0 else AMBER
    put(d, (56, 244), yen(r['c']), 36, W - 112, fill=SUB)
    d.text((56, 296), f"供給不足の品目が{md(a[0])}から" + ('増えました' if v > 0 else '減りました' if v < 0 else '変わっていません'), font=font(48, True), fill=INK)
    big = f'{a[1]} → {b[1]}'
    d.text((56, 352), big, font=font(150, True), fill=c)
    x = 76 + d.textlength(big, font=font(150, True))
    d.text((x, 420), f'品目（{signed(v)}）', font=font(54, True), fill=c)
    d.text((x, 488), f'全{b[2]}品目中', font=font(38), fill=SUB)
    # 内訳
    rest = b[2] - f['limit'] - f['stop']
    x0, x1 = 56, W - 56
    px = lambda n: (x1 - x0) * n / b[2]
    d.rounded_rectangle((x0, 566, x1, 598), 16, fill='#e9edf3')
    if f['limit']:
        d.rounded_rectangle((x0, 566, x0 + max(32, px(f['limit'])), 598), 16, fill=AMBER)
    if f['stop']:
        d.rounded_rectangle((x0 + px(f['limit']), 566, x0 + px(f['limit']) + max(32, px(f['stop'])), 598), 16, fill=RED)
    x = x0
    for label, n, col in (('出荷調整', f['limit'], AMBER), ('供給停止', f['stop'], RED), ('通常出荷など', rest, SUB)):
        d.ellipse((x, 624, x + 24, 648), fill=col if col != SUB else '#c9d0db')
        t = f'{label} {n}品目'
        d.text((x + 34, 614), t, font=font(36, True), fill=INK)
        x += 34 + d.textlength(t, font=font(36, True)) + 40
    if r.get('s'):
        d.text((56, 672), f"供給不足の品目は、2024年度の処方数の{r['s']:.0f}%を占めます", font=font(34), fill=SUB)
    # 推移
    moves = f['moves'][:4]
    y1, y0 = 800, 1090 if moves else 1330
    d.text((56, 730), '供給不足の品目数の推移', font=font(40, True), fill=INK)
    gx0, gx1 = 130, 1010
    X = lambda t: gx0 + (o(t) - o(s[0][0])) / (o(b[0]) - o(s[0][0])) * (gx1 - gx0)
    top = max(q[1] for q in s)
    step = next(k for k in (1, 2, 5, 10, 20, 50, 100) if top / k <= 4)
    top = step * -(-top // step) or step
    Y = lambda q: y0 - q / top * (y0 - y1)
    for q in range(0, top + 1, step):
        d.line((gx0, Y(q), gx1, Y(q)), fill=LINE, width=2)
        d.text((gx0 - 16, Y(q)), str(q), font=font(30), fill=SUB, anchor='rm')
    for yy in range(int(s[0][0][:4]) + 1, int(b[0][:4]) + 1):
        d.text((X(f'{yy}-01-01'), y0 + 12), f'{yy}年', font=font(30), fill=SUB, anchor='ma')
    pts = [(X(q[0]), Y(q[1])) for q in s]
    d.line(pts, fill=c, width=8, joint='curve')
    d.ellipse((pts[-1][0] - 12, pts[-1][1] - 12, pts[-1][0] + 12, pts[-1][1] + 12), fill=c)
    d.text((pts[-1][0] + 22, pts[-1][1]), f'{b[1]}品目', font=font(42, True), fill=INK, anchor='lm')
    # 最近変わった品目
    if moves:
        d.text((56, 1160), f'{md(a[0])}より後に変わった品目', font=font(40, True), fill=INK)
        y = 1222
        for i, (day, name, maker, code) in enumerate(moves):
            label, col = STATUS[code]
            tail = f'{md(day)} {label}'
            d.text((W - 56, y + 2), tail, font=font(36, True), fill=col, anchor='ra')
            put(d, (56, y), name, 38, W - 150 - d.textlength(tail, font=font(36, True)), low=26)
            y += 62
        if len(f['moves']) > len(moves):
            d.text((W - 56, 1166), f"ほか{len(f['moves']) - len(moves)}品目", font=font(32), fill=SUB, anchor='ra')
    im.save(path, quality=90)


def make(folder, a, b, prod, stem, day):
    """build.py の出力 folder と、前と今の記録から、(文章, [(画像の場所, 画像の説明), …]) を返す。画像は stem_1.jpg から（4枚まで）。変化が無ければ day で選んだ薬を紹介する"""
    load = lambda n: json.load(open(os.path.join(folder, n), encoding='utf-8'))
    now, trend, days = load('now.json'), load('trend.json')['all'], load('days.json')
    since, was = month_ago(folder, trend[-1][0], load('moved.json'))
    chg = news(a, b, prod, build.drug_pages()[1])
    p1 = f'{stem}_1.jpg'
    if any(chg.values()):
        news_image(trend[-1], trend[-2], chg, p1)
        text = news_text(trend[-1], trend[-2], chg)
        # 分類の一覧は、変わった薬の分類（停止 → 出荷調整 → 改善の順、その中は処方数の多い順）
        cats, focus = [], {}
        for k in HEAD:
            for r in chg[k]:
                if r['cls'] and cat_rows(now['list'], r['cls']):
                    if r['cls'] not in cats:
                        cats.append(r['cls'])
                    focus.setdefault(r['cls'], set()).add(r['ing'])
    else:
        rows = [r for r in now['impact'] if r['id']]
        r = rows[day.toordinal() % len(rows)]
        f = pick_facts(folder, r, days, since)
        pick_image(trend[-1], r, f, p1)
        text = pick_text(trend[-1], r, f, Brands(b, prod).find(r['id'][:7]))
        cats, focus = [r['c']], {r['c']: {r['n']}}
    files = [(p1, text.split('https://')[0].strip())]
    # 残りの3枚を分類に配る。分類が複数あれば、先の分類から1枚ずつ
    cats = cats[:3]
    rows = {c: cat_rows(now['list'], c) for c in cats}
    need, give, left = {c: -(-len(rows[c]) // ROWS) for c in cats}, {c: 0 for c in cats}, 3
    while left and any(give[c] < need[c] for c in cats):
        for c in cats:
            if left and give[c] < need[c]:
                give[c] += 1
                left -= 1
    for c in cats:
        files += cat_images(trend[-1], c, rows[c], since, was, stem, len(files) + 1, give[c], focus[c])
    return text, files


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

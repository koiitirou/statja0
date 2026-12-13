"""NDBオープンデータ「医科診療行為」の元ファイルを厚生労働省のサイトから取得する。

    python download.py            # 公表済みのすべての回（第2回〜）で、まだ無いものだけ取得
    python download.py 11         # 第11回だけ
置き場所:
    <STATJA_DATA_DIR>/medical/raw/<年度>/<区分>__<種類>.xlsx
    区分 … 初再診料、医学管理等、手術 など（サイトの「区分」と同じ名前）
    種類 … sex（性年齢別）pref（都道府県別）month（診療月別）area（二次医療圏別）の算定回数と、
            pt_sex / pt_pref（患者数）
使うのは「公費レセプトを含まないデータ」（第9回までは1種類だけ。第10回からは zip のほう）。第N回 = 2013+N 年度の診療分（第2回=2015年度 … 第11回=2024年度）。
"""
import html
import io
import os
import re
import sys
import zipfile
import importlib.util

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('ndb_download', os.path.join(HERE, '..', 'ndb', 'download.py'))
ndb = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ndb)
get, release_pages = ndb.get, ndb.release_pages

DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
RAW = os.path.join(DATA, 'medical', 'raw')
MHLW = 'https://www.mhlw.go.jp'
KIND = (('二次医療圏別', 'area'), ('診療月別', 'month'), ('性年齢別', 'sex'), ('都道府県別', 'pref'))
A_SECS = ('初再診料', '短期滞在手術等基本料', '特定入院料', '入院基本料等加算', '入院基本料', '看護職員処遇改善評価料')


def year_of(n):
    return 2013 + n


def classify(section, label):
    """（区分, 種類）。対象外は None。section は直前の見出し、label はリンクの文字かファイル名。"""
    if '都道府県性年齢別' in label or 'クロス' in section or '【' in label:
        return None
    kind = next((k for w, k in KIND if w in label), None)
    if kind is None:
        return None
    sec = next((a for a in A_SECS if label.startswith(a + '_')), None)
    if sec is None:
        m = re.match(r'^[A-Z][_ 　]?(.+)$', section)
        if not m or '基本診療料' in section:
            return None
        sec = m.group(1)
    return sec, kind


def from_page(t):
    """個別リンクの回（〜第10回）: [(区分, 種類, 患者数か, URL)]"""
    out, pos, top, sec = [], 0, '', ''
    for m in re.finditer(r'<a[^>]+href="([^"]+\.xlsx?)"[^>]*>(.*?)</a>', t, re.S):
        for s in re.sub(r'<[^>]+>', '\n', html.unescape(t[pos:m.start()])).split('\n'):
            s = re.sub(r'\s+', '', s)
            if re.match(r'^(医科|歯科|調剤|処方薬|特定保険医療材料|特定健診)', s) and len(s) < 30:
                top = s
            elif re.match(r'^[A-Z][^a-zA-Z0-9]', s) and len(s) < 30 or s.startswith('クロス'):
                sec = s
        pos = m.end()
        if not top.startswith('医科診療行為'):
            continue
        label = re.sub(r'[［\[（(][^］\]）)]*(KB|MB)[］\]）)]', '', re.sub(r'<[^>]+>|\s+', '', html.unescape(m.group(2))))
        c = classify(sec, label)
        if c:
            url = m.group(1) if m.group(1).startswith('http') else MHLW + m.group(1)
            out.append((c[0], c[1], '患者数' in top or '患者数' in label, url))
    return out


def from_zip(t):
    """まとめて zip の回（第11回〜）: [(区分, 種類, 患者数か, (zipのURL, 中のファイル名))]"""
    out = []
    for name in ('医科診療行為（算定回数）', '医科診療行為（患者数）'):
        m = re.search(r'<a id="m-naAncTarget\d+"[^>]*>' + re.escape(name) + '</a>', t)
        if not m:
            continue
        i = m.start()
        seg = t[i:i + 3000]
        seg = seg[:seg.find('</h4>')] if '</h4>' in seg else seg
        links = re.findall(r'href="([^"]+\.zip)"', seg)
        if not links:
            continue
        # 患者数は「含まない」だけ。算定回数は「公費レセプトを含まないデータは こちら」が先に書いてある
        k = seg.find('含まないデータ')
        url = re.findall(r'href="([^"]+\.zip)"', seg[k:])[0] if k >= 0 and '算定回数' in name else links[0]
        url = url if url.startswith('http') else MHLW + url
        z = zipfile.ZipFile(io.BytesIO(get(url)))
        for info in z.infolist():
            try:
                fn = info.filename.encode('cp437').decode('cp932')
            except (UnicodeEncodeError, UnicodeDecodeError):
                fn = info.filename
            if not fn.endswith('.xlsx') or '公費含む' in fn:
                continue
            parts = fn.split('/')
            c = classify(parts[-2], parts[-1])
            if c:
                out.append((c[0], c[1], '患者数' in parts[-1], (z, info)))
    return out


def fetch(n, url):
    y = year_of(n)
    d = os.path.join(RAW, str(y))
    t = get(url).decode('utf-8', 'replace')
    if '月次公開' in t and '年度' not in re.sub(r'<[^>]+>', '', t[t.find('データ編'):][:3000]):
        # 月ごとの zip（◯年◯月度）だけの回。年度まとめが載るまでは使わない
        print(f'第{n}回（{y}年度）: 月ごとの公開だけで、年度まとめがまだ無いので飛ばします')
        return
    # 第10回からは、ページの個別リンクが「公費レセプトを含むデータ」になり、含まないデータは zip にまとめてある
    items = from_zip(t) or from_page(t)
    if not items:
        print(f'第{n}回（{y}年度）: 対象のファイルがありません（ページの形が変わった可能性）')
        return
    os.makedirs(d, exist_ok=True)
    got = 0
    for sec, kind, pt, src in items:
        if pt and kind not in ('sex', 'pref'):
            continue
        p = os.path.join(d, f'{sec}__{"pt_" if pt else ""}{kind}.xlsx')
        if os.path.exists(p):
            continue
        data = src[0].read(src[1]) if isinstance(src, tuple) else get(src)
        with open(p, 'wb') as f:
            f.write(data)
        got += 1
    print(f'第{n}回（{y}年度）: 対象 {len(items)} 件、取得 {got} 件、区分 {len({i[0] for i in items})}', flush=True)


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    pages = release_pages()
    want = [int(a) for a in sys.argv[1:]] or sorted(k for k in pages if k >= 2)
    for n in want:
        if n not in pages:
            print(f'第{n}回のページが見つかりません')
            continue
        fetch(n, pages[n])

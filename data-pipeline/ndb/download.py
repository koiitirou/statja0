"""NDBオープンデータ「処方薬」の元ファイルを厚生労働省のサイトから取得する。

使い方:
    python download.py            # 公表済みのすべての回（第2回〜）で、まだ無いものだけ取得
    python download.py 11         # 第11回だけ
置き場所:
    <STATJA_DATA_DIR>/ndb/raw/<年度>/   （既定の STATJA_DATA_DIR は C:/Folder/statja-data）
取得するのは 内服・外用・注射 の「性年齢別」「都道府県別」の薬効分類別数量（公費レセプトを含むデータ）。
"""
import html
import io
import os
import re
import sys
import time
import urllib.request
import zipfile

DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
RAW = os.path.join(DATA, 'ndb', 'raw')
INDEX = 'https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/0000177182.html'
UA = {'User-Agent': 'Mozilla/5.0 (statistics data updater)'}
ZEN = str.maketrans('０１２３４５６７８９', '0123456789')


def get(url):
    for i in range(4):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120).read()
        except Exception as e:  # 一時的な失敗は間を空けてやり直す
            if i == 3:
                raise
            time.sleep(5 * (i + 1))


def release_pages():
    """回の番号 -> 公表ページのURL"""
    t = get(INDEX).decode('utf-8', 'replace')
    out = {}
    for href, text in re.findall(r'<a[^>]+href="([^"]+)"[^>]*>(.*?)</a>', t, re.S):
        m = re.match(r'第(\d+)回NDBオープンデータ', re.sub(r'<[^>]+>', '', text).strip().translate(ZEN))
        if m:
            out[int(m.group(1))] = urllib.request.urljoin(INDEX, href)
    return out


ORDER = ['nai_out_sex', 'nai_out_pre', 'nai_inn_sex', 'nai_inn_pre', 'nai_adm_sex', 'nai_adm_pre',
         'gai_all_sex', 'gai_all_pre', 'tyu_all_sex', 'tyu_all_pre']


def prescription_links(page_url):
    """公表ページの「処方薬」の節から (保存名, URL) を取り出す。zip の回は [('zip', URL)]。"""
    t = get(page_url).decode('utf-8', 'replace')
    if '月次公開' in t:
        return []  # 月次の回（年度の途中まで）は年次データと混ぜない
    t = t[t.find('データ編'):] if 'データ編' in t else t
    marked = re.sub(r'<a[^>]+href="([^"]+)"[^>]*>', lambda m: '\x01' + m.group(1) + '\x02', t)
    text = re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', marked)))
    for s in [m.start() for m in re.finditer('処方薬', text)]:
        seg = text[s:]
        end = min(x for x in (seg.find('特定保険医療材料'), seg.find('特定健診'), len(seg)) if x > 0)
        seg = seg[:end]
        if '\x01' not in seg:
            continue  # 目次の行
        found = []
        for href, label in re.findall(r'\x01([^\x02]+\.xlsx)\x02([^\x01]*)', seg):
            if '【' in label:
                break  # ここから先は医科／歯科の内訳
            if '性年齢別' in label or '都道府県別' in label:
                found.append((href, label))
        if len(found) == 10:
            out = []
            for name, (href, label) in zip(ORDER, found):
                place, typ = name.split('_')[1:]
                ok = (('性年齢別' in label) == (typ == 'sex')) and (
                    place == 'all' or {'out': '院外', 'inn': '院内', 'adm': '入院'}[place] in label)
                if not ok:
                    raise SystemExit(f'ページの並びが想定と違います: {name} <- {label.strip()}')
                out.append((name, urllib.request.urljoin(page_url, href)))
            return out
        for kind, href in re.findall(r'(含まない|含む)[^\x01]{0,30}\x01([^\x02]+\.zip)\x02', seg):
            if kind == '含む':
                return [('zip', urllib.request.urljoin(page_url, href))]
    return []


KBN = {'内服': 'nai', '外用': 'gai', '注射': 'tyu'}


def fetch_release(n, url):
    links = prescription_links(url)
    if not links:
        print(f'第{n}回: 年次の処方薬データがありません（月次のみの回か、ページの形が変わった）')
        return
    year = 2013 + n  # 第2回 = 2015年度。年次の回が飛んだら build.py の年度と合わせて見直す
    dest = os.path.join(RAW, str(year))
    if os.path.isdir(dest) and len([f for f in os.listdir(dest) if f.endswith('.xlsx')]) == 10:
        print(f'第{n}回（{year}年度）: 取得済み')
        return
    os.makedirs(dest, exist_ok=True)
    if links[0][0] == 'zip':
        z = zipfile.ZipFile(io.BytesIO(get(links[0][1])))
        k = 0
        for info in z.infolist():
            name = info.filename
            if not info.flag_bits & 0x800:  # ファイル名が Shift_JIS のまま入っている
                name = name.encode('cp437').decode('cp932')
            folder, base = name.replace('\\', '/').rsplit('/', 1) if '/' in name else ('', name)
            if not base.endswith('.xlsx') or '内服／外用／注射' not in folder or '診療月' in base:
                continue
            kbn = next(v for j, v in KBN.items() if f'【{j}】' in base)
            typ = 'sex' if '性年齢別' in base else 'pre'
            place = 'out' if '院外' in base else 'inn' if '院内' in base else 'adm' if '入院' in base else 'all'
            with open(os.path.join(dest, f'{kbn}_{place}_{typ}.xlsx'), 'wb') as f:
                f.write(z.read(info))
            k += 1
        print(f'第{n}回（{year}年度）: zip から {k} ファイル')
    else:
        for name, href in links:
            with open(os.path.join(dest, name + '.xlsx'), 'wb') as f:
                f.write(get(href))
            time.sleep(1)
        print(f'第{n}回（{year}年度）: {len(links)} ファイル')


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    pages = release_pages()
    want = [int(a) for a in sys.argv[1:]] or sorted(k for k in pages if k >= 2)
    for n in want:
        fetch_release(n, pages[n])

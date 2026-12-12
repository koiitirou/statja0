"""NDBオープンデータ「特定健診（検査）」の元ファイルを厚生労働省のサイトから取得する。

    python download.py        # 公表済みのすべての回で、まだ無いものだけ取得
    python download.py 11     # 第11回だけ
置き場所: <STATJA_DATA_DIR>/checkup/raw/<年度>/   （第N回 = 2012+N 年度の健診）
取得するのは「都道府県別性年齢階級別分布」の xlsx（検査項目ごとの分布と、各項目の平均値）。
第6回からは同じ項目に「詳細情報レコード含む」の集計もあり、そちらは 詳細_ を付けて保存する。
"""
import html
import io
import os
import re
import sys
import time
import urllib.request
import zipfile

import importlib.util

_spec = importlib.util.spec_from_file_location(
    'ndb_download', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'ndb', 'download.py'))
_ndb = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_ndb)
get, release_pages = _ndb.get, _ndb.release_pages

DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
RAW = os.path.join(DATA, 'checkup', 'raw')


def safe(name):
    return re.sub(r'[\\/:*?"<>|\s]+', '_', name).strip('_')


def links(page_url):
    t = get(page_url).decode('utf-8', 'replace')
    if '月次公開' in t:
        return []
    t = t[t.find('データ編'):] if 'データ編' in t else t
    marked = re.sub(r'<a[^>]+href="([^"]+)"[^>]*>', lambda m: '\x01' + m.group(1) + '\x02', t)
    marked = re.sub(r'<h[1-6][^>]*>', ' \x03', marked)
    text = re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', marked)))
    out, head = [], ''
    for m in re.finditer(r'\x03([^\x01\x03]{0,40})|\x01([^\x02]+\.xlsx)\x02([^\x01\x03]*)', text):
        if m.group(1) is not None:
            head = m.group(1)
            continue
        label = re.sub(r'[\[［][^\]］]*[\]］]', '', m.group(3)).strip()
        if '都道府県別性年齢階級別分布' not in label:
            continue
        name = label.split('都道府県別性年齢階級別分布')[0].strip()
        if not name or '質問' in name:
            continue
        name = safe(name)
        if '受診時年齢' in head:
            # 第1回だけにある別集計。ほかの回と同じ「年度末年齢」のほうを主に使う
            name = '受診時_' + name
        elif any(n == name for n, _ in out):
            # 同じ名前の2つ目は「詳細情報レコード含む」の集計（詳細健診の項目）
            name = '詳細_' + name
        out.append((name, urllib.request.urljoin(page_url, m.group(2))))
    if out:
        return out
    # zip にまとめて公表している回: 「特定健診 検査」の見出しのすぐ後ろにある zip
    for m in reversed(list(re.finditer(r'特定健診[\s\u3000]*検査', text))):
        z = re.search(r'\x01([^\x02]+\.zip)\x02', text[m.end():m.end() + 200])
        if z:
            return [('zip', urllib.request.urljoin(page_url, z.group(1)))]
    return []


def fetch(n, url):
    year = 2012 + n
    dest = os.path.join(RAW, str(year))
    if os.path.isdir(dest) and len(os.listdir(dest)) >= 3:
        print(f'第{n}回（{year}年度）: 取得済み')
        return
    ls = links(url)
    if not ls:
        print(f'第{n}回: 年次の特定健診データがありません')
        return
    os.makedirs(dest, exist_ok=True)
    k = 0
    if ls[0][0] == 'zip':
        z = zipfile.ZipFile(io.BytesIO(get(ls[0][1])))
        for info in z.infolist():
            name = info.filename
            if not info.flag_bits & 0x800:
                name = name.encode('cp437').decode('cp932')
            base = name.replace('\\', '/').rsplit('/', 1)[-1]
            if base.endswith('.xlsx') and '都道府県別性年齢階級別分布' in base:
                item = safe(base.split('都道府県別性年齢階級別分布')[0])
                if '詳細情報レコード含む' in name:
                    item = '詳細_' + item
                with open(os.path.join(dest, item + '.xlsx'), 'wb') as f:
                    f.write(z.read(info))
                k += 1
    else:
        for name, href in ls:
            with open(os.path.join(dest, name + '.xlsx'), 'wb') as f:
                f.write(get(href))
            k += 1
            time.sleep(0.5)
    print(f'第{n}回（{year}年度）: {k} ファイル')


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    pages = release_pages()
    for n in ([int(a) for a in sys.argv[1:]] or sorted(pages)):
        fetch(n, pages[n])

"""厚生労働省「医療用医薬品供給状況」の Excel を raw/<yymmdd>.xlsx に保存する。

公表ページには最新の1ファイルしか無く、古いものは消される。定期的に実行して貯めること。
--archive を付けると、ウェブアーカイブ（web.archive.org）に残る過去の分も取りにいく。あるものは取り直さない。
"""
import os
import re
import sys
import time
import urllib.parse
import urllib.request

DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
RAW = os.path.join(DATA, 'supply', 'raw')
PAGE = 'https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/kenkou_iryou/iryou/kouhatu-iyaku/04_00003.html'
CDX = ('https://web.archive.org/cdx/search/cdx?url=mhlw.go.jp/content/10800000/&matchType=prefix'
       '&filter=original:.*iyakuhinkyoukyu.*xlsx&filter=statuscode:200&collapse=urlkey&fl=timestamp,original')


def get(url, tries=3):
    """通信の一時的な失敗は、間をあけてやり直す"""
    for i in range(tries):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=120).read()
        except OSError:
            if i == tries - 1:
                raise
            time.sleep(20)


def save(day, url):
    p = os.path.join(RAW, f'{day}.xlsx')
    if os.path.exists(p):
        return False
    b = get(url)
    if b[:2] != b'PK':
        raise RuntimeError(f'Excel ではない応答: {url}')
    with open(p + '.tmp', 'wb') as f:
        f.write(b)
    os.replace(p + '.tmp', p)
    print('保存', day)
    return True


def latest():
    """公表ページにある Excel の [(yymmdd, URL)]"""
    s = get(PAGE).decode('utf-8', 'replace')
    found = re.findall(r'href="([^"]*/(\d{6})iyakuhinkyoukyu[^"]*\.xlsx)"', s)
    if not found:
        sys.exit('公表ページに Excel のリンクが見つからない。ページの作りが変わっていないか確かめること')
    return [(day, urllib.parse.urljoin(PAGE, u)) for u, day in found]


def main():
    os.makedirs(RAW, exist_ok=True)
    n = sum(save(day, u) for day, u in latest())
    if '--archive' in sys.argv:
        for line in get(CDX).decode().split('\n'):
            m = re.match(r'(\d{14}) (\S+/(\d{6})iyakuhinkyoukyu\S*\.xlsx)$', line.strip())
            if not m:
                continue
            try:
                n += save(m.group(3), f'https://web.archive.org/web/{m.group(1)}id_/{m.group(2)}')
            except Exception as e:
                print('取得できず', m.group(3), e)
            time.sleep(2)
    print('新しいファイル', n, '件')


if __name__ == '__main__':
    main()

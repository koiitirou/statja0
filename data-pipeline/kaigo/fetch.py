"""介護DBオープンデータの Excel と解説を、厚生労働省のページから置き場に保存する（あるものは取り直さない）。

新しい回が出たら ROUNDS にページの番号を足して実行し、続けて build.py を実行する。
出力：<置き場>/kaigo/raw/*.xlsx, *.pdf と <置き場>/kaigo/files.json
"""
import html, json, os, re, time, urllib.parse, urllib.request
import openpyxl

DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
RAW = os.path.join(DATA, 'kaigo', 'raw')
BASE = 'https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/hukushi_kaigo/kaigo_koureisha/nintei/index_{}.html'
ROUNDS = {1: '00011', 2: '00012', 3: '00013', 4: '00014'}


def get(url):
    time.sleep(0.5)
    return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})).read()


def main():
    os.makedirs(RAW, exist_ok=True)
    out = []
    for k, n in ROUNDS.items():
        s = get(BASE.format(n)).decode('utf-8')
        s = s[s.find('id="content"'):]
        for m in re.finditer(r'<a [^>]*href="([^"]+\.(?:xlsx|pdf))"[^>]*>(.*?)</a>', s, re.S):
            url = urllib.parse.urljoin('https://www.mhlw.go.jp', m.group(1))
            f = os.path.basename(url)
            p = os.path.join(RAW, f)
            if not os.path.exists(p):
                open(p, 'wb').write(get(url))
            o = {'round': k, 'text': html.unescape(re.sub('<.*?>', '', m.group(2))).strip()[:30], 'file': f, 'url': url}
            if f.endswith('xlsx'):
                o['sheets'] = openpyxl.load_workbook(p, read_only=True).sheetnames
            out.append(o)
    json.dump(out, open(os.path.join(DATA, 'kaigo', 'files.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(len(out), 'ファイル')


if __name__ == '__main__':
    main()

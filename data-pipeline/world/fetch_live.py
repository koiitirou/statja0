"""公開中の世界ランキングの JSON を控え（live/）に取得する。

    python fetch_live.py
取得するもの: 一覧（components/wor/wor_path.json）にある指標の wo2/<指標>_ssg.json・_int.json と、国ごとの rn3/・rn3_100/・rn4/ の <国>_ja.json・_en.json。
置き場所: <STATJA_DATA_DIR>/world/live/
バケットは公開されているので、ふつうの HTTP で取得する（gsutil は要らない）。すでにあるファイルは取り直さない（--all で取り直す）。
"""
import gzip
import json
import os
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..'))
DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
LIVE = os.path.join(DATA, 'world', 'live')
URL = 'https://storage.googleapis.com/statapi1/'


def get(name, force):
    path = os.path.join(LIVE, name)
    if not force and os.path.exists(path) and os.path.getsize(path) > 0:
        return 'skip'
    try:
        req = urllib.request.Request(URL + name, headers={'Accept-Encoding': 'gzip'})
        with urllib.request.urlopen(req, timeout=120) as r:
            b = r.read()
            if r.headers.get('Content-Encoding') == 'gzip':
                b = gzip.decompress(b)
        with open(path, 'wb') as f:
            f.write(b)
        return 'ok'
    except Exception as e:
        return f'{type(e).__name__}'


def main(args):
    force = '--all' in args
    p = json.load(open(os.path.join(REPO, 'components', 'wor', 'wor_path.json'), encoding='utf-8'))
    names = []
    for x in p['path']:
        names += [f"wo2/{x['params']['category']}_ssg.json", f"wo2/{x['params']['category']}_int.json"]
    for c in p['country']:
        names += [f'{d}/{c}_{lang}.json' for d in ('rn3', 'rn3_100', 'rn4') for lang in ('ja', 'en')]
    for d in ('wo2', 'rn3', 'rn3_100', 'rn4'):
        os.makedirs(os.path.join(LIVE, d), exist_ok=True)
    count = {}
    with ThreadPoolExecutor(12) as ex:
        for n, r in enumerate(ex.map(lambda nm: get(nm, force), names), 1):
            count[r] = count.get(r, 0) + 1
            if n % 1000 == 0:
                print(f'  {n}/{len(names)}', flush=True)
    print('取得', count.get('ok', 0), ' すでにある', count.get('skip', 0), ' 失敗', {k: v for k, v in count.items() if k not in ('ok', 'skip')})


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    main(sys.argv[1:])

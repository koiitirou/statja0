"""世界銀行の API から、世界ランキングに載せている指標のデータを取得する。

    python download.py                 # 一覧（components/wor/wor_path.json）の指標のうち、世界銀行側の更新日が変わったものだけ取得
    python download.py SP.POP.TOTL     # 指標を指定（更新日に関係なく取り直す）
    python download.py --all           # 全部取り直す
置き場所:
    <STATJA_DATA_DIR>/world/raw/<指標コード（. を _ に）>.json.gz   [[国コード2文字, 年, 値], ...]（API の並びのまま）
    <STATJA_DATA_DIR>/world/raw/index.json                         指標ごとの データベース番号・更新日・件数
世界銀行の API は登録不要（ID なし）。負荷をかけないよう、同時に取得するのは4件まで。
"""
import gzip
import json
import os
import sys
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..'))
DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
RAW = os.path.join(DATA, 'world', 'raw')
API = 'https://api.worldbank.org/v2/'
WAIT = 0.3
THREADS = 4   # 同時に取得する数（増やしすぎない）


def call(path, **params):
    """API を1回呼び、JSON を返す。失敗したら間をあけて3回までやり直す。だめなら None。"""
    q = urllib.parse.urlencode({'format': 'json', **params})
    for i in range(4):
        try:
            req = urllib.request.Request(API + path + '?' + q, headers={'User-Agent': 'python-urllib'})
            with urllib.request.urlopen(req, timeout=300) as r:
                t = r.read().decode('utf-8-sig')
            time.sleep(WAIT)
            return json.loads(t)
        except Exception as e:
            if i == 3:
                print(f'  取得できませんでした（{type(e).__name__}）: {path}', flush=True)
                return None
            time.sleep(10 * (i + 1))


def indicators():
    """サイトに載せている指標（一覧の順）。[(ファイル名に使う名前, 指標コード), ...]"""
    p = json.load(open(os.path.join(REPO, 'components', 'wor', 'wor_path.json'), encoding='utf-8'))
    seed = json.load(gzip.open(os.path.join(HERE, 'seed', 'indicators.json.gz'), 'rt', encoding='utf-8'))
    return [(x['params']['category'], seed[x['params']['category']]['tld']) for x in p['path'] if x['params']['category'] in seed]


def source_dates():
    """データベース（source）ごとの更新日。"""
    j = call('sources', per_page=500)
    return {s['id']: s.get('lastupdated') for s in (j[1] if j and len(j) > 1 else [])}


def fetch(code, source=None):
    """指標1つの全データ。戻り値は (データベース番号, 更新日, 行のリスト)。取れなければ None。"""
    rows, page, head = [], 1, None
    while True:
        params = {'per_page': 30000, 'page': page}
        if source:
            params['source'] = source
        j = call(f'country/all/indicator/{code}', **params)
        if not j or not isinstance(j, list) or len(j) < 2 or j[1] is None:
            return None
        head = j[0]
        rows += [[r['country']['id'], r['date'], r['value']] for r in j[1]]
        if page >= int(head.get('pages') or 1):
            break
        page += 1
    return str(head.get('sourceid')), head.get('lastupdated'), rows


def main(args):
    os.makedirs(RAW, exist_ok=True)
    ip = os.path.join(RAW, 'index.json')
    index = json.load(open(ip, encoding='utf-8')) if os.path.exists(ip) else {}
    force = '--all' in args
    only = [a for a in args if not a.startswith('--')]
    todo = indicators()
    if only:
        todo = [(g, c) for g, c in todo if c in only or g in only]
        force = True
    dates = {} if force else source_dates()
    got = skipped = failed = 0
    work = []
    for g, code in todo:
        old = index.get(g)
        path = os.path.join(RAW, g + '.json.gz')
        if not force and old and os.path.exists(path) and dates.get(old['source']) == old['lastupdated']:
            skipped += 1
        elif not force and old and old.get('failed') and dates.get(old.get('source')) == old.get('lastupdated'):
            skipped += 1   # 前回取れず、世界銀行側も変わっていない指標は試さない（--all で試す）
        else:
            work.append((g, code, old))

    def one(w):
        g, code, old = w
        return g, code, old, (fetch(code, old.get('source') if old else None) or fetch(code))

    with ThreadPoolExecutor(THREADS) as ex:
        for n, (g, code, old, r) in enumerate(ex.map(one, work), 1):
            if r is None:
                failed += 1
                index[g] = {**(old or {}), 'code': code, 'failed': True}
            else:
                src, upd, rows = r
                with gzip.open(os.path.join(RAW, g + '.json.gz'), 'wt', encoding='utf-8') as f:
                    json.dump(rows, f, ensure_ascii=False, separators=(',', ':'))
                index[g] = {'code': code, 'source': src, 'lastupdated': upd, 'rows': len(rows)}
                got += 1
            if n % 100 == 0:
                print(f'  {n}/{len(work)}  取得 {got}  取得できず {failed}', flush=True)
                json.dump(index, open(ip, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    json.dump(index, open(ip, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    print(f'対象 {len(todo)}  今回取得 {got}  変更なし {skipped}  取得できず {failed}')


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    main(sys.argv[1:])

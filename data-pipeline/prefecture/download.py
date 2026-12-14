"""e-Stat API から「社会・人口統計体系」の都道府県データを取得する。

    python download.py            # 表の一覧を取り直し、更新日が変わった表だけ取得
    python download.py 0000010101 # 表を指定（更新日に関係なく取り直す）
置き場所:
    <STATJA_DATA_DIR>/prefecture/raw/statslist.csv     表の一覧（getSimpleStatsList）
    <STATJA_DATA_DIR>/prefecture/raw/<表ID>.csv.gz      データ（getSimpleStatsData。tab_code の行から下）
    <STATJA_DATA_DIR>/prefecture/raw/<表ID>_meta.csv    項目の説明（getSimpleMetaInfo）
    <STATJA_DATA_DIR>/prefecture/raw/index.json         取得したときの更新日・件数
アプリケーションID は環境変数 ESTAT_APP_ID、無ければ <STATJA_DATA_DIR>/estat_appid.txt（1行）から読む。
ID はリポジトリにもログにも書かない。e-Stat に負荷をかけないよう、1件ずつ順に取得する。
"""
import csv
import gzip
import io
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
API = 'https://api.e-stat.go.jp/rest/3.0/app/'
STATS_CODE = '00200502'  # 社会・人口統計体系
WAIT = 1.0               # 1回ごとの待ち時間（秒）


def app_id():
    v = os.environ.get('ESTAT_APP_ID')
    if not v:
        p = os.path.join(DATA, 'estat_appid.txt')
        if os.path.exists(p):
            v = open(p, encoding='utf-8').read().strip()
    if not v:
        sys.exit('e-Stat のアプリケーションID がありません。環境変数 ESTAT_APP_ID か estat_appid.txt を用意してください。')
    return v


def call(name, **params):
    """API を1回呼び、本文（文字列）を返す。失敗したら間をあけて3回までやり直す。"""
    q = urllib.parse.urlencode({'appId': app_id(), 'lang': 'J', **params})
    for i in range(4):
        try:
            with urllib.request.urlopen(API + name + '?' + q, timeout=600) as r:
                t = r.read().decode('utf-8')
            time.sleep(WAIT)
            return t
        except Exception as e:  # ID を含む URL を出さないよう、種類だけ表示する
            print(f'  取得に失敗（{type(e).__name__}）。やり直します {i + 1}/3', flush=True)
            time.sleep(20 * (i + 1))
    sys.exit(f'{name} を取得できませんでした。')


def header_value(text, key):
    """先頭のヘッダ部分から "KEY","値" の値を取る。"""
    for line in text[:20000].split('\n'):
        if line.startswith(f'"{key}"'):
            return next(csv.reader([line]))[-1]
    return None


def stats_list(raw):
    """表の一覧を取り直して返す（[{TABLE_INF, TITLE, ...}]、同じ表の重複は除く）。"""
    t = call('getSimpleStatsList', statsCode=STATS_CODE)
    if header_value(t, 'STATUS') != '0':
        sys.exit('表の一覧を取得できませんでした: ' + str(header_value(t, 'ERROR_MSG')))
    open(os.path.join(raw, 'statslist.csv'), 'w', encoding='utf-8', newline='').write(t)
    return read_list(raw)


def read_list(raw):
    t = open(os.path.join(raw, 'statslist.csv'), encoding='utf-8', newline='').read()
    rows, seen = [], set()
    for r in csv.DictReader(io.StringIO(t[t.index('"TABLE_INF"'):])):
        if r['TABLE_INF'] not in seen:
            seen.add(r['TABLE_INF'])
            rows.append(r)
    return rows


def fetch_table(raw, sid):
    """1つの表を全部取得して保存する。10万件ごとに分かれて返るので NEXT_KEY でつなぐ。"""
    parts, start, n = [], None, 0
    while True:
        p = dict(statsDataId=sid, metaGetFlg='Y', cntGetFlg='N', explanationGetFlg='Y',
                 annotationGetFlg='Y', sectionHeaderFlg='1', replaceSpChars='0')
        if start:
            p['startPosition'] = start
        t = call('getSimpleStatsData', **p)
        if header_value(t, 'STATUS') != '0':
            sys.exit(f'{sid}: ' + str(header_value(t, 'ERROR_MSG')))
        if '"tab_code"' in t:
            i = t.index('"tab_code"')
        else:  # 表章項目の無い表（作物統計など）は、"VALUE" の行の次が見出し
            i = re.search(r'^"VALUE"\r?\n', t, re.M).end()
        body = t[i:]
        if parts:  # 2回目からは見出しの行を除く
            body = body[body.index('\n') + 1:]
        parts.append(body if body.endswith('\n') else body + '\n')
        n += 1
        start = header_value(t[:i], 'NEXT_KEY')
        print(f'    {sid} {n} 回目', flush=True)
        if not start:
            break
    tmp = os.path.join(raw, sid + '.csv.gz.tmp')
    with gzip.open(tmp, 'wt', encoding='utf-8', newline='') as f:
        f.writelines(parts)
    os.replace(tmp, os.path.join(raw, sid + '.csv.gz'))
    m = call('getSimpleMetaInfo', statsDataId=sid, explanationGetFlg='Y')
    open(os.path.join(raw, sid + '_meta.csv'), 'w', encoding='utf-8', newline='').write(m)


def run(raw, want, args):
    """want(行) が真の表を取得する。args に表ID があればそれだけを取り直す。"""
    os.makedirs(raw, exist_ok=True)
    ip = os.path.join(raw, 'index.json')
    index = json.load(open(ip, encoding='utf-8')) if os.path.exists(ip) else {}
    rows = [r for r in stats_list(raw) if want(r)]
    got = 0
    for r in rows:
        sid = r['TABLE_INF']
        if args and sid not in args:
            continue
        have = index.get(sid, {}).get('updated') == r['UPDATED_DATE'] and os.path.exists(os.path.join(raw, sid + '.csv.gz'))
        if have and not args:
            continue
        print(f'  取得 {sid} {r["TABULATION_SUB_CATEGORY1"]} {r["TITLE"]}（{r["OVERALL_TOTAL_NUMBER"]} 件、更新日 {r["UPDATED_DATE"]}）', flush=True)
        fetch_table(raw, sid)
        index[sid] = {'updated': r['UPDATED_DATE'], 'count': r['OVERALL_TOTAL_NUMBER'], 'title': r['TITLE'],
                      'kind': r['TABULATION_SUB_CATEGORY1'], 'fetched': time.strftime('%Y-%m-%d')}
        json.dump(index, open(ip, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        got += 1
    print(f'対象の表 {len(rows)}、今回取得 {got}（残りは取得済みで更新日が同じ）')


def want(r):
    return r['TABULATION_CATEGORY'] == '都道府県データ'


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    run(os.path.join(DATA, 'prefecture', 'raw'), want, sys.argv[1:])

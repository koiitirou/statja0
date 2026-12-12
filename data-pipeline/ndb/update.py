"""処方薬データの更新をまとめて実行する（アップロードはしない）。

    python update.py

1. download.py  新しい回が公表されていれば元ファイルを取得
2. parse.py     まだ読んでいない年度を読み込む
3. names.py     新しい薬の成分名を薬価基準の一覧から足す
4. build.py     JSON を作る（<DATA>/ndb/out/）
   kegg.py      新しい一般名の効能・疾患を KEGG DRUG から足し、もう一度 build.py
5. 今サイトに出ているページ一覧と比べて、増減を表示する

結果を確かめてから、README の「公開」の手順でアップロードする。
"""
import json
import os
import subprocess
import sys
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
LIVE_PATH = 'https://storage.googleapis.com/statapi1/path/path_ndb/sum_prescription_path.json'
LIVE_ONE = 'https://storage.googleapis.com/statapi1/shohou/sum_112_nai_gen_ssg.json'

if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    for step in ('download.py', 'parse.py', 'names.py', 'build.py', 'kegg.py', 'build.py'):
        print(f'--- {step}')
        subprocess.run([sys.executable, os.path.join(HERE, step)], check=True)
    print('--- 今のサイトとの違い')
    new = json.load(open(os.path.join(DATA, 'ndb', 'out', 'path_ndb', 'sum_prescription_path.json'), encoding='utf-8'))
    old = json.load(urllib.request.urlopen(LIVE_PATH))
    live_year = json.load(urllib.request.urlopen(LIVE_ONE))['def']['tmx']
    new_year = json.load(open(os.path.join(DATA, 'ndb', 'out', 'shohou', 'sum_112_nai_gen_ssg.json'),
                              encoding='utf-8'))['def']['tmx']
    a = {p['params']['id2'] for p in new['path']}
    b = {p['params']['id2'] for p in old['path']}
    ea = {p['params']['eid'] for p in new['epath']}
    eb = {p['params']['eid'] for p in old['epath']}
    print(f'最新年度: サイト {live_year} -> 今回 {new_year}')
    print(f'薬のページ: {len(b)} -> {len(a)}（増 {len(a - b)}、減 {len(b - a)}）')
    print(f'分類のページ: {len(eb)} -> {len(ea)}（増 {len(ea - eb)}、減 {len(eb - ea)}）')
    if new_year == live_year and a == b:
        print('新しい年度はありません。アップロードは不要です。')

"""DPC（病院・病気のランキング）データの更新をまとめて行う（取得 → 読み取り → 病名一覧 → JSON 作成）。アップロードはしない。

    python update.py
終わったら README.md の「公開」の手順で反映する。
"""
import glob
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
BASE = os.path.join(DATA, 'dpc')
REPO = os.path.abspath(os.path.join(HERE, '..', '..'))

if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    if not os.path.exists(os.path.join(BASE, 'seed', 'iryoken.json')):
        sys.exit('seed がありません。初回は README.md の「初回の準備」（compare.py --fetch → seed.py）を先に行ってください。')
    for step in ('download.py', 'parse.py', 'icd.py', 'build.py'):
        print('==', step, flush=True)
        subprocess.run([sys.executable, os.path.join(HERE, step)], check=True)
    new = json.load(open(os.path.join(BASE, 'out', 'rank', 'bed_.json'), encoding='utf-8'))['time1']
    site = json.load(open(os.path.join(REPO, 'public', 'comp', 'data', 'link', 'dpc_ssg_list2.json'), encoding='utf-8'))
    old = '不明'
    live = os.path.join(BASE, 'live', 'rank', 'bed_.json')
    if os.path.exists(live):
        old = json.load(open(live, encoding='utf-8'))['time1']
    print('公開中の控え（live）の最新年度:', old, '-> 作ったデータの最新年度:', new)
    print('病気の数: サイト', len(site), '-> 作ったデータ', len(glob.glob(os.path.join(BASE, 'out', 'retable', '*_ssg.json'))))
    print('年度が同じなら更新は不要。新しくなっていたら README.md の「公開」へ。')

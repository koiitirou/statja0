"""医科診療行為データの更新をまとめて行う（取得 → 読み取り → JSON 作成）。アップロードはしない。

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
BASE = os.path.join(DATA, 'medical')
REPO = os.path.abspath(os.path.join(HERE, '..', '..'))

if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    for step in ('download.py', 'parse.py', 'build.py'):
        print('==', step, flush=True)
        subprocess.run([sys.executable, os.path.join(HERE, step)], check=True)
    new = json.load(open(os.path.join(BASE, 'out', 'medical_cat', 'c00.json'), encoding='utf-8'))['def']['yrs']
    site = json.load(open(os.path.join(REPO, 'components', 'path_ndb', 'medical_path.json'), encoding='utf-8'))
    made = json.load(open(os.path.join(BASE, 'out', 'medical_path.json'), encoding='utf-8'))
    old = '不明'
    live = os.path.join(BASE, 'live', 'medical_cat', 'c00.json')
    if os.path.exists(live):
        old = json.load(open(live, encoding='utf-8'))['def']['yrs']
    print('公開中の控え（live）の最新年度:', old, '-> 作ったデータの最新年度:', new)
    print('診療行為の数: サイト', len(site['path']), '-> 作ったデータ', len(made['path']))
    print('年度が同じなら更新は不要。新しくなっていたら README.md の「公開」へ。')

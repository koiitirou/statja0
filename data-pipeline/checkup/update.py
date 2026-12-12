"""特定健診データの更新をまとめて行う（取得 → 読み取り → JSON 作成）。アップロードはしない。

    python update.py
終わったら README.md の「公開」の手順で反映する。
"""
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')

if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    for step in ('download.py', 'parse.py', 'build.py'):
        print('==', step)
        subprocess.run([sys.executable, os.path.join(HERE, step)], check=True)
    new = json.load(open(os.path.join(DATA, 'checkup', 'out', 'summary_mean.json'), encoding='utf-8'))
    repo = os.path.join(HERE, '..', '..', 'components', 'mdc', 'exp', 'summary_mean.json')
    old = json.load(open(repo, encoding='utf-8'))
    print('サイトの最新年度:', old[0]['dat']['eyr'], '-> 作ったデータの最新年度:', new[0]['dat']['eyr'])
    print('同じなら更新は不要。違うなら README.md の「公開」へ。')

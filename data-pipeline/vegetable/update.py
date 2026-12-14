"""野菜・果物データの更新をまとめて行う（取得 → JSON 作成）。アップロードはしない。

    python update.py
終わったら README.md の「公開」の手順で反映する。
"""
import glob
import json
import os
import subprocess
import sys
from collections import Counter

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
BASE = os.path.join(DATA, 'vegetable')
LIVE = os.path.join(DATA, 'prefecture', 'live')


def summary():
    """最新年が新しくなった品目を数えて表示する。"""
    def tmx(p):
        return json.load(open(p, encoding='utf-8'))['def']['tmx']
    newer, same, moves = 0, 0, Counter()
    for p in sorted(glob.glob(os.path.join(BASE, 'out', 'yasaijson', '*_ssg.json'))):
        lp = os.path.join(LIVE, 'yasaijson', os.path.basename(p))
        if not os.path.exists(lp):
            continue
        a, b = tmx(lp), tmx(p)
        if b > a:
            newer += 1
            moves[f'{a}→{b}'] += 1
        else:
            same += 1
    print(f'最新年が新しくなった品目: {newer}（変わらない品目 {same}）')
    print('  内訳:', '、'.join(f'{k} {v}' for k, v in moves.most_common(12)))
    return newer


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    for step in ('download.py', 'build.py'):
        print('==', step, flush=True)
        subprocess.run([sys.executable, os.path.join(HERE, step)], check=True)
    summary()
    print('新しくなった品目が 0 なら更新は不要。あれば compare.py で確かめてから README.md の「公開」へ。')

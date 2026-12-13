"""都道府県データの更新をまとめて行う（取得 → JSON 作成）。アップロードはしない。

    python update.py
終わったら README.md の「公開」の手順で反映する。
"""
import csv
import glob
import json
import os
import subprocess
import sys
from collections import Counter

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
BASE = os.path.join(DATA, 'prefecture')
REPO = os.path.abspath(os.path.join(HERE, '..', '..'))


def summary(base, folder, known=None):
    """最新年が新しくなった項目・新しい項目を数えて表示する。known は一覧に載っている項目コード。"""
    def tmx(p):
        return json.load(open(p, encoding='utf-8'))['def']['tmx']
    newer, same, added, moves = 0, 0, [], Counter()
    for p in sorted(glob.glob(os.path.join(base, 'out', folder, '*_ssg.json'))):
        code = os.path.basename(p)[:-9]
        lp = os.path.join(base, 'live', folder, code + '_ssg.json')
        if not os.path.exists(lp):
            added.append(code)
            continue
        a, b = tmx(lp), tmx(p)
        if b > a:
            newer += 1
            moves[f'{a}→{b}'] += 1
        else:
            same += 1
    print(f'最新年が新しくなった項目: {newer}（変わらない項目 {same}）')
    print('  内訳:', '、'.join(f'{k} {v}' for k, v in moves.most_common(12)))
    print(f'公開中に無い新しい項目: {len(added)} {" ".join(added[:15])}{" …" if len(added) > 15 else ""}')
    if known is not None:
        unlisted = [c for c in added if c not in known]
        print(f'  うち一覧（link.csv）に載っていないもの: {len(unlisted)}（載せるまでページにはならない。README の「新しい項目」を参照）')
    return newer


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    for step in ('download.py', 'build.py'):
        print('==', step, flush=True)
        subprocess.run([sys.executable, os.path.join(HERE, step)], check=True)
    with open(os.path.join(REPO, 'components', 'pr2_path', 'link.csv'), encoding='utf-8', newline='') as f:
        known = {r['url'] for r in csv.DictReader(f)}
    newer = summary(BASE, 'pr2json2', known)
    print('新しくなった項目が 0 なら更新は不要。あれば compare.py で確かめてから README.md の「公開」へ。')

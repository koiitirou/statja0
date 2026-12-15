"""市区町村データの更新をまとめて行う（取得 → JSON 作成 → 公開用に詰め直し）。アップロードはしない。

    python update.py
終わったら README.md の「公開」の手順で反映する。
"""
import importlib.util
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('pref_update', os.path.join(HERE, '..', 'prefecture', 'update.py'))
pu = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pu)

BASE = os.path.join(pu.DATA, 'city')

if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    for step in ('download.py', 'build.py', 'pack.py'):
        print('==', step, flush=True)
        subprocess.run([sys.executable, os.path.join(HERE, step)], check=True)
    pu.summary(BASE, 'citjson2')
    print('新しい項目は cit_path.json に自動で入る（市区町村には link.csv が無い）。')
    print('新しくなった項目が 0 なら更新は不要。あれば compare.py で確かめてから README.md の「公開」へ。')

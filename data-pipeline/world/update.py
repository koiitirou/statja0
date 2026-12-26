"""世界ランキングのデータ更新をまとめて行う（取得 → JSON 作成 → 公開中との比較）。アップロードはしない。

    python update.py
終わったら README.md の「公開」の手順で反映する。
"""
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))

if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    for step in ('download.py', 'build.py', 'country_trend.py', 'compare.py'):
        print('==', step, flush=True)
        subprocess.run([sys.executable, os.path.join(HERE, step)], check=True)
    print('「年が増えた」「値が変わった」が 0 なら更新は不要。あれば README.md の「公開」へ。')

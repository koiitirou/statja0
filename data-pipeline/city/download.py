"""e-Stat API から「社会・人口統計体系」の市区町村データ（廃置分合処理済）を取得する。

    python download.py            # 表の一覧を取り直し、更新日が変わった表だけ取得
    python download.py 0000020201 # 表を指定（更新日に関係なく取り直す）
置き場所は <STATJA_DATA_DIR>/city/raw/（形は都道府県と同じ。prefecture/download.py を参照）。
全部で約 1,700 万件（22 表）あり、最初は 1 時間ほどかかる。1件ずつ順に取得する。
"""
import importlib.util
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('pref_download', os.path.join(HERE, '..', 'prefecture', 'download.py'))
pref = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pref)


def want(r):
    return r['TABULATION_CATEGORY'] == '市区町村データ' and '廃置分合処理済' in r['TABULATION_SUB_CATEGORY1']


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    pref.run(os.path.join(pref.DATA, 'city', 'raw'), want, sys.argv[1:])

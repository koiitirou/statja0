"""野菜・果物（作物統計調査）の都道府県別の表を e-Stat API から取得する。

    python download.py            # 新しい表・更新された表だけ取得
    python download.py 0003021970 # 表ID を指定して取り直す

品目ごと・年ごとに別の表になっている（年によっては全品目が1つの表、季節区分が1つの表）。
対象は「確報」の「都道府県別の結果樹面積・10a当たり収量・収穫量・出荷量」（果樹、2007年産から）と
「都道府県別の作付面積、10a当たり収量、収穫量及び出荷量」（野菜、2012年産から）。
アプリケーションID の読み方・保存の形は都道府県（../prefecture/download.py）と同じ。
"""
import importlib.util
import os
import re
import sys
import unicodedata

_spec = importlib.util.spec_from_file_location(
    'prefecture_download', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'prefecture', 'download.py'))
base = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(base)

RAW = os.path.join(base.DATA, 'vegetable', 'raw')
STATS_CODE = '00500215'  # 作物統計調査
KINDS = {'作況調査（果樹）': ('fruit', 2007), '作況調査（野菜）': ('vegetable', 2012)}
TITLE = re.compile(r'都道府県別の(?:結果樹面積・10a当たり収量・収穫量・出荷量|作付面積、10a当たり収量、収穫量及び出荷量)(.*)$')


def title_rest(r):
    """対象の表なら、題名のうち決まり文句より後ろ（品目名。全品目の表は空）を返す。対象外は None。"""
    k = KINDS.get(r['TABULATION_SUB_CATEGORY1'])
    if not k or r['TABULATION_SUB_CATEGORY2'] != '確報' or int(r['SURVEY_DATE'][:4]) < k[1]:
        return None
    m = TITLE.search(unicodedata.normalize('NFKC', r['TITLE']))
    return m.group(1).strip() if m else None


def want(r):
    return title_rest(r) is not None


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    base.STATS_CODE = STATS_CODE
    base.run(RAW, want, sys.argv[1:])

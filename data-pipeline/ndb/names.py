"""成分名（一般名）の対応表に、新しい薬を足す。

厚生労働省の「薬価基準収載品目リスト」（内用薬・注射薬・外用薬・歯科用薬剤）を取得し、
seed/generic_names.json（薬価基準コードの先頭7桁 -> 成分名）と seed/generic_ids.json（成分名 -> 一般名ID）に、
まだ無いものだけを足す。すでにある対応は変えない（過去のページのIDを動かさないため）。

    python names.py            # 年度のページを新しい順に見て足す（2024年度〜今年度）
    python names.py 2024 2025  # 年度を指定
一覧から消えた薬（販売中止など）は見つからないので、成分名なし（一般名のページに入らない）のままになる。
"""
import datetime
import html
import io
import json
import os
import re
import sys
import urllib.request

import openpyxl

from download import get

DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
SEED = os.path.join(DATA, 'ndb', 'seed')
RAWM = os.path.join(DATA, 'ndb', 'raw_master')


def list_files(fy):
    url = f'https://www.mhlw.go.jp/topics/{fy}/04/tp{fy}0401-01.html'
    try:
        t = get(url).decode('cp932', 'replace')
    except Exception:
        return []
    out = []
    for href in re.findall(r'href="([^"]+_0[1-4]\.xlsx)"', t):
        u = urllib.request.urljoin(url, html.unescape(href))
        if u not in out:
            out.append(u)
    return out[:4]  # 先頭の4つが 内用薬・注射薬・外用薬・歯科用薬剤


def read_list(path):
    wb = openpyxl.load_workbook(path, read_only=True)
    pairs = []
    for ws in wb.worksheets:
        rows = ws.iter_rows(values_only=True)
        head = None
        for r in rows:
            cells = [re.sub(r'\s+', '', str(c)) if c is not None else '' for c in r]
            if '成分名' in cells and any('薬価基準収載医薬品コード' in c for c in cells):
                head = (cells.index('成分名'), next(i for i, c in enumerate(cells) if '薬価基準収載医薬品コード' in c))
                break
        if not head:
            continue
        for r in rows:
            if len(r) > max(head) and r[head[0]] and r[head[1]]:
                pairs.append((str(r[head[1]]).strip()[:7], str(r[head[0]]).strip()))
    return pairs


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    os.makedirs(RAWM, exist_ok=True)
    with open(os.path.join(SEED, 'generic_names.json'), encoding='utf-8') as f:
        names = json.load(f)
    with open(os.path.join(SEED, 'generic_ids.json'), encoding='utf-8') as f:
        ids = json.load(f)
    today = datetime.date.today()
    this_fy = today.year if today.month >= 4 else today.year - 1
    years = [int(a) for a in sys.argv[1:]] or list(range(this_fy, 2023, -1))
    n0, i0 = len(names), len(ids)
    for fy in years:
        files = list_files(fy)
        print(fy, '年度の一覧:', len(files), 'ファイル')
        for u in files:
            dest = os.path.join(RAWM, f'{fy}_{u.rsplit("/", 1)[-1]}')
            if not os.path.exists(dest):
                with open(dest, 'wb') as f:
                    f.write(get(u))
            for dcm, dng in read_list(dest):
                names.setdefault(dcm, dng)
                ids.setdefault(names[dcm], dcm)
    for name, obj in (('generic_names.json', names), ('generic_ids.json', ids)):
        with open(os.path.join(SEED, name), 'w', encoding='utf-8') as f:
            json.dump(obj, f, ensure_ascii=False, indent=0)
    print(f'薬価コード {n0} -> {len(names)}、成分名 {i0} -> {len(ids)}')

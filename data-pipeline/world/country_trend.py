"""国別ページ（/country/<国>）の表に出す「推移」のデータを作る。

    python country_trend.py        # out/wo2 と out/rn3・rn3_100 から out/rn5・out/rn5_100 に作る
作るもの:
    out/rn5/<国>.json       その国の全部の統計の、年ごとの値と順位
    out/rn5_100/<国>.json   先頭100件（rn3_100 と同じ統計）。ページを開いてすぐ読む小さいほう
形: {"s": {"<指標>": [[年…], [値…], [順位…], "単位"]}}（値のある年だけ。値・順位は wo2 の _int.json と同じ数）
build.py のあとに実行する（rn3 の統計の並び・件数に合わせる）。
"""
import json
import os
import sys

DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
OUT = os.path.join(DATA, 'world', 'out')


def num(s):
    try:
        v = float(s)
    except (TypeError, ValueError):
        return None
    if v != v or v in (float('inf'), float('-inf')):
        return None
    return int(v) if v == int(v) and abs(v) < 1e15 else v


def main():
    wo2 = os.path.join(OUT, 'wo2')
    series = {}   # 国 → 指標 → [年, 値, 順位, 単位]
    files = sorted(f for f in os.listdir(wo2) if f.endswith('_int.json'))
    for n, f in enumerate(files, 1):
        j = json.load(open(os.path.join(wo2, f), encoding='utf-8'))
        g = j['def']['tlg']
        unit = j['def'].get('utm') or ''
        tml = j['def']['tml'] if isinstance(j['def']['tml'], list) else [j['def']['tml']]
        for y in tml:
            t = j['tab'].get(str(y))
            if not t:
                continue
            for r in t['data']:
                v = num(r['v'][0])
                if v is None:
                    continue
                s = series.setdefault(r['i'], {}).setdefault(g, [[], [], [], unit])
                s[0].append(int(y))
                s[1].append(v)
                s[2].append(num(r['r']))
        if n % 500 == 0:
            print(f'  {n}/{len(files)}', flush=True)
    for d in ('rn5', 'rn5_100'):
        os.makedirs(os.path.join(OUT, d), exist_ok=True)
    made = 0
    for f in sorted(os.listdir(os.path.join(OUT, 'rn3'))):
        if not f.endswith('_ja.json'):
            continue
        c = f[:-len('_ja.json')]
        for src, dst in (('rn3', 'rn5'), ('rn3_100', 'rn5_100')):
            rows = json.load(open(os.path.join(OUT, src, f), encoding='utf-8'))['data'] or []
            s = {r['r'][1]: series[c][r['r'][1]] for r in rows if r['r'][1] in series.get(c, {})}
            json.dump({'s': s}, open(os.path.join(OUT, dst, c + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
        made += 1
    print(f'国別の推移を作りました（{made} か国・地域）')


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    main()

"""作った JSON（out/）と公開中の控え（live/）を比べる。

    python compare.py              # out/ と live/ の違い（年が増えた指標など）
    python compare.py out_check    # build.py --asof-live の結果と比べる（計算の確認）
控えは fetch_live.py で取得する。

計算の確認のしかた: 世界銀行は過去の値をよく改定するので、動いているデータベースの指標は公開中と同じにならない。
そこで、公開中のデータを作ったあと更新されていないデータベース（更新日が --before より前）の指標だけを見て、
完全に同じになることを確かめる（既定は 2025-06-01。公開中の控えは 2025年11月以前に作ったもの）。
"""
import json
import os
import sys
from collections import Counter

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..'))
DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
BASE = os.path.join(DATA, 'world')


def load(p):
    return json.load(open(p, encoding='utf-8'))


def main(args):
    out = next((a for a in args if not a.startswith('-')), 'out')
    before = args[args.index('--before') + 1] if '--before' in args else '2025-06-01'
    o, l = os.path.join(BASE, out), os.path.join(BASE, 'live')
    idx_p = os.path.join(BASE, 'raw', 'index.json')
    index = load(idx_p) if os.path.exists(idx_p) else {}
    carried = set(load(os.path.join(o, 'carried.json'))) if os.path.exists(os.path.join(o, 'carried.json')) else set()
    path = load(os.path.join(REPO, 'components', 'wor', 'wor_path.json'))
    kinds, stale, moves, examples = Counter(), Counter(), Counter(), {}
    for x in path['path']:
        g = x['params']['category']
        po, pl = os.path.join(o, 'wo2', g + '_int.json'), os.path.join(l, 'wo2', g + '_int.json')
        if not os.path.exists(po):
            kinds['out に無い'] += 1
            continue
        if not os.path.exists(pl):
            kinds['公開中に無い'] += 1
            continue
        if g in carried:
            kinds['公開中のものを引き継ぎ'] += 1
            continue
        a, b = load(po), load(pl)
        old = (index.get(g, {}).get('lastupdated') or '9') < before
        same_ssg = load(po.replace('_int', '_ssg')) == load(pl.replace('_int', '_ssg'))
        if a == b and same_ssg:
            k = '同じ'
        elif a['def']['tmx'] > b['def']['tmx']:
            k = '年が増えた'
            moves[f"{b['def']['tmx']}→{a['def']['tmx']}"] += 1
        elif a['def']['tmx'] < b['def']['tmx']:
            k = '最新年が古くなった'
        else:
            k = '値が変わった（世界銀行側の改定など）'
        kinds[k] += 1
        if old:
            stale['同じ' if k == '同じ' else '違う'] += 1
            if k != '同じ':
                examples.setdefault('更新の止まったデータベースなのに違う', []).append(g)
        if k == '最新年が古くなった':
            examples.setdefault(k, []).append(g)
    print(f'[wo2] 指標 {len(path["path"])}（_int と _ssg の組）')
    for k, v in kinds.most_common():
        print(f'  {k}: {v}')
    if moves:
        print('  年が増えた内訳:', '、'.join(f'{k} {v}' for k, v in moves.most_common(10)))
    print(f'  うち更新の止まったデータベース（更新日が {before} より前）の指標: 同じ {stale["同じ"]} / 違う {stale["違う"]}')
    for k, v in examples.items():
        print(f'  {k}: {len(v)} 件 例 {v[:8]}')
    # 国ごとの一覧
    for name in ('rn3', 'rn3_100', 'rn4'):
        same = dif = 0
        d = os.path.join(o, name)
        if os.path.isdir(d):
            for f in sorted(os.listdir(d)):
                pl = os.path.join(l, name, f)
                if os.path.exists(pl) and load(os.path.join(d, f)) == load(pl):
                    same += 1
                else:
                    dif += 1
            print(f'[{name}] 同じ {same} / 違う {dif}')
    for f in ('wor_path.json', 'world_ranking_ja.json', 'world_ranking_en.json'):
        po = os.path.join(o, 'components', f)
        if os.path.exists(po):
            print(f'[{f}]', 'リポジトリのものと同じ' if load(po) == load(os.path.join(REPO, 'components', 'wor', f)) else 'リポジトリのものと違う')


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    main(sys.argv[1:])

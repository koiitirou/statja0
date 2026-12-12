"""今サイトに出ているデータ（<DATA>/ndb/live/）から、名寄せ用の対応表を作る（最初の1回だけ）。

もとの R スクリプトは、薬価基準の一覧（成分名）と KEGG DRUG（効能・疾患）を手元のファイルから引いていた。
その結果は公開中の JSON に残っているので、そこから同じ対応表を取り出して <DATA>/ndb/seed/ に置く。

    generic_names.json   薬価基準コードの先頭7桁 -> 成分名
    generic_ids.json     成分名 -> 一般名ID（7桁）
    kegg.json            成分名 -> 効能(kkn)・疾患(ksk)
    prefecture_ref.json  都道府県の定義（グラフの色を含む）
    palette.json         表の棒の色（build.py --learn で埋める）
"""
import json
import os
import sys

DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
LIVE = os.path.join(DATA, 'ndb', 'live', 'prescription')
SEED = os.path.join(DATA, 'ndb', 'seed')

if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    os.makedirs(SEED, exist_ok=True)
    names, ids, kegg, ref = {}, {}, {}, None
    clash = 0
    with open(os.path.join(DATA, 'ndb', 'live', 'path_ndb', 'sum_prescription_path.json'), encoding='utf-8') as fh:
        current = {p['params']['id2'] + '.json' for p in json.load(fh)['path']}
    for f in sorted(current):  # バケットには古い回の残りもあるので、今のページ一覧にあるものだけ使う
        with open(os.path.join(LIVE, f), encoding='utf-8') as fh:
            j = json.load(fh)
        d = j['def']
        ref = ref or j['ref']
        dng = d.get('dng') or ''
        if d['ei2'] == 'ind' and d.get('dcl'):
            dcm = d['dcl'][:7]
            if dcm in names and names[dcm] != dng:
                clash += 1
            names.setdefault(dcm, dng)
        if dng and d.get('dc2'):
            ids.setdefault(dng, d['dc2'].rsplit('_', 1)[0])
        # 効能・疾患は一般名の行で決まる（同じ一般名IDの商品名は、その結果をそのまま受け継いでいるだけ）
        if d['ei2'] == 'gen' and dng:
            kkn = d['kkn'] if isinstance(d.get('kkn'), list) else []
            ksk = d['ksk'] if isinstance(d.get('ksk'), list) else []
            if dng not in kegg or (not kegg[dng]['kkn'] and not kegg[dng]['ksk']):
                kegg[dng] = {'kkn': kkn, 'ksk': ksk}
    for name, obj in (('generic_names.json', names), ('generic_ids.json', ids), ('kegg.json', kegg),
                      ('prefecture_ref.json', ref)):
        with open(os.path.join(SEED, name), 'w', encoding='utf-8') as fh:
            json.dump(obj, fh, ensure_ascii=False, indent=0)
    pal = os.path.join(SEED, 'palette.json')
    if not os.path.exists(pal):
        with open(pal, 'w') as fh:
            json.dump([None] * 300, fh)
    print(f'薬価コード {len(names)}（成分名なし {sum(1 for v in names.values() if not v)}、食い違い {clash}）、'
          f'成分名 {len(ids)}、KEGGあり {sum(1 for v in kegg.values() if v["kkn"] or v["ksk"])}')

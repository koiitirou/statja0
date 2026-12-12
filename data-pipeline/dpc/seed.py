"""厚生労働省の表には無い補助データ（seed）を、公開中のサイトのデータから作る。初回に1度だけ実行する。

    python seed.py
作るもの: <STATJA_DATA_DIR>/dpc/seed/
    iryoken.json       市町村番号 -> 市区町村名・二次医療圏（R の data/iryoken.xlsx に相当）
    logo.json          都道府県 -> 県章の画像ファイル名（R の logo/ フォルダに相当）
    icd.json           DPC6桁 -> 含まれる病名の一覧（R では bone.jp の ICD 対応表＋傷病名マスターから作っていた）
    disease_name.json  病気の別名ページの一覧（R の export/disease_name_modified.tsv に相当）
元にするもの:
    <STATJA_DATA_DIR>/dpc/live/hospital3/*_ssg.json   （compare.py --fetch で取得した公開中データ）
    リポジトリの public/comp/data/link/dpc_ssg_list2.json, dpc_alternative_path.json
DPC の分類は診療報酬改定（2年ごと）で変わる。新しい分類が増えたら icd.json に追記する（無い分類は空欄で出力され、build.py が件数を表示する）。
"""
import glob
import json
import os
import sys

DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
BASE = os.path.join(DATA, 'dpc')
REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
LINK = os.path.join(REPO, 'public', 'comp', 'data', 'link')


def load(p):
    with open(p, encoding='utf-8') as f:
        return json.load(f)


def save(name, obj):
    os.makedirs(os.path.join(BASE, 'seed'), exist_ok=True)
    with open(os.path.join(BASE, 'seed', name), 'w', encoding='utf-8', newline='\n') as f:
        json.dump(obj, f, ensure_ascii=False, indent=0, sort_keys=isinstance(obj, dict))
    print(name, len(obj))


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    iryoken, logo = {}, {}
    files = sorted(glob.glob(os.path.join(BASE, 'live', 'hospital3', '*_ssg.json')))
    if not files:
        sys.exit('live/hospital3 がありません。先に python compare.py --fetch を実行してください。')
    defs = [load(p)['def'] for p in files]
    newest = max(k for d in defs for k in d if k.isdigit())
    for d in defs:
        if newest not in d:      # 以前の更新で残った古いファイル（今は無い病院）は使わない
            continue
        if d.get('shi_code') and d.get('shi_name'):
            iryoken[d['shi_code']] = {'shi_name': d['shi_name'], 'niji_code': d['niji_code'], 'niji_name': d['niji_name']}
        if d.get('td_et') and d.get('logo_url'):
            logo[d['td_et']] = d['logo_url']
    save('iryoken.json', iryoken)
    save('logo.json', logo)
    save('icd.json', {x['params']['did']: x['params']['icd'] for x in load(os.path.join(LINK, 'dpc_ssg_list2.json')) if isinstance(x['params']['icd'], str)})
    save('disease_name.json', [{k: x['params'][k] for k in ('dis', 'dcat', 'dext')} for x in load(os.path.join(LINK, 'dpc_alternative_path.json'))])

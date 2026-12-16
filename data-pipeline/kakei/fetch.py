"""家計調査（家計収支編・二人以上の世帯・年次・品目分類の金額）を e-Stat API から取り、置き場に保存する。

アプリケーションIDは環境変数 ESTAT_APP_ID、無ければ <置き場>/estat_appid.txt から読む（リポジトリやログに書かない）。
出力：<置き場>/kakei/raw/meta.json と data_<n>.json（1回10万件ずつ）
品目分類が改定されると表の番号（TABLE）が変わる。新しい表は e-Stat の「家計調査 → 二人以上の世帯 → 品目分類 → 年次」で探す。
"""
import json, os, time, urllib.parse, urllib.request

DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
RAW = os.path.join(DATA, 'kakei', 'raw')
TABLE = '0004023605'  # 品目分類（2025年改定）（総数：金額）年次


def app_id():
    v = os.environ.get('ESTAT_APP_ID')
    if v:
        return v
    with open(os.path.join(DATA, 'estat_appid.txt'), encoding='utf-8') as f:
        return f.read().strip()


def get(ep, **p):
    time.sleep(1)
    url = f'https://api.e-stat.go.jp/rest/3.0/app/json/{ep}?' + urllib.parse.urlencode({'appId': app_id(), **p})
    try:
        with urllib.request.urlopen(url, timeout=180) as r:
            return json.loads(r.read())
    except Exception as e:  # URL に ID が入るので、エラーの中身は出さない
        raise SystemExit(f'{ep} の取得に失敗しました（{type(e).__name__}）') from None


def save(name, d):
    with open(os.path.join(RAW, name), 'w', encoding='utf-8') as f:
        json.dump(d, f, ensure_ascii=False)


def main():
    os.makedirs(RAW, exist_ok=True)
    save('meta.json', get('getMetaInfo', statsDataId=TABLE)['GET_META_INFO']['METADATA_INF'])
    pos, n = 1, 0
    for f in os.listdir(RAW):
        if f.startswith('data_'):
            os.remove(os.path.join(RAW, f))
    while pos:
        d = get('getStatsData', statsDataId=TABLE, metaGetFlg='N', startPosition=pos, limit=100000)['GET_STATS_DATA']
        if d['RESULT']['STATUS'] != 0:
            raise SystemExit(d['RESULT']['ERROR_MSG'])
        s = d['STATISTICAL_DATA']
        save(f'data_{n}.json', s['DATA_INF'])
        print(n, s['RESULT_INF'])
        pos, n = s['RESULT_INF'].get('NEXT_KEY'), n + 1


if __name__ == '__main__':
    main()

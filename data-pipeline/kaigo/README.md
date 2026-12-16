# 介護の統計（`/kaigo`）の更新

元データ：厚生労働省「介護DBオープンデータ」（第1回〜第4回、2017〜2023年度）
<https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/hukushi_kaigo/kaigo_koureisha/nintei/index_00009.html>

## 手順

1. 新しい回が出たら、`fetch.py` の `ROUNDS` にその回のページ番号を足す。
2. 取得と変換。元データと出力は `C:/Folder/statja-data/kaigo/`（環境変数 `STATJA_DATA_DIR` で変えられる）に置かれる。

   ```bash
   python data-pipeline/kaigo/fetch.py
   python data-pipeline/kaigo/build.py
   ```

3. 年度・項目数・保険者数を確かめ、数件を開いて元の Excel と見比べる。
4. アップロードする。

   ```bash
   cd C:/Folder/statja-data/kaigo/out/kaigo
   gsutil -m -q -h "Cache-Control:public, max-age=3600" cp -Z "*.json" gs://statapi1/kaigo/
   for d in item pref area; do gsutil -m -q -h "Cache-Control:public, max-age=3600" cp -Z "$d/*.json" gs://statapi1/kaigo/$d/; done
   ```

5. `components/kaigo/kaigo_path.json`（サイト内検索とサイトマップ用の一覧。`build.py` が書き出す）の変更をコミットし、サイトをデプロイし直す。
   ページは一度作られると自動では更新されないので、**アップロードを先に、デプロイを後に**する（逆だと入口などが古いまま、または 404 のまま残る）。

## 気をつけること

- 値の `null` は元の表で伏せられた小さな数、`0` は本当の 0。
- 項目ページの割合は、その年度に新しく申請した人の中での割合。年齢構成はそろえていない。
- LIFE の表（表5〜7、3年分以内）は使っていない。

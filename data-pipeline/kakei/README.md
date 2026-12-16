# 家計の支出ランキング（`/kakei`）の更新

元データ：総務省「家計調査」家計収支編、2人以上の世帯、品目分類（e-Stat の統計表 `0004023605`）。
全国は1985年から、都市別は2000年から。県庁所在地47市と、川崎・相模原・浜松・堺・北九州の5市。

## 手順

毎年2月ごろに前の年の結果が加わる。

1. 取得と変換。元データと出力は `C:/Folder/statja-data/kakei/`（環境変数 `STATJA_DATA_DIR` で変えられる）に置かれる。
   e-Stat のアプリケーションID が要る（環境変数 `ESTAT_APP_ID`。リポジトリには書かない）。

   ```bash
   python data-pipeline/kakei/fetch.py
   python data-pipeline/kakei/build.py
   ```

2. 年・項目数・市の数を確かめ、数件を e-Stat の表と見比べる。
3. アップロードする。

   ```bash
   cd C:/Folder/statja-data/kakei/out/kakei
   gsutil -m -q -h "Cache-Control:public, max-age=3600" cp -Z "*.json" gs://statapi1/kakei/
   for d in item city; do gsutil -m -q -h "Cache-Control:public, max-age=3600" cp -Z "$d/*.json" gs://statapi1/kakei/$d/; done
   ```

4. `components/kakei/kakei_path.json`（サイト内検索とサイトマップ用の一覧。`build.py` が書き出す）の変更をコミットし、サイトをデプロイし直す。
   ページは一度作られると自動では更新されないので、**アップロードを先に、デプロイを後に**する。

## 気をつけること

- 1つの市で調べる世帯は100前後なので、市の順位は年によって動く。`build.py` が項目ごとに「順位の安定度」（`stab`）を計算し、0.4 未満の項目には注意書きを付け、市のページの「多い・少ない」にも使わない。
- 地図は県庁所在地の数字で塗っている（県全体の平均ではない）。
- 1999年までの全国は、農林漁業の世帯を除いた集計。都市別は無い。
- 浜松・堺・相模原は、途中の年から加わった（それより前は `null`）。
- 途中で分け方が変わった項目には `note` がある。「増えた・減った」の表には使わない。
- 金額は名目（物価の変化を除いていない）。

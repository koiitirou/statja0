# 世界ランキング（世界銀行）

サイトの `/world`（指標の一覧）、`/world/<指標>`（国別の地図・表・推移）、`/country/<国>`（国ごとの統計一覧）のデータを作る。
4,700 指標 × 217 の国・地域。

昔の R スクリプト（`world.R`、wbstats で取得）と同じ計算を Python に書き直したもの。
R スクリプトには個人のフォルダ名が入っているので、リポジトリには入れていない。

## ふだんの更新

```bash
python data-pipeline/world/update.py
```

取得 → JSON 作成 → 公開中との比較までを行う。世界銀行のデータは年に数回改定される（大きな更新は例年 7 月と 12 月ごろ）。
最初は取得に 2〜3 時間（4,700 指標）。2回目からは、世界銀行側の更新日が変わったデータベースの指標だけ取得する。

## 元データ

- 世界銀行 API v2（登録不要）。`https://api.worldbank.org/v2/country/all/indicator/<指標コード>?format=json&per_page=30000`
- 指標は 20 ほどのデータベース（World Development Indicators、Health Nutrition and Population Statistics など）に分かれていて、
  データベースごとに「最終更新日」がある（`/v2/sources`）。`download.py` はこの日付が前回と同じなら取得を飛ばす。
- すでに更新が止まっているデータベースの指標が多い（4,700 のうちおよそ 8 割）。それらは何度取得しても同じになる。
- 世界銀行から無くなった指標（取得しても空）は、公開中の JSON をそのまま引き継ぐ（`out/carried.json` に一覧を書き出す）。
- 指標の名前・単位・分類・出典の日本語訳は `seed/indicators.json.gz`（公開中の JSON から写したもの。4,700 指標）。
  指標を増やすときは、ここに1件足して `components/wor/wor_path.json` にも足す。
- 国・地域は `components/wor/wor_path.json` の `country`（217）。国コードの 3 文字 → 2 文字は `components/wor/location_df10.json`。

## 計算（world.R と同じ）

- 217 の国・地域だけを使う（世界計・地域計・所得階層の合計は外す）。
- 値が1つも無い国を外す → 値のある国が 6 未満の年を外す → 最新年に値のある国だけを残す。
- 値の大きい順に並べ、値の無い国は最後。順位は同じ値なら同じ順位（小さいほうにそろえる）。
  値の無い国の順位は「値のある国の数＋並び順」。同じ値どうしの並びは国コード（3 文字）の順。
- `v` は [値, 棒の長さ, 国]。値はその年の平均が 1000 以上なら整数、未満なら有効 3 桁。棒の長さは最小〜最大を 0〜100 にした値（小数 2 桁）。
- `r` は順位、`d` は前年比（%、小数 2 桁）。前年に値が無いときは空。
- `def` には最新年の上位 3・下位 3（`top3`）、順位の変化（`ran` ＝ 前年の順位 − 今年の順位）、最大・最小（`vmx` `vmn`）などが入る。
- 数字の丸め方と JSON の書き出し方は都道府県のスクリプト（`../prefecture/build.py`）を使い回している。

## スクリプト

| ファイル | 役割 |
|---|---|
| `download.py` | 世界銀行 API から指標を取得する（4 件同時、1 件ごとに 0.3 秒あける。更新日が同じデータベースは飛ばす） |
| `build.py` | 指標ごとの JSON（`wo2/`）、国ごとの一覧（`rn3/` `rn3_100/` `rn4/`）、一覧（`components/`）を作る |
| `country_trend.py` | 国ごとの推移（`rn5/` `rn5_100/`）を、作った `wo2/` と `rn3/` から作る（`build.py` のあとに実行） |
| `fetch_live.py` | 公開中の JSON を控えとして取得する（比較用） |
| `compare.py` | 作った JSON と公開中の JSON を比べる |
| `update.py` | 上を順に実行する |

置き場所は環境変数 `STATJA_DATA_DIR`（無ければ `C:/Folder/statja-data`）の下の `world/`。

| フォルダ | 中身 |
|---|---|
| `raw/` | 取得したデータ（`<指標>.json.gz`）と取得の記録（`index.json`） |
| `out/wo2/` | `<指標>_int.json`（全年）、`<指標>_ssg.json`（最新年だけ。ページ作成時に読む） |
| `out/rn3/` `out/rn3_100/` | 国ごとの統計一覧（全部／先頭 100 件。`/country/<国>` が読む） |
| `out/rn5/` `out/rn5_100/` | 国ごとの推移（全部の統計／先頭 100 件。値のある年の値と順位。`/country/<国>` の表の「推移」が読む） |
| `out/rn4/` | 国ごとの統計一覧（分類つきの旧形式。英語版サイトが読む） |
| `out/carried.json` | 公開中のものを引き継いだ指標の一覧 |
| `out/components/` | `wor_path.json` `world_ranking_ja.json` `world_ranking_en.json`（リポジトリの `components/wor/` に置く） |
| `live/` | 公開中の JSON の控え |

## 照合（2026年12月）

計算が world.R と同じになっているかを、公開中の JSON と突き合わせて確かめた。
`python build.py --asof-live` は公開中の最新年までで止めて `out_check/` に作る。`python compare.py out_check` で比べる。

- 取得できたのは 4,700 指標のうち 4,442。残り 258 は世界銀行から無くなった指標で、公開中のものを引き継ぐ。
- 更新が止まっているデータベース（更新日が 2025年6月より前）の 1,548 指標のうち、**1,463 は公開中と 1 文字も違わない**。
  違う 85 のほとんど（83）は金融開発のデータベースで、元データに国が増えている。
- 更新が続いているデータベース（World Development Indicators、社会保護の ASPIRE など）は、世界銀行が過去の値を改定しているので大半が違う。
  違いは値・順位・前年比で、JSON の形は同じ。
- 同じ値の国・値の無い国の並びは、指標によって 2 通りある（国コード 3 文字の順／API の並び順＝国名順）。
  公開中の並びから指標ごとに割り出して、API の並び順の指標を `seed/api_order.json.gz`（776 指標）に持っている。
- 「2011-21W」のような期間まとめの行（ASPIRE にある）は使わず、年単位の行だけを使う。
- 一覧（`wor_path.json`・`world_ranking_ja.json`・`world_ranking_en.json`）と `rn4/` は、公開中の `wo2/` から作ると公開中と一致する（434 ファイルすべて）。
- `rn3/`・`rn3_100/` は、公開中のものが古い世代（2022 年のデータ）のまま止まっていて、`wo2/` と食い違っている。
  列の形と並びは同じで、作り直すと `wo2/` と同じ年・値にそろう。

2026年12月に作った `out/` と公開中の比較：年が増えた 2,494（多いのは 2020→2022 が 1,168、2023→2025 が 487、2022→2024 が 276）、
同じ 1,716、値だけ変わった 207、引き継ぎ 283（無くなった指標 258、値のある国が 6 未満になった 9 ほか）。
世界銀行側で最新年が消えた指標（26）は、公開中のもの（新しい年まである）を残す。

## 公開

1. `python compare.py` の結果を見て、「最新年が古くなった」「形が違う」が 0 であることを確かめる。
2. 数件開いて年と値を確かめる（例: `out/wo2/SP_POP_TOTL_ssg.json` の `def.tmx`）。
3. バケットに置く。

   ```bash
   gsutil -m -q -h "Cache-Control:public, max-age=3600" cp -r -Z "C:/Folder/statja-data/world/out/wo2" gs://statapi1/
   gsutil -m -q -h "Cache-Control:public, max-age=3600" cp -r -Z "C:/Folder/statja-data/world/out/rn3" "C:/Folder/statja-data/world/out/rn3_100" "C:/Folder/statja-data/world/out/rn4" "C:/Folder/statja-data/world/out/rn5" "C:/Folder/statja-data/world/out/rn5_100" gs://statapi1/
   ```

4. `out/components/` の 3 ファイルをリポジトリの `components/wor/` に上書きしてコミットする（一覧ページの年の範囲が変わる）。
5. サイトを再デプロイする（ページは作り直されるまで古いデータのまま）。

## 別のパソコンで始めるとき

```bash
python data-pipeline/world/fetch_live.py   # 公開中の控えを取る（10 分ほど）
python data-pipeline/world/update.py       # 取得から比較まで
```

登録やキーは要らない。

## まだ無いもの

- 人口ピラミッド（`/pyramid`、バケットの `yr5out/`）を作るスクリプトは無い。元データ（国連の将来推計人口、国内は社人研の推計）からの作り方が未確認。
- 英語版サイト用の出力のうち、`rn4/` 以外（地図の色分けなど）は world.R でも別のスクリプトが作っていて、ここでは扱っていない。

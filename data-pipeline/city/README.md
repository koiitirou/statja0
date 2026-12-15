# 市区町村ランキング（e-Stat 社会・人口統計体系）

サイトの `/city`（分野の一覧）、`/city/<分野>`、`/city/category/<項目コード>`（表・地図）、
`/city/cinfo/<市区町村コード>`（市区町村ごとの一覧）のデータを作る。

## ふだんの更新

```bash
python data-pipeline/city/update.py
```

取得 → JSON 作成までを行い、最後に「最新年が新しくなった項目の数」を表示する。0 でなければ下の「公開」を行う。
最初は取得に 1 時間半ほど（約 1,700 万件）、作成に 20 分ほど。2回目からは、e-Stat 側の更新日が変わった表だけ取得する。

## 元データ

- e-Stat「社会・人口統計体系」（政府統計コード 00200502）の **市区町村データ** のうち「廃置分合処理済」の表だけ。
  「基礎データ（廃置分合処理済）」A〜K の 11 表（表ID `0000020201`〜`0000020211`）と、
  「社会生活統計指標（廃置分合処理済）」A〜K の 11 表（`0000020301`〜`0000020311`）。
  「基礎データ（オリジナル）」（合併前の区域のままの表）は使わない。
- 取得のしかた・アプリケーションID は都道府県と同じ（`../prefecture/README.md`）。**ID はリポジトリにもログにも書かない。**
- 項目コード（`A1101` など）が URL とファイル名になる。市区町村コードは5桁（`01100` 札幌市）。政令市は市と区の両方が入る。

## 計算（cit.R と同じ）

- 対象は、地域の数が 10 以上の項目。
- **年は間引く**: 年が 10 以上ある項目は、最後の3年と、それより前は5年おき（1番目・6番目・11番目…）。9 以下ならそのまま。
- 表の `v` は `[値, 棒の長さ]`。棒の長さ = (値 − 全年の最小) ÷ (全年の最大 − 全年の最小) × 100（小数2桁）。
  `d` は1つ前に選んだ年からの増減率（%）。
- **値の無い市区町村は、その年の順位表に入れない**（cit.R は最後の順位として残していた。区の再編で過去の値が無い新しい区
  （浜松市の中央区・浜名区など）が「最下位」と出てしまうため、変えた）。市区町村ごとの一覧（`citinf2/`）でも、値の無い項目の行は出さない。
- 都道府県との違い: 全国の行が無い。「割合」にはせず、いつも「平均との差」（`sum` は空）。平均・中央値・順位は数値。
  前年比が 0 で割って `Inf`・`NaN` になるときは空にする（`-Inf` は残る）。線グラフ用のデータは無い。
- R の癖をそのまま写している所: その年に欠損が1つでもあると、その年の値は全部文字になる。値の無い所は最後の順位。数値は小数4桁まで。
- 色（`shi.*.col`、`ref.*.color`）は R では乱数で作っていた。公開中の色を `seed/palette.json` に写してある
  （並び順に 1,917 色。市区町村がこれより増えたら先頭の色に戻る）。短い項目名は `../prefecture/seed/titles.tsv` を使う。
- 年が1つしか無い項目の `def.tml` は、公開中は文字（`"2020"`）だが、配列（`["2020"]`）で出す。
  市区町村のページ（`app/city/category/[city]/CityCategoryClient.js`）はどちらでも読める。

## 項目の一覧

市区町村には台帳（link.csv）が無い。`citjson2/` にある項目がすべて載る（`cit_path.json`）。
「主要」に入れる項目は `build.py` の `SUM_DATA`（cit.R の `sum_data1`）。
e-Stat から消えた項目は、公開中の控え（`live/`）のファイルをそのまま引き継ぐ（項目は減らさない）。

## スクリプト

| ファイル | すること |
|---|---|
| `update.py` | `download.py` → `build.py` を実行し、最新年が新しくなった項目数・新しい項目を表示する |
| `download.py` | 表の一覧を取り直し、更新日が変わった表だけ取得（`raw/<表ID>.csv.gz`）。`python download.py 0000020201` で表を指定 |
| `build.py` | JSON を作る（`out/`）。`--asof-live` は照合用 |
| `compare.py` | `out/` と `live/`（公開中のコピー）を比べ、違いを種類ごとに数える。`--fetch` で公開中データを `live/` に取得 |
| `cit.R` | 参考。以前 Mac で使っていた R スクリプト（そのままでは動かない） |
| `seed/palette.json` | 色（公開中のデータから写したもの） |

`download.py`・`build.py`・`compare.py`・`update.py` は `../prefecture/` の同じ名前のファイルの関数を使う。
必要なもの: Python 3.11（標準ライブラリだけ）、公開・取得には `gsutil`。

## 照合のしかた

```bash
python data-pipeline/city/build.py --asof-live     # 公開中と同じ年までで止めて out_check/ に作る
python data-pipeline/city/compare.py out_check     # 計算が合っているか（「計算違い」が 0 であること）
python data-pipeline/city/compare.py               # out/ と公開中の違い
```

違いは項目ごとに「同じ／年が増えた／値が改定された／名前・単位が e-Stat 側で変わった／計算違い」に分けて数える。

**市区町村は、e-Stat 側が過去の年もふくめて「今の市区町村の区切り」に組み替えるので、区切りが変わると全項目が「値が改定された」になる。**
公開中の控え（2024年ごろ作成、1,917 市区町村）のあと、浜松市の区が 7 区（コード 22131〜22137）から 3 区（22138〜22140）に
再編され、今のデータは 1,913 市区町村。順位がずれるので、ファイル単位では1つも同じにならない。
そこで、次の2つで確かめる。

```bash
python data-pipeline/city/build.py --from-live      # 公開中の控えの「元の値」から同じ計算で作り直す
python data-pipeline/city/compare.py out_check      # → 公開中と同じになるか（計算の確認）
python data-pipeline/city/build.py --asof-live
python data-pipeline/city/compare.py out_check --values   # → e-Stat の今の値で、年の選び方と値が合うか
```

2026年12月の結果:

- 計算の確認（`--from-live`）: `citjson2` 875 項目・`citcur` 12・`citinf2` 1,917 が **すべて公開中と同じ**。
  `cit_path.json` もリポジトリのものと同じ。計算違いは 0。
  `citinfo` だけは合わない（公開中の `citinfo` は古い回に作ったままで、今の `citjson2` と中身が合っていない。ページは読んでいない）。
- 実データの確認（`--asof-live` と `--values`）: 875 項目すべてで年の並びが公開中と同じ。
  同じ年・同じ市区町村の値 約 842 万個のうち 99.99% が同じ（違う 1,261 個は e-Stat 側の改定）。
- 最新まで作った場合: 最新年が新しくなる項目が 308、公開中に無い新しい項目が 26（合計 901 項目）。
  浜松市の旧 7 区のページ（`/city/cinfo/22131` など）は一覧から無くなり、新 3 区が加わる。

## 別のPCで始めるとき

データはリポジトリに入れていないが、スクリプトと色・項目名の控え（`seed/`）はすべてリポジトリにあるので、
次の3つをそろえれば同じものを作り直せる。追加で入れるライブラリは無い（Python 3 だけで動く）。

1. リポジトリを取得する（`git clone` して `redesign-dashboard` か `main` を使う）。
2. e-Stat のアプリケーションID を用意する。e-Stat にログインし「マイページ → API機能（アプリケーションID発行）」で確認できる。
   環境変数 `ESTAT_APP_ID` に入れるか、`<データ置き場>/estat_appid.txt` に1行で書く。
   **ID はリポジトリに入れない**（リポジトリは公開）。
3. データ置き場を決める。`C:/Folder/statja-data` 以外にするなら、環境変数 `STATJA_DATA_DIR` にその場所を入れる。

そのあと:

```bash
python data-pipeline/city/compare.py --fetch   # 公開中の JSON の控え（live/）を取り直す
python data-pipeline/city/update.py            # 取得 → 作成 → 集計
```

`raw/`・`out/`・`live/` は上の2つで作り直せるので、PC を移すときに持っていかなくてよい。

## 置き場所（このPC。リポジトリには入れない）

`C:/Folder/statja-data/city/`（環境変数 `STATJA_DATA_DIR` で変えられる）

| フォルダ | 中身 |
|---|---|
| `raw/` | e-Stat から取得した表（`<表ID>.csv.gz`、`<表ID>_meta.csv`、`statslist.csv`、`index.json`） |
| `out/` | 作った JSON |
| `out_check/` | 照合用。消してよい |
| `live/` | 公開中の JSON の控え（確認と、戻すときに使う） |
| `ref/` | R スクリプトの元の控え |

## 作るもの

| 出力 | 中身 | 置き先 |
|---|---|---|
| `citjson2/<項目コード>_int.json` | 選んだ年の全部（表・値） | `gs://statapi1/citjson2/` |
| `citjson2/<項目コード>_ssg.json` | 最新年だけ | `gs://statapi1/citjson2/` |
| `citcur/<分野>.json` | 分野ごとの一覧（上位3・最下位）。`category.json` は「主要」 | `gs://statapi1/citcur/` |
| `citinf2/<市区町村コード>.json` | 市区町村ごとの一覧（今のページが読む） | `gs://statapi1/citinf2/` |
| `citinfo/<市区町村コード>.json` | 同じ内容の古い形（cit.R ではコメントになっている。今のページは読まない） | `gs://statapi1/citinfo/` |
| `cit_path.json` | ページの一覧 | リポジトリ `components/cit_path/` |

## 公開用の軽い形（pack.py）

`build.py` の出力（`out/`）は cit.R と同じ形のままにしてあり、照合（`compare.py`）もこの形で行う。
公開するときだけ `pack.py` で軽い形（`pub/`）に詰め直す。値は1つも変えない。

| ファイル | 変えること |
|---|---|
| `citjson2/<項目コード>_int.json` | 市区町村名を年ごとに繰り返さず、市区町村ごとの列に並べ替える（`fmt: 2`）。`shi` を外す |
| `citjson2/<項目コード>_ssg.json` | `shi`（全市区町村の名簿。どのページも使っていない）を外す |
| `citcur/<分野>.json` | `ref`（同じ名簿。どのページも使っていない）を外す |

- `pack.py` は、詰めた `_int.json` を元の形に戻して `out/` と同じになることを全ファイルで確かめる。合わなければ止まる。
- ページ側は `components/data/function/city_retable.js` の `unpack` で元の形に戻して使う。古い形のファイルもそのまま読める。
- 項目別ページ（`/city/category/…`）は、作るときに `_ssg.json` を読み、上位100件だけをページに入れる。
  残りの順位と過去の年は、開いた人のブラウザが `_int.json` を直接読み込む。
- 大きさの目安（総人口）: `_int.json` は圧縮後 386 KB → 168 KB。

## 公開

1. 確かめる（上の「照合のしかた」）。数件を開いて年と値も見る。
2. アップロードする（公開中の `gs://statapi1/` を上書きする）。

   `citjson2` と `citcur` は、公開用に詰め直した `pub/`（下の「公開用の軽い形」）から、`citinf2` は `out/` から上げる。
   `citinfo` はどのページも読まないので上げない。

   ```bash
   python data-pipeline/city/pack.py
   for d in citjson2 citcur; do gsutil -m -q -h "Cache-Control:public, max-age=3600" cp -Z "C:/Folder/statja-data/city/pub/$d/*.json" gs://statapi1/$d/; done
   gsutil -m -q -h "Cache-Control:public, max-age=3600" cp -Z "C:/Folder/statja-data/city/out/citinf2/*.json" gs://statapi1/citinf2/
   ```

3. 一覧をリポジトリに入れ、コミットして `main` に反映する。

   ```bash
   cp C:/Folder/statja-data/city/out/cit_path.json components/cit_path/
   ```

4. 反映後、`python data-pipeline/city/compare.py --fetch` で控え（`live/`）を新しくする。

戻すときは、`live/` の JSON を同じ場所へアップロードし、`components/cit_path/cit_path.json` を git で戻す。

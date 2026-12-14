# 医科診療行為（NDBオープンデータ）

サイトの `/medical`（一覧・ツリーマップ）、`/medical/<診療行為コード>`、`/medical/category/<区分>`、`/medical/sub/<分類コード>` のデータを作る。

## ふだんの更新

```bash
python data-pipeline/medical/update.py
```

取得 → 読み取り → JSON 作成までを行い、最後に「公開中の最新年度」と「作ったデータの最新年度」を表示する。
新しくなっていたら下の「公開」を行う。年に1回、NDBオープンデータの新しい回（年度まとめ）が出たときに実行する。
全年度を最初から作ると 15 分ほど。2回目からは新しい年度だけ取得・読み取りをする。

## 元データ

- 厚生労働省「NDBオープンデータ」 https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/0000177182.html
- 各回の「医科診療行為（算定回数）」の、区分ごとの **性年齢別・都道府県別・診療月別・二次医療圏別** と、
  「医科診療行為（患者数）」の性年齢別・都道府県別（最新年度だけ使う）。
- 使うのは **公費レセプトを含まないデータ**。第9回までは1種類だけ。第10回からは、ページの個別リンクが
  「公費レセプトを含むデータ」になり、含まないデータは zip にまとめてある（`download.py` が zip のほうを取る）。
- 第N回 = 2013+N 年度の診療分（第2回=2015年度 … 第11回=2024年度）。診療月別は第6回（2019年度）から。
- 第12回（2025年度）は、2026年12月時点では月ごとの公開（4〜6月分）だけで、年度まとめが無い。
  `download.py` は「月ごとの公開だけ」と表示して飛ばす。年度まとめが出たら、そのまま取得できるかを確かめる
  （飛ばす条件は `fetch` の先頭。ページの形が変わっていたら `from_zip` / `from_page` を直す）。

## 数え方

- 外来・入院（区分によっては「全体」）のシートを足す。「加算」のシートは使わない。
- `-`（少数のため非公表）は 0 として足す。総数は表の「総計」の合計なので、升目の合計とは一致しないことがある。
- 性年齢別の割合は升目の合計が分母、都道府県別の割合は総計が分母。
- 売上（概算）= 算定回数 × 点数 × 10 円。
- 一覧は算定回数の多い順。同数のときは元の表の順。

## スクリプト

| ファイル | すること |
|---|---|
| `update.py` | 下の3つを順に実行し、最新年度を表示する |
| `download.py` | 元ファイルを取得（`raw/<年度>/<区分>__<種類>.xlsx`）。取得済みは飛ばす。`python download.py 11` で回を指定 |
| `parse.py` | xlsx を読み `cache/<年度>.pkl` にまとめる。cache のある年度は飛ばす（`python parse.py 2024` で読み直し） |
| `build.py` | JSON を作る（`out/`） |
| `compare.py` | `out/` と `live/`（公開中のコピー）を比べ、違いを数える。`--fetch` で公開中データを `live/` に取得 |

必要なもの: Python 3.11、`openpyxl`、公開・取得には `gsutil`。

## 置き場所（このPC。リポジトリには入れない）

`C:/Folder/statja-data/medical/`（環境変数 `STATJA_DATA_DIR` で変えられる）

| フォルダ | 中身 |
|---|---|
| `raw/<年度>/` | 厚労省の xlsx |
| `cache/` | 読み取り結果 |
| `out/` | 作った JSON |
| `live/` | 公開中の JSON の控え（確認と、戻すときに使う） |

## 作るもの

| 出力 | 中身 | 置き先 |
|---|---|---|
| `medical/<コード>.json` | 基本情報と、最新年度の性年齢別・都道府県別 | `gs://statapi1/medical/` |
| `medical_ts/<コード>.json` | 年度ごとの性年齢別・都道府県別・点数 | `gs://statapi1/medical_ts/` |
| `medical_month/<コード>.json` | 診療月別（4月〜3月） | `gs://statapi1/medical_month/` |
| `medical_pr2/<コード>.json` | 二次医療圏別（最新年度） | `gs://statapi1/medical_pr2/` |
| `medical_pt/<コード>.json` | 患者数（最新年度。公表されている区分だけ） | `gs://statapi1/medical_pt/` |
| `medical_cat/<区分>.json` | 区分ごとの一覧 | `gs://statapi1/medical_cat/` |
| `medical_sub/<分類コード>.json` | 分類ごとの一覧 | `gs://statapi1/medical_sub/` |
| `medical_tree/root.json` `cXX.json` `pt.json` | ツリーマップ用 | `gs://statapi1/medical_tree/` |
| `medical_path.json` | ページの一覧 | リポジトリ `components/path_ndb/` |

区分の番号（`c00`〜`c20`）は URL になっているので、`build.py` の `CATS` の並びは変えない。新しい区分は末尾に足す。
診療行為のコード（9桁）と分類コード（`A000` など）は厚労省のコードそのままなので、年度で変わらない。

## 公開

1. 確かめる。

   ```bash
   python data-pipeline/medical/compare.py
   ```

2. アップロードする（公開中の `gs://statapi1/` を上書きする）。

   ```bash
   for d in medical medical_ts medical_month medical_pr2 medical_pt medical_cat medical_sub medical_tree; do gsutil -m -q -h "Cache-Control:public, max-age=3600" cp -Z "C:/Folder/statja-data/medical/out/$d/*.json" gs://statapi1/$d/; done
   ```

3. 一覧をリポジトリに入れ、コミットして `main` に反映する。

   ```bash
   cp C:/Folder/statja-data/medical/out/medical_path.json components/path_ndb/
   ```

4. 反映後、`python data-pipeline/medical/compare.py --fetch` で控え（`live/`）を新しくする。

戻すときは、`live/` の JSON を同じ場所へアップロードし、`components/path_ndb/medical_path.json` を git で戻す。

## 区分・分類ページの軽い版（`_ssg.json`）

`medical_cat/`・`medical_sub/` には、全年度の版（`<コード>.json`）のほかに、各行の年ごとの値を最後の2年分だけにした
`<コード>_ssg.json` も作る。ページ作成時（サーバー側）は `_ssg.json` だけを読み、全年度の版はページを開いた人のブラウザが読む。
`build.py` が両方作り、同じフォルダごとアップロードするので、追加の手順は無い。

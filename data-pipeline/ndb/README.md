# 処方薬ランキング（NDBオープンデータ）

## 元データ

- 公表ページ: https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/0000177182.html （回ごとのページへのリンクがある）
- 使うもの: 各回の「処方薬」のうち、内服・外用・注射 ×（外来院外・外来院内・入院）×（性年齢別・都道府県別）の薬効分類別数量。1年度あたり 18 表。
- 回と年度: スクリプトは 2015〜2023 年度（`tml <- 2023:2015`）を扱う。

## 更新状況（2026-12-12 確認）

| | 内容 |
|---|---|
| サイトのデータ | 2015〜2023 年度（`def.tmx = 2023`）。バケットへの最終アップロードは 2025-11-27 |
| 公表済みの最新 | 第11回の年次データ（処方薬を含む。2026-09-02 に参考情報の更新あり）。第12回は 2025年4〜6月の月次データ |
| 判定 | サイトは年次データが1回ぶん古い。第11回の取り込みが必要 |

第11回の対象年度は、順番からは 2024 年度のはずだが、公表ページの本文では確かめていない。取り込む前に「第11回NDBオープンデータについて」の PDF で確かめること。

## 必要なもの

- R と次のパッケージ: openxlsx, jsonlite, randomcoloR, tidyverse, rvest, stringi, httr, digest
- 環境変数
  - `STAT_NDB_DIR` … 作業フォルダ（既定 `~/Dropbox/stat/ndb/`）
  - `STAT_BASE_DIR` … `prefecture_function.R` のあるフォルダ（既定 `~/Dropbox/stat/`）
- 作業フォルダの中身

  | 場所 | 中身 |
  |---|---|
  | `dat/shohou/<年度>/` | 公表ページから落とした処方薬の xlsx（ファイル名順に 1〜6 が内服、7〜8 が外用、9〜10 が注射） |
  | `dat/shohou2/<年度>/` | 上を 18 表に分け直したもの（スクリプトが作る） |
  | `dat/reference/` | 薬価基準収載品目の一覧 xlsx（「薬価基準収載医薬品コード」「成分名」の列を使う。一般名の名寄せ用） |
  | `kegg_drug/` | KEGG DRUG の各薬のページ（効能・疾患の分類用。スクリプトが取得する） |
  | `dat/gls1.r` `dat/gts1.r` `dat/kegg_df.r` | 中間ファイル（スクリプトが作る） |
  | `exp/shohou/` `exp/prescription/` `exp/path_ndb/` | 出力 JSON |

## 新しい年度を足す手順

1. 公表ページで新しい回の「処方薬」（公費レセプトを含むか含まないかは、これまでの年度と同じほうを選ぶ）を落とし、`dat/shohou/<年度>/` に展開する。
2. `dat/reference/` に、その年度に対応する薬価基準の一覧を足す。
3. `prescription.R` の `tml <- 2023:2015` の先頭に新しい年度を足す。
4. 次の切り替えを `TRUE` にして、上から順に実行する。

   | 切り替え | すること | 新年度を足すとき |
   |---|---|---|
   | `Split_files` | xlsx を 18 表に分け直す | TRUE |
   | `get_new_drg_file` | 全年度を読み、最新年度の薬の並びに揃える（`gls1.r`） | TRUE |
   | `DOWNLOAD_KEGG` | KEGG DRUG のページを取得する（319 ページ。件数は変わる） | 新薬を反映するなら TRUE |
   | `kegg_df_make` | KEGG のページから一般名・効能・疾患を抜く（`kegg_df.r`） | KEGG を取り直したら TRUE |
   | `make_gts1` | 一般名への名寄せ、売上・後発率の計算、3区分の合算（`gts1.r`） | TRUE |

5. 残りの部分が JSON を書き出す。
   - `exp/shohou/sum_<分類ID>_<ind|gen>_ssg.json`（最新年度）と `_int.json`（全年度）… 薬効・効能・疾患ごとのランキング
   - `exp/prescription/sum_<薬ID>.json` … 薬ごとの性年齢・都道府県・売上
   - `exp/path_ndb/sum_prescription_path.json` … ページ一覧
6. 出力を数件開いて、`def.tmx` が新しい年度になっていること、件数が前回と大きく違わないことを確かめる。
7. バケットへ上げる。

   ```bash
   gsutil -m rsync -r exp/shohou gs://statapi1/shohou
   gsutil -m rsync -r exp/prescription gs://statapi1/prescription
   gsutil -m rsync -r exp/path_ndb gs://statapi1/path/path_ndb
   ```

8. `exp/path_ndb/sum_prescription_path.json` を、このリポジトリの `components/path_ndb/sum_prescription_path.json` に上書きしてコミットする。ページ一覧と検索用の索引（`scripts/build-search-index.mjs`）がこのファイルを読むため、薬の増減はデプロイして初めて反映される。

## 注意

- KEGG の取得は相手のサーバーに負荷をかける。間隔を空け、403 が返ったら止める。
- 年度をまたいで薬価が欠ける薬は、売上が 0 として合算される。
- スクリプト中の出力先・ファイル名とバケット上の置き場所の対応（手順7）は、バケットの中身から推定したもの。初回は `-n`（試行）を付けて差分を確かめること。

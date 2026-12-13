# 処方薬ランキング（NDBオープンデータ）

厚生労働省の NDBオープンデータ「処方薬」から、`/ndb` 以下のページが読む JSON を作る。
元ファイルと途中のデータはこのパソコンの `C:/Folder/statja-data/ndb/` に置き、スクリプトだけをこのリポジトリに置く。

## いつもの更新

```bash
python data-pipeline/ndb/update.py
```

新しい年次の回が公表されていれば取得して作り直し、今のサイトとの違い（最新年度、ページの増減）を表示する。
アップロードはしないので、結果を見てから下の「公開」を行う。必要なものは Python 3.11 と `openpyxl` `numpy`。

## 元データ

- 公表ページ: https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/0000177182.html
- 使うもの: 各回の「処方薬」のうち、内服・外用・注射 ×（外来院外・外来院内・入院）×（性年齢別・都道府県別）の薬効分類別数量。公費レセプトを含むデータ。1年度あたり 18 表。
- 回と年度: 第2回 = 2015年度 … 第11回 = 2024年度。第12回は月次（2025年4〜6月）なので使わない。
- 成分名: 厚生労働省「薬価基準収載品目リスト」（`https://www.mhlw.go.jp/topics/<年度>/04/tp<年度>0401-01.html`）

## スクリプト

| ファイル | すること |
|---|---|
| `download.py` | 公表ページを読み、まだ無い回の元ファイルを `raw/<年度>/` に取得する |
| `parse.py` | xlsx を読み、年度ごとの表にして `cache/<年度>.pkl` に保存する |
| `names.py` | 薬価基準の一覧から、新しい薬の成分名を `seed/` に足す |
| `build.py` | JSON を作る（`out/`）。`--until 2023` で年度を区切れる |
| `kegg.py` | 新しい一般名の効能・疾患を KEGG DRUG から `seed/kegg.json` に足す（間を空けて問い合わせる） |
| `compare.py` | `out/` と、今サイトに出ているデータの写し（`live/`）を比べる |
| `seed.py` | 今サイトに出ているデータから名寄せ用の対応表を取り出す（最初の1回だけ。実行済み） |
| `update.py` | 上をまとめて実行する |
| `prescription.R` | もとの R スクリプト（Mac 用）。`build.py` はこれと同じ結果になるように書いた。参考として残す |

## フォルダ（`C:/Folder/statja-data/ndb/`。環境変数 `STATJA_DATA_DIR` で変えられる）

| 場所 | 中身 |
|---|---|
| `raw/<年度>/` | 元の xlsx（10 ファイル） |
| `raw_master/` | 薬価基準の一覧 |
| `cache/` | 読み込み済みの表 |
| `seed/` | 対応表（成分名、一般名ID、効能・疾患、棒の色、都道府県の定義） |
| `out/` | 作った JSON |
| `live/` | 2026-12-12 時点でサイトに出ていた JSON の写し（比較用・戻す用） |

## 作り方の要点（R スクリプトから引き継いだ決まり）

- 載せる薬と、その名前・薬効分類・単位は **最新年度の表** に合わせる。最新年度の表に無い薬は、過去の年度ぶんも載らない。
- 一般名のページは、薬価基準コードの先頭7桁から成分名を引き、成分名ごとの一般名ID でまとめる。
- 効能・疾患（KEGG DRUG 由来）は一般名ごとに付く。KEGG に一致する一般名が無いものは、効能・疾患の分類ページに入らない。
- 売上は 処方数 × 薬価。後発率は 後発品の処方数 ÷ 全体。

## 検証（2026-12-12）

2023年度までで作ったもの（`build.py --until 2023`）を、サイトに出ているデータと比べた。

- 薬 18,902 件、分類 2,953 件、ページ一覧は一致
- 分類のランキング 11,812 ファイルのうち 351、薬のページ 18,902 ファイルのうち 1,286 に違い。中身は、端数がちょうど .5 付近の数が ±1 ずれるもの（足し算の順序による誤差）と、それに伴う前年比の 0.01 のずれ

## 公開

1. 結果を数件開いて確かめる（`out/shohou/sum_112_nai_gen_ssg.json` の `def.tmx` が新しい年度か、など）。
2. バケットへ上げる。

   ```bash
   gsutil -m -h "Cache-Control:public, max-age=3600" cp -Z "C:/Folder/statja-data/ndb/out/shohou/*" gs://statapi1/shohou/
   gsutil -m -h "Cache-Control:public, max-age=3600" cp -Z "C:/Folder/statja-data/ndb/out/prescription/*" gs://statapi1/prescription/
   gsutil -h "Cache-Control:public, max-age=3600" cp -Z C:/Folder/statja-data/ndb/out/path_ndb/sum_prescription_path.json gs://statapi1/path/path_ndb/
   ```

3. `out/path_ndb/sum_prescription_path.json` を、リポジトリの `components/path_ndb/sum_prescription_path.json` に上書きしてコミットし、デプロイする（ページ一覧と検索用の索引がこのファイルを読む）。
4. サイトで新しい年度が出ていることを確かめる。

戻すときは `live/` の中身を同じコマンドで上げ直す。

## まだ無いもの

- 医科診療行為・特定健診のスクリプト。

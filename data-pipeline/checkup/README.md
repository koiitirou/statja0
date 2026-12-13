# 特定健診（NDBオープンデータ）

サイトの `/ndb/checkup`（特定健診データ）と `/ndb/checkup/<項目>` のデータを作る。

## ふだんの更新

```bash
python data-pipeline/checkup/update.py
```

取得 → 読み取り → JSON 作成までを行い、最後に「サイトの最新年度」と「作ったデータの最新年度」を表示する。
違っていたら下の「公開」を行う。年に1回、NDBオープンデータの新しい回が出たとき（処方薬と同じページ）に実行する。

## 元データ

- 厚生労働省「NDBオープンデータ」 https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/0000177182.html
- 各回の「特定健診（検査）」にある **都道府県別性年齢階級別分布** の xlsx。
  検査項目ごとの人数の分布と、「各項目の平均値」。
- 第N回 = 2012+N 年度の健診（第1回=2013年度 … 第11回=2023年度）。月次公開の回（第12回）は対象外。

## スクリプト

| ファイル | すること |
|---|---|
| `update.py` | 下の3つを順に実行し、最新年度を表示する |
| `download.py` | 元ファイルを取得（`raw/<年度>/`）。取得済みの年度は飛ばす |
| `parse.py` | xlsx を読み `cache.pkl` にまとめる |
| `build.py` | JSON を作る（`out/`）。`--until 2020` で年度を区切れる |
| `compare.py` | `out/` と `live/`（公開中のコピー）を比べ、違いを数える |

## 置き場所（このPC。リポジトリには入れない）

`C:/Folder/statja-data/checkup/`（環境変数 `STATJA_DATA_DIR` で変えられる）

| フォルダ | 中身 |
|---|---|
| `raw/<年度>/` | 厚労省の xlsx |
| `cache.pkl` | 読み取り結果 |
| `out/ph2/` `out/kub/` `out/summary_mean.json` | 作った JSON |
| `live/` | 更新前に公開していた JSON の控え（戻すときに使う） |

## 作るもの

| 出力 | 中身 | 置き先 |
|---|---|---|
| `ph2/<項目>_mean.json` | 都道府県×性×年齢階級の平均値（年度ごと） | `gs://statapi1/ph2/` |
| `kub/<項目>_kubun.json` | 検査値の区分ごとの割合（％） | `gs://statapi1/kub/` |
| `summary_mean.json` | 全国の平均値（一覧ページ用） | リポジトリ `components/mdc/exp/` |

項目は16（bmi 腹囲crc 空腹時血糖fbs HbA1c h1c 収縮期sbp 拡張期dbp 中性脂肪trg HDL LDL AST ALT γ-GTP gtp
ヘモグロビンhgb 随時血糖zbs クレアチニンcre eGFR gfr）。項目の一覧は `components/mdc/exp/checkup_path.json`。

## 決まりごと（公開中のデータに合わせたもの）

- 平均値は「各項目の平均値」の表をそのまま丸める（HbA1c とクレアチニンは小数2桁、ほかは1桁）。全国は表の「全国」の行。
- 割合は区分ごとの人数 ÷ 合計。最後の区分は「100 − ほかの区分の合計」。全国は都道府県（判別不可を含む）の人数の合計から出す。
- 秘匿（`-`）は 0 人として数える。全区分が秘匿のときは 0.0 … 100.0 になる。
- 2013年度（第1回）は集計が2種類ある。平均値は「年度末年齢」、割合は「受診時年齢」（再掲の行は除く）を使う。
- 第6回からある「詳細情報レコード含む」の集計（`詳細_` 付きのファイル）は使わない。
- ヘモグロビンは男女で区分が違う。凡例は男性の区分名を使う。
- HbA1c の平均値は 2015年度から。随時血糖・クレアチニン・eGFR は 2018年度から。
- 区分の色は Set3 の順。HDL だけ凡例の並びが逆で色が決め打ち。

## 検証

`python build.py --until 2020 --out <別の場所>` で作ったものを、公開中だった 2013〜2020年度のデータと比べた結果、
32ファイルすべて一致（違いは eGFR の3か所で、公開中が `-0.0`、こちらが `0.0`）。`summary_mean.json` も一致。

## 公開

```bash
gsutil -m -h "Cache-Control:public, max-age=3600" cp -Z "C:/Folder/statja-data/checkup/out/ph2/*" gs://statapi1/ph2/
gsutil -m -h "Cache-Control:public, max-age=3600" cp -Z "C:/Folder/statja-data/checkup/out/kub/*" gs://statapi1/kub/
```

続けて `out/summary_mean.json` をリポジトリの `components/mdc/exp/summary_mean.json` に上書きしてコミットし、デプロイする
（ページは作った時点の内容を持ち続けるので、デプロイするまで表示は変わらない）。
戻すときは `live/` の中身を同じ場所へ上げ直す。

アップロードのあと、個別ページ用の最新年度ファイルも作り直す（`node scripts/build-checkup-ssg.mjs`。手順は `data-pipeline/README.md`）。

# データ収集・更新の手順

statja.com の各ランキングは、公的統計を手元で加工した JSON を Google Cloud Storage（バケット `statapi1`）に置き、サイトがそれを読む作りです。
このフォルダには、ランキングごとの「元データ・加工スクリプト・出力先・更新手順」を置きます。

## 一覧

| ランキング | 元データ | 公表の頻度 | スクリプト | 出力先（`gs://statapi1/`） | 手順書 |
|---|---|---|---|---|---|
| 処方薬（`/ndb`） | 厚生労働省 NDBオープンデータ「処方薬」 | 年1回 | [ndb/update.py](ndb/update.py) | `shohou/` `prescription/` `path/path_ndb/` | [ndb/README.md](ndb/README.md) |
| 医科診療行為（`/medical`） | NDBオープンデータ「医科診療行為」 | 年1回（第12回から月次も公表） | [medical/update.py](medical/update.py) | `medical/` `medical_ts/` `medical_month/` `medical_pr2/` `medical_pt/` `medical_cat/` `medical_sub/` `medical_tree/`（一覧はリポジトリ `components/path_ndb/medical_path.json`） | [medical/README.md](medical/README.md) |
| 特定健診（`/ndb/checkup`） | NDBオープンデータ「特定健診（検査）」 | 年1回 | [checkup/update.py](checkup/update.py) | `ph2/` `kub/`（全国平均はリポジトリ `components/mdc/exp/summary_mean.json`） | [checkup/README.md](checkup/README.md) |
| 病院・DPC（`/dpc` `/hospital` `/bed` `/patient` `/zaiin`） | 厚生労働省 DPC導入の影響評価に係る調査「退院患者調査」 | 年1回（例年3月下旬） | [dpc/update.py](dpc/update.py) | `retable/` `hospital3/` `rank/`（一覧はリポジトリ `public/comp/data/link/`） | [dpc/README.md](dpc/README.md) |
| 都道府県（`/prefecture`） | e-Stat 社会・人口統計体系（都道府県データ） | 年に数回（項目による） | [prefecture/update.py](prefecture/update.py) | `pr2json2/` `pr2info/` `pr2cur/`（一覧はリポジトリ `components/pr2_path/`） | [prefecture/README.md](prefecture/README.md) |
| 野菜・果物（`/prefecture/vegetable` `/prefecture/fruit`） | e-Stat 作物統計調査（作況調査の果樹・野菜、確報） | 年1回 | [vegetable/update.py](vegetable/update.py) | `yasaijson/` `pr2cur/fruit.json` `pr2cur/vegetable.json` `pr2info/*_fruit.json` `pr2info/*_vegetable.json`（一覧はリポジトリ `components/pr2_path/yasai_path.json`） | [vegetable/README.md](vegetable/README.md) |
| 市区町村（`/city`） | e-Stat 社会・人口統計体系（市区町村データ・廃置分合処理済） | 年に数回（項目による） | [city/update.py](city/update.py) | `citjson2/` `citcur/` `citinf2/` `citinfo/`（一覧はリポジトリ `components/cit_path/cit_path.json`） | [city/README.md](city/README.md) |
| 世界（`/world` `/country`） | 世界銀行 API（4,700 指標） | 年に数回（改定あり） | [world/update.py](world/update.py) | `wo2/` `rn3/` `rn3_100/` `rn4/`（一覧はリポジトリ `components/wor/`） | [world/README.md](world/README.md) |
| 家計の支出（`/kakei`） | 総務省 家計調査（e-Stat、2人以上の世帯・品目分類） | 年1回（2月ごろ） | [kakei/fetch.py](kakei/fetch.py) → [kakei/build.py](kakei/build.py) | `kakei/`（一覧はリポジトリ `components/kakei/kakei_path.json`） | [kakei/README.md](kakei/README.md) |
| 介護（`/kaigo`） | 厚生労働省 介護DBオープンデータ | 不定期（これまで4回） | [kaigo/fetch.py](kaigo/fetch.py) → [kaigo/build.py](kaigo/build.py) | `kaigo/`（一覧はリポジトリ `components/kaigo/kaigo_path.json`） | [kaigo/README.md](kaigo/README.md) |
| 薬の供給状況（`/supply`） | 厚生労働省 医療用医薬品供給状況 | ほぼ営業日ごと（古いファイルは消される） | [supply/download.py](supply/download.py) → [supply/build.py](supply/build.py) | `supply/` | [supply/README.md](supply/README.md) |
| 人口ピラミッド（`/pyramid`） | 未確認 | 未確認 | 未登録 | 未確認 | 未作成 |

「未登録」の行は、スクリプトを受け取りしだい、処方薬と同じ形（スクリプト本体と手順書）で追加します。

## 更新状況の確かめ方

1. サイトが今どの年度まで持っているかは、出力 JSON の `def.tmx`（最新年度）と、バケット上の更新日時で分かります。

   ```bash
   curl -s https://storage.googleapis.com/statapi1/shohou/sum_112_nai_gen_ssg.json | python -c "import sys,json; d=json.load(sys.stdin)['def']; print(d['tmn'], d['tmx'])"
   gsutil ls -l gs://statapi1/shohou/sum_112_nai_gen_ssg.json
   ```

2. 元データの最新回は、各手順書に書いた公表ページで確かめます。
3. 元データのほうが新しければ、手順書に沿って更新します。

## 決まりごと

- スクリプトに個人のフォルダ名や認証情報を書かない。場所は環境変数で渡す（このリポジトリは公開です）。
- 元データ（xlsx・zip）と途中のデータはリポジトリに入れない。このパソコンの `C:/Folder/statja-data/` に置く。
- バケットへのアップロードは、出力を数件開いて年度と件数を確かめてから行う。

## ページの説明文

DPC・都道府県ランキング・市区町村ランキング・野菜の個別ページの説明文（要点・推移など）は、前もって作って `gs://statapi1/insight/` に置く。
ページは作られるときにその JSON を1つ読むだけで、全年度のデータはサーバー側では読まない。
DPC・都道府県・野菜のデータを更新したら、作り直してアップロードする。

```bash
node scripts/build-insights.mjs
gsutil -m -q -h "Cache-Control:public, max-age=3600" cp -r -Z "C:/Folder/statja-data/insight/out/insight" gs://statapi1/
```

## 特定健診の最新年度ファイル

特定健診の個別ページは、作られるときに最新年度だけの `ph2/<項目>_ssg.json` を読む（全年度の表はブラウザが取りにいく）。
`ph2/*_mean.json` を更新したら作り直してアップロードする。

```bash
node scripts/build-checkup-ssg.mjs
gsutil -m -q -h "Cache-Control:public, max-age=3600" cp -Z C:/Folder/statja-data/checkup/out/ph2/*_ssg.json gs://statapi1/ph2/
```

## アップロードの決まり

バケットの JSON は圧縮した形で置く（`cp -Z`。転送量が8割ほど減る）。キャッシュの指定（`-h "Cache-Control:public, max-age=3600"`）も必ず付ける。
各手順書のアップロードのコマンドはこの形になっている。ファイル名と中身は変わらないので、ページ側の変更は要らない。

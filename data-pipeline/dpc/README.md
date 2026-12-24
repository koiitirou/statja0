# 病院・DPC（退院患者調査）

サイトの次のページのデータを作る。

| ページ | 読むデータ |
|---|---|
| `/dpc/<病気>`（病気ごとの病院ランキング） | `retable/<did>_ssg.json` `retable/<did>_all.json` |
| `/hospital/<病院>` | `hospital3/<fid>_ssg.json` `hospital3/<fid>_int.json` |
| `/bed/<項目>`（病床数・救急車・紹介・転帰・再入院・入院経路・退院先） | `rank/<項目>_.json` `rank/<年度>_<項目>_.json` |
| `/patient/<MDC>` `/zaiin/<MDC>`（MDC別の患者数・在院日数） | `rank/patient_m01.json` `rank/zaiin_m00.json` など |
| 一覧・検索・URL の一覧 | リポジトリ `public/comp/data/link/` の 6 ファイル（`dpc_index.json` は最新年度と年度の並び） |
| 病気名一覧（/dpc）の「推移」 | `gs://statapi1/retable/list_kll.json`（全国の件数と在院日数を年度ごとに。ブラウザで読む） |

もとは Mac の R スクリプト（[dpc2.R](dpc2.R)。参考として置いてある）で作っていた。ここの Python は、その処理をこの PC で動くように移したもの。

## ふだんの更新

```bash
python data-pipeline/dpc/update.py
```

取得 → 読み取り → JSON 作成までを行い、最後に「公開中の最新年度」と「作ったデータの最新年度」を表示する。
新しくなっていたら下の「公開」を行う。年に1回、厚生労働省が前年度分の結果を公表したとき（例年3月下旬）に実行する。
全9年度を最初から作り直すと 20 分ほど。2回目からは新しい年度だけ取得・読み取りをする。

## 元データ

- 厚生労働省 中央社会保険医療協議会の「DPC導入の影響評価に係る調査『退院患者調査』の結果報告について」
  （令和6年度分からは「DPCの評価・検証等に係る調査」）
  - 年度ごとのページの一覧: https://www.mhlw.go.jp/stf/shingi/shingi-chuo_128164.html
  - 平成29年度以前: https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/0000049343.html
- 使う表（年度ごとに 63〜74 ファイル）: 施設概要表、救急車による搬送の有無、救急医療入院、他院よりの紹介の有無、入院経路及び退院先の状況、
  退院時転帰の状況、再入院の状況、在院日数の平均の差_MDC別、MDC別医療機関別件数（割合）、診断群分類毎の集計、
  疾患別手術別集計_MDCxx、疾患別手術有無別処置1有無別集計_MDCxx、疾患別手術有無別処置2有無別集計_MDCxx
- 対象は 2016（平成28）年度から。2017年度までは .xls、2018年度からは .xlsx（そのまま読む。変換は不要）。

## スクリプト

| ファイル | すること |
|---|---|
| `update.py` | 下の `download.py` `parse.py` `icd.py` `build.py` を順に実行し、最新年度を表示する |
| `download.py` | 元ファイルを取得（`src/`）。取得済みのファイルは飛ばす。`python download.py 2025` で年度指定 |
| `parse.py` | Excel を読み `cache/<年度>.pkl` にまとめる。cache のある年度は飛ばす（`python parse.py 2024` で読み直し） |
| `build.py` | JSON を作る（`out/`）。`--compat` は R スクリプトの出力をそのまま再現（`out_compat/`） |
| `compare.py` | `out/` と `live/`（公開中のコピー）を比べ、違いを数える。`--fetch` で公開中データを `live/` に取得 |
| `icd.py` | 病名の一覧（`seed/icd.json`）を、厚労省の電子点数表と傷病名マスターから作る |
| `seed.py` | 厚労省の表に無い補助データ（下の「seed」）を、公開中のデータから作る。初回だけ |
| `dpc2.R` | もとの R スクリプト（Mac 用。参考） |

必要なもの: Python 3.11、`openpyxl`、`xlrd`（.xls 用。`pip install xlrd`）、公開・取得には `gsutil`。

## 置き場所（このPC。リポジトリには入れない）

`C:/Folder/statja-data/dpc/`（環境変数 `STATJA_DATA_DIR` で変えられる）

| フォルダ | 中身 | 大きさの目安 |
|---|---|---|
| `src/` | 厚労省の Excel。R スクリプトと同じ並び（`facility/` `category/` `data/<年度>/st0〜st2/` など） | 1.9 GB |
| `cache/` | 読み取り結果（年度ごと） | 0.5 GB |
| `seed/` | 補助データ | 1 MB |
| `out/` | 作った JSON（`retable/` `hospital3/` `rank/` `link/`） | 0.9 GB |
| `out_compat/` | R の出力を再現した JSON（確認用。消してよい） | 0.9 GB |
| `live/` | 公開中の JSON の控え（確認と、戻すときに使う） | 0.9 GB |

## 初回の準備（別の PC で始めるとき）

```bash
python data-pipeline/dpc/compare.py --fetch   # 公開中データを live/ に取得
python data-pipeline/dpc/seed.py              # 補助データを作る
python data-pipeline/dpc/update.py
```

## seed（厚労省の表に無い補助データ）

| ファイル | 中身 | R スクリプトでの元 |
|---|---|---|
| `iryoken.json` | 市町村番号 → 市区町村名・二次医療圏 | `data/iryoken.xlsx` |
| `logo.json` | 都道府県 → 県章の画像名 | `logo/` フォルダ |
| `icd.json` | DPC6桁 → 含まれる病名（検索用）。`icd.py` が作る | bone.jp の ICD 対応表 ＋ 傷病名マスター |
| `disease_name.json` | 病気の別名ページの一覧 | `export/disease_name_modified.tsv` |

- `icd.json` は、厚生労働省の「診断群分類（DPC）電子点数表」（「４）ＩＣＤ」シート）と、診療報酬情報提供サービスの
  「傷病名マスター」から作る（R では bone.jp から取っていたが、中身は電子点数表と同じ）。
  電子点数表は診療報酬改定（2年ごと）で別のページになる。新しい改定が出たら `icd.py` の `PAGES` に1行足す
  （2026年度改定までは登録済み）。集計の最新年度に合う版を自動で選ぶ。
- R は4桁のコードどうしで突き合わせていたので、5桁のコード（部位つきの M コードなど）の病名が抜けていた。
  `icd.py` は前方一致で拾うので、R の版より病名が増える。
- `iryoken.json` に無い市町村番号の病院は、市区町村名・二次医療圏が空欄（null）になる（今の公開データでも 20 病院が空欄）。

## 病院の番号（URL）について

`/hospital/<fid>` の fid は、2021年度の告示番号を元に固定している（R スクリプトの「URL 固定原則」と同じ）。
2022年度以降に現れた病院は 900001 から順に振る。施設概要表の「通番」（前年度の告示番号）で年度をたどるので、
`build.py` の `REF_YEAR = 2021` は変えない（変えると病院の URL が変わる）。

## 公開

1. 確かめる（何が変わるかを見る）。

   ```bash
   python data-pipeline/dpc/compare.py out
   ```

2. アップロードする（公開中の `gs://statapi1/` を上書きする）。

   ```bash
   gsutil -m -q -h "Cache-Control:public, max-age=3600" cp -Z "C:/Folder/statja-data/dpc/out/retable/*.json"   gs://statapi1/retable/
   gsutil -m -q -h "Cache-Control:public, max-age=3600" cp -Z "C:/Folder/statja-data/dpc/out/hospital3/*.json" gs://statapi1/hospital3/
   gsutil -m -q -h "Cache-Control:public, max-age=3600" cp -Z "C:/Folder/statja-data/dpc/out/rank/*.json"      gs://statapi1/rank/
   ```

3. 一覧をリポジトリに入れる。

   ```bash
   cp C:/Folder/statja-data/dpc/out/link/*.json public/comp/data/link/
   ```

4. 「病気 × 都道府県」ページの一覧を作り直す（アップロードしたデータを読んで `public/comp/data/link/dpc_pref_list.json` を更新する）。

   ```bash
   node scripts/build-dpc-pref-list.mjs
   ```

5. コミットして `main` に反映する（サイトのページは、デプロイし直すと新しいデータを読む）。
6. 反映後、`python data-pipeline/dpc/compare.py --fetch` で控え（`live/`）を新しくする。

戻すときは、`live/` の JSON を同じ場所へアップロードし、`public/comp/data/link/` を git で戻す。

## R スクリプトから直した点（`build.py` の既定）

2026年5月の更新（R の高速化版）の出力には、次の不具合があった。`build.py` は直した値を出す。`--compat` を付けると不具合も含めて再現する。

| 何が | 公開中のデータ | 直した版 |
|---|---|---|
| ランキング（`/bed` ほか）と病院一覧の都道府県 | 約 2,500 病院で別の県になっている（例: 久留米中央病院が徳島） | 施設概要表どおり |
| 2024年度の病床数 | 列が1つ増えた影響で1列ずれている（総病床に結核病床の数が入る など） | 見出しで対応づける |
| MDC別の患者数・在院日数（`/patient` `/zaiin`） | 中身が空 | 出力する。全疾患（`patient_m00`）も最新年度まで作る |
| 病院ページの救急車・紹介などの値 | 表の行の位置で引いている（表の並びが違う年度でずれる） | 病院の番号で対応づける |
| ランキングの二次医療圏名（`ntn`） | 空 | 入れる |

2024年度から施設概要表に増えた「地域包括医療病棟入院料病床数」は、サイトに表示する項目が無いので出力していない。

## 確認の記録（2026-12-12）

`build.py --compat`（2016〜2024年度）を公開中のデータ（2026年5月に R で作ったもの）と比べた。

| 種類 | 両方にあるファイル | 完全に同じ | 並び順だけ違う |
|---|---|---|---|
| `retable/` | 854 | 832 | 22 |
| `hospital3/` | 12,740 | 12,738 | （2 は下の1病院） |
| `rank/` | 450 | 418 | 32 |
| `link/` | 5 | 5 | - |

違いはすべて、厚生労働省が 2024年度の表を公表後に差し替えたと見られる1病院（済生会新潟県央基幹病院。告示番号 30596 → 30610）によるもので、
値そのものの違いは無い。公開中のバケットには、今は作られない古いファイル（2024年度に無い分類 33、閉院した病院 100 など）も残っている。

## 年度の途中で移転・統合した病院

厚生労働省の表は、年度の途中で移転・統合した病院を、移転の前と後の2行に分けて載せている（告示番号は同じ。新しいほうは通番が「-」）。
例: 2024年度の大阪警察病院（7か月＋5か月）、北光記念病院 → カレス記念病院。`build.py` は同じ病院（fid）の行を1つにまとめる。

- 病気ごとの件数は足す。在院日数は件数で重みをつけた平均。順位はまとめた件数で付ける。
- 病院名・病床数は新しいほうの行。病院一覧と病床ランキングにも1回だけ出す。
- 救急車・予定外入院・紹介の「月あたりの数」は、件数の合計 ÷ 提出月数の合計。入院患者数（月あたり）も同じ。
- 救急車などの割合、退院時転帰・再入院・入院経路・退院先の割合は、患者数（月あたりの患者数 × 提出月数）で重みをつけた平均。
- MDC別の患者数は足す（構成比率は患者数で重みをつけた平均）。MDC別の在院日数とその指標は、件数で重みをつけた平均。
- 提出月数は前と後の合計（例: 7 + 5 = 12）。

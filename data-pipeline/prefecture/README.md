# 都道府県ランキング（e-Stat 社会・人口統計体系）

サイトの `/prefecture`（分野の一覧）、`/prefecture/category/<項目コード>`（都道府県地図・表・推移）、
`/prefecture/info/<県>`（県ごとの一覧）のデータを作る。
野菜・果物（`/prefecture/vegetable`、作物統計）はこのスクリプトの対象外（末尾の「野菜・果物」を参照）。

## ふだんの更新

```bash
python data-pipeline/prefecture/update.py
```

取得 → JSON 作成までを行い、最後に「最新年が新しくなった項目の数」を表示する。
0 でなければ下の「公開」を行う。e-Stat の社会・人口統計体系は年に数回更新される（2026年は 2月・6月・10月に更新日があった）。
最初は取得に 10 分、作成に 5 分ほど。2回目からは、e-Stat 側の更新日が変わった表だけ取得する。

## 元データ

- e-Stat「社会・人口統計体系」（政府統計コード 00200502）の **都道府県データ**。
  「基礎データ」A〜M の 13 表（表ID `0000010101`〜`0000010113`）と、
  「社会生活統計指標」A〜M の 13 表（`0000010201`〜`0000010213`）。あわせて約 540 万件。
- e-Stat API（`getSimpleStatsList` / `getSimpleStatsData` / `getSimpleMetaInfo`）で取得する。
  アプリケーションID が必要。環境変数 `ESTAT_APP_ID`、無ければ `C:/Folder/statja-data/estat_appid.txt`（1行）から読む。
  **ID はリポジトリにもログにも書かない。**
- 項目コード（`A1101` など。指標は e-Stat では `#A01101` で、`#` を取ったもの）が URL とファイル名になる。

## 計算（pr2.R と同じ）

- 対象は、地域の数が 10 以上 50 未満の項目。年ごとに、全国を除く 47 都道府県を値の大きい順に並べる。
- 表の `v` は `[値, 棒の長さ, 県]`。棒の長さ = (値 − 全年の最小) ÷ (全年の最大 − 全年の最小) × 100（小数2桁）。
- `d` 前年比（%、小数2桁）、`f` 前年差、`n` 順位の差。「前年」は1つ前にデータのある年。
- 平均・中央値・前年差は、1000 以上なら整数、未満なら有効3桁に丸める。
- 全国の値があり、それが県の最大より大きい項目は「割合」（`ad2`、`sum` に全国の値）、そうでなければ「平均との差」。
- R の癖をそのまま写している所（ページがこの形を前提にしている）:
  その年に欠損が1つでもあると、その年の値は文字になる（`"12.3"`）。順位・平均・中央値・前年比は文字。
  線グラフの欠損は `"NA"`。値の無い県は最下位の順位になる。数値は小数4桁まで。
- 色（`lin.color`、`ref.*.color`）は R では乱数（`set.seed(2)`）で作っていた。公開中の色を `seed/palette.json` に写してある。
- 表の見出しに使う短い項目名（`def.tl3`）は `seed/titles.tsv`（公開中のデータから写した 26 件）。足すときはここに行を足す。
- 分野（A〜M と名前）はリポジトリの `components/category1.json`。

### def.tml（年の一覧）だけ公開中と変えている

年が1つしか無い項目（272 項目、うちサイトに載っているのは 30 項目）は、公開中のデータでは `def.tml` が
配列でなく文字（`"2017"`）になっている（R の `toJSON(auto_unbox=TRUE)` の癖）。
ページ（`app/prefecture/category/[id]/CategoryClient.js`、`components/data/function/pr2_line.js`）は配列として読むので、
この 30 項目のページ（例 `/prefecture/category/A191001`）は今「Application error」になる。
このスクリプトは配列（`["2017"]`）で出す。アップロードすればページ側を直さなくても表示されるはず（未確認。公開前に1項目で確かめる）。
`compare.py` はこの違いを「違い」に数えず、件数だけ別に表示する。

## 項目の一覧（link.csv）

- リポジトリの `components/pr2_path/link.csv` が、サイトに載せる項目の台帳（分野・小分類 `name1`・表示名 `name3`・
  項目コード `url`・載せるか `show` = T/F）。`build.py` はこれから `pr2_path.json`・`pr2cur/`・`pr2info/` を作る。
  今の link.csv から作った `pr2_path.json` は、リポジトリのものと同じになる。
- **新しい項目**: e-Stat に項目が増えると `pr2json2/` にはファイルができるが、link.csv に行を足すまでページにはならない
  （`update.py` が件数とコードを表示する）。載せるときは link.csv に行を足して `build.py` をやり直す。
- **無くなった項目**: e-Stat から消えた項目は、公開中の控え（`live/`）のファイルをそのまま引き継ぐ（項目は減らさない）。

## スクリプト

| ファイル | すること |
|---|---|
| `update.py` | `download.py` → `build.py` を実行し、最新年が新しくなった項目数・新しい項目を表示する |
| `download.py` | 表の一覧を取り直し、更新日が変わった表だけ取得（`raw/<表ID>.csv.gz`）。`python download.py 0000010101` で表を指定 |
| `build.py` | JSON を作る（`out/`）。`--asof-live` は照合用（下） |
| `compare.py` | `out/` と `live/`（公開中のコピー）を比べ、違いを種類ごとに数える。`--fetch` で公開中データを `live/` に取得 |
| `pr2.R` | 参考。以前 Mac で使っていた R スクリプト（そのままでは動かない） |
| `seed/` | 色と短い項目名（公開中のデータから写したもの） |

必要なもの: Python 3.11（標準ライブラリだけ）、公開・取得には `gsutil`。

## 照合のしかた

```bash
python data-pipeline/prefecture/build.py --asof-live     # 公開中の最新年までで止めて out_check/ に作る
python data-pipeline/prefecture/compare.py out_check     # 計算が合っているか（「計算違い」が 0 であること）
python data-pipeline/prefecture/compare.py               # out/ と公開中の違い（年が増えた項目など）
```

違いは項目ごとに「同じ／年が増えた／値が改定された／名前・単位が e-Stat 側で変わった／計算違い」に分けて数える。

2026年12月の結果（公開中の控えは 2024〜2025 年に作ったもの）:

- 公開中の最新年までで止めた場合: 5,301 項目のうち **5,182 が完全に同じ**。
  104 は e-Stat 側で過去の値が改定されたもの、15 は項目名・単位が e-Stat 側で変わったもの。計算違いは 0。
  `pr2_path.json` はリポジトリのものと同じ。
- 最新まで作った場合: 最新年が新しくなる項目が 1,825、公開中に無い新しい項目が 57。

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
python data-pipeline/prefecture/compare.py --fetch   # 公開中の JSON の控え（live/）を取り直す
python data-pipeline/prefecture/update.py            # 取得 → 作成 → 集計
```

`raw/`・`out/`・`live/` は上の2つで作り直せるので、PC を移すときに持っていかなくてよい。

## 置き場所（このPC。リポジトリには入れない）

`C:/Folder/statja-data/prefecture/`（環境変数 `STATJA_DATA_DIR` で変えられる）

| フォルダ | 中身 |
|---|---|
| `raw/` | e-Stat から取得した表（`<表ID>.csv.gz`、`<表ID>_meta.csv`、`statslist.csv`、`index.json`） |
| `out/` | 作った JSON |
| `out_check/` | 照合用（公開中の最新年まで）。消してよい |
| `live/` | 公開中の JSON の控え（確認と、戻すときに使う） |
| `ref/` | R スクリプトの元の控え |

## 作るもの

| 出力 | 中身 | 置き先 |
|---|---|---|
| `pr2json2/<項目コード>_int.json` | 全年の表・値・線グラフ | `gs://statapi1/pr2json2/` |
| `pr2json2/<項目コード>_ssg.json` | 最新年だけ | `gs://statapi1/pr2json2/` |
| `pr2cur/<分野>.json` | 分野ごとの一覧（上位3・最下位）。`category.json` は「主要」 | `gs://statapi1/pr2cur/` |
| `pr2info/<県>_<分野>.json` | 県ごとの一覧（順位・値） | `gs://statapi1/pr2info/` |
| `pr2_path.json` | ページの一覧 | リポジトリ `components/pr2_path/` |

## 公開

1. 確かめる（上の「照合のしかた」）。数件を開いて年と値も見る。
2. アップロードする（公開中の `gs://statapi1/` を上書きする）。`pr2cur/` の `fruit.json`・`vegetable.json`、
   `pr2info/` の `*_fruit.json`・`*_vegetable.json` はこのスクリプトでは作らないので、上書きされない。

   ```bash
   for d in pr2json2 pr2cur pr2info; do gsutil -m -q cp "C:/Folder/statja-data/prefecture/out/$d/*.json" gs://statapi1/$d/; done
   ```

3. link.csv を変えたときは、一覧をリポジトリに入れ、コミットして `main` に反映する。

   ```bash
   cp C:/Folder/statja-data/prefecture/out/pr2_path.json components/pr2_path/
   ```

4. ページの説明文を作り直す（`data-pipeline/README.md` の「ページの説明文」）。
5. 反映後、`python data-pipeline/prefecture/compare.py --fetch` で控え（`live/`）を新しくする。

戻すときは、`live/` の JSON を同じ場所へアップロードする。

## 野菜・果物（対象外。分かっていること）

- ページは `/prefecture/vegetable/<表ID>`、データは `gs://statapi1/yasaijson/<表ID>_int.json`・`_ssg.json`（105 品目）、
  一覧は `pr2cur/vegetable.json`・`fruit.json`、`pr2info/<県>_vegetable.json`・`_fruit.json`、リポジトリ `components/pr2_path/yasai_path.json`。
- 元は e-Stat の作物統計調査（野菜は「野菜調査 都道府県別の作付面積、10ａ当たり収量、収穫量及び出荷量」、果物は果樹の同様の表）。
  品目ごとに1つの表で、表ID（`0003021970` など）が URL になっている。pr2.R には表を選ぶ所（`f == 15`）だけが残っていて、
  JSON を作る部分は手元に無い。
- 形は都道府県ランキングと違う（`def` に `ut0`〜`ut3`・`uts`・`rnd`・`vlr`・`vld` などがあり、`tab.<年>` の中に `def` と入れ子の `columns` がある）。
- 公開中の最新年は、見た範囲（みかん、一覧の先頭の品目）では 2021 年。更新するには、公開中の形から逆算して別にスクリプトを作る必要がある。

# 野菜・果物の都道府県ランキング（e-Stat 作物統計調査）

サイトの `/prefecture/vegetable`・`/prefecture/fruit`（品目の一覧）、`/prefecture/vegetable/<表ID>`（品目ごとの地図・表・推移）、
`/prefecture/info/<県>` の野菜・果物の欄のデータを作る。105 品目（果物 20、野菜 85）。

都道府県ランキング（[../prefecture](../prefecture/README.md)）とは元データも JSON の形も違うので、スクリプトは別にしている。
e-Stat からの取得と、R と同じ丸め方・書き出し方は都道府県のスクリプトを使い回している。

## ふだんの更新

```bash
python data-pipeline/vegetable/update.py
```

取得 → JSON 作成までを行い、最後に「最新年が新しくなった品目の数」を表示する。0 でなければ下の「公開」を行う。
確報は年1回（野菜は翌年の春ごろ、果樹も同じころ）。最初は取得に 50 分ほど（1,148 表）。2回目からは新しい表だけ取得する。

## 元データ

- e-Stat「作物統計調査」（政府統計コード 00500215）の作況調査（果樹）・作況調査（野菜）の **確報**。
  - 果樹: 「都道府県別の結果樹面積・10a当たり収量・収穫量・出荷量」（2007年産から。2010〜2012年産は収穫量の表が無い）
  - 野菜: 「都道府県別の作付面積、10a当たり収量、収穫量及び出荷量」（2012年産から）
- 品目ごと・年ごとに別の表になっていて、年によって表の作りが3通りある。`build.py` の `read_table` がどれも同じ形に読む。
  - 品目ごとの表（項目 × 地域）: 2018年産まで、2020年産、果樹の 2021年産から
  - 全品目が1つの表（項目 × 品目 × 地域）: 2019年産
  - 季節区分が1つの表（地域 ×「季節_項目」）: 野菜の 2021年産から（例: だいこん 計、春、夏、秋冬）
- 品目の名前は年によって書き方が違う（空白、「_」、「、」、末尾の「計」）ので、そろえてから突き合わせる（`crop_key`）。
- ページの URL になっている表ID は、その品目のいちばん古い年（果樹 2007年産、野菜 2012年産）の表のもの。
  品目の一覧はリポジトリの `components/pr2_path/yasai_path.json`（このスクリプトは書き換えない）。
- 2024年産では表が無くなった品目がある（りんごの品種別、やまのいも、加工用トマト）。その品目は 2023 年が最新のままになる。

## 計算（公開中の JSON から割り出したもの）

昔の R スクリプトには野菜・果物を作る部分が残っていないので、公開中の JSON と元データを突き合わせて決まりを割り出した。

- 順位は収穫量の多い順。値の無い県は 0 として順位を付け、表では値のある県のあとに並べる。47 都道府県を必ず全部出す。
- `v` は [収穫量, 全年の最小〜最大を 0〜100 にした値（小数2桁）, 県]。
- 前年差 `f` の丸め方は都道府県と同じ（R の `format2`）。その年の 47 都道府県の前年差の平均が 1000 以上なら整数、未満なら有効3桁に丸める。前年比 `d` は丸めた前年差 ÷ 前年の値（%、小数2桁）。
  順位差 `n` は 今年の順位 − 前年の順位。「前年」は、ひとつ前にデータのある年（果樹の 2013 年は 2009 年と比べる）。
- `s`・`a`・`h` は作付面積（果樹は結果樹面積、パインアップルは収穫面積）・10a当たり収量・出荷量。
- 年ごとの `def`: `sv` 全国の収穫量、`mn` 平均（1000 以上は整数、未満は有効3桁）、`md` 中央値、`mx`・`mn.1` 全年の最大・最小。
- 全体の `def`: `vmx`・`vmn` は出荷量の全年の最大・最小、上位3県（`pre` `val` `img` `rnk` `rnd` `vlr` `vld`）は最新年。
- 値の無い県が1つでもある列は全体が文字になり（R のデータフレームと同じ）、47 県そろっている年だけ数値になる。
- 色は `seed/palette.json`、一覧に付く都道府県の情報は `seed/ref.json`（どちらも公開中のものの写し）。

## スクリプト

| ファイル | 役割 |
|---|---|
| `download.py` | e-Stat API から対象の表を取得する（取得済みで更新日が同じ表は飛ばす） |
| `build.py` | JSON を作る。`--asof-live` で公開中の最新年まで（照合用） |
| `compare.py` | 作った JSON と公開中の JSON を比べる |
| `update.py` | 取得 → 作成 → 集計をまとめて行う |

アプリケーションID の用意と、別の PC で始める手順は [../prefecture/README.md](../prefecture/README.md) と同じ。
公開中の JSON の控えは都道府県と共通（`python data-pipeline/prefecture/compare.py --fetch` で `prefecture/live/` に取る）。

## 照合のしかた

```bash
python data-pipeline/vegetable/build.py --asof-live     # 公開中の最新年までで作る → out_check/
python data-pipeline/vegetable/compare.py out_check     # 公開中と比べる
python data-pipeline/vegetable/compare.py               # 最新まで作ったもの（out/）との違い
```

2026年12月の結果（公開中の最新年まで）:

- `yasaijson/` 210 ファイル中 204 が完全に同じ。`pr2cur/` 2 ファイル、`pr2info/` 94 ファイルはすべて同じ。
- 違う 6 ファイルの内訳:
  - レタスのうちサラダ菜（計・春・夏秋・冬）の `_int.json` 4 つ: e-Stat 側で 2019年産の値が直されている（全国の収穫量など）。
  - なす 計・ねぎ 計の `_ssg.json` 2 つ: 公開中のファイルだけ `def` の `uts`・`ct1`・`alp`・`nmj`・`nme`・`nm2` が抜けている。
    作るほうは他の品目と同じく入れている。
- 最新まで作った場合: 105 品目すべてで最新年が新しくなる（2021→2024 が 93、2021→2023 が 8、2020→2024 が 4）。

前年差の丸め方は、更新前に公開していたデータの前年差 21,031 個（丸めるかどうかで値が変わるのは 7 個）がすべて上の決まりで再現できることを確かめた。

## 置き場所（このPC。リポジトリには入れない）

`C:/Folder/statja-data/vegetable/`（環境変数 `STATJA_DATA_DIR` で変えられる）

| フォルダ | 中身 |
|---|---|
| `raw/` | e-Stat から取得した表（`<表ID>.csv.gz`、`<表ID>_meta.csv`、`statslist.csv`、`index.json`） |
| `out/` | 作った JSON（`yasaijson/` `pr2cur/` `pr2info/`） |
| `out_check/` | 照合用。消してよい |

## 公開

1. 確かめる（上の「照合のしかた」）。数品目を開いて年と値も見る。
2. アップロードする（公開中の `gs://statapi1/` を上書きする）。

   ```bash
   for d in yasaijson pr2cur pr2info; do gsutil -m -q -h "Cache-Control:public, max-age=3600" cp -Z "C:/Folder/statja-data/vegetable/out/$d/*.json" gs://statapi1/$d/; done
   ```

3. 控え（`prefecture/live/` の `yasaijson/` と、`pr2cur/`・`pr2info/` の野菜・果物のファイル）を新しくする。
   古い控えを別の場所に写してから、`vegetable/out/` の同じファイルで上書きする
   （`python data-pipeline/prefecture/compare.py --fetch` でもよいが、都道府県の控えもまとめて取り直される）。
4. ページの説明文を作り直してアップロードする。説明文は `prefecture/live/yasaijson/` から作るので、3 のあとに行う。

   ```bash
   node scripts/build-insights.mjs yasai
   gsutil -m -q -h "Cache-Control:public, max-age=3600" cp -Z C:/Folder/statja-data/insight/out/insight/yasai/*.json gs://statapi1/insight/yasai/
   ```

5. `main` を再デプロイする。ページの見出しと要点は作られたときのデータのままなので、デプロイし直すまで古い年が表示される
   （地図・表・グラフはブラウザが読み込むので、アップロードしてすぐ新しくなる）。

戻すときは、`prefecture/live/` の `yasaijson/`、`pr2cur/fruit.json`・`vegetable.json`、`pr2info/*_fruit.json`・`*_vegetable.json` を同じ場所へアップロードする。

## 新しい品目を足すとき

`components/pr2_path/yasai_path.json` の `path` と `refs` に、その品目のいちばん古い年の表ID と名前を足す。
`build.py` は一覧にある品目だけを作る。

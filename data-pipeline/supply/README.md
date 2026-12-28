# 薬の供給状況（`/supply` と処方薬ページの「出荷状況の推移」）の更新

元データ：厚生労働省「医療用医薬品供給状況」の Excel
（https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/kenkou_iryou/iryou/kouhatu-iyaku/04_00003.html ）。
公表ページには最新の1ファイルしか無く、古いものは消される。**取り逃した日の記録は後から取れないことがある。**

## 毎日の自動更新

Cloud Run ジョブ `statja-supply`（東京）が平日の17:00〜翌1:45（日本時間）に15分おきに `job.py` を動かす（Cloud Scheduler は `statja-supply-daily` が17〜23時台、`statja-supply-night` が毎日0〜1時台）。厚労省の掲載は夕方から深夜まで幅がある。サイトのデプロイは要らない。

- 新しい Excel があれば非公開のバケット（`raw/`）に貯め、変換して、中身が変わった成分だけを公開側の `supply/` に上げる。新しいものが無ければ何もしない。
- 品目数が5%、供給不足の品目数が30%を超えて変わった、成分ページへの対応が85%未満、14日間新しい Excel が無い、などのときは**公開側を書き換えずに止まり**、メールが届く。
- 本当に大きく変わっただけなら、下の手順で手元から確かめてアップロードする。
- `SHARED_DAYS=1` で、記録日が増えただけの成分ファイルを上げなくなる。本番の画面が `days.json` を読む版になってから 1 にする。
- `POST=live` で、新しい記録ごとに X 用の文章と画像を作り、Buffer を通して `@statja10` に**投稿する**（23時以降に分かったものは朝7:30）。その夜に新しい記録が無ければ、最後の回（1:45）が「今日の薬」を朝7:30に予約する。次の回が X に出たかを確かめ、出ていなければメールが届く。止めるときは `POST` を空に、下書きに戻すときは `draft` にする。鍵は Secret Manager の `BUFFER_API_KEY`。
  - 画像はスマホ向けの縦長（3:4）を4枚まで、1つの投稿に並べる。1枚目は今回の変化（品目ごとに「出荷調整 → 通常出荷」のように前後の状況を書く）、2枚目からは変わった薬と同じ分類の成分の出荷状況（処方数の多い順に9成分ずつ、1か月前との差つき）。変わった薬の分類が複数あるときは、3つまでの分類に1枚ずつ配り、載りきらない分類は変わった成分を先に並べる。新着が無い日の1枚目は、紹介する成分の1か月前からの増減・内訳・推移・最近変わった品目。画像は公開側の `supply/post/`、作った記録は非公開のバケットの `post/` に残る。同じ名前の記録があるものは作らない。作り直すときは、Buffer に同じものが無いことを確かめてから、その記録を消す。
- ジョブ専用のアカウントが書けるのは、公開バケットの `supply/` と非公開のバケットだけ。

プログラムを直したとき（`<...>` は環境に合わせる）：

```bash
gcloud run jobs deploy statja-supply --source data-pipeline/supply --project <project> --region asia-northeast1
gcloud run jobs execute statja-supply --project <project> --region asia-northeast1 --wait --update-env-vars DRY_RUN=1   # 公開側に書かずに試す
```

処方薬の年度更新をしたら、`build.py` が作る `supply/ndb_map.json` を非公開のバケットに置き直す。

## 手元での手順

必要なもの: Python 3.11、`openpyxl`、公開には `gsutil`。
元データと出力は `C:/Folder/statja-data/supply/`（環境変数 `STATJA_DATA_DIR` で変えられる）に置かれる。
処方数との対応付けに、処方薬の出力（`ndb/out/`、[../ndb/README.md](../ndb/README.md)）を使う。

1. 取得と変換。

   ```bash
   python data-pipeline/supply/download.py   # 過去の分をウェブアーカイブから探すときは --archive
   python data-pipeline/supply/build.py
   ```

2. 表示された時点の数・最新の品目数・成分ページへの対応（これまで約90%）を前回と見比べる。
3. アップロードする。

   ```bash
   cd C:/Folder/statja-data/supply/out/supply
   gsutil -m -q -h "Cache-Control:public, max-age=3600" cp -Z "drug/*.json" gs://statapi1/supply/drug/
   gsutil -m -q -h "Cache-Control:public, max-age=3600" cp -Z "*.json" gs://statapi1/supply/
   ```

   手元から上げたら、非公開のバケットの `state.json` を消す（次の自動更新が全部を比べ直す）。

画面の出荷状況と推移は、ブラウザがバケットから直接読むので、アップロードだけで新しくなる。`/supply` の数字・要点・最近変わった薬と、その下のページ（`/supply/changes` など）も同じ。
まとめのファイル（`now.json` `trend.json` `moved.json` `log.json`）は、ジョブからは5分で読み直される設定で上がる。
検索エンジン向けの文字（処方薬ページの題名・説明文・本文）は、費用を抑えるため時間では作り直さず、次のデプロイの後に新しくなる。`/supply` だけは1日に1回まで作り直す。

## X の投稿の見本

`post.py` を手元で動かすと、その日の変化と影響の大きい薬から、X 用の文章と画像の見本を作る（どこにも送らない）。`Pillow` と日本語の字体（環境変数 `POST_FONT`、既定は Noto Sans JP）が要る。

```bash
python data-pipeline/supply/post.py <出力フォルダ> 5   # 直近5回分の見本
```

## 気をつけること

- 2024-04-26 のファイルには YJコードの列が無いので使わない。
- `read()` を変えたら、控えの置き場 `PARSED` の `v1` を上げる。
- 薬価削除を理由とする限定出荷・供給停止は販売終了に向かう品目なので、「供給不足」に数えず別に出す。
- 状況が変わった日は、Excel の「更新した日」（2025年5月から記入）が記録の間に入っていればその日、無ければ変化に気づいた記録の日。
- 列の名前は何度か変わっている。`build.py` は見出しの文字で列を探し、見つからなければ止まる。
- 画面の「更新」の時刻（`now.json` の `at`）は `build.py` を動かした時刻（日本時間）。
- 画面の「処方量」は、供給不足の品目の2024年度の処方数の合計で、不足した量ではない。処方数の9割以上を品目に割り当てられない薬は出さない。
- JSON の形を変えるときは、置き場のフォルダ名も変える（`item/` → `drug/` のように）。バケットとブラウザに古いものが最長1時間残り、新しい画面が読んでしまうため。

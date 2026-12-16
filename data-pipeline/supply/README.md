# 薬の供給状況（`/supply` と処方薬ページの「出荷状況の推移」）の更新

元データ：厚生労働省「医療用医薬品供給状況」の Excel
（https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/kenkou_iryou/iryou/kouhatu-iyaku/04_00003.html ）。
公表ページには最新の1ファイルしか無く、古いものは消される。**取り逃した日の記録は後から取れないことがある。**

## 手順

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

画面の出荷状況と推移は、ブラウザがバケットから直接読むので、アップロードだけで新しくなる。
検索エンジン向けの文字（処方薬ページの題名・説明文・本文）は、費用を抑えるため時間では作り直さず、次のデプロイの後に新しくなる。`/supply` だけは1日に1回まで作り直す。

## 気をつけること

- 2024-04-26 のファイルには YJコードの列が無いので使わない。
- 薬価削除を理由とする限定出荷・供給停止は販売終了に向かう品目なので、「供給不足」に数えず別に出す。
- 状況が変わった日は、Excel の「更新した日」（2025年5月から記入）が記録の間に入っていればその日、無ければ変化に気づいた記録の日。
- 列の名前は何度か変わっている。`build.py` は見出しの文字で列を探し、見つからなければ止まる。
- JSON の形を変えるときは、置き場のフォルダ名も変える（`item/` → `drug/` のように）。バケットとブラウザに古いものが最長1時間残り、新しい画面が読んでしまうため。

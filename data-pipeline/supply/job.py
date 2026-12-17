"""取得・変換・アップロードと、X への投稿を行う。Cloud Run ジョブから平日の夕方〜深夜に15分おきに動かす（手順は README.md）。
新しい Excel が無ければ、公表ページを1回見るだけで終わる。

環境変数
  STATE_BUCKET   Excel の原本と控えを貯める非公開のバケット
  PUBLIC_BUCKET  サイトが読むバケット（supply/ の下だけに書く）
  SHARED_DAYS    1 なら、記録日が増えただけの成分ファイルは上げない（画面が days.json を読む版になってから 1 にする）
  DRY_RUN        1 なら公開側に書かない
  POST           live なら、新しい記録ごとに X 用の文章と画像を作り、Buffer を通して投稿する（BUFFER_API_KEY が要る）。
                 draft なら Buffer の下書きに入れるだけで、X には出さない

おかしいときは公開側を書き換えずに終了コード1で止まる（通知が届く）。
"""
import gzip
import hashlib
import json
import os
import sys
import tempfile
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone

os.environ.setdefault('STATJA_DATA_DIR', tempfile.mkdtemp())

from google.cloud import storage  # noqa: E402

import build  # noqa: E402
import download  # noqa: E402

on = lambda k: os.environ.get(k) == '1'
JST = timezone(timedelta(hours=9))
to_date = lambda d: date(2000 + int(d[:2]), int(d[2:4]), int(d[4:]))


def check(r, prev):
    """前回と比べて不自然なら止める"""
    last = r['trend'][-1]
    if r['linked'] < 0.85:
        raise RuntimeError(f"成分ページへの対応が {r['linked']:.1%} しか無い（いつもは約90%）")
    if len(r['trend']) < 2:
        raise RuntimeError('比べる過去の記録が無い')
    was = r['trend'][-2]
    if abs(last[4] / was[4] - 1) > 0.05:
        raise RuntimeError(f'品目数が急に変わった: {was[4]} → {last[4]}')
    a, b = was[1] + was[2], last[1] + last[2]
    if abs(b / a - 1) > 0.3:
        raise RuntimeError(f'供給不足の品目数が急に変わった: {a} → {b}')
    if prev and r['files'] < prev * 0.97:
        raise RuntimeError(f"成分ファイルが急に減った: {prev} → {r['files']}")


def put_post(keep, pub, newest, name, night, same):
    """X 用の文章と画像を作り、Buffer に渡す。same なら新着ではなく成分の紹介にする"""
    import buffer_x
    import post

    days = [d for d in build.recorded() if d <= newest and build.read_cached(d)]
    now = build.read_cached(days[-1])
    text, files = post.make(build.OUT, now if same else build.read_cached(days[-2]), now, build.drug_pages()[0], os.path.join(tempfile.mkdtemp(), 'post'), night)
    images = []
    for path, alt in files:
        img = open(path, 'rb').read()
        b = pub.blob(f'supply/post/{hashlib.sha256(img).hexdigest()[:24]}.jpg')
        b.cache_control = 'public, max-age=86400'
        b.upload_from_string(img, content_type='image/jpeg')
        images.append((f'https://storage.googleapis.com/{pub.name}/{b.name}', alt))
        with urllib.request.urlopen(images[-1][0], timeout=30) as r:
            if r.headers.get('content-type') != 'image/jpeg':
                raise RuntimeError('画像が公開されていない')
    channel = buffer_x.channel()  # 投稿先がおかしければ、ここで止まる（印を付ける前なので次の回がやり直す）

    # 先に印を付ける。2つ同時に動いても、途中で落ちても、同じものを二度作らない
    t = datetime.now(JST)
    draft, due = os.environ['POST'] == 'draft', None
    if not draft and (t.hour >= 23 or t.hour < 7):  # 夜遅くに分かったものは、朝7:30に出す
        due = (t + timedelta(hours=1)).replace(hour=7, minute=30, second=0, microsecond=0)
    rec = {'status': 'sending', 'text': text, 'images': [u for u, _ in images], 'at': t.isoformat(), 'due': due and due.isoformat()}
    mark = keep.blob(name)
    mark.upload_from_string(json.dumps(rec, ensure_ascii=False), content_type='application/json', if_generation_match=0)
    try:
        rec['id'] = buffer_x.create(channel, text, images, due and due.astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.000Z'), draft)
        rec['status'] = 'draft' if draft else 'accepted'
    except Exception as e:
        rec.update(status='rejected' if isinstance(e, buffer_x.Rejected) else 'unknown', error=str(e)[:300])
        raise
    finally:
        keep.blob(name).upload_from_string(json.dumps(rec, ensure_ascii=False), content_type='application/json', if_generation_match=mark.generation)
    print('Buffer に渡した', name, rec['status'], rec['id'], rec['due'] or '')


def look_back(keep, blobs):
    """最近の投稿が X に出たかを確かめて記録する。出ていなければ、その説明を返す（ジョブの自動やり直しで失敗が隠れないよう、1時間は返し続ける）"""
    import buffer_x

    now, bad = datetime.now(JST), None
    for name in sorted((n for n in blobs if n.startswith('post/')), key=lambda n: blobs[n].time_created)[-3:]:
        rec = json.loads(blobs[name].download_as_bytes())
        if rec['status'] == 'accepted':
            try:
                p = buffer_x.look(rec['id'])
            except Exception as e:
                print('投稿の状態を見られなかった（次の回に見る）', name, e)
                continue
            late = now - datetime.fromisoformat(rec['due'] or rec['at']) > timedelta(minutes=30)
            if p['status'] in ('sent', 'error') or late:
                rec.update(status=p['status'] if p['status'] in ('sent', 'error') else 'late', link=p['externalLink'], checked=now.isoformat())
                keep.blob(name).upload_from_string(json.dumps(rec, ensure_ascii=False), content_type='application/json')
                print('投稿の結果', name, rec['status'], rec['link'])
        age = now - datetime.fromisoformat(rec.get('checked') or rec['at'])
        if rec['status'] not in ('draft', 'accepted', 'sent') and timedelta(minutes=5 if rec['status'] == 'sending' else 0) <= age < timedelta(hours=1):
            bad = f"X の投稿が確かめられない（{rec['status']}）。Buffer と X を見て、出ているか確かめること: {name} {rec.get('error', '')}"
    return bad


def main():
    cl = storage.Client()
    keep, pub = cl.bucket(os.environ['STATE_BUCKET']), cl.bucket(os.environ['PUBLIC_BUCKET'])
    blobs = {b.name: b for b in cl.list_blobs(keep)}
    state = json.loads(blobs['state.json'].download_as_bytes()) if 'state.json' in blobs else {}

    # 1. 新しい Excel は、変換の成否にかかわらず先に貯める（公表ページからは消えるため）
    for d, url in download.latest():
        if f'raw/{d}.xlsx' in blobs:
            continue
        b = download.get(url)
        if b[:2] != b'PK':
            raise RuntimeError(f'Excel ではない応答: {url}')
        keep.blob(f'raw/{d}.xlsx').upload_from_string(b, content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
        blobs[f'raw/{d}.xlsx'] = keep.blob(f'raw/{d}.xlsx')
        print('新しい Excel', d)
    raw = {n[4:10] for n in blobs if n.startswith('raw/')}
    newest = max(raw)
    age = (datetime.now(JST).date() - to_date(newest)).days
    if age > 14:
        raise RuntimeError(f'{age}日間、新しい Excel が出ていない。公表のしかたが変わっていないか確かめること')
    fresh = not (state.get('last') == newest and state.get('shared') == on('SHARED_DAYS'))

    # X の投稿：新しい記録ごとに1つ。その夜の最後の回（1:45ごろ）まで何も無ければ、成分の紹介を1つ
    t = datetime.now(JST)
    night = (t - timedelta(hours=12)).date()
    todo = trouble = None
    if os.environ.get('POST') in ('draft', 'live'):
        trouble = look_back(keep, blobs)
        if not any(n.startswith('post/') and n.endswith(f'_{newest}.json') for n in blobs):
            todo = f'post/{night}_{newest}.json'
        elif (1, 40) <= (t.hour, t.minute) < (4, 0) and not any(n.startswith(f'post/{night}_') for n in blobs):
            todo = f'post/{night}_pick.json'
    if fresh or todo:
        update(keep, pub, blobs, state, raw, newest, fresh, todo, night)
    else:
        print('新しい記録は無い。最新は', newest)
    if trouble:  # サイトの更新を止めないよう、最後に知らせる
        raise RuntimeError(trouble)


def update(keep, pub, blobs, state, raw, newest, fresh, todo, night):
    # 2. 控えを手元に揃えて変換する
    ver = os.path.basename(build.PARSED)
    os.makedirs(build.RAW, exist_ok=True)
    os.makedirs(build.PARSED, exist_ok=True)
    have = {n.split('/')[-1][:6] for n in blobs if n.startswith(f'parsed/{ver}/')}
    need = [(f'parsed/{ver}/{d}.json.gz', os.path.join(build.PARSED, f'{d}.json.gz')) for d in have]
    need += [(f'raw/{d}.xlsx', os.path.join(build.RAW, f'{d}.xlsx')) for d in raw - have]
    need.append(('ndb_map.json', build.NDB_MAP))
    with ThreadPoolExecutor(8) as ex:
        list(ex.map(lambda x: blobs[x[0]].download_to_filename(x[1], raw_download=True), need))
    r = build.main()
    check(r, len(state.get('hash', {})))
    if fresh:
        publish(keep, pub, state, r, newest, raw - have, ver)
    if todo and not on('DRY_RUN'):
        put_post(keep, pub, newest, todo, night, todo.endswith('_pick.json'))


def publish(keep, pub, state, r, newest, added, ver):
    # 3. 中身が変わったものだけ上げる。まとめの now.json などは、成分ファイルが揃った後に上げる
    old = state.get('hash', {})
    new, jobs = {}, []
    folder = os.path.join(build.OUT, 'drug')
    for f in sorted(os.listdir(folder)):
        o = json.load(open(os.path.join(folder, f), encoding='utf-8'))
        body = json.dumps(o, ensure_ascii=False, separators=(',', ':')).encode()
        if on('SHARED_DAYS'):
            o.pop('days')
        new[f] = hashlib.md5(json.dumps(o, ensure_ascii=False).encode()).hexdigest()
        if old.get(f) != new[f]:
            jobs.append((f'supply/drug/{f}', body))
    gone = sorted(set(old) - set(new))
    print(f'上げる成分ファイル {len(jobs)} / {len(new)}、無くなった成分 {len(gone)}')

    def put(x, age=3600):
        b = pub.blob(x[0])
        b.cache_control = f'public, max-age={age},no-transform'
        b.content_encoding = 'gzip'
        b.upload_from_string(gzip.compress(x[1], mtime=0), content_type='application/json')

    def drop(f):
        b = pub.blob(f'supply/drug/{f}')
        if b.exists():
            b.delete()

    if on('DRY_RUN'):
        print('DRY_RUN なので公開側には書かない')
        return
    with ThreadPoolExecutor(16) as ex:
        list(ex.map(put, jobs))
        list(ex.map(drop, gone))
    # 画面に更新の時刻を出すので、まとめのファイルは5分で読み直させる（days.json は成分ファイルと同じ長さにそろえる）
    for f in ('days.json', 'trend.json', 'moved.json', 'log.json', 'now.json'):
        put((f'supply/{f}', open(os.path.join(build.OUT, f), 'rb').read()), 3600 if f == 'days.json' else 300)

    # 4. 全部上がってから記録する（途中で失敗したら、次の回が同じ差分をやり直す）
    for d in added:
        keep.blob(f'parsed/{ver}/{d}.json.gz').upload_from_filename(os.path.join(build.PARSED, f'{d}.json.gz'), content_type='application/gzip')
    keep.blob('state.json').upload_from_string(json.dumps({'last': newest, 'shared': on('SHARED_DAYS'), 'hash': new}), content_type='application/json')
    print('公開した', newest, r['trend'][-1])


if __name__ == '__main__':
    try:
        main()
    except Exception as e:
        print(f'失敗: {e}', file=sys.stderr)
        raise

"""Buffer を通して X のアカウントに投稿する（または下書きを作る）。

鍵は環境変数 BUFFER_API_KEY から読む。画面やログには出さない。
作成の依頼は、応答がはっきりしなくても自動ではやり直さない（二重投稿を防ぐため）。
"""
import json
import os
import urllib.error
import urllib.parse
import urllib.request

HANDLE = 'statja10'  # 投稿先はこのアカウントだけ


class Rejected(RuntimeError):
    """Buffer がはっきり断った（作られていない）"""


def query(q, variables):
    req = urllib.request.Request('https://api.buffer.com', data=json.dumps({'query': q, 'variables': variables}).encode(), headers={
        'Authorization': f"Bearer {os.environ['BUFFER_API_KEY'].strip()}", 'Content-Type': 'application/json', 'User-Agent': 'python-client/1.0'})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            body = json.load(r)
    except urllib.error.HTTPError as e:
        # 4xx は受け付けられていない。5xx は作られたかどうか分からない
        raise (Rejected if 400 <= e.code < 500 else RuntimeError)(f'Buffer HTTP {e.code}') from None
    if body.get('errors') or not body.get('data'):
        raise RuntimeError('Buffer のエラー: ' + '; '.join(str(e.get('message'))[:200] for e in body.get('errors') or []))
    return body['data']


def is_ours(c):
    url = urllib.parse.urlparse(c.get('externalLink') or '')
    return c['service'] == 'twitter' and url.hostname in ('x.com', 'twitter.com') and url.path.strip('/').lower() == HANDLE


def channel():
    """投稿先のチャンネル ID。アカウントが違う・切れている・止まっているときは例外"""
    found = []
    for o in query('query { account { organizations { id } } }', {})['account']['organizations']:
        found += query('query($i: ChannelsInput!){ channels(input:$i){ id service externalLink isDisconnected isLocked } }', {'i': {'organizationId': o['id']}})['channels']
    ours = [c for c in found if is_ours(c)]
    if len(ours) != 1:
        raise RuntimeError(f'Buffer に X の @{HANDLE} が見つからない')
    if ours[0]['isDisconnected'] or ours[0]['isLocked']:
        raise RuntimeError(f'Buffer で X の @{HANDLE} の接続が切れている')
    return ours[0]['id']


def create(channel_id, text, images, due=None, draft=False):
    """投稿を1つ作り、ID を返す。images は [(URL, 説明), …] で、1つの投稿に並べる（X は4枚まで）。due（UTC の ISO 形式）があればその時刻に、無ければすぐ出す。draft なら下書きだけで、X には出ない"""
    when = {'mode': 'customScheduled', 'dueAt': due} if due else {'mode': 'shareNow'}
    r = query('''mutation($i: CreatePostInput!){ createPost(input:$i){ __typename
        ... on PostActionSuccess { post { id status } } ... on MutationError { message } } }''', {'i': {
        'channelId': channel_id, 'text': text, 'assets': [{'image': {'url': u, 'metadata': {'altText': a}}} for u, a in images],
        'schedulingType': 'automatic', 'saveToDraft': draft, **({'mode': 'addToQueue'} if draft else when)}})['createPost']
    if r['__typename'] != 'PostActionSuccess':
        raise Rejected(f"Buffer が断った: {r.get('message')}")
    if (r['post']['status'] == 'draft') != draft:
        raise RuntimeError(f"思わぬ状態 {r['post']['status']} になっている: {r['post']['id']}")
    return r['post']['id']


def look(post_id):
    """作った投稿の今の状態（scheduled / sending / sent / error）と、X での場所"""
    return query('query($i: PostInput!){ post(input:$i){ status externalLink } }', {'i': {'id': post_id}})['post']

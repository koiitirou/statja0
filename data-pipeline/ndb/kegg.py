"""効能・疾患の対応（seed/kegg.json）に、まだ無い一般名を KEGG DRUG から足す。

build.py が作ったページ一覧（out/path_ndb）にある一般名のうち、seed/kegg.json に無いものを
KEGG MEDICUS で検索し、一般名が一致した薬の「効能」「疾患」を取り込む。
もとの R スクリプトと同じく、一般名は全角にそろえて完全一致で比べ、だめなら
「エキス」「全角空白」「配合剤」「塩酸塩」を外して比べ直す。
相手のサーバーに負荷をかけないよう、1回ごとに間を空ける。調べて見つからなかった名前は
seed/kegg_checked.json に控え、次回は問い合わせない（調べ直すときはそのファイルを消す）。

    python kegg.py
"""
import html
import json
import os
import re
import sys
import time
import unicodedata
import urllib.parse

from download import get

DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
SEED = os.path.join(DATA, 'ndb', 'seed')
PATH = os.path.join(DATA, 'ndb', 'out', 'path_ndb', 'sum_prescription_path.json')
WAIT = 2.0


def fullwidth(s):
    return ''.join(chr(ord(c) + 0xFEE0) if 0x21 <= ord(c) <= 0x7E else c for c in s)


def text(fragment):
    fragment = re.sub(r'<br\s*/?>', '\n', fragment)
    return html.unescape(re.sub(r'<[^>]+>', '', fragment))


def field(page, key):
    m = re.search(r'<th[^>]*>\s*<span[^>]*>[^<]*' + key + r'[^<]*</span>\s*</th>\s*<td[^>]*>(.*?)</td>\s*</tr>', page, re.S)
    return text(m.group(1)) if m else None


def entry(did):
    page = get(f'https://www.kegg.jp/entry/{did}+-ja').decode('utf-8', 'replace')
    time.sleep(WAIT)
    ipp = field(page, '一般名')
    if ipp is None:
        return None
    names = []
    for part in re.split(r'\([a-zA-Z].*?\);', ipp):
        for x in part.split(';'):
            x = re.sub(r'\s', '', x)
            if x:
                names.append(fullwidth(x))
    kkn = field(page, '効能')
    ksk = field(page, '疾患')
    kkn = [x for x in kkn.strip().split(', ')] if kkn and kkn.strip() else []
    if ksk:
        parts = re.split(r'\[DS:[^\]]+\] *\(.*?\) *\n|\[DS:[^\]]+\] *\n?', ksk)
        ksk = [re.sub(r' ', '', x).strip() for x in parts]
        ksk = [x for x in ksk if x]
    else:
        ksk = []
    return names, kkn, ksk


def lookup(dng):
    variants = []
    for v in (dng, dng.replace('エキス', ''), dng.replace('　', ''), dng.replace('配合剤', ''), dng.replace('塩酸塩', '')):
        if v and v not in variants:
            variants.append(v)
    seen, searched = {}, set()
    for v in variants:
        # 検索語は半角にそろえる。KEGG 側は括弧の前に空白が入るので、括弧や空白の手前までの語でも探す
        kws = [unicodedata.normalize('NFKC', v)]
        short = re.split(r'[（［　・]', v)[0]
        if short and unicodedata.normalize('NFKC', short) not in kws:
            kws.append(unicodedata.normalize('NFKC', short))
        for kw in kws:
            if kw in searched:
                continue
            searched.add(kw)
            url = ('https://www.kegg.jp/medicus-bin/search_drug?display=kegg_drug&search_keyword='
                   + urllib.parse.quote(kw))
            page = get(url).decode('utf-8', 'replace')
            time.sleep(WAIT)
            for did in re.findall(r'<td class="data1"><a href="/entry/(D\d+)\+-ja">', page)[:12]:
                if did not in seen:
                    seen[did] = entry(did)
        for did, e in seen.items():
            if e and v in e[0]:
                return did, e[1], e[2]
    return None


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    with open(os.path.join(SEED, 'kegg.json'), encoding='utf-8') as f:
        kegg = json.load(f)
    cpath = os.path.join(SEED, 'kegg_checked.json')
    checked = json.load(open(cpath, encoding='utf-8')) if os.path.exists(cpath) else []
    with open(PATH, encoding='utf-8') as f:
        gens = [p['params']['dn2'] for p in json.load(f)['path'] if p['params']['ei2'] == 'gen']
    todo = []
    for g in gens:
        if g not in kegg and g not in checked and g not in todo:
            todo.append(g)
    print('調べる一般名:', len(todo))
    hit = 0
    for k, g in enumerate(todo):
        try:
            r = lookup(g)
        except Exception as e:
            print('中断:', g, e)
            break
        if r:
            kegg[g] = {'kkn': r[1], 'ksk': r[2]}
            hit += 1
        else:
            checked.append(g)
        if k % 20 == 19 or k == len(todo) - 1:
            with open(os.path.join(SEED, 'kegg.json'), 'w', encoding='utf-8') as f:
                json.dump(kegg, f, ensure_ascii=False, indent=0)
            with open(cpath, 'w', encoding='utf-8') as f:
                json.dump(checked, f, ensure_ascii=False, indent=0)
            print(f'{k + 1}/{len(todo)} 見つかった {hit}')

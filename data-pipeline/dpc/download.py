"""DPC「退院患者調査」の結果（厚生労働省）の元ファイルを取得し、R スクリプト（dpc2.R）と同じ並びで置く。

    python download.py            # 2016年度〜最新で、まだ無いものだけ取得
    python download.py 2024       # その年度だけ
置き場所: <STATJA_DATA_DIR>/dpc/src/
    （2017年度までは .xls、2018年度からは .xlsx。元の形式のまま置く）
    facility/<年度>.xlsx      施設概要表
    category/<年度>.xlsx      診断群分類毎の集計
    ambulance/ emergent/ referrel/ route/ outcome/ readmission/ <年度>.xlsx
    mdc_patient/<年度>.xlsx   MDC別医療機関別件数（割合）
    zain_mdc/<年度>.xlsx      在院日数の平均の差_MDC別
    data/<年度>/st0/          疾患別手術別集計_MDCxx
    data/<年度>/st1/          疾患別手術有無別処置1有無別集計_MDCxx
    data/<年度>/st2/          疾患別手術有無別処置2有無別集計_MDCxx
年度ごとの結果ページは、中医協（DPC評価分科会）の開催一覧から探す。
"""
import html
import importlib.util
import os
import re
import sys
import time
import unicodedata
import urllib.request

_spec = importlib.util.spec_from_file_location(
    'ndb_download', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'ndb', 'download.py'))
_ndb = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_ndb)
get = _ndb.get

DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
SRC = os.path.join(DATA, 'dpc', 'src')
INDEX = 'https://www.mhlw.go.jp/stf/shingi/shingi-chuo_128164.html'
INDEX_OLD = 'https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/0000049343.html'   # 集計結果の一覧（古い年度はこちらにだけ載っている）
FIRST = 2016

# (置き場所, ラベルに含まれる語, 含んではいけない語)。上から順に最初に合ったものを使う
SINGLE = [
    ('facility', ['施設概要表'], []),
    ('category', ['診断群分類毎の集計'], []),
    ('ambulance', ['救急車による搬送の有無'], ['MDC別', '医療機関別']),
    ('emergent', ['救急医療入院'], ['MDC別', '医療機関別', '予定']),
    ('referrel', ['他院よりの紹介の有無'], []),
    ('route', ['入院経路及び退院先の状況'], []),
    ('outcome', ['退院時転帰の状況'], []),
    ('readmission', ['再入院の状況'], []),
    ('mdc_patient', ['MDC別医療機関別件数'], []),
    ('zain_mdc', ['在院日数の平均の差', 'MDC別'], []),
]
MULTI = [
    ('st0', '疾患別手術別集計'),
    ('st1', '疾患別手術有無別処置1有無別集計'),
    ('st2', '疾患別手術有無別処置2有無別集計'),
]


def norm(s):
    return re.sub(r'\s+', '', unicodedata.normalize('NFKC', s))


def era_year(label):
    """「令和６年度」「平成３０年度」「令和元年度」-> 西暦の年度"""
    m = re.search(r'(令和|平成)(元|\d+)年度', norm(label))
    if not m:
        return None
    n = 1 if m.group(2) == '元' else int(m.group(2))
    return (2018 if m.group(1) == '令和' else 1988) + n


def result_pages():
    """-> {年度: 結果ページのURL}"""
    t = get(INDEX).decode('utf-8', 'replace')
    out = {}
    for m in re.finditer(r'「退院患者調査」の結果報告について', t):
        y = era_year(re.sub(r'<[^>]+>', '', t[max(0, m.start() - 80):m.start()]))
        link = re.search(r'href="([^"]+\.html)"[^>]*>\s*資料', t[m.end():m.end() + 600])
        if y and link and y not in out:
            out[y] = urllib.request.urljoin(INDEX, link.group(1))
    t = get(INDEX_OLD).decode('utf-8', 'replace')
    for m in re.finditer(r'<a[^>]+href="([^"]+\.html)"[^>]*>(.*?)</a>', t, re.S):
        label = norm(html.unescape(re.sub(r'<[^>]+>', '', m.group(2))))
        y = era_year(label) if re.fullmatch(r'(令和|平成)(元|\d+)年度', label) else None
        if y and y not in out:
            out[y] = urllib.request.urljoin(INDEX_OLD, m.group(1))
    return out


def files(page_url):
    t = get(page_url).decode('utf-8', 'replace')
    out = []
    for m in re.finditer(r'<a[^>]+href="([^"]+\.xlsx?)"[^>]*>(.*?)</a>', t, re.S):
        label = norm(html.unescape(re.sub(r'<[^>]+>', '', m.group(2))))
        label = re.sub(r'[\[［(（](Excel:)?\d[\d.,]*[KMG]B[\]］)）]', '', label, flags=re.I)   # ファイルサイズの表記を外す
        out.append((label, urllib.request.urljoin(page_url, m.group(1))))
    return out


def save(url, path):
    """path は拡張子なし。元ファイルの拡張子（2017年度までは .xls）のまま保存する。"""
    path += os.path.splitext(url)[1].lower()
    if os.path.exists(path) and os.path.getsize(path) > 0:
        return 0
    os.makedirs(os.path.dirname(path), exist_ok=True)
    data = get(url)
    with open(path + '.part', 'wb') as f:
        f.write(data)
    os.replace(path + '.part', path)
    time.sleep(0.5)
    return 1


def fetch(year, url):
    ls = files(url)
    got, missing = 0, []
    for folder, need, deny in SINGLE:
        hit = [u for l, u in ls if all(norm(k) in l for k in need) and not any(norm(k) in l for k in deny)]
        if not hit:
            missing.append(folder)
            continue
        got += save(hit[0], os.path.join(SRC, folder, str(year)))
    for folder, word in MULTI:
        n = 0
        for l, u in ls:
            m = re.search(re.escape(norm(word)) + r'_?MDC(\d\d(?:-\d)?)', l)   # 古い年度は MDC06-1, MDC06-2 のように分かれている
            # 「…手術別集計」は「…手術有無別…」と紛れないよう、語の直前が「）」や先頭であることを確かめる
            if m and re.search(r'(^|[)）])' + re.escape(norm(word)) + r'_?MDC', l):
                got += save(u, os.path.join(SRC, 'data', str(year), folder, f'MDC{m.group(1)}'))
                n += 1
        if not n:
            missing.append(folder)
    print(f'{year}年度: 新しく取得 {got} ファイル' + (f' / 見つからない: {missing}' if missing else ''), flush=True)


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    pages = result_pages()
    print('結果ページ:', {y: u.rsplit('/', 1)[-1] for y, u in sorted(pages.items())}, flush=True)
    want = [int(a) for a in sys.argv[1:]] or [y for y in sorted(pages) if y >= FIRST]
    for y in want:
        fetch(y, pages[y])

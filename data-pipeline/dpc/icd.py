"""DPC6桁 -> 含まれる病名の一覧（seed/icd.json）を、厚生労働省の2つのファイルから作る。

    python icd.py            # cache にある最新年度に合う版で作る
    python icd.py 2024       # 年度を指定
元にするもの（取得して <STATJA_DATA_DIR>/dpc/src/icd/ に置く）:
    診断群分類（DPC）電子点数表の「４）ＩＣＤ」シート … DPC6桁 と ICD-10 の対応（C71$ のような書き方。$ は任意の1文字）
    傷病名マスター（診療報酬情報提供サービス）       … 病名 と ICD-10
R スクリプトでは対応表を bone.jp から取っていた（中身は電子点数表と同じ）。4桁どうしの突き合わせだったので、
5桁のコード（部位つきの M コードなど）の病名が抜けていた。ここでは前方一致で拾う。
"""
import csv
import glob
import io
import json
import os
import re
import sys
import zipfile
import importlib.util

import openpyxl

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('ndb_download', os.path.join(HERE, '..', 'ndb', 'download.py'))
_m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(_m)
get = _m.get

DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
BASE = os.path.join(DATA, 'dpc')
SRC = os.path.join(BASE, 'src', 'icd')
MHLW = 'https://www.mhlw.go.jp'
# 診療報酬改定の年度 -> 電子点数表のページ。改定は2年ごと。新しい改定が出たら1行足す。
PAGES = {
    2022: MHLW + '/stf/seisakunitsuite/bunya/0000198757_00004.html',
    2024: MHLW + '/stf/seisakunitsuite/bunya/0000198757_00008.html',
    2026: MHLW + '/stf/newpage_67729.html',
}
MASTER = 'https://shinryohoshu.mhlw.go.jp/shinryohoshu/downloadMenu/bFile'
REST = '071030'      # 「ほかに出てこない M コード」の行き先（電子点数表の M!!!! の行）


def tariff(rev):
    """その改定の電子点数表（正式版の最新）を取得してパスを返す。"""
    t = get(PAGES[rev]).decode('utf-8', 'replace')
    links = [h for h, x in re.findall(r'<a[^>]+href="([^"]+\.xlsx)"[^>]*>(.*?)</a>', t, re.S)
             if '電子点数表' in x and '正式版' in x]
    if not links:
        raise RuntimeError('電子点数表（正式版）のリンクが見つかりません: ' + PAGES[rev])
    url = links[-1] if links[-1].startswith('http') else MHLW + links[-1]
    p = os.path.join(SRC, f'tensuhyo_{rev}_{os.path.basename(url)}')
    if not os.path.exists(p):
        with open(p, 'wb') as f:
            f.write(get(url))
    return p


def patterns(path):
    """[(パターン, DPC6桁)]"""
    wb = openpyxl.load_workbook(path, read_only=True)
    ws = [w for w in wb if 'ＩＣＤ' in w.title and w.title.startswith('４')][0]
    out = []
    for i, r in enumerate(ws.iter_rows(values_only=True)):
        if i < 2 or r[0] is None or r[3] is None:
            continue
        out.append((str(r[3]).strip(), str(r[0]).strip().zfill(2) + str(r[1]).strip().zfill(4)))
    return out


def master():
    """傷病名マスターの行（[病名, ICD-10の1, ICD-10の2]）。"""
    z = zipfile.ZipFile(io.BytesIO(get(MASTER)))
    name = [n for n in z.namelist() if n.lower().endswith('.txt')][0]
    raw = z.read(name)
    with open(os.path.join(SRC, name), 'wb') as f:
        f.write(raw)
    lines = []
    for b in raw.split(b'\r\n'):       # R（shift-jis）と同じ文字になるように読む
        try:
            lines.append(b.decode('shift_jis'))
        except UnicodeDecodeError:
            lines.append(b.decode('cp932'))
    rows = [r for r in csv.reader(lines) if len(r) > 16][1:]   # 1行目は「未コード化傷病名」
    return name, [(r[5], r[15], r[16]) for r in rows]


def match(p, c):
    """パターン p（$ は任意の1文字）にコード c が当たるか。コードが長い分（細分・枝番）は問わない。"""
    for i, a in enumerate(p):
        if i >= len(c):
            if a != '$':
                return False
        elif a != '$' and a != c[i]:
            return False
    return True


def build(rev):
    os.makedirs(SRC, exist_ok=True)
    pats = patterns(tariff(rev))
    name, rows = master()
    by = [{}, {}]
    for nm, c1, c2 in rows:
        for j, c in enumerate((c1, c2)):
            if c:
                by[j].setdefault(c, []).append(nm)
    head = {}
    for p, d in pats:
        if '!' not in p:
            head.setdefault(p[0], []).append((p, d))
    codes, none, multi = {}, [], []
    for c in sorted(set(by[0]) | set(by[1])):
        ds = sorted({d for p, d in head.get(c[0], []) if match(p, c)})
        if len(ds) == 1:
            codes.setdefault(ds[0], []).append(c)
        elif len(ds) > 1:
            multi.append((c, ds))
        elif c[0] == 'M':
            codes.setdefault(REST, []).append(c)
        else:
            none.append(c)
    out = {}
    for d in sorted({d for _, d in pats}):
        names = []
        for j in (0, 1):
            for c in codes.get(d, []):
                names += by[j].get(c, [])
        out[d] = '、'.join(dict.fromkeys(names))
    print(f'電子点数表 {rev}年度改定 / {name}: 分類 {len(out)}、病名 {sum(len(v.split("、")) for v in out.values() if v)}、'
          f'どの分類にも入らないコード {len(none)}、複数の分類に当たるコード {len(multi)}、病名が空の分類 {[d for d, v in out.items() if not v]}')
    return out


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    if len(sys.argv) > 1:
        year = int(sys.argv[1])
    else:
        ys = [int(os.path.basename(p)[:4]) for p in glob.glob(os.path.join(BASE, 'cache', '*.pkl'))]
        if not ys:
            sys.exit('cache がありません。先に parse.py を実行してください。')
        year = max(ys)
    rev = max(k for k in PAGES if k <= year)
    new = build(rev)
    path = os.path.join(BASE, 'seed', 'icd.json')
    old = json.load(open(path, encoding='utf-8')) if os.path.exists(path) else {}
    keep = {d: v for d, v in old.items() if d not in new}      # 今の版に無い分類（古い年度の分）は前の値を残す
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8', newline='\n') as f:
        json.dump({**keep, **new}, f, ensure_ascii=False, indent=0, sort_keys=True)
    print(f'icd.json {len(new) + len(keep)} 分類（前の値を残した分類 {len(keep)}、中身が変わった分類 {sum(old.get(d) != v for d, v in new.items() if d in old)}）')

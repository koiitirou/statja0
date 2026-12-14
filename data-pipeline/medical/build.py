"""cache から、サイトが読む医科診療行為の JSON を作る。

    python build.py [--out NAME]
出力: <STATJA_DATA_DIR>/medical/out/
    medical/<mid>.json        最新年度の性年齢別・都道府県別と基本情報
    medical_ts/<mid>.json     年度ごとの性年齢別・都道府県別
    medical_month/<mid>.json  診療月別（2019年度〜）
    medical_pr2/<mid>.json    二次医療圏別（最新年度）
    medical_pt/<mid>.json     患者数（最新年度。公表されている区分だけ）
    medical_cat/<cat>.json    区分ごとの一覧      medical_sub/<bcd>.json  分類ごとの一覧
    medical_tree/…            ツリーマップ用
    medical_path.json         ページの一覧（リポジトリ components/path_ndb/ に置く）
数は「公費レセプトを含まないデータ」の外来・入院（または全体）の合計。'-'（非公表）は 0 として足す。
"""
import glob
import json
import os
import pickle
import sys

DATA = os.environ.get('STATJA_DATA_DIR', 'C:/Folder/statja-data')
BASE = os.path.join(DATA, 'medical')
AGES = ['0-4', '5-9', '10-14', '15-19', '20-24', '25-29', '30-34', '35-39', '40-44', '45-49', '50-54', '55-59',
        '60-64', '65-69', '70-74', '75-79', '80-84', '85-89', '90+']
# 区分の番号（URL /medical/category/cXX）。変えるとページの URL が変わるので、新しい区分は末尾に足す。
CATS = ['初再診料', '医学管理等', '放射線治療', '在宅医療', '投薬', '注射', '手術', '処置', '輸血料', '麻酔', '検査', '病理診断',
        '画像診断', 'リハビリテーション', '精神科専門療法料', 'その他', '特定入院料', '入院基本料等加算', '短期滞在手術等基本料',
        '入院基本料', '看護職員処遇改善評価料']
SEC_ALIAS = {'精神科専門療法': '精神科専門療法料'}


def z(x):
    return 0 if x is None else x


def add(a, b):
    return [z(x) + z(y) for x, y in zip(a, b)] if a else [z(y) for y in b]


class Build:
    def __init__(self, out):
        self.out = os.path.join(BASE, out)
        self.years = sorted(int(os.path.basename(p)[:4]) for p in glob.glob(os.path.join(BASE, 'cache', '*.pkl')))
        self.last = self.years[-1]
        self.d = {}        # (年度, 種類) -> {mid: {tot, v, nm, ten, sec, bcd, bnm}}
        self.cols = {}
        for y in self.years:
            c = pickle.load(open(os.path.join(BASE, 'cache', f'{y}.pkl'), 'rb'))
            for sec0, kinds in c.items():
                sec = SEC_ALIAS.get(sec0, sec0)
                for kind, t in kinds.items():
                    if t['cols']:
                        self.cols.setdefault((y, kind), t['cols'])
                    tab = self.d.setdefault((y, kind), {})
                    for r in t['rows']:
                        e = tab.get(r['mid'])
                        if e is None:
                            # 分類コードの無い行は、分類名を診療行為の名前にする（公開中のデータと同じ）
                            e = tab[r['mid']] = {'tot': 0, 'v': None, 'nm': r['nm'], 'ten': r['ten'], 'sec': sec,
                                                 'bcd': r['bcd'] or None, 'bnm': r['bnm'] if r['bcd'] else r['nm']}
                        e['tot'] += z(r['tot'])
                        e['v'] = add(e['v'], r['v'])

    def write_ssg(self, folder, name, obj):
        """ページ作成時に読む軽い版（<name>_ssg.json）。各行の年ごとの値は最後の2年分だけにする。
        全年の版（<name>.json）は、ページを開いた人のブラウザが読む。"""
        o = dict(obj)
        o['rows'] = [dict(r, v=(r.get('v') or [])[-2:], t=(r.get('t') or [])[-2:]) for r in obj['rows']]
        self.write(folder, name + '_ssg', o, compact=True)

    def write(self, folder, name, obj, compact=False):
        d = os.path.join(self.out, folder)
        os.makedirs(d, exist_ok=True)
        with open(os.path.join(d, name + '.json'), 'w', encoding='utf-8', newline='\n') as f:
            json.dump(obj, f, ensure_ascii=False, separators=(',', ':') if compact else None)

    @staticmethod
    def sexval(e):
        pp = e['tot']
        m, f = e['v'][:19], e['v'][19:38]
        den = sum(m) + sum(f)          # 割合の分母は、公表されている升目の合計
        pct = lambda x: round(x / den * 100, 2) if den else 0.0
        return {'pp': pp, 'fs': sum(f), 'ms': sum(m),
                'dt': [{'l': AGES[i], 'f': f[i], 'm': m[i], 'g': -pct(f[i]), 'n': pct(m[i])} for i in range(19)]}

    @staticmethod
    def prefval(e):
        pf = e['tot']
        return {'pf': pf, 'dt': [{'l': f's{i + 1:02d}', 'm': v, 'n': round(v / pf * 100, 2) if pf else 0.0}
                                 for i, v in enumerate(e['v'][:47])]}

    def run_mid(self):
        mids = sorted({m for y in self.years for m in self.d[(y, 'sex')]})
        self.info = {}
        for mid in mids:
            ys = [y for y in self.years if mid in self.d[(y, 'sex')]]
            last = ys[-1]
            e = self.d[(last, 'sex')][mid]
            ts = [{'yrs': str(y), 'val': self.sexval(self.d[(y, 'sex')][mid]), 'tn': self.d[(y, 'sex')][mid]['ten']} for y in reversed(ys)]
            pre = [{'yrs': str(y), 'val': self.prefval(self.d[(y, 'pref')][mid])} for y in reversed(ys) if mid in self.d[(y, 'pref')]]
            pcts = [abs(x[k]) for t in ts for x in t['val']['dt'] for k in ('g', 'n')]
            pm = [x['m'] for t in pre for x in t['val']['dt']]
            df = {'mid': mid, 'nm': e['nm'], 'sec': e['sec'], 'cat': f'c{CATS.index(e["sec"]):02d}', 'bcd': e['bcd'], 'bnm': e['bnm'],
                  'ten': e['ten'], 'yrs': str(last), 'years': [str(y) for y in reversed(ys)],
                  'mx': max(pcts), 'mn1': min(pm) if pm else 0, 'mx1': max(pm) if pm else 0}
            self.info[mid] = {'def': df, 'ys': ys}
            self.write('medical', mid, {'def': df, 'dat': ts[0]['val'], 'pre': pre[0]['val'] if pre else None})
            self.write('medical_ts', mid, {'dat': ts, 'pre': pre})
            mo = [{'yrs': str(y), 'mv': [z(x) for x in self.d[(y, 'month')][mid]['v'][:12]]}
                  for y in reversed(ys) if (y, 'month') in self.d and mid in self.d[(y, 'month')]]
            if mo:
                self.write('medical_month', mid, {'dat': mo})
            y = self.last
            if mid in self.d.get((y, 'area'), {}):
                codes, names = self.cols[(y, 'area')][1], self.cols[(y, 'area')][2]
                v = self.d[(y, 'area')][mid]['v']
                areas = [{'c': codes[i], 'p': 's' + codes[i][:2], 'nm': names[i], 'v': v[i]} for i in range(len(codes)) if len(codes[i]) == 4 and codes[i].isdigit()]
                areas.sort(key=lambda a: -a['v'])
                self.write('medical_pr2', mid, {'yrs': str(y), 'areas': areas})
            if mid in self.d.get((y, 'pt_sex'), {}):
                e = self.d[(y, 'pt_sex')][mid]
                m, f = e['v'][:19], e['v'][19:38]
                o = {'yrs': str(y), 'pp': e['tot'], 'fs': sum(f), 'ms': sum(m), 'dt': [{'l': AGES[i], 'm': m[i], 'f': f[i]} for i in range(19)]}
                if mid in self.d.get((y, 'pt_pref'), {}):
                    o['pref'] = [{'l': f's{i + 1:02d}', 'v': v} for i, v in enumerate(self.d[(y, 'pt_pref')][mid]['v'][:47])]
                self.write('medical_pt', mid, o)
        print('診療行為', len(mids))


    def run_cat(self):
        Y, L = self.years, self.last
        ystr = [str(y) for y in Y]
        cur = self.d[(L, 'sex')]
        pt = {m: e['tot'] for m, e in self.d.get((L, 'pt_sex'), {}).items()}
        self.write('medical_tree', 'pt', pt)

        def row(mid):
            v = [self.d[(y, 'sex')][mid]['tot'] if mid in self.d[(y, 'sex')] else None for y in Y]
            t = [self.d[(y, 'sex')][mid]['ten'] if mid in self.d[(y, 'sex')] else None for y in Y]
            e = cur[mid]
            yoy = round((v[-1] - v[-2]) / v[-2] * 100, 1) if len(v) > 1 and v[-2] else None
            return {'mid': mid, 'nm': e['nm'], 'ten': e['ten'], 'cnt': e['tot'], 'sales': e['tot'] * e['ten'] * 10, 'yoy': yoy, 'v': v, 't': t}

        def series(rows):
            cnt = [sum(r['v'][i] or 0 for r in rows) for i in range(len(Y))]
            sales = [sum((r['v'][i] or 0) * (r['t'][i] or 0) * 10 for r in rows) for i in range(len(Y))]
            return cnt, sales

        cats, epath, subpath = [], [], []
        for ci, sec in enumerate(CATS):
            mids = [m for m, e in cur.items() if e['sec'] == sec]
            if not mids:
                continue
            cat = f'c{ci:02d}'
            rows = sorted((row(m) for m in mids), key=lambda r: -r['cnt'])      # 算定回数の多い順
            groups = {}
            for r in rows:
                groups.setdefault((cur[r['mid']]['bcd'], cur[r['mid']]['bnm']), []).append(r)
            subs, tsubs = [], []
            for (bcd, bnm), rs in groups.items():
                cnt, sales = series(rs)
                tsubs.append({'bcd': bcd, 'bnm': bnm, 'n': len(rs), 'cnt': cnt, 'sales': sales, 'pt': sum(pt.get(r['mid'], 0) for r in rs)})
                if bcd:
                    self.write('medical_sub', bcd, {'def': {'sub': bcd, 'bnm': bnm, 'sec': sec, 'cat': cat, 'yrs': str(L), 'years': ystr, 'n': len(rs)}, 'rows': rs})
                    self.write_ssg('medical_sub', bcd, {'def': {'sub': bcd, 'bnm': bnm, 'sec': sec, 'cat': cat, 'yrs': str(L), 'years': ystr, 'n': len(rs)}, 'rows': rs})
                    subpath.append({'params': {'sub': bcd, 'bnm': bnm, 'sec': sec, 'cat': cat}})
            tsubs.sort(key=lambda g: -g['cnt'][-1])
            subs = [{'bcd': g['bcd'], 'bnm': g['bnm'], 'n': g['n']} for g in tsubs]
            self.write('medical_cat', cat, {'def': {'cat': cat, 'sec': sec, 'yrs': str(L), 'years': ystr, 'n': len(rows)}, 'rows': rows, 'subs': subs})
            self.write_ssg('medical_cat', cat, {'def': {'cat': cat, 'sec': sec, 'yrs': str(L), 'years': ystr, 'n': len(rows)}, 'rows': rows, 'subs': subs})
            self.write('medical_tree', cat, {'cat': cat, 'sec': sec, 'years': ystr, 'subs': tsubs}, compact=True)
            cnt, sales = series(rows)
            cats.append({'cat': cat, 'sec': sec, 'n': len(rows), 'cnt': cnt, 'sales': sales, 'pt': sum(pt.get(r['mid'], 0) for r in rows)})
            epath.append({'params': {'sec': sec, 'cat': cat}})
        self.write('medical_tree', 'root', {'years': ystr, 'cats': cats}, compact=True)
        path = [{'params': {'mid': m, 'nm': i['def']['nm'], 'sec': i['def']['sec']}} for m, i in self.info.items()]
        with open(os.path.join(self.out, 'medical_path.json'), 'w', encoding='utf-8', newline='\n') as f:
            json.dump({'epath': epath, 'path': path, 'subpath': subpath}, f, ensure_ascii=False, indent=0)
        print('区分', len(cats), '分類', len(subpath))


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    a = sys.argv[1:]
    b = Build(a[a.index('--out') + 1] if '--out' in a else 'out')
    if os.path.isdir(b.out):          # 前回の出力を消してから作る（今は無い診療行為のファイルを残さない）
        import shutil
        shutil.rmtree(b.out)
    b.run_mid()
    b.run_cat()
    print('→', b.out)

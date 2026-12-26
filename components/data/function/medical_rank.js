'use client';
// 医科診療行為の区分ページ・分類ページの推移グラフと順位表（形は処方薬ランキング drug_rank.js と同じ）。
// initial はページ作成時の表（最新2年分）。全年度は画面に近づいたらブラウザで GCS から読む。
import { useMemo, useState } from 'react';
import Link from 'next/link';
import Slider from '@mui/material/Slider';
import TrendChart, { seriesColor } from '@/components/data/function/trend_chart';
import TrendSpark from '@/components/data/function/trend_spark';
import { yen } from '@/components/data/function/medical_insight';
import { useGcs } from '@/components/data/gcs';
import { useNear } from '@/components/supply/useNear';

const FOLD = 50;
const PICK = 8;
const nfkc = (s) => s.normalize('NFKC').toLowerCase();
const int = (v) => Number(v).toLocaleString('ja-JP');

const COLS = [
  ['rnk', '順位'], ['dnm', '診療行為名'], ['sum', '算定回数'], ['trend', '推移'], ['dpf', '前年比'], ['dp2', '点数'], ['sls', '売上'],
];
const UP = ['rnk', 'dnm']; // はじめに小さい順・五十音順にする列
const GRAPHS = [
  { value: 'sum', label: '算定回数', unit: '回' },
  { value: 'rnk', label: '順位(算定回数)', unit: '位', rev: true },
  { value: 'dpf', label: '前年比(算定回数)', unit: '%' },
  { value: 'dp2', label: '点数', unit: '点' },
  { value: 'sls', label: '売上', unit: '円' },
  { value: 'srk', label: '順位(売上)', unit: '位', rev: true },
];

// 年ごとの値を作る。rows: [{mid, nm, v:[年ごとの算定回数], t:[年ごとの点数]}]。戻り値は年の位置ごとの [{mid, nm, sum, dp2, sls, dpf, rnk, srk}]
function byYear(rows, n) {
  return Array.from({ length: n }, (_, i) => {
    const list = rows
      .map((r) => {
        const sum = r.v ? r.v[i] : null;
        if (sum == null) return null;
        const dp2 = r.t ? r.t[i] : null;
        const prev = i > 0 && r.v ? r.v[i - 1] : null;
        return { mid: r.mid, nm: r.nm, sum, dp2, sls: dp2 != null ? sum * dp2 * 10 : null, dpf: prev ? Math.round(((sum - prev) / prev) * 1000) / 10 : null };
      })
      .filter(Boolean)
      .sort((a, b) => b.sum - a.sum);
    list.forEach((r, k) => (r.rnk = k + 1));
    [...list].filter((r) => r.sls != null).sort((a, b) => b.sls - a.sls).forEach((r, k) => (r.srk = k + 1));
    return list;
  });
}

/** CSV（全年度）。full: medical_cat/<区分>.json・medical_sub/<分類>.json */
export function medicalRankRows(full) {
  const years = full.def.years;
  const out = [['年度', '順位（算定回数）', '診療行為コード', '診療行為名', '算定回数', '点数', '売上（算定回数×点数×10円）', '前年比（%）']];
  byYear(full.rows, years.length).forEach((list, i) => list.forEach((r) => out.push([years[i], r.rnk, r.mid, r.nm, r.sum, r.dp2, r.sls, r.dpf])));
  return out;
}

/** path: 全年度のファイル（例：medical_cat/c10.json）、name: 区分名・分類名 */
export default function MedicalRank({ initial, path, name }) {
  const def = initial.def;
  const years = def.years.map(Number);
  const n = years.length;
  const last = years[n - 1];
  const [ref, near] = useNear();
  const full = useGcs(near ? path : null); // undefined 読み込み中 / null 失敗
  const [year, setYear] = useState(last);
  const [graph, setGraph] = useState('sum');
  const [sort, setSort] = useState({ key: 'rnk', dir: 1 });
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);

  // ページに入っているのは最新2年分だけなので、前に空きを足して年の位置をそろえる
  const light = useMemo(() => {
    const pad = (a) => (a && a.length < n ? Array(n - a.length).fill(null).concat(a) : a);
    return initial.rows.map((r) => ({ ...r, v: pad(r.v), t: pad(r.t) }));
  }, [initial]);
  const tab = useMemo(() => byYear(full ? full.rows : light, n), [full, light]);
  const data = tab[years.indexOf(year)] || [];
  const max = useMemo(() => Math.max(1, ...tab.flatMap((l) => (l[0] ? [l[0].sum] : []))), [tab]);
  const [picked, setPicked] = useState(() => (tab[n - 1] || []).slice(0, 3).map((r) => r.mid));
  const names = useMemo(() => new Map(initial.rows.map((r) => [r.mid, r.nm])), [initial]);

  // 診療行為ごとの年の並び：{ コード: [年の位置ごとの行] }
  const byId = useMemo(() => {
    const o = {};
    if (!full) return o;
    tab.forEach((list, i) => list.forEach((r) => ((o[r.mid] ||= [])[i] = r)));
    return o;
  }, [full, tab]);
  const sparks = useMemo(() => {
    const o = {};
    Object.entries(byId).forEach(([id, a]) => (o[id] = years.map((y, i) => ({ y, v: a[i] ? a[i].sum : null, r: a[i] && a[i].rnk }))));
    return o;
  }, [byId]);

  const view = useMemo(() => {
    const word = nfkc(q.trim());
    const val = (r) => r[sort.key] ?? -Infinity;
    return data
      .filter((r) => !word || nfkc(r.nm).includes(word))
      .sort((a, b) => {
        const d = sort.key === 'dnm' ? a.nm.localeCompare(b.nm, 'ja') : val(a) === val(b) ? 0 : val(a) > val(b) ? 1 : -1;
        return d * sort.dir || a.rnk - b.rnk;
      });
  }, [data, sort, q]);

  const g = GRAPHS.find((x) => x.value === graph);
  const chart = useMemo(
    () =>
      years.map((y, i) => {
        const row = { year: y };
        picked.forEach((id) => {
          const r = byId[id] && byId[id][i];
          if (r && r[graph] != null) row[id] = r[graph];
        });
        return row;
      }),
    [byId, picked, graph],
  );
  const series = picked.map((id) => ({ key: id, name: names.get(id) || id }));
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id].slice(-PICK)));
  const pickTop = (key) => setPicked([...data].sort((a, b) => (b[key] ?? -Infinity) - (a[key] ?? -Infinity)).slice(0, 3).map((r) => r.mid));
  const by = (key) => setSort((s) => ({ key, dir: s.key === key ? -s.dir : UP.includes(key) ? 1 : -1 }));
  const step = (d) => {
    const y = years[years.indexOf(year) + d];
    if (full && y) setYear(y);
  };
  const rows = open ? view : view.slice(0, FOLD);

  const cell = {
    rnk: (r) => <span className={`st-rank r${r.rnk <= 3 ? r.rnk : ''}`}>{r.rnk}</span>,
    dnm: (r) => {
      const i = picked.indexOf(r.mid);
      return (
        <>
          {i >= 0 && <i className='st-dot' style={{ background: seriesColor(i) }} />}
          <Link prefetch={false} href={`/medical/${r.mid}`}>{r.nm}</Link>
        </>
      );
    },
    sum: (r) => (
      <div className='st-vbar'>
        <b>{int(r.sum)}</b>
        <span className='track'><i style={{ width: `${Math.max(0, Math.min(100, (r.sum / max) * 100))}%` }} /></span>
      </div>
    ),
    trend: (r) => {
      const i = picked.indexOf(r.mid);
      return sparks[r.mid] ? <TrendSpark points={sparks[r.mid]} year={year} name={r.nm} unit='回' color={i >= 0 ? seriesColor(i) : undefined} /> : null;
    },
    dpf: (r) => (r.dpf == null ? '—' : <span className={r.dpf < 0 ? 'st-mi' : r.dpf > 0 ? 'st-pl' : 'st-ne'}>{r.dpf > 0 ? '+' : ''}{r.dpf.toFixed(1)}%</span>),
    dp2: (r) => (r.dp2 == null ? '—' : `${int(r.dp2)}点`),
    sls: (r) => (r.sls == null ? '—' : yen(r.sls)),
  };

  return (
    <section className='st-card drs' id='ranking' ref={ref}>
      <h2 className='st-h2'>
        {name}の推移グラフ {years[0]}〜{last}年度
      </h2>
      <div className='st-chips'>
        {GRAPHS.map((x) => (
          <button key={x.value} type='button' className={graph === x.value ? 'on' : undefined} aria-pressed={graph === x.value} onClick={() => setGraph(x.value)}>
            {x.label}
          </button>
        ))}
      </div>
      {full ? (
        <TrendChart data={chart} series={series} unit={g.unit} reversed={!!g.rev} height={300} />
      ) : (
        <p className='st-note dr-wait'>{full === null ? '推移のデータを読み込めませんでした。時間をおいて開き直してください。' : 'グラフのデータを読み込んでいます…'}</p>
      )}
      <div className='st-filterbar dr-pick'>
        <span>グラフに出す診療行為</span>
        <span className='st-chips'>
          <button type='button' onClick={() => pickTop('sum')}>算定回数の上位3つ</button>
          <button type='button' onClick={() => pickTop('sls')}>売上の上位3つ</button>
        </span>
      </div>
      <p className='st-note'>下の表のチェックでも、グラフに出す診療行為を選べます（{PICK}つまで）。表の見出しを押すと並べ替わります。</p>

      <h2 className='st-h2 dr-sec'>
        {name}の算定回数・売上ランキング {year}年度（全{data.length.toLocaleString('ja-JP')}件）
      </h2>
      <div className='st-filterbar st-yearbar'>
        <span><b>{year}</b>年度</span>
        <span className='st-chips'>
          <button type='button' onClick={() => step(-1)} aria-label='前の年度'>－</button>
          <button type='button' onClick={() => step(1)} aria-label='次の年度'>＋</button>
        </span>
        <div className='dr-slide'>
          <Slider size='small' value={year} aria-label='表示年度' valueLabelDisplay='auto' min={years[0]} max={last} step={null} marks={years.map((value) => ({ value }))} disabled={!full} onChange={(e, v) => full && years.includes(v) && setYear(v)} />
        </div>
      </div>
      <div className='st-filterbar'>
        <input className='st-input' value={q} onChange={(e) => setQ(e.target.value)} placeholder={`${data.length}件から名前で探す`} aria-label='診療行為の名前で絞り込む' />
        <span className='dr-sort'>
          並べ替え
          <select value={sort.key} onChange={(e) => setSort({ key: e.target.value, dir: UP.includes(e.target.value) ? 1 : -1 })} aria-label='並べ替える項目'>
            {COLS.filter(([k]) => k !== 'trend').map(([k, t]) => <option key={k} value={k}>{t}</option>)}
          </select>
          <button type='button' onClick={() => setSort((s) => ({ ...s, dir: -s.dir }))}>{sort.key === 'dnm' ? (sort.dir > 0 ? '▲ 五十音順' : '▼ 逆順') : sort.key === 'rnk' ? (sort.dir > 0 ? '▲ 1位から' : '▼ 下位から') : sort.dir > 0 ? '▲ 小さい順' : '▼ 大きい順'}</button>
        </span>
      </div>
      <div className='dr-scroll'>
        <table className='st-full dr-table med'>
          <thead>
            <tr>
              <th />
              {COLS.map(([k, t]) => (
                <th key={k} className={k} aria-sort={sort.key === k ? (sort.dir > 0 ? 'ascending' : 'descending') : undefined}>
                  {k === 'trend' ? t : <button type='button' className={sort.key === k ? 'on' : undefined} title={`${t}で並べ替える`} onClick={() => by(k)}>{t}<span className='st-sort'>{sort.key === k ? (sort.dir > 0 ? '▲' : '▼') : '↕'}</span></button>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.mid}>
                <td className='chk'><input type='checkbox' checked={picked.includes(r.mid)} onChange={() => toggle(r.mid)} aria-label={`${r.nm}をグラフに表示`} /></td>
                {COLS.map(([k]) => <td key={k} className={k}>{cell[k](r)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!view.length && <p className='st-note'>当てはまる診療行為がありません。</p>}
      {view.length > FOLD && (
        <button type='button' className='st-more' onClick={() => setOpen(!open)}>
          {open ? `上位${FOLD}件だけ表示` : `残り${view.length - FOLD}件もすべて表示`}
        </button>
      )}
      <p className='st-note'>
        売上は、算定回数×点数×10円（1点＝10円）で計算した試算です。棒の長さは、{years[0]}〜{last}年度で最も多い算定回数を端までとしています。「推移」は算定回数の動きで、高さは診療行為ごとに合わせています。
      </p>
    </section>
  );
}

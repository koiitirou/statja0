'use client';
// 処方薬ランキングの推移グラフと順位表（商品名・一般名で共通）。
// kind: 'ind' 商品名 / 'gen' 一般名。initial は最新年度の表、全年度は画面に近づいたらブラウザで読む。
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Slider from '@mui/material/Slider';
import { server } from '@/components/config';
import TrendChart, { seriesColor } from '@/components/data/function/trend_chart';
import TrendSpark from '@/components/data/function/trend_spark';
import { yen } from '@/components/data/function/ndb_insight';
import { Badge } from '@/components/supply/ClassSupply';
import { useNear } from '@/components/supply/useNear';

const FOLD = 50;
const num = (v) => {
  const s = String((Array.isArray(v) ? v[0] : v) ?? '').replace(/,/g, '').trim();
  return s !== '' && Number.isFinite(Number(s)) ? Number(s) : null;
};
const nfkc = (s) => s.normalize('NFKC').toLowerCase();
const isGeneric = (r) => !!(r.gn2 && r.gn2[0]);

const COLS = {
  ind: [
    ['rnk', '順位'], ['dnm', '商品名'], ['sum', '処方数'], ['trend', '推移'], ['dpf', '前年比'], ['dp2', '薬価'], ['sls', '売上'], ['sup', '出荷状況'], ['gn2', '後発'], ['dng', '一般名'],
  ],
  gen: [
    ['rnk', '順位'], ['dnm', '一般名'], ['sum', '処方数'], ['trend', '推移'], ['dpf', '前年比'], ['sls', '売上'], ['gum', '後発率'], ['sup', '出荷状況'],
  ],
};
const TEXT = ['dnm', 'dng'];
const UP = ['rnk', ...TEXT]; // はじめに小さい順・五十音順にする列

export default function DrugRank({ eid, initial, kind, kbnName, graphList, supply }) {
  const def = initial.def;
  const ind = kind === 'ind';
  const what = ind ? '商品名' : '一般名';
  const years = def.tml.map(Number);
  const last = Number(def.tmx);
  const [ref, near] = useNear();
  const [full, setFull] = useState(undefined); // 全年度
  const [year, setYear] = useState(last);
  const [graph, setGraph] = useState('sum');
  const [picked, setPicked] = useState(() => initial.tab.data.slice(0, 3).map((r) => r.dnm[1]));
  const [sort, setSort] = useState({ key: 'rnk', dir: 1 });
  const [only, setOnly] = useState('');
  const [gen, setGen] = useState('');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!near) return undefined;
    let alive = true;
    fetch(`${server}/shohou/${eid}_${kind}_int.json`)
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((d) => alive && setFull(d && d.tab ? d : null));
    return () => {
      alive = false;
    };
  }, [near, eid, kind]);

  const data = (full && full.tab[year] && full.tab[year].data) || initial.tab.data;
  const names = useMemo(() => new Map(initial.tab.data.map((r) => [r.dnm[1], r.dnm[0]])), [initial]);
  const gens = useMemo(() => (ind ? [...new Map(initial.tab.data.map((r) => [r.dng[1], r.dng[0]]))].sort((a, b) => a[1].localeCompare(b[1], 'ja')) : []), [initial, ind]);

  // 供給不足の強さ（並べ替えと絞り込みに使う）。商品は状況、一般名は不足している品目の割合
  const short = (r) => {
    if (!supply) return 0;
    if (ind) return Number(supply.of(r.dnm[1], r.dnm[0], r.dng[1]) || 0);
    const g = supply.gen.get(r.dnm[1]);
    return g ? (g[1] + g[2]) / g.all : 0;
  };

  // 年ごとの値：{ ID: { 年: 行 } }
  const byId = useMemo(() => {
    const o = {};
    if (!full) return o;
    // 売上の順位（srk）と売上の前年比（sdf）はデータに無いので、ここで計算する
    years.forEach((y, i) => {
      const d = full.tab[y] && full.tab[y].data;
      if (!d) return;
      const rank = new Map(d.filter((r) => num(r.sls) != null).sort((a, b) => num(b.sls) - num(a.sls)).map((r, k) => [r.dnm[1], k + 1]));
      d.forEach((r) => {
        const id = r.dnm[1];
        const prev = i > 0 && o[id] && o[id][years[i - 1]];
        const p = prev ? num(prev.sls) : null;
        const s = num(r.sls);
        (o[id] ||= {})[y] = { ...r, srk: rank.get(id) ?? null, sdf: p > 0 && s != null ? Number(((s / p - 1) * 100).toFixed(2)) : null };
      });
    });
    return o;
  }, [full]);

  const view = useMemo(() => {
    const val = (r) => (sort.key === 'sup' ? short(r) : sort.key === 'gn2' ? Number(isGeneric(r)) : num(r[sort.key]) ?? -Infinity);
    const word = nfkc(q.trim());
    return data
      .filter(
        (r) =>
          (!only || (only === 'short' ? short(r) > 0 : isGeneric(r) === (only === 'ge'))) &&
          (!gen || r.dng[1] === gen) &&
          (!word || nfkc(r.dnm[0]).includes(word) || (ind && nfkc(r.dng[0]).includes(word))),
      )
      .sort((a, b) => {
        const d = TEXT.includes(sort.key) ? a[sort.key][0].localeCompare(b[sort.key][0], 'ja') : val(a) === val(b) ? 0 : val(a) > val(b) ? 1 : -1;
        return d * sort.dir || num(a.rnk) - num(b.rnk);
      });
  }, [data, sort, only, gen, q, supply]);

  const g = graphList.find((x) => x.value === graph);
  const chart = useMemo(
    () =>
      years.map((y) => {
        const row = { year: y };
        picked.forEach((id) => {
          const r = byId[id] && byId[id][y];
          const v = r ? num(r[graph]) : null;
          if (v != null) row[id] = v;
        });
        return row;
      }),
    [byId, picked, graph],
  );
  const series = picked.map((id) => ({ key: id, name: names.get(id) || id }));
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id].slice(-8)));
  const pickTop = (key) => setPicked([...data].sort((a, b) => (num(b[key]) ?? -Infinity) - (num(a[key]) ?? -Infinity)).slice(0, 3).map((r) => r.dnm[1]));
  const by = (key) => setSort((s) => ({ key, dir: s.key === key ? -s.dir : UP.includes(key) ? 1 : -1 }));
  const step = (d) => {
    const y = years[years.indexOf(year) + d];
    if (full && y) setYear(y);
  };
  const rows = open ? view : view.slice(0, FOLD);

  const cell = {
    rnk: (r) => <span className={`st-rank r${num(r.rnk) <= 3 ? r.rnk : ''}`}>{r.rnk}</span>,
    dnm: (r) => {
      const i = picked.indexOf(r.dnm[1]);
      return (
        <>
          {i >= 0 && <i className='st-dot' style={{ background: seriesColor(i) }} />}
          <Link prefetch={false} href={`/ndb/prescription/${def.shd}_${r.dnm[1]}`}>{r.dnm[0]}</Link>
        </>
      );
    },
    sum: (r) => (
      <div className='st-vbar'>
        <b>{Number(r.sum[0]).toLocaleString('ja-JP')}</b>
        <span className='track'><i style={{ width: `${Math.max(0, Math.min(100, Number(r.sum[1]) || 0))}%` }} /></span>
      </div>
    ),
    trend: (r) => {
      const o = byId[r.dnm[1]];
      const i = picked.indexOf(r.dnm[1]);
      return o ? <TrendSpark points={years.map((y) => ({ y, v: o[y] ? num(o[y].sum) : null, r: o[y] && o[y].rnk }))} year={year} name={r.dnm[0]} unit={def.unt || ''} color={i >= 0 ? seriesColor(i) : undefined} /> : null;
    },
    dpf: (r) => {
      const v = num(r.dpf);
      return v == null ? '—' : <span className={v < 0 ? 'st-mi' : v > 0 ? 'st-pl' : 'st-ne'}>{v > 0 ? '+' : ''}{v.toFixed(2)}%</span>;
    },
    dp2: (r) => (num(r.dp2) == null ? '—' : `${r.dp2}円`),
    sls: (r) => yen(r.sls) || '—',
    gum: (r) => (num(r.gum) == null ? '—' : `${r.gum}%`),
    gn2: (r) => (isGeneric(r) ? '後発' : '—'),
    dng: (r) => <Link prefetch={false} href={`/ndb/prescription/${def.shd}_${r.dng[1]}`}>{r.dng[0]}</Link>,
    sup: (r) => {
      if (!supply) return null;
      if (ind) {
        const c = supply.of(r.dnm[1], r.dnm[0], r.dng[1]);
        return c ? <Badge c={c} /> : null;
      }
      const s = supply.gen.get(r.dnm[1]);
      return s ? <>{s[2] > 0 && <Badge c='2' n={s[2]} />}{s[1] > 0 && <Badge c='1' n={s[1]} />}<small>／{s.all}品目</small></> : null;
    },
  };

  return (
    <section className='st-card drs' id={kind} ref={ref}>
      <h2 className='st-h2'>
        【{what}】{def.enm}の推移グラフ（{kbnName}）{def.tmn}〜{def.tmx}年度
      </h2>
      <div className='st-chips'>
        {graphList.map((x) => (
          <button key={x.value} type='button' className={graph === x.value ? 'on' : undefined} aria-pressed={graph === x.value} onClick={() => setGraph(x.value)}>
            {x.label}
          </button>
        ))}
      </div>
      {full ? (
        <TrendChart data={chart} series={series} unit={g.unit} reversed={!!g.rev} height={300} />
      ) : (
        <p className='st-note dr-wait'>{full === null ? '推移のデータを読み込めませんでした。' : 'グラフのデータを読み込んでいます…'}</p>
      )}
      <div className='st-filterbar dr-pick'>
        <span>グラフに出す薬</span>
        <span className='st-chips'>
          <button type='button' onClick={() => pickTop('sum')}>処方数の上位3つ</button>
          <button type='button' onClick={() => pickTop('sls')}>売上の上位3つ</button>
        </span>
      </div>
      <p className='st-note'>下の表のチェックでも、グラフに出す薬を選べます（8つまで）。表の見出しを押すと並べ替わります。</p>

      <h2 className='st-h2 dr-sec'>
        【{what}】{def.enm}の処方数・売上ランキング {year}年度（{kbnName}）
      </h2>
      <div className='st-filterbar st-yearbar'>
        <span><b>{year}</b>年度</span>
        <span className='st-chips'>
          <button type='button' onClick={() => step(-1)} aria-label='前の年度'>－</button>
          <button type='button' onClick={() => step(1)} aria-label='次の年度'>＋</button>
        </span>
        <div className='dr-slide'>
          <Slider size='small' value={year} aria-label='表示年度' valueLabelDisplay='auto' min={years[0]} max={last} step={null} marks={years.map((value) => ({ value }))} disabled={!full} onChange={(e, v) => full && full.tab[v] && setYear(v)} />
        </div>
      </div>
      <div className='st-filterbar'>
        <span className='st-chips'>
          {[['', 'すべて'], ...(supply && supply.gens.length ? [['short', '供給不足のみ']] : []), ...(ind ? [['ge', '後発品'], ['br', '後発品以外']] : [])].map(([k, t]) => (
            <button key={k} type='button' className={only === k ? 'on' : undefined} aria-pressed={only === k} onClick={() => setOnly(k)}>{t}</button>
          ))}
        </span>
        {gens.length > 1 && (
          <select value={gen} onChange={(e) => setGen(e.target.value)} aria-label='一般名で絞り込む' className='dr-gen'>
            <option value=''>一般名：すべて</option>
            {gens.map(([id, n]) => <option key={id} value={id}>{n}</option>)}
          </select>
        )}
        <input className='st-input' value={q} onChange={(e) => setQ(e.target.value)} placeholder={`${data.length}件から名前で探す`} aria-label='薬の名前で絞り込む' />
        <span className='dr-sort'>
          並べ替え
          <select value={sort.key} onChange={(e) => setSort({ key: e.target.value, dir: UP.includes(e.target.value) ? 1 : -1 })} aria-label='並べ替える項目'>
            {COLS[kind].filter(([k]) => k !== 'trend').map(([k, t]) => <option key={k} value={k}>{t}</option>)}
          </select>
          <button type='button' onClick={() => setSort((s) => ({ ...s, dir: -s.dir }))}>{TEXT.includes(sort.key) ? (sort.dir > 0 ? '▲ 五十音順' : '▼ 逆順') : sort.key === 'rnk' ? (sort.dir > 0 ? '▲ 1位から' : '▼ 下位から') : sort.dir > 0 ? '▲ 小さい順' : '▼ 大きい順'}</button>
        </span>
      </div>
      <div className='dr-scroll'>
        <table className={`st-full dr-table ${kind}`}>
          <thead>
            <tr>
              <th />
              {COLS[kind].map(([k, t]) => (
                <th key={k} className={k} aria-sort={sort.key === k ? (sort.dir > 0 ? 'ascending' : 'descending') : undefined}>
                  {k === 'trend' ? t : <button type='button' className={sort.key === k ? 'on' : undefined} title={`${t}で並べ替える`} onClick={() => by(k)}>{t}<span className='st-sort'>{sort.key === k ? (sort.dir > 0 ? '▲' : '▼') : '↕'}</span></button>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.dnm[1]}>
                <td className='chk'><input type='checkbox' checked={picked.includes(r.dnm[1])} onChange={() => toggle(r.dnm[1])} aria-label={`${r.dnm[0]}をグラフに表示`} /></td>
                {COLS[kind].map(([k]) => <td key={k} className={k}>{cell[k](r)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!view.length && <p className='st-note'>当てはまる薬がありません。</p>}
      {view.length > FOLD && (
        <button type='button' className='st-more' onClick={() => setOpen(!open)}>
          {open ? `上位${FOLD}件だけ表示` : `残り${view.length - FOLD}件もすべて表示`}
        </button>
      )}
      <p className='st-note'>
        棒の長さは、{def.tmn}〜{def.tmx}年度で最も多い処方数を端までとしています。「推移」は処方数の動きで、高さは薬ごとに合わせています。
        {supply && '「出荷状況」は年度の切り替えに関係なく今の記録です。空欄は、出荷調整・供給停止の記録が見つからなかった薬です。'}
      </p>
    </section>
  );
}

'use client';
// 世界ランキングの個別ページ（/world/…）の世界地図・推移グラフ・国別の順位表。
// ssg1 はページ作成時の表（最新年だけ）。全年のデータはブラウザで GCS から読む。
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Box } from '@mui/material';
import Slider from '@mui/material/Slider';
import TrendChart, { seriesColor } from '@/components/data/function/trend_chart';
import TrendSpark from '@/components/data/function/trend_spark';
import WorldMap from '@/components/data/function/world_map';
import { useGcs } from '@/components/data/gcs';

const PICK = 8;
const MAJOR = ['JP', 'US', 'CN', 'KR', 'IN', 'DE', 'GB', 'FR'];
const ok = (v) => v !== '' && v != null && Number.isFinite(Number(v));
const nfkc = (s) => s.normalize('NFKC').toLowerCase();
const COLS = [
  ['r', '順位'],
  ['i', '国'],
  ['v', ''],
  ['trend', '推移'],
  ['d', '前年比'],
];

/** CSV（全年）。full: wo2/<ID>_int.json */
export function worldRankRows(full, cls1) {
  const def = full.def;
  const out = [['年', '順位', '国コード', '国', `${def.idj}${def.utm ? `（${def.utm}）` : ''}`, '前年比（%）']];
  def.tml.forEach((y) => full.tab[y] && full.tab[y].data.forEach((r) => out.push([y, r.r, r.i, cls1[r.i] ? cls1[r.i].jpn : r.i, r.v[0], ok(r.d) ? r.d : ''])));
  return out;
}

export default function WorldRank({ did1, ssg1, cls1 }) {
  const def = ssg1.def;
  const unit = def.utm || '';
  const got = useGcs(`wo2/${did1}_int.json`); // undefined 読み込み中 / null 失敗
  const full = got && got.tab ? got : null;
  const src = full || ssg1;
  const years = (Array.isArray(def.tml) ? def.tml : [def.tml]).map(Number);
  const first = years[0];
  const last = Number(def.tmx);
  const [year, setYear] = useState(last);
  const [graph, setGraph] = useState('v');
  const [picked, setPicked] = useState(() => ssg1.tab[def.tmx].data.slice(0, 3).map((r) => r.i));
  const [q, setQ] = useState('');
  const [sort, setSort] = useState({ key: 'r', dir: 1 });
  const name = (i) => (cls1[i] ? cls1[i].jpn : i);
  const graphs = [
    { value: 'v', label: def.tlj || def.idj, unit },
    { value: 'r', label: '順位', unit: '位', rev: true },
    { value: 'd', label: '前年比', unit: '%' },
  ];
  const g = graphs.find((x) => x.value === graph);
  const data = (src.tab[year] || src.tab[def.tmx]).data;

  // 国ごとの年の並び：{ 国コード: [{ y, v, r, d }] }
  const byId = useMemo(() => {
    const o = {};
    if (!full) return o;
    const ys = years.filter((y) => full.tab[y]);
    ys.forEach((y, k) =>
      full.tab[y].data.forEach((r) => {
        const a = o[r.i] || (o[r.i] = ys.map((yy) => ({ y: yy, v: null, r: null, d: null })));
        if (ok(r.v[0])) a[k] = { y, v: Number(r.v[0]), r: Number(r.r), d: ok(r.d) ? Number(r.d) : null };
      }),
    );
    return o;
  }, [full]);

  const chart = useMemo(() => {
    if (!full) return [];
    return years
      .filter((y) => full.tab[y])
      .map((y, k) => {
        const row = { year: y };
        picked.forEach((id) => {
          const p = byId[id] && byId[id][k];
          if (p && p[graph] != null && !(graph === 'd' && k === 0)) row[id] = p[graph];
        });
        return row;
      });
  }, [full, byId, picked, graph]);
  const series = picked.map((id) => ({ key: id, name: name(id) }));

  const view = useMemo(() => {
    const w = nfkc(q.trim());
    const val = (r) => (sort.key === 'i' ? name(r.i) : sort.key === 'v' ? (ok(r.v[0]) ? Number(r.v[0]) : -Infinity) : ok(r[sort.key]) ? Number(r[sort.key]) : -Infinity);
    return data
      .filter((r) => !w || nfkc(name(r.i)).includes(w) || nfkc(r.i).includes(w))
      .sort((a, b) => {
        const [x, y] = [val(a), val(b)];
        return (sort.key === 'i' ? x.localeCompare(y, 'ja') : x > y ? 1 : x < y ? -1 : 0) * sort.dir || Number(a.r) - Number(b.r);
      });
  }, [data, q, sort]);

  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id].slice(-PICK)));
  const has = (id) => data.some((r) => r.i === id);
  const by = (key) => setSort((s) => ({ key, dir: s.key === key ? -s.dir : key === 'r' || key === 'i' ? 1 : -1 }));
  const step = (d) => {
    const y = years[years.indexOf(year) + d];
    if (full && y && full.tab[y]) setYear(y);
  };
  const hasTrend = first !== last;

  return (
    <Box>
      <Box className='st-card' id='map'>
        <WorldMap src={src} cls1={cls1} full={got === null ? null : !!full} />
      </Box>
      <Box className='st-card st-duo' id='hospitals'>
        <div className='st-duo-chart' id='chart'>
          <h2 className='st-h2'>
            {def.idj}の国別の推移グラフ【{def.tmn}〜{def.tmx}年】
          </h2>
          <div className='st-chips' role='group' aria-label='グラフに出す値'>
            {graphs.map((x) => (
              <button key={x.value} type='button' className={graph === x.value ? 'on' : undefined} aria-pressed={graph === x.value} onClick={() => setGraph(x.value)}>
                {x.label}
              </button>
            ))}
          </div>
          {full ? (
            <TrendChart data={chart} series={series} unit={g.unit} reversed={!!g.rev} />
          ) : (
            <p className='st-note dr-wait'>{got === null ? '推移のデータを読み込めませんでした。時間をおいて開き直してください。' : 'グラフのデータを読み込んでいます…'}</p>
          )}
          <div className='st-filterbar dr-pick'>
            <span>グラフに出す国</span>
            <span className='st-chips'>
              <button type='button' onClick={() => setPicked(data.slice(0, 3).map((r) => r.i))}>上位3か国</button>
              <button type='button' onClick={() => setPicked(MAJOR.filter(has))}>日本と主な国</button>
            </span>
          </div>
          <p className='st-note'>表の左端のチェックでも、グラフに出す国を選べます（{PICK}か国まで）。</p>
        </div>

        <Box className='st-duo-table' id='ranking'>
          <h2 className='st-h2'>
            {def.idj}の世界ランキング {year}年（{data.length}か国・地域）
          </h2>
          <div className='st-filterbar st-yearbar'>
            <span>
              <b>{year}</b>年
            </span>
            <span className='st-chips'>
              <button type='button' onClick={() => step(-1)} aria-label='前の年'>－</button>
              <button type='button' onClick={() => step(1)} aria-label='次の年'>＋</button>
            </span>
            <div className='dr-slide'>
              <Slider size='small' valueLabelDisplay='auto' value={year} aria-label='表示する年' min={first} max={last} step={null} marks={years.map((value) => ({ value }))} disabled={!full} onChange={(e, v) => full && full.tab[v] && setYear(v)} />
            </div>
          </div>
          <div className='st-filterbar'>
            <input className='st-input' value={q} onChange={(e) => setQ(e.target.value)} placeholder={`${data.length}か国から国名で探す`} aria-label='国名で絞り込む' />
          </div>
          <table className='st-full st-prank wr-rank'>
            <thead>
              <tr>
                <th />
                {COLS.filter(([k]) => k !== 'trend' || hasTrend).map(([k, t]) => (
                  <th key={k} className={k} aria-sort={sort.key === k ? (sort.dir > 0 ? 'ascending' : 'descending') : undefined}>
                    {k === 'trend' ? (
                      t
                    ) : (
                      <button type='button' className={sort.key === k ? 'on' : undefined} onClick={() => by(k)}>
                        {k === 'v' ? `${def.tlj || def.idj}${unit ? `（${unit}）` : ''}` : t}
                        <span className='st-sort'>{sort.key === k ? (sort.dir > 0 ? '▲' : '▼') : '↕'}</span>
                      </button>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {view.map((r) => {
                const k = picked.indexOf(r.i);
                const d = ok(r.d) ? Number(r.d) : null;
                return (
                  <tr key={r.i}>
                    <td>
                      <input type='checkbox' checked={k >= 0} onChange={() => toggle(r.i)} aria-label={`${name(r.i)}をグラフに表示`} />
                    </td>
                    <td>
                      <span className={`st-rank r${Number(r.r) <= 3 ? Number(r.r) : ''}`}>{r.r}</span>
                    </td>
                    <td className='name'>
                      {k >= 0 && <i className='st-dot' style={{ background: seriesColor(k) }} />}
                      {cls1[r.i] && <img src={`/img/wlogo2/${r.i}.png`} width={18} height={12} alt='' loading='lazy' className='st-flag wr-flag' />}
                      <Link prefetch={false} href={`/country/${r.i}`}>
                        {name(r.i)}
                      </Link>
                    </td>
                    <td>
                      <div className='st-vbar'>
                        <b>{ok(r.v[0]) ? Number(r.v[0]).toLocaleString('ja-JP') : ''}</b>
                        <span className='track' style={ok(r.v[0]) ? undefined : { visibility: 'hidden' }}>
                          <i style={{ width: `${Math.max(0, Math.min(100, Number(r.v[1]) || 0))}%` }} />
                        </span>
                      </div>
                    </td>
                    {hasTrend && <td className='trend'>{byId[r.i] && <TrendSpark points={byId[r.i]} year={year} name={name(r.i)} unit={unit} color={k >= 0 ? seriesColor(k) : undefined} />}</td>}
                    <td className={d == null ? undefined : d < 0 ? 'st-mi' : d > 0 ? 'st-pl' : 'st-ne'}>{d == null || year === first ? '' : `${d > 0 ? '+' : ''}${d.toFixed(2)}%`}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!view.length && <p className='st-note'>当てはまる国がありません。</p>}
          <p className='st-note'>
            見出しを押すと並べ替わります。棒は{def.tmn}〜{def.tmx}年で最も大きい値を端までとした長さです。
            {hasTrend && '「推移」は年ごとの動きで、触ると年ごとの数と順位が出ます。線の高さは国ごとに合わせているので、行どうしでは比べられません。'}
          </p>
        </Box>
      </Box>
    </Box>
  );
}

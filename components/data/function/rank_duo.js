'use client';
// 都道府県別の推移グラフとランキング表を1枚にまとめた部品（都道府県ランキング・野菜/果物で共通）
import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { Box } from '@mui/material';
import Slider from '@mui/material/Slider';
import TrendChart, { seriesColor } from '@/components/data/function/trend_chart';
import TrendSpark from '@/components/data/function/trend_spark';

const REGIONS = ['北海道・東北', '関東', '中部', '関西', '中国・四国', '九州・沖縄'];

/** 推移グラフとランキング表（表のチェックでグラフに出す都道府県を選ぶ） */
export default function RankDuo({ ssg1, initial, marks, graphList, regions, extraCols = [] }) {
  const def = initial.def;
  const unit1 = def.ut1;
  const full = ssg1 && ssg1.lin && ssg1.def.cat === def.cat ? ssg1 : null; // 全年度のデータ（読み込み後）
  const src = full || initial;
  const [year, setYear] = useState(Number(def.tmx));
  const [graph, setGraph] = useState('v');
  const [picked, setPicked] = useState(() => initial.tab[def.tmx].data.slice(0, 3).map((r) => r.p[1]));
  const [extra, setExtra] = useState([]); // 「平均」「全国」
  const [region, setRegion] = useState('');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState({ key: 'r', dir: 1 });
  useEffect(() => {
    setYear(Number(def.tmx));
    setPicked(initial.tab[def.tmx].data.slice(0, 3).map((r) => r.p[1]));
    setExtra([]);
  }, [def.cat]);

  const g = graphList.find((x) => x.value === graph);
  const toggle = (sq) => setPicked((p) => (p.includes(sq) ? p.filter((x) => x !== sq) : [...p, sq].slice(-8)));
  const tab = src.tab[year] || src.tab[def.tmx];
  const data = tab.data;
  const isFirst = year == Number(def.tmn);
  const stat = src.val && src.val[year];

  // 棒は「その年の最小〜最大」を0〜100%にした既存の値（v[1]）を使う。平均の位置も同じ物差しで出す
  const meanPos = useMemo(() => {
    const vs = data.filter((r) => r.v[0] !== '' && r.v[0] != null).map((r) => Number(r.v[0])).filter(Number.isFinite);
    if (!vs.length) return null;
    const mx = Math.max(...vs);
    const mn = Math.min(...vs);
    const m = stat ? Number(stat.mn) : NaN;
    return Number.isFinite(m) && mx > mn ? ((m - mn) / (mx - mn)) * 100 : null;
  }, [data, stat]);

  const view = useMemo(() => {
    const val = (r, k) => (k === 'p' ? String(r.p[0]) : k === 'v' ? (r.v[0] === '' || r.v[0] == null ? -Infinity : Number(r.v[0])) : r[k] === '' || r[k] == null ? -Infinity : Number(r[k]));
    let rows = data.filter((r) => (!region || regions[r.p[1]] === region) && (!q || String(r.p[0]).includes(q.trim())));
    rows = [...rows].sort((a, c) => {
      const x = val(a, sort.key);
      const y = val(c, sort.key);
      return (x > y ? 1 : x < y ? -1 : 0) * sort.dir;
    });
    return rows;
  }, [data, region, q, sort, regions]);

  const names = useMemo(() => {
    const o = {};
    Object.values(src.ref || {}).forEach((r) => (o[r.td_sq] = r.td_name));
    return o;
  }, [src]);

  // 表の「推移」：都道府県ごとの全部の年の値と順位（全年度のデータを読み込んだ後に出る）
  const trend = useMemo(() => {
    const o = {};
    if (!full) return o;
    const ys = full.def.tml.map(Number).filter((y) => full.tab[y]);
    ys.forEach((y, i) =>
      full.tab[y].data.forEach((r) => {
        const v = r.v[0];
        const ok = v !== '' && v != null && Number.isFinite(Number(v));
        const a = o[r.p[1]] || (o[r.p[1]] = ys.map((k) => ({ y: k, v: null, r: null })));
        if (ok) a[i] = { y, v: Number(v), r: r.r };
      }),
    );
    return o;
  }, [full]);
  const hasTrend = def.tmn != def.tmx;

  const chartData = useMemo(() => {
    if (!full) return [];
    return full.def.tml
      .filter((y) => full.tab[y])
      .map((y, i) => {
        const row = { year: y };
        full.tab[y].data.forEach((r) => {
          if (!picked.includes(r.p[1])) return;
          const raw = graph === 'v' ? r.v[0] : r[graph];
          const n = Number(raw);
          if (raw === '' || raw == null || !Number.isFinite(n)) return;
          if (['d', 'f', 'n'].includes(graph) && i === 0) return; // 最初の年は前年との比較なし
          row[r.p[1]] = graph === 'n' ? -n : n; // 順位差は「上がった＝プラス」で表示（表と同じ）
        });
        if (graph === 'v') {
          const l = full.lin.data.find((x) => String(x.y) === String(y));
          if (l) extra.forEach((k) => l[k] != null && (row[k] = Number(l[k])));
        }
        return row;
      });
  }, [full, picked, graph, extra]);
  const series = [...picked.map((sq) => ({ key: sq, name: names[sq] || sq })), ...(graph === 'v' ? extra.map((k) => ({ key: k, name: k === '全国' ? '全国（合計）' : '47都道府県の平均' })) : [])];
  const hasExtra = full && full.lin && full.lin.data[0];

  const cols = [
    { key: 'r', label: '順位' },
    { key: 'p', label: '都道府県' },
    { key: 'v', label: (tab.columns && tab.columns[2] && tab.columns[2].Header) || def.tl1 },
    ...(hasTrend ? [{ key: 'trend', label: '推移', fixed: true }] : []),
    { key: 'd', label: '前年比' },
    { key: 'f', label: '前年差' },
    { key: 'n', label: '順位差' },
    ...extraCols,
  ];
  const blank = (v) => v === '' || v == null;
  const tone = (n) => (n < 0 ? 'st-mi' : n > 0 ? 'st-pl' : 'st-ne');
  const step = (dir) => {
    const i = marks.findIndex((m) => m.value == year);
    if (marks[i + dir] && full) setYear(marks[i + dir].value);
  };

  return (
    <Box className='st-card st-duo' id='hospitals'>
      <div className='st-duo-chart' id='chart'>
        <h2 className='st-h2'>
          {def.tmn == def.tmx ? `${def.tl1}の都道府県別のグラフ【${def.tmx}年】` : `${def.tl1}の都道府県別の経年推移グラフ【${def.tmn}〜${def.tmx}】`}
        </h2>
        <Box className='st-filterbar'>
          <label>
            表示する値{' '}
            <select value={graph} onChange={(e) => setGraph(e.target.value)}>
              {graphList.map((x) => (
                <option key={x.value} value={x.value}>
                  {x.label}
                </option>
              ))}
            </select>
          </label>
          {graph === 'v' && hasExtra && (
            <span className='st-chips'>
              {['平均', '全国'].map(
                (k) =>
                  full.lin.data[0][k] != null && (
                    <button key={k} type='button' className={extra.includes(k) ? 'on' : ''} onClick={() => setExtra((e) => (e.includes(k) ? e.filter((x) => x !== k) : [...e, k]))}>
                      {k === '全国' ? '全国（合計）' : '平均'}
                    </button>
                  ),
              )}
            </span>
          )}
        </Box>
        {full ? <TrendChart data={chartData} series={series} unit={g.unit} reversed={!!g.rev} /> : <p className='st-note'>グラフのデータを読み込んでいます…</p>}
        <p className='st-note'>表の左端のチェックで、グラフに出す都道府県を選べます（8つまで）。</p>
      </div>

      <Box className='st-duo-table' id='ranking'>
        <h2 className='st-h2' id='ind'>
          {def.tl1}の都道府県別のランキング順位表 {year}年
        </h2>
        <Box className='st-filterbar st-yearbar'>
          <span>
            表示年度: <b>{year}</b>年
          </span>
          <span className='st-chips'>
            <button type='button' onClick={() => step(-1)} aria-label='前の年'>
              －
            </button>
            <button type='button' onClick={() => step(1)} aria-label='次の年'>
              ＋
            </button>
          </span>
          <Box sx={{ flex: '1 1 180px', px: 1.5, minWidth: 160 }}>
            <Slider
              size='small'
              valueLabelDisplay='auto'
              value={Number(year)}
              aria-label='表示年度'
              min={Number(def.tmn)}
              max={Number(def.tmx)}
              step={null}
              marks={marks}
              disabled={!full}
              onChange={(e, v) => typeof v === 'number' && src.tab[v] && setYear(v)}
            />
          </Box>
          {stat && (
            <span className='st-note'>
              {!blank(stat.mn) && `平均：${Number(stat.mn).toLocaleString()}${unit1}`}
              {stat.sv !== '' && stat.sv != null ? `　合計：${Number(stat.sv).toLocaleString()}${unit1}` : ''}
            </span>
          )}
        </Box>
        <Box className='st-filterbar'>
          <span className='st-chips'>
            <button type='button' className={region === '' ? 'on' : ''} onClick={() => setRegion('')}>
              全国
            </button>
            {REGIONS.map((r) => (
              <button key={r} type='button' className={region === r ? 'on' : ''} onClick={() => setRegion(r)}>
                {r}
              </button>
            ))}
          </span>
          <input className='st-input' value={q} onChange={(e) => setQ(e.target.value)} placeholder='都道府県名で絞り込む' aria-label='都道府県名で絞り込む' />
        </Box>
        <table className={`st-full st-prank${extraCols.length ? ' wide' : ''}`}>
          <thead>
            <tr>
              <th />
              {cols.map((c) => (
                <th key={c.key} onClick={c.fixed ? undefined : () => setSort((s) => ({ key: c.key, dir: s.key === c.key ? -s.dir : c.key === 'r' || c.key === 'p' ? 1 : -1 }))} style={c.fixed ? { textAlign: 'left' } : { cursor: 'pointer' }}>
                  {c.label}
                  <span className='st-sort'>{sort.key === c.key ? (sort.dir > 0 ? '▲' : '▼') : ''}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.map((r) => {
              const sq = r.p[1];
              const on = picked.includes(sq);
              const d = Number(r.d);
              const f = Number(r.f);
              const n = Number(r.n) * -1;
              return (
                <tr key={sq}>
                  <td>
                    <input type='checkbox' checked={on} onChange={() => toggle(sq)} aria-label={`${r.p[0]}をグラフに表示`} />
                  </td>
                  <td>
                    <span className={`st-rank r${Number(r.r) <= 3 ? Number(r.r) : ''}`}>{r.r}</span>
                  </td>
                  <td className='name'>
                    {on && <i className='st-dot' style={{ background: seriesColor(picked.indexOf(sq)) }} />}
                    <img src={'/img/logo/' + sq + '.png'} width={16} height={16} alt='' className='st-flag' />
                    <Link prefetch={false} href={'/prefecture/info/' + sq + '/category/'}>
                      {r.p[0]}
                    </Link>
                  </td>
                  <td>
                    <div className='st-vbar'>
                      <b>{blank(r.v[0]) ? '' : Number(r.v[0]).toLocaleString()}</b>
                      <span className='track' style={blank(r.v[0]) ? { visibility: 'hidden' } : undefined}>
                        <i style={{ width: `${blank(r.v[0]) ? 0 : Math.max(0, Math.min(100, Number(r.v[1]) || 0))}%` }} />
                        {meanPos != null && <em style={{ left: `${meanPos}%` }} title='47都道府県の平均' />}
                      </span>
                    </div>
                  </td>
                  {hasTrend && (
                    <td className='trend'>
                      {trend[sq] && <TrendSpark points={trend[sq]} year={Number(year)} name={r.p[0]} unit={unit1} color={on ? seriesColor(picked.indexOf(sq)) : undefined} />}
                    </td>
                  )}
                  <td className={tone(d)}>{isFirst || blank(r.d) ? '' : `${d < 0 ? '' : '+'}${d.toFixed(2)}%`}</td>
                  <td className={tone(f)}>{isFirst || blank(r.f) ? '' : `${f < 0 ? '' : '+'}${f.toLocaleString()}`}</td>
                  <td className={tone(n)}>{isFirst || n === 0 ? '' : `${n < 0 ? '' : '+'}${n}`}</td>
                  {extraCols.map((c) => (
                    <td key={c.key}>{blank(r[c.key]) ? '' : Number(r[c.key]).toLocaleString()}</td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
        {meanPos != null && <p className='st-note'>棒はその年の最小〜最大を端から端までにした長さ、縦の線は平均の位置です。</p>}
        {hasTrend && <p className='st-note'>「推移」は{def.tmn}〜{def.tmx}年の動きです。触ると年ごとの数と順位が出ます。線の高さは都道府県ごとに合わせているので、行どうしでは比べられません。</p>}
      </Box>
    </Box>
  );
}


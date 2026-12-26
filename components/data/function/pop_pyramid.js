'use client';
// 人口ピラミッドのページ（/pyramid/…）のグラフと表。
// e0: yr5out/<ID>.json（[{ yrs 年, val: { pp 総人口, ct: { y 年少, m 生産年齢, o 高齢 }, dt: [{ l 年齢, m 男, n 男の割合%, f 女, g 女の割合%（負） }] } }]）
import { useMemo, useState } from 'react';
import { Box } from '@mui/material';
import Slider from '@mui/material/Slider';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import TrendChart from '@/components/data/function/trend_chart';
import { big } from '@/components/data/function/world_insight';
import { Tip, useTip } from '@/components/kaigo/Tip';

const F = '#ee7fac';
const M = '#257de0';
const GROUPS = [
  ['y', '年少人口（0〜14歳）', '#00b894'],
  ['m', '生産年齢人口（15〜64歳）', '#257de0'],
  ['o', '高齢者人口（65歳以上）', '#f47230'],
];
const n0 = (v) => Number(v).toLocaleString('ja-JP');
const pct = (v, t) => (t > 0 ? (v / t) * 100 : 0);

/** CSV：年齢別（全部の年） */
export function pyramidAgeRows(e0) {
  const out = [['年', '年齢', '女性（人）', '男性（人）', '合計（人）', '総人口に占める割合（%）']];
  e0.forEach((v) => v.val.dt.forEach((a) => out.push([v.yrs, a.l, a.f, a.m, Number(a.f) + Number(a.m), pct(Number(a.f) + Number(a.m), v.val.pp).toFixed(2)])));
  return out;
}
/** CSV：総人口と区分人口（全部の年） */
export function pyramidYearRows(e0) {
  return [
    ['年', '総人口（人）', '年少人口 0〜14歳（人）', '生産年齢人口 15〜64歳（人）', '高齢者人口 65歳以上（人）', '年少（%）', '生産年齢（%）', '高齢（%）'],
    ...e0.map((v) => {
      const c = v.val.ct || {};
      const t = Number(v.val.pp);
      return [v.yrs, v.val.pp, c.y, c.m, c.o, ...['y', 'm', 'o'].map((k) => (c[k] != null ? pct(c[k], t).toFixed(2) : ''))];
    }),
  ];
}

function YearBar({ years, year, setYear, now }) {
  const step = (d) => {
    const y = years[years.indexOf(year) + d];
    if (y) setYear(y);
  };
  return (
    <div className='st-filterbar st-yearbar'>
      <span>
        <b>{year}</b>年{year > now && <small className='pp-est'>推計</small>}
      </span>
      <span className='st-chips'>
        <button type='button' onClick={() => step(-1)} aria-label='前の年'>－</button>
        <button type='button' onClick={() => step(1)} aria-label='次の年'>＋</button>
        {years.includes(now) && year !== now && (
          <button type='button' onClick={() => setYear(now)}>
            {now}年に戻す
          </button>
        )}
      </span>
      <div className='dr-slide'>
        <Slider size='small' value={year} aria-label='表示する年' min={years[0]} max={years[years.length - 1]} step={null} valueLabelDisplay='auto' marks={years.map((value) => ({ value }))} onChange={(e, v) => typeof v === 'number' && setYear(v)} />
      </div>
    </div>
  );
}

function ShareTip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  const total = payload.reduce((s, p) => s + p.value, 0);
  return (
    <div className='st-tip'>
      <div className='st-tip-h'>
        {label}年（{n0(total)}人）
      </div>
      {[...payload].reverse().map((p) => (
        <div className='st-tip-r' key={p.dataKey}>
          <i style={{ background: p.color }} />
          <span className='n'>{p.name}</span>
          <b>
            {pct(p.value, total).toFixed(1)}%（{big(p.value)}人）
          </b>
        </div>
      ))}
    </div>
  );
}

export default function PopPyramid({ e0, name }) {
  const years = useMemo(() => e0.map((v) => Number(v.yrs)), [e0]);
  const cy = new Date().getFullYear();
  // 最初に出す年：今年、無ければ5年きざみの直近、無ければ最初の年（要点の文と同じ決め方）
  const now = years.includes(cy) ? cy : years.includes(cy - (cy % 5)) ? cy - (cy % 5) : years[0];
  const [year, setYear] = useState(now);
  const { box, tip, setTip, onPointerLeave } = useTip();
  const cur = (e0.find((v) => Number(v.yrs) === year) || e0[0]).val;
  const total = Number(cur.pp);
  // 棒の長さは全部の年で同じ物差し（年を動かしたときに形の変化が見える）
  const max = useMemo(() => Math.max(0.1, ...e0.flatMap((v) => v.val.dt.flatMap((a) => [Number(a.n) || 0, Math.abs(Number(a.g) || 0)]))), [e0]);
  const hasCt = e0.every((v) => v.val.ct);
  const span = `${years[0]}〜${years[years.length - 1]}年`;
  // 推移のグラフは年の間隔をそろえる（5年きざみの年だけ。途中の 2022〜2024 年などを混ぜると線が折れて見える）
  const five = e0.filter((v) => Number(v.yrs) % 5 === 0);
  const line = five.length >= 3 ? five : e0;
  const popData = line.map((v) => ({ year: Number(v.yrs), pp: Number(v.val.pp) }));
  const ctData = hasCt ? line.map((v) => ({ x: Number(v.yrs), y: v.val.ct.y, m: v.val.ct.m, o: v.val.ct.o })) : [];
  const future = years.some((y) => y > cy) && years[0] <= cy;
  const show = (e, a) => setTip({ a, x: e.clientX, y: e.clientY });

  return (
    <>
      <Box className='st-card st-duo' id='pyramid'>
        <div className='st-duo-chart'>
          <h2 className='st-h2'>
            {name}の人口ピラミッド {year}年
          </h2>
          <YearBar years={years} year={year} setYear={setYear} now={now} />
          <p className='pp-sum'>
            総人口 <b>{n0(total)}</b>人
            {cur.ct &&
              GROUPS.map(([k, t, c]) => (
                <span key={k}>
                  <i className='st-dot' style={{ background: c }} />
                  {t.replace(/（.*/, '')} {pct(cur.ct[k], total).toFixed(1)}%
                </span>
              ))}
          </p>
          <div className='pp-chart' ref={box} onPointerLeave={onPointerLeave} role='img' aria-label={`${name}の${year}年の人口ピラミッド。年齢ごとの数は下の表にあります。`}>
            <div className='pp-row pp-head'>
              <span style={{ color: '#c2447a' }}>女性</span>
              <span>年齢</span>
              <span style={{ color: '#1c5fb0' }}>男性</span>
            </div>
            {cur.dt.map((a) => {
              const f = Math.abs(Number(a.g) || 0);
              const m = Number(a.n) || 0;
              return (
                <div className={`pp-row${tip && tip.a.l === a.l ? ' on' : ''}`} key={a.l} onPointerMove={(e) => e.pointerType === 'mouse' && show(e, a)} onClick={(e) => show(e, a)}>
                  <span className='f'>
                    <small>{f.toFixed(1)}%</small>
                    <i style={{ width: `${(f / max) * 100}%`, background: F }} />
                  </span>
                  <span className='l'>{a.l}</span>
                  <span className='m'>
                    <i style={{ width: `${(m / max) * 100}%`, background: M }} />
                    <small>{m.toFixed(1)}%</small>
                  </span>
                </div>
              );
            })}
          </div>
          {tip && (
            <Tip
              at={tip}
              title={`${tip.a.l}歳　${year}年`}
              rows={[
                { name: '女性', value: `${n0(tip.a.f)}人`, color: F },
                { name: '男性', value: `${n0(tip.a.m)}人`, color: M },
                { name: '合計', value: `${n0(Number(tip.a.f) + Number(tip.a.m))}人`, sub: `${pct(Number(tip.a.f) + Number(tip.a.m), total).toFixed(1)}%` },
              ]}
            />
          )}
          <p className='st-note'>
            棒の長さは総人口に占める割合です。どの年も同じ物差しで描いているので、年を動かすと形の変化が見えます。
            {future && `${cy}年より後は将来の推計です。`}
          </p>
        </div>
        <Box className='st-duo-table' id='table'>
          <h2 className='st-h2'>
            {name}の人口ピラミッド表 {year}年
          </h2>
          <table className='st-full pp-table'>
            <thead>
              <tr>
                <th>年齢</th>
                <th>女性</th>
                <th>男性</th>
                <th>合計</th>
                <th>割合</th>
              </tr>
            </thead>
            <tbody>
              {cur.dt.map((a) => {
                const s = Number(a.f) + Number(a.m);
                return (
                  <tr key={a.l}>
                    <td>{a.l}</td>
                    <td>{n0(a.f)}</td>
                    <td>{n0(a.m)}</td>
                    <td>
                      <b>{n0(s)}</b>
                    </td>
                    <td>{pct(s, total).toFixed(1)}%</td>
                  </tr>
                );
              })}
              <tr className='sum'>
                <td>合計</td>
                <td>{n0(cur.dt.reduce((s, a) => s + Number(a.f), 0))}</td>
                <td>{n0(cur.dt.reduce((s, a) => s + Number(a.m), 0))}</td>
                <td>
                  <b>{n0(cur.dt.reduce((s, a) => s + Number(a.f) + Number(a.m), 0))}</b>
                </td>
                <td />
              </tr>
            </tbody>
          </table>
          <p className='st-note'>左のグラフと同じ年の数です（単位：人）。年はグラフの上で切り替えます。</p>
        </Box>
      </Box>

      <Box className='st-two pp-two'>
        <Box className='st-card' id='total'>
          <h2 className='st-h2'>
            {name}の総人口の推移 {span}
          </h2>
          <TrendChart data={popData} series={[{ key: 'pp', name: '総人口' }]} unit='人' height={300} />
          <p className='st-note'>5年ごとの数です。{future && `${cy}年より後は将来の推計です。`}</p>
        </Box>
        {hasCt && (
          <Box className='st-card' id='group'>
            <h2 className='st-h2'>
              {name}の区分人口の推移 {span}
            </h2>
            <div className='st-chart'>
              <div style={{ width: '100%', height: 300 }}>
                <ResponsiveContainer>
                  <AreaChart data={ctData} stackOffset='expand' margin={{ top: 12, right: 16, left: 0, bottom: 0 }}>
                    <CartesianGrid stroke='#e9edf3' vertical={false} />
                    <XAxis dataKey='x' tick={{ fontSize: 12, fill: '#5b6474' }} tickLine={false} axisLine={{ stroke: '#cfd5df' }} tickMargin={8} />
                    <YAxis width={44} tick={{ fontSize: 12, fill: '#5b6474' }} tickLine={false} axisLine={false} tickFormatter={(t) => `${Math.round(t * 100)}%`} />
                    <Tooltip content={<ShareTip />} cursor={{ stroke: '#9aa3b2', strokeWidth: 1 }} wrapperStyle={{ zIndex: 1000, outline: 'none' }} />
                    {GROUPS.map(([k, t, c]) => (
                      <Area key={k} type='linear' dataKey={k} name={t} stackId='1' stroke='#fff' strokeWidth={1} fill={c} fillOpacity={0.85} isAnimationActive={false} />
                    ))}
                    {future && ctData.some((d) => d.x === now) && <ReferenceLine x={now} stroke='#374151' strokeDasharray='3 3' />}
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <ul className='st-legend'>
                {GROUPS.map(([k, t, c]) => (
                  <li key={k}>
                    <i style={{ background: c }} />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <p className='st-note'>総人口を100%とした割合です。{future && ctData.some((d) => d.x === now) && `点線は${now}年で、それより右は将来の推計です。`}</p>
          </Box>
        )}
      </Box>
    </>
  );
}

'use client';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { STATUS, jaDate, time } from './data';

const SERIES = [
  ['出荷調整（限定出荷）', STATUS[1].color],
  ['供給停止（出荷停止）', STATUS[2].color],
];
const nf = (v) => Number(v).toLocaleString('ja-JP');

function Tip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const p = payload[0].payload;
  return (
    <div className='st-tip'>
      <div className='st-tip-h'>{jaDate(p.d)}</div>
      {SERIES.map(([k, c]) => (
        <div className='st-tip-r' key={k}>
          <i style={{ background: c }} />
          <span className='n'>{k}</span>
          <b>{nf(p[k])}品目</b>
        </div>
      ))}
    </div>
  );
}

/** rows: [[日付, 限定出荷, 供給停止, 薬価削除, 全品目], …]。横軸は日付の間隔どおりに置く */
export default function Trend({ rows, height = 300, zero = true }) {
  const data = rows.map(([d, a, b]) => ({ d, t: time(d), [SERIES[0][0]]: a, [SERIES[1][0]]: b }));
  const t0 = data[0].t;
  const t1 = data[data.length - 1].t;
  // 短い期間は、記録のある日から間隔をあけて選ぶ
  const days = (t1 - t0) / 864e5;
  const near = days < 300;
  const ticks = [];
  if (near) data.forEach((x) => (!ticks.length || x.t - ticks[ticks.length - 1] >= ((t1 - t0) / 5) * 0.8) && ticks.push(x.t));
  else for (let y = new Date(t0).getUTCFullYear(); y <= new Date(t1).getUTCFullYear(); y++)
    [0, 6].forEach((m) => {
      const t = Date.UTC(y, m, 1);
      if (t >= t0 && t <= t1) ticks.push(t);
    });
  const tick = (t) => (near ? `${new Date(t).getUTCMonth() + 1}/${new Date(t).getUTCDate()}` : `${new Date(t).getUTCFullYear()}/${new Date(t).getUTCMonth() + 1}`);
  return (
    <div className='st-chart'>
      <div style={{ width: '100%', height }}>
        <ResponsiveContainer>
          <LineChart data={data} margin={{ top: 12, right: 16, left: 0, bottom: 0 }}>
            <CartesianGrid stroke='#e9edf3' vertical={false} />
            <XAxis dataKey='t' type='number' scale='time' domain={[t0, t1]} ticks={ticks} tickFormatter={tick} tick={{ fontSize: 12, fill: '#5b6474' }} tickLine={false} axisLine={{ stroke: '#cfd5df' }} tickMargin={8} />
            <YAxis width={48} domain={[zero ? 0 : 'auto', 'auto']} tick={{ fontSize: 12, fill: '#5b6474' }} tickLine={false} axisLine={false} tickFormatter={nf} />
            <Tooltip content={<Tip />} cursor={{ stroke: '#9aa3b2', strokeWidth: 1 }} wrapperStyle={{ zIndex: 1000, outline: 'none' }} />
            {SERIES.map(([k, c]) => (
              <Line key={k} type='linear' dataKey={k} stroke={c} strokeWidth={2} dot={{ r: 3, fill: c, stroke: '#fff', strokeWidth: 1 }} activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }} isAnimationActive={false} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <ul className='st-legend'>
        {SERIES.map(([k, c]) => (
          <li key={k}>
            <i style={{ background: c }} />
            {k}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** 供給不足の割合の小さな推移。ser: [[不足, 全品目], …] */
export function Spark({ days, ser }) {
  const t0 = time(days[0]);
  const span = time(days[days.length - 1]) - t0 || 1;
  const pts = ser
    .map(([a, n], i) => (n ? `${(3 + ((time(days[i]) - t0) / span) * 114).toFixed(1)},${(27 - (a / n) * 24).toFixed(1)}` : null))
    .filter(Boolean);
  return (
    <svg className='sp-spark' viewBox='0 0 120 30' aria-hidden='true'>
      <line x1='3' x2='117' y1='27' y2='27' stroke='#dfe5ee' />
      <polyline fill='none' stroke='#3451d1' strokeWidth='2' points={pts.join(' ')} />
    </svg>
  );
}

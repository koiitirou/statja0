'use client';
// 推移の折れ線グラフ（DPCの全国ページ・都道府県ページ共通）。
// 色は系列の並び順に固定の8色を割り当てる（色覚の違いでも見分けられる組み合わせを検証済み）。
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

export const SERIES_COLORS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
export const seriesColor = (i) => (i >= 0 && i < SERIES_COLORS.length ? SERIES_COLORS[i] : '#9aa3b2');

const compact = (t) => {
  const a = Math.abs(t);
  if (a >= 100000000) return Number((t / 100000000).toPrecision(3)) + '億';
  if (a >= 10000) return Number((t / 10000).toPrecision(3)) + '万';
  return new Intl.NumberFormat('ja-JP').format(t);
};
const full = (v) => (typeof v === 'number' ? new Intl.NumberFormat('ja-JP', { maximumFractionDigits: 1 }).format(v) : v);

function Tip({ active, payload, label, unit, reversed }) {
  if (!active || !payload || !payload.length) return null;
  const rows = [...payload].filter((p) => p.value != null).sort((a, b) => (reversed ? a.value - b.value : b.value - a.value));
  return (
    <div className='st-tip'>
      <div className='st-tip-h'>{label}年度</div>
      {rows.map((p) => (
        <div className='st-tip-r' key={p.dataKey}>
          <i style={{ background: p.color }} />
          <span className='n'>{p.name}</span>
          <b>
            {full(p.value)}
            {unit}
          </b>
        </div>
      ))}
    </div>
  );
}

export default function TrendChart({ data, series, unit = '', reversed = false, height = 340 }) {
  return (
    <div className='st-chart'>
      <div style={{ width: '100%', height }}>
        <ResponsiveContainer>
          <LineChart data={data} margin={{ top: 12, right: 16, left: 0, bottom: 0 }}>
            <CartesianGrid stroke='#e9edf3' vertical={false} />
            <XAxis dataKey='year' tick={{ fontSize: 12, fill: '#5b6474' }} tickLine={false} axisLine={{ stroke: '#cfd5df' }} tickMargin={8} />
            <YAxis
              width={48}
              tick={{ fontSize: 12, fill: '#5b6474' }}
              tickLine={false}
              axisLine={false}
              tickFormatter={compact}
              reversed={reversed}
              allowDecimals={!reversed}
              domain={reversed ? [1, 'auto'] : ['auto', 'auto']}
            />
            <Tooltip
              content={<Tip unit={unit} reversed={reversed} />}
              cursor={{ stroke: '#9aa3b2', strokeWidth: 1 }}
              wrapperStyle={{ zIndex: 1000, outline: 'none' }}
            />
            {series.map((s, i) => (
              <Line
                key={s.key}
                type='linear'
                dataKey={s.key}
                name={s.name}
                stroke={s.color || seriesColor(i)}
                strokeWidth={2}
                dot={data.length > 24 ? false : { r: 3, fill: s.color || seriesColor(i), stroke: '#fff', strokeWidth: 1.5 }}
                activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }}
                connectNulls
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <ul className='st-legend'>
        {series.map((s, i) => (
          <li key={s.key}>
            <i style={{ background: s.color || seriesColor(i) }} />
            {s.name}
          </li>
        ))}
      </ul>
    </div>
  );
}

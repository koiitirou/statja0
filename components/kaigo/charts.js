'use client';
// 介護ページの小さなグラフ（外部の部品を使わず SVG で描く）
import * as React from 'react';

const f = (v, d = 1) => new Intl.NumberFormat('ja-JP', { maximumFractionDigits: d }).format(v);
/** きりのよい目盛り */
const nice = (lo, hi, n = 4) => {
  const raw = (hi - lo || 1) / n;
  const p = 10 ** Math.floor(Math.log10(raw));
  const s = [1, 2, 2.5, 5, 10].map((k) => k * p).find((k) => k >= raw);
  const t = [];
  for (let v = Math.floor(lo / s) * s; v < hi + s * 0.999; v += s) t.push(Number(v.toFixed(6)));
  return t;
};

export function Legend({ items }) {
  return (
    <div className='kg-legend'>
      {items.map((s) => (
        <span key={s.name}>
          <i style={{ background: s.color }} />
          {s.name}
        </span>
      ))}
    </div>
  );
}

function useWidth(min = 260) {
  const ref = React.useRef(null);
  const [w, setW] = React.useState(560);
  React.useEffect(() => {
    if (!ref.current) return undefined;
    const o = new ResizeObserver((e) => setW(Math.max(min, e[0].contentRect.width)));
    o.observe(ref.current);
    return () => o.disconnect();
  }, [min]);
  return [ref, w];
}

/** 折れ線。series: [{name,color,values}]。suffix は横軸の名前の後ろに付けることば */
export function Lines({ years, series, unit = '%', height = 240, zero = false, label, digits = 1, suffix = '年度' }) {
  const [ref, w] = useWidth();
  const [at, setAt] = React.useState(null);
  const all = series.flatMap((s) => s.values).filter((v) => v != null);
  if (!all.length) return null;
  const lo0 = Math.min(...all);
  const hi0 = Math.max(...all);
  const pad = Math.max((hi0 - lo0) * 0.15, hi0 * 0.02);
  const t = nice(zero ? 0 : Math.max(0, lo0 - pad), hi0 + pad);
  const [lo, hi] = [t[0], t[t.length - 1]];
  const m = { l: 46, r: 20, t: 12, b: 26 };
  const gapX = (w - m.l - m.r) / Math.max(1, years.length - 1);
  const x = (i) => m.l + gapX * i;
  const y = (v) => m.t + (height - m.t - m.b) * (1 - (v - lo) / (hi - lo || 1));
  const move = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const i = Math.round((((e.clientX - r.left) / r.width) * w - m.l) / gapX);
    setAt(Math.max(0, Math.min(years.length - 1, i)));
  };
  const on = at ?? years.length - 1;
  return (
    <div className='kg-chart' ref={ref}>
      {series.length > 1 && <Legend items={series} />}
      <svg viewBox={`0 0 ${w} ${height}`} width='100%' height={height} role='img' aria-label={label} onPointerMove={move} onPointerLeave={() => setAt(null)}>
        {t.map((v) => (
          <g key={v}>
            <line x1={m.l} x2={w - m.r} y1={y(v)} y2={y(v)} stroke='#e7eaf0' />
            <text x={m.l - 6} y={y(v) + 4} textAnchor='end' className='kg-tick'>
              {f(v, 2)}
            </text>
          </g>
        ))}
        {years.map((k, i) => (
          <text key={k} x={x(i)} y={height - 7} textAnchor='middle' className='kg-tick'>
            {gapX < 46 && (years.length - 1 - i) % 2 ? '' : k}
          </text>
        ))}
        {at != null && <line x1={x(at)} x2={x(at)} y1={m.t} y2={height - m.b} stroke='#aab2c0' />}
        {series.map((s) => {
          let d = '';
          s.values.forEach((v, i) => {
            if (v != null) d += `${i > 0 && s.values[i - 1] != null ? 'L' : 'M'}${x(i)},${y(v)}`;
          });
          return (
            <g key={s.name}>
              <path d={d} fill='none' stroke={s.color} strokeWidth='2' strokeLinejoin='round' strokeLinecap='round' />
              {s.values.map((v, i) => v != null && (on === i || i === 0) && <circle key={i} cx={x(i)} cy={y(v)} r='4.5' fill={s.color} stroke='#fff' strokeWidth='2' />)}
            </g>
          );
        })}
      </svg>
      <div className='kg-read' aria-live='polite'>
        <b>
          {years[on]}
          {suffix}
        </b>
        {series.map((s) => (
          <span key={s.name}>
            {series.length > 1 && <i style={{ background: s.color }} />}
            {s.name} <b>{s.values[on] == null ? '－' : `${f(s.values[on], digits)}${unit}`}</b>
          </span>
        ))}
      </div>
    </div>
  );
}

/** 積み上げ棒。cols: [{label, full, values:[...]}]、keys: [{name,color,dark}]。share なら100%にそろえる */
export function Stack({ cols, keys, unit = '人', height = 270, share = false, label, onPick, picked }) {
  const [ref, w] = useWidth();
  const [at, setAt] = React.useState(null);
  const tot = cols.map((c) => c.values.reduce((a, v) => a + (v || 0), 0));
  const t = share ? [0, 25, 50, 75, 100] : nice(0, Math.max(...tot));
  const hi = t[t.length - 1];
  const big = !share && hi >= 50000;
  const m = { l: 48, r: 8, t: 10, b: 26 };
  const bw = (w - m.l - m.r) / cols.length;
  const thick = Math.min(46, bw * 0.66);
  const y = (v) => m.t + (height - m.t - m.b) * (1 - v / hi);
  const on = at ?? picked ?? cols.length - 1;
  return (
    <div className='kg-chart' ref={ref}>
      <Legend items={keys} />
      <svg viewBox={`0 0 ${w} ${height}`} width='100%' height={height} role='img' aria-label={label} onPointerLeave={() => setAt(null)}>
        {t.map((v) => (
          <g key={v}>
            <line x1={m.l} x2={w - m.r} y1={y(v)} y2={y(v)} stroke='#e7eaf0' />
            <text x={m.l - 6} y={y(v) + 4} textAnchor='end' className='kg-tick'>
              {share ? `${v}%` : big ? (v ? `${f(v / 10000)}万` : '0') : f(v)}
            </text>
          </g>
        ))}
        {cols.map((c, i) => {
          let acc = 0;
          const cx = m.l + bw * (i + 0.5);
          return (
            <g key={c.label} onPointerEnter={() => setAt(i)} onClick={() => onPick && onPick(i)} style={{ cursor: onPick ? 'pointer' : 'default' }}>
              <rect x={cx - bw / 2} y={m.t} width={bw} height={height - m.t - m.b} fill={on === i ? '#f1f4fa' : 'transparent'} />
              {c.values.map((v, k) => {
                const q = share ? ((v || 0) / (tot[i] || 1)) * 100 : v || 0;
                const y1 = y(acc + q);
                const h = y(acc) - y1;
                acc += q;
                if (h < 0.4) return null;
                return (
                  <g key={keys[k].name}>
                    <rect x={cx - thick / 2} y={y1 + (h > 4 ? 1 : 0)} width={thick} height={Math.max(0.5, h - (h > 4 ? 2 : 0))} fill={keys[k].color} rx={h > 6 ? 2 : 0} />
                    {share && h > 17 && thick >= 24 && (
                      <text x={cx} y={y1 + h / 2 + 4} textAnchor='middle' className='kg-in' fill={keys[k].dark ? '#14181f' : '#fff'}>
                        {Math.round(q)}
                      </text>
                    )}
                  </g>
                );
              })}
              <text x={cx} y={height - 7} textAnchor='middle' className='kg-tick'>
                {c.label}
              </text>
            </g>
          );
        })}
      </svg>
      <div className='kg-read' aria-live='polite'>
        <b>{cols[on].full || cols[on].label}</b>
        {keys.map((k, j) => (
          <span key={k.name}>
            <i style={{ background: k.color }} />
            {k.name} <b>{cols[on].values[j] == null ? '－' : share ? `${((cols[on].values[j] / tot[on]) * 100).toFixed(1)}%` : `${f(cols[on].values[j], 0)}${unit}`}</b>
          </span>
        ))}
      </div>
    </div>
  );
}

/** 表の中の小さな折れ線 */
export function Spark({ values, color = '#257de0', w = 84, h = 24 }) {
  const a = values.map((v, i) => [i, v]).filter((p) => p[1] != null);
  if (a.length < 2) return null;
  const lo = Math.min(...a.map((p) => p[1]));
  const hi = Math.max(...a.map((p) => p[1]));
  const x = (i) => 4 + ((w - 8) * i) / (values.length - 1);
  const y = (v) => 4 + (h - 8) * (1 - (v - lo) / (hi - lo || 1));
  const e = a[a.length - 1];
  return (
    <svg width={w} height={h} aria-hidden='true' style={{ verticalAlign: 'middle', flex: 'none' }}>
      <polyline points={a.map((p) => `${x(p[0])},${y(p[1])}`).join(' ')} fill='none' stroke={color} strokeWidth='1.6' strokeLinejoin='round' />
      <circle cx={x(e[0])} cy={y(e[1])} r='2.6' fill={color} />
    </svg>
  );
}

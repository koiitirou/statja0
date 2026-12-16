'use client';
// 介護ページの小さなグラフ（外部の部品を使わず SVG で描く）
import * as React from 'react';
import { Tip, useTip } from './Tip';

/** 前の年からの差。「+1.2」「−0.3」 */
const diff = (v, p, d) => {
  if (v == null || p == null) return null;
  const q = Number((v - p).toFixed(d));
  return q === 0 ? '±0' : `${q > 0 ? '+' : '−'}${f(Math.abs(q), d)}`;
};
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
  const { box, tip, setTip, onPointerLeave } = useTip();
  const at = tip && tip.i;
  const all = series.flatMap((s) => s.values).filter((v) => v != null);
  if (!all.length) return null;
  const lo0 = Math.min(...all);
  const hi0 = Math.max(...all);
  const pad = Math.max((hi0 - lo0) * 0.15, hi0 * 0.02);
  const t = nice(zero ? 0 : Math.max(0, lo0 - pad), hi0 + pad);
  const [lo, hi] = [t[0], t[t.length - 1]];
  const m = { l: 46, r: 20, t: 12, b: 26 };
  const gapX = (w - m.l - m.r) / Math.max(1, years.length - 1);
  const skip = Math.max(1, Math.ceil(46 / gapX)); // 横軸の文字が重ならない間隔
  const man = unit === '円' && hi >= 100000;
  const x = (i) => m.l + gapX * i;
  const y = (v) => m.t + (height - m.t - m.b) * (1 - (v - lo) / (hi - lo || 1));
  // 「75〜」＋「歳」は「75歳〜」と読ませる
  const named = (i) => `${years[i]}${suffix}`.replace(/〜歳$/, '歳〜');
  const move = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const i = Math.max(0, Math.min(years.length - 1, Math.round((((e.clientX - r.left) / r.width) * w - m.l) / gapX)));
    // いちばん近い線を太字にする
    const py = ((e.clientY - r.top) / r.height) * height;
    const near = series.filter((s) => s.values[i] != null).sort((a, b) => Math.abs(y(a.values[i]) - py) - Math.abs(y(b.values[i]) - py))[0];
    setTip({ i, near: near && near.name, x: r.left + (x(i) / w) * r.width, y: near ? r.top + (y(near.values[i]) / height) * r.height : e.clientY });
  };
  const on = at ?? years.length - 1;
  return (
    <div className='kg-chart' ref={ref}>
      {series.length > 1 && <Legend items={series} />}
      <svg viewBox={`0 0 ${w} ${height}`} width='100%' height={height} role='img' aria-label={label} ref={box} onPointerDown={move} onPointerMove={move} onPointerLeave={onPointerLeave}>
        {t.map((v) => (
          <g key={v}>
            <line x1={m.l} x2={w - m.r} y1={y(v)} y2={y(v)} stroke='#e7eaf0' />
            <text x={m.l - 6} y={y(v) + 4} textAnchor='end' className='kg-tick'>
              {man ? (v ? `${f(v / 10000)}万` : '0') : f(v, 2)}
            </text>
          </g>
        ))}
        {years.map((k, i) => (
          <text key={k} x={x(i)} y={height - 7} textAnchor='middle' className='kg-tick'>
            {(years.length - 1 - i) % skip ? '' : k}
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
              {s.values.map((v, i) => v != null && (gapX > 14 || on === i) && <circle key={i} cx={x(i)} cy={y(v)} r={on === i ? (tip && tip.near === s.name ? 6.5 : 5) : 3} fill={s.color} stroke='#fff' strokeWidth={on === i ? 2 : 1.2} />)}
            </g>
          );
        })}
      </svg>
      <div className='kg-read' aria-live='polite'>
        <b>
          {named(on)}
        </b>
        {series.map((s) => (
          <span key={s.name}>
            {series.length > 1 && <i style={{ background: s.color }} />}
            {s.name} <b>{s.values[on] == null ? '－' : `${f(s.values[on], digits)}${unit}`}</b>
          </span>
        ))}
      </div>
      {tip && (
        <Tip
          at={tip}
          title={named(at)}
          rows={[...series]
            .sort((a, b) => (b.values[at] ?? -1) - (a.values[at] ?? -1))
            .map((s) => {
              const d = at > 0 && /^年/.test(suffix) ? diff(s.values[at], s.values[at - 1], digits) : null;
              return { name: s.name, color: s.color, on: series.length > 1 && s.name === tip.near, value: s.values[at] == null ? '－' : `${f(s.values[at], digits)}${unit}`, sub: d && `前${suffix}より ${d}` };
            })}
        />
      )}
    </div>
  );
}

/** 積み上げ棒。cols: [{label, full, values:[...]}]、keys: [{name,color,dark}]。share なら100%にそろえる */
export function Stack({ cols, keys, unit = '人', height = 270, share = false, label, onPick, picked }) {
  const [ref, w] = useWidth();
  const { box, tip, setTip, onPointerLeave } = useTip();
  const at = tip && tip.i;
  const tot = cols.map((c) => c.values.reduce((a, v) => a + (v || 0), 0));
  const t = share ? [0, 25, 50, 75, 100] : nice(0, Math.max(...tot));
  const hi = t[t.length - 1];
  const big = !share && hi >= 50000;
  const m = { l: 48, r: 8, t: 10, b: 26 };
  const bw = (w - m.l - m.r) / cols.length;
  const thick = Math.min(46, bw * 0.66);
  const y = (v) => m.t + (height - m.t - m.b) * (1 - v / hi);
  const on = at ?? picked ?? cols.length - 1;
  const move = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const i = Math.max(0, Math.min(cols.length - 1, Math.floor((((e.clientX - r.left) / r.width) * w - m.l) / bw)));
    // 触った高さにある色（区分）を探す
    const v = ((height - m.b - ((e.clientY - r.top) / r.height) * height) / (height - m.t - m.b)) * hi;
    let acc = 0;
    let k = -1;
    cols[i].values.forEach((q, j) => {
      const h = share ? ((q || 0) / (tot[i] || 1)) * 100 : q || 0;
      if (v >= acc && v < acc + h) k = j;
      acc += h;
    });
    setTip({ i, k, x: e.clientX, y: e.clientY });
  };
  return (
    <div className='kg-chart' ref={ref}>
      <Legend items={keys} />
      <svg viewBox={`0 0 ${w} ${height}`} width='100%' height={height} role='img' aria-label={label} ref={box} onPointerDown={move} onPointerMove={move} onPointerLeave={onPointerLeave}>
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
            <g key={c.label} onClick={() => onPick && onPick(i)} style={{ cursor: onPick ? 'pointer' : 'default' }}>
              <rect x={cx - bw / 2} y={m.t} width={bw} height={height - m.t - m.b} fill={on === i ? '#f1f4fa' : 'transparent'} />
              {c.values.map((v, k) => {
                const q = share ? ((v || 0) / (tot[i] || 1)) * 100 : v || 0;
                const y1 = y(acc + q);
                const h = y(acc) - y1;
                acc += q;
                if (h < 0.4) return null;
                return (
                  <g key={keys[k].name}>
                    <rect x={cx - thick / 2} y={y1 + (h > 4 ? 1 : 0)} width={thick} height={Math.max(0.5, h - (h > 4 ? 2 : 0))} fill={keys[k].color} rx={h > 6 ? 2 : 0} opacity={tip && tip.i === i && tip.k >= 0 && tip.k !== k ? 0.45 : 1} />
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
      {tip && (
        <Tip
          at={tip}
          title={cols[at].full || cols[at].label}
          rows={keys
            .map((k, j) => {
              const v = cols[at].values[j];
              const p = v == null || !tot[at] ? null : `${((v / tot[at]) * 100).toFixed(1)}%`;
              return { name: k.name, color: k.color, on: j === tip.k, zero: !v, value: v == null ? '－' : share ? p : `${f(v, 0)}${unit}`, sub: share ? null : p };
            })
            .filter((r) => !share || !r.zero)
            .reverse()}
          foot={share ? null : `合計 ${f(tot[at], 0)}${unit}`}
        />
      )}
    </div>
  );
}

/** 表の中の小さな折れ線。years を渡すと、触った年の数を出す */
export function Spark({ values, years, name = '割合', unit = '%', suffix = '年度', color = '#257de0', w = 84, h = 24 }) {
  const { box, tip, setTip, onPointerLeave } = useTip();
  const a = values.map((v, i) => [i, v]).filter((p) => p[1] != null);
  if (a.length < 2) return null;
  const lo = Math.min(...a.map((p) => p[1]));
  const hi = Math.max(...a.map((p) => p[1]));
  const x = (i) => 4 + ((w - 8) * i) / (values.length - 1);
  const y = (v) => 4 + (h - 8) * (1 - (v - lo) / (hi - lo || 1));
  const e = a[a.length - 1];
  const move = (ev) => {
    const r = ev.currentTarget.getBoundingClientRect();
    const px = ((ev.clientX - r.left) / r.width) * w;
    const i = [...a].sort((p, q) => Math.abs(x(p[0]) - px) - Math.abs(x(q[0]) - px))[0][0];
    setTip({ i, x: r.left + (x(i) / w) * r.width, y: r.top + (y(values[i]) / h) * r.height });
  };
  const on = tip ? tip.i : e[0];
  const d = tip && tip.i > 0 ? diff(values[tip.i], values[tip.i - 1], 1) : null;
  return (
    <>
    <svg width={w} height={h} aria-hidden='true' ref={box} {...(years ? { onPointerDown: move, onPointerMove: move, onPointerLeave } : {})} style={{ verticalAlign: 'middle', flex: 'none', touchAction: 'pan-y', overflow: 'visible' }}>
      <rect width={w} height={h} fill='transparent' />
      <polyline points={a.map((p) => `${x(p[0])},${y(p[1])}`).join(' ')} fill='none' stroke={color} strokeWidth='1.6' strokeLinejoin='round' />
      <circle cx={x(on)} cy={y(values[on])} r={tip ? 4 : 2.6} fill={color} />
    </svg>
    {tip && <Tip at={tip} title={`${years[tip.i]}${suffix}`} rows={[{ name, color, value: `${f(values[tip.i], 1)}${unit}`, sub: d && `前${suffix}より ${d}` }]} />}
    </>
  );
}

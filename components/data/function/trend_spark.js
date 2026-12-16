'use client';
// ランキング表の中に置く、小さな推移グラフ。触ると年と数の吹き出しが出る。
// 縦の幅は1行ごとの最小〜最大（動きの形を見るためのもので、行どうしの高さは比べられない）。
import { memo } from 'react';
import { Tip, useTip } from '@/components/kaigo/Tip';

const W = 92;
const H = 26;
const fmt = (v) => Number(v).toLocaleString('ja-JP', { maximumFractionDigits: 3 });

/** points: [{y:年, v:数|null, r:順位}]（年の順）、year: 表で選んでいる年 */
function TrendSpark({ points, year, name, unit = '', color = '#257de0' }) {
  const { box, tip, setTip, onPointerLeave } = useTip();
  const a = points.filter((p) => p.v != null);
  if (a.length < 2) return null;
  const y0 = points[0].y;
  const y1 = points[points.length - 1].y;
  const vs = a.map((p) => p.v);
  const lo = Math.min(...vs);
  const hi = Math.max(...vs);
  // 調査の間隔がそろっていない項目もあるので、横の位置は年に合わせる
  const x = (p) => 5 + ((W - 10) * (p.y - y0)) / (y1 - y0 || 1);
  const y = (p) => (hi === lo ? H / 2 : 5 + (H - 10) * (1 - (p.v - lo) / (hi - lo)));
  const move = (e) => {
    const b = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - b.left) / b.width) * W;
    const p = a.reduce((m, q) => (Math.abs(x(q) - px) < Math.abs(x(m) - px) ? q : m));
    setTip({ p, x: b.left + (x(p) / W) * b.width, y: b.top + (y(p) / H) * b.height });
  };
  const on = tip ? tip.p : a.find((p) => p.y === year);
  const before = tip && a[a.indexOf(tip.p) - 1];
  const gap = before ? Math.round((tip.p.v - before.v) * 1000) / 1000 : 0;
  return (
    <>
      <svg width={W} height={H} ref={box} className='st-spark' aria-hidden='true' onPointerDown={move} onPointerMove={move} onPointerLeave={onPointerLeave}>
        <rect width={W} height={H} fill='transparent' />
        <polyline points={a.map((p) => `${x(p).toFixed(1)},${y(p).toFixed(1)}`).join(' ')} fill='none' stroke={color} strokeWidth='1.6' strokeLinejoin='round' strokeLinecap='round' />
        {on && <circle cx={x(on)} cy={y(on)} r={tip ? 4 : 3} fill={color} stroke='#fff' strokeWidth='1' />}
      </svg>
      {tip && (
        <Tip
          at={tip}
          title={`${tip.p.y}年`}
          rows={[
            {
              name,
              color,
              value: `${fmt(tip.p.v)}${unit}`,
              sub: [tip.p.r ? `${tip.p.r}位` : '', before ? `${before.y}年より ${gap > 0 ? '+' : gap < 0 ? '−' : '±'}${fmt(Math.abs(gap))}` : ''].filter(Boolean).join('　'),
            },
          ]}
        />
      )}
    </>
  );
}

export default memo(TrendSpark);

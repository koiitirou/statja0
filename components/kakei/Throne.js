'use client';
// 「日本一の年表」：毎年の1位の市を、帯の色で並べる
import * as React from 'react';
import { Tip, useTip } from '@/components/kaigo/Tip';
import { nf, reign } from './data';

// 1位になった回数の多い順に付ける色。5番目からは灰色
const COLORS = ['#257de0', '#eb6834', '#159c7c', '#eda100'];
const REST = '#b9c0cc';

/** rows: [{id, name, king:[市の番号], vals?:[1位の金額]}]、cities: [市の名前] */
export default function Throne({ rows, years, cities, unit = '円', link = true }) {
  const { box, tip, setTip, onPointerLeave } = useTip();
  const point = (e) => {
    const c = e.target.closest && e.target.closest('[data-y]');
    if (c) setTip({ r: Number(c.dataset.r), y: Number(c.dataset.y), x: e.clientX, y2: e.clientY });
    else if (e.type === 'pointerdown') setTip(null);
  };
  const T = tip && rows[tip.r];
  return (
    <div className='kk-throne' ref={box} onPointerDown={point} onPointerMove={point} onPointerLeave={onPointerLeave}>
      {rows.map((r, ri) => {
        const top = reign(r.king);
        const color = (k) => COLORS[top.findIndex((t) => t[0] === k)] || REST;
        return (
          <div className='kk-row' key={r.id}>
            {r.name && <div className='kk-name'>{link ? <a href={`/kakei/item/${r.id}`}>{r.name}</a> : r.name}</div>}
            <div>
              <div className='kk-strip' style={{ gridTemplateColumns: `repeat(${years.length}, 1fr)` }} role='img' aria-label={`${r.name || ''}の1位：${years.map((y, i) => `${y}年${r.king[i] == null ? 'なし' : cities[r.king[i]]}`).join('、')}`}>
                {years.map((y, i) => (
                  <i key={y} data-r={ri} data-y={i} className={r.king[i] === r.king[i - 1] ? 'same' : ''} style={{ background: r.king[i] == null ? '#eef0f5' : color(r.king[i]), opacity: T && tip.r === ri && r.king[i] !== r.king[tip.y] ? 0.35 : 1 }} />
                ))}
              </div>
              <div className='kk-who'>
                {top.slice(0, 4).map(([k, n]) => (
                  <span key={k}>
                    <i style={{ background: color(k) }} />
                    {cities[k]} {n}回
                  </span>
                ))}
                {top.length > 4 && (
                  <span>
                    <i style={{ background: REST }} />
                    ほか{top.length - 4}市
                  </span>
                )}
              </div>
            </div>
          </div>
        );
      })}
      <div className='kk-row kk-axis' aria-hidden='true'>
        {rows[0] && rows[0].name && <div />}
        <div>
          <span>{years[0]}年</span>
          <span>{years[Math.floor(years.length / 2)]}年</span>
          <span>{years[years.length - 1]}年</span>
        </div>
      </div>
      {T && (
        <Tip
          at={{ x: tip.x, y: tip.y2 }}
          title={`${years[tip.y]}年の1位${T.name ? `：${T.name}` : ''}`}
          rows={[{ name: T.king[tip.y] == null ? '該当なし' : cities[T.king[tip.y]], color: T.king[tip.y] == null ? null : COLORS[reign(T.king).findIndex((t) => t[0] === T.king[tip.y])] || REST, value: T.vals && T.vals[tip.y] != null ? `${nf(T.vals[tip.y], unit === '円' ? 0 : 2)}${unit}` : '' }]}
        />
      )}
    </div>
  );
}

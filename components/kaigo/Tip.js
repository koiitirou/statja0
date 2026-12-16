'use client';
// 介護のグラフの吹き出し。見た目はほかのページのグラフ（st-tip）と同じ。
// マウスは乗せている間、タッチは触った所に出し、外を触るかスクロールすると消える。
import * as React from 'react';
import { createPortal } from 'react-dom';

/** tip は {x, y, ...}（画面上の位置と、グラフごとの中身） */
export function useTip() {
  const box = React.useRef(null);
  const [tip, setTip] = React.useState(null);
  const open = tip != null;
  React.useEffect(() => {
    if (!open) return undefined;
    const close = () => setTip(null);
    const outside = (e) => box.current && !box.current.contains(e.target) && close();
    window.addEventListener('scroll', close, { passive: true, capture: true });
    document.addEventListener('pointerdown', outside);
    return () => {
      window.removeEventListener('scroll', close, { capture: true });
      document.removeEventListener('pointerdown', outside);
    };
  }, [open]);
  // 指を離したときにも leave が来るので、タッチでは消さない
  const onPointerLeave = (e) => e.pointerType === 'mouse' && setTip(null);
  return { box, tip, setTip, onPointerLeave };
}

/** rows: [{name, value, sub, color, on}] */
export function Tip({ at, title, rows, foot }) {
  const ref = React.useRef(null);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const { width: w, height: h } = el.getBoundingClientRect();
    const W = document.documentElement.clientWidth;
    const left = at.x + 14 + w < W - 6 ? at.x + 14 : at.x - 14 - w > 6 ? at.x - 14 - w : Math.max(6, (W - w) / 2);
    const top = at.y - h - 14 > 6 ? at.y - h - 14 : Math.min(at.y + 22, window.innerHeight - h - 6);
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
  });
  return createPortal(
    <div className='st-tip kg-tip' ref={ref} role='status'>
      <div className='st-tip-h'>{title}</div>
      {rows.map((r) => (
        <div className={`st-tip-r${r.on ? ' on' : ''}`} key={r.name}>
          {r.color && <i style={{ background: r.color }} />}
          <span className='n'>{r.name}</span>
          <b>{r.value}</b>
          {r.sub && <small>{r.sub}</small>}
        </div>
      ))}
      {foot && <div className='kg-tip-f'>{foot}</div>}
    </div>,
    document.body,
  );
}

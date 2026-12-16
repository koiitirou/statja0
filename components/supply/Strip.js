'use client';
import { STATUS, time } from './data';
import { since } from './status';

const scale = (first, last) => {
  const t0 = time(first);
  const span = time(last) - t0 || 1;
  return (d) => ((time(d) - t0) / span) * 100;
};

/** 帯の上に置く年の目盛り */
export function Axis({ first, last }) {
  const x = scale(first, last);
  const ys = [];
  for (let y = Number(first.slice(0, 4)) + 1; y <= Number(last.slice(0, 4)); y++) ys.push(y);
  const [fy, fm] = first.split('-').map(Number);
  return (
    <div className='sp-years' aria-hidden='true'>
      <span style={{ left: 0 }}>{fy}/{fm}</span>
      {ys.map((y) => <span key={y} className='y' style={{ left: `${x(`${y}-01-01`)}%` }}>{y}年</span>)}
      <span className='end'>いま</span>
    </div>
  );
}

/**
 * 品目1つの状況の移り変わり。runs: [[始まった日, 状況, 日付が確かなら1], …]
 * day: 縦線を引く日、onDay: 触れた位置の日を知らせる
 */
export default function Strip({ days, runs, day, onDay }) {
  const first = days[0];
  const last = days[days.length - 1];
  const x = scale(first, last);
  const pick = (e) => {
    if (!onDay || (e.type === 'pointermove' && e.pointerType !== 'mouse' && !e.buttons)) return;
    const b = e.currentTarget.getBoundingClientRect();
    const p = Math.min(Math.max((e.clientX - b.left) / b.width, 0), 1);
    onDay(new Date(time(first) + Math.round(((time(last) - time(first)) / 864e5) * p) * 864e5).toISOString().slice(0, 10));
  };
  const years = [];
  for (let y = Number(first.slice(0, 4)) + 1; y <= Number(last.slice(0, 4)); y++) years.push(`${y}-01-01`);
  return (
    <div className='sp-strip' role='img' aria-label={runs.map((r, i) => since(runs, i, days) + STATUS[r[1]].name).join('、')} onPointerMove={pick} onPointerDown={pick}>
      {runs.map((r, i) => {
        // 最後の記録日に変わったものも見えるよう、最低限の幅を付ける
        const left = Math.min(x(r[0]), 98.5);
        const right = i === runs.length - 1 ? 100 : Math.min(x(runs[i + 1][0]), 98.5);
        return <i key={r[0] + r[1]} style={{ left: `${left}%`, width: `${Math.max(right - left, 0)}%`, background: STATUS[r[1]].color }} />;
      })}
      {years.map((y) => <u key={y} style={{ left: `${x(y)}%` }} />)}
      {day && <em style={{ left: `${x(day)}%` }} />}
    </div>
  );
}

export const StripLegend = () => (
  <ul className='st-legend'>
    {['0', '1', '2', '3'].map((c) => (
      <li key={c}>
        <i style={{ background: STATUS[c].color }} />
        {STATUS[c].name}
      </li>
    ))}
  </ul>
);

'use client';
import { STATUS, jaDate, time } from './data';

/** 品目1つの状況の移り変わり。runs: [[始まった日, 状況, 日付が確かなら1], …] */
export default function Strip({ first, last, runs }) {
  const t0 = time(first);
  const span = time(last) - t0 || 1;
  const x = (d) => ((time(d) - t0) / span) * 100;
  const say = ([d, c, sure], i) => `${jaDate(d)}${i === 0 ? '時点で' : sure ? 'から' : 'までに'}${STATUS[c].name}`;
  return (
    <div className='sp-strip' role='img' aria-label={runs.map(say).join('、')}>
      {runs.map((r, i) => {
        // 最後の記録日に変わったものも見えるよう、最低限の幅を付ける
        const left = Math.min(x(r[0]), 98.5);
        const right = i === runs.length - 1 ? 100 : Math.min(x(runs[i + 1][0]), 98.5);
        return <i key={r[0] + r[1]} title={say(r, i)} style={{ left: `${left}%`, width: `${Math.max(right - left, 0)}%`, background: STATUS[r[1]].color }} />;
      })}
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

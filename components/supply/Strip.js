'use client';
import { STATUS, jaDate, time } from './data';

/** 品目1つの状況の移り変わり。次の記録までは同じ状況が続いたとみなして塗る */
export default function Strip({ days, h }) {
  const t0 = time(days[0]);
  const span = time(days[days.length - 1]) - t0 || 1;
  // 同じ状況が続くところは1本にまとめる
  const runs = [];
  [...h].forEach((c, i) => {
    const last = runs[runs.length - 1];
    if (last && last.c === c) last.to = i;
    else runs.push({ c, from: i, to: i });
  });
  const end = days.length - 1;
  const x = (i) => ((time(days[Math.min(i, end)]) - t0) / span) * 100;
  const label = runs.map((r) => `${jaDate(days[r.from])}から${STATUS[r.c].name}`).join('、');
  return (
    <div className='sp-strip' role='img' aria-label={label}>
      {runs.map((r, k) => {
        // 最後の記録日に変わったものも見えるよう、最低限の幅を付ける
        const left = Math.min(x(r.from), 98.5);
        const right = k === runs.length - 1 ? 100 : Math.min(x(r.to + 1), 98.5);
        return (
          <i
            key={r.from}
            title={`${jaDate(days[r.from])}〜${jaDate(days[r.to])}の記録：${STATUS[r.c].name}`}
            style={{ left: `${left}%`, width: `${Math.max(right - left, 0)}%`, background: STATUS[r.c].color }}
          />
        );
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

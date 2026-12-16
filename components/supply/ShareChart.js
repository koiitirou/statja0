'use client';
// 成分全体で、限定出荷・供給停止の品目がいくつあったか。触れた日に止まっていた会社名も出す。
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { STATUS, jaDate, time } from './data';
import { byMaker, statusAt } from './status';

function Tip({ active, payload, items }) {
  if (!active || !payload || !payload.length) return null;
  const p = payload[0].payload;
  return (
    <div className='st-tip sp-tip'>
      <div className='st-tip-h'>{jaDate(p.d)}（全{p.n}品目）</div>
      {['2', '1'].map((c) => {
        const L = items.filter((x) => statusAt(x.h, p.d) === c);
        if (!L.length) return null;
        const m = byMaker(L);
        return (
          <div key={c}>
            <div className='st-tip-r'>
              <i style={{ background: STATUS[c].color }} />
              <span className='n'>{STATUS[c].name}</span>
              <b>{L.length}品目</b>
            </div>
            <small>{m.slice(0, 6).map((x) => x[0]).join('、')}{m.length > 6 && ` ほか${m.length - 6}社`}</small>
          </div>
        );
      })}
      {p.a + p.b === 0 && <small>供給不足の品目なし</small>}
    </div>
  );
}

/** day: 縦線を引く日、onDay: 触れた日を知らせる */
export default function ShareChart({ d, day, onDay }) {
  const items = [...d.items, ...d.old];
  const first = d.days[0];
  const last = d.days[d.days.length - 1];
  const dates = [...new Set([...d.days, ...items.flatMap((x) => x.h.map((r) => r[0]))])].sort();
  const data = dates.map((day) => {
    const cs = items.map((x) => statusAt(x.h, day));
    const n = (c) => cs.filter((v) => v === c).length;
    return { d: day, t: time(day), a: n('1'), b: n('2'), n: cs.length - n('-') };
  });
  const ticks = [];
  for (let y = Number(first.slice(0, 4)); y <= Number(last.slice(0, 4)); y++)
    [0, 6].forEach((m) => {
      const t = Date.UTC(y, m, 1);
      if (t >= time(first) && t <= time(last)) ticks.push(t);
    });
  const top = Math.max(...data.map((x) => x.n));
  return (
    <ResponsiveContainer>
        <AreaChart
          data={data}
          margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
          onMouseMove={(e) => {
            const hit = e && e.activeLabel != null && data.find((x) => x.t === Number(e.activeLabel));
            if (hit) onDay(hit.d);
          }}
        >
          <CartesianGrid stroke='#e9edf3' vertical={false} />
          <XAxis dataKey='t' type='number' scale='time' domain={[time(first), time(last)]} ticks={ticks} tickFormatter={(t) => `${new Date(t).getUTCFullYear()}/${new Date(t).getUTCMonth() + 1}`} tick={{ fontSize: 11, fill: '#5b6474' }} tickLine={false} axisLine={{ stroke: '#cfd5df' }} />
          <YAxis width={34} domain={[0, top]} allowDecimals={false} tickCount={4} tick={{ fontSize: 11, fill: '#5b6474' }} tickLine={false} axisLine={false} />
          <Tooltip content={<Tip items={items} />} cursor={{ stroke: '#5b6474', strokeWidth: 1 }} wrapperStyle={{ zIndex: 1000, outline: 'none' }} />
          <Area type='stepAfter' dataKey='b' stackId='s' stroke='#fff' strokeWidth={1} fill={STATUS[2].color} fillOpacity={1} isAnimationActive={false} />
          <Area type='stepAfter' dataKey='a' stackId='s' stroke='#fff' strokeWidth={1} fill={STATUS[1].color} fillOpacity={1} isAnimationActive={false} />
          {day && <ReferenceLine x={time(day)} stroke='#111827' strokeWidth={1.5} />}
        </AreaChart>
    </ResponsiveContainer>
  );
}

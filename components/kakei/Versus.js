'use client';
// 入れかわった支出：2〜4項目の推移を並べる
import * as React from 'react';
import { Lines } from '@/components/kaigo/charts';

const C = ['#257de0', '#eb6834', '#159c7c', '#eda100'];

/** sets: [{title, note, items:[{id,name,values}]}] */
export default function Versus({ sets, years }) {
  const [k, setK] = React.useState(0);
  const s = sets[k];
  return (
    <div>
      <div className='st-chips' role='group' aria-label='くらべる支出'>
        {sets.map((x, i) => (
          <button key={x.title} type='button' className={i === k ? 'on' : ''} aria-pressed={i === k} onClick={() => setK(i)}>
            {x.title}
          </button>
        ))}
      </div>
      <p className='kg-note'>{s.note}</p>
      <Lines key={k} years={years} unit='円' digits={0} suffix='年' zero height={300} label={`${s.title}の支出の推移`} series={s.items.map((i, j) => ({ name: i.name, color: C[j], values: i.values }))} />
      <div className='st-chips' style={{ marginTop: 10 }}>
        {s.items.map((i) => (
          <a key={i.id} href={`/kakei/item/${i.id}`}>
            {i.name}の都市ランキング
          </a>
        ))}
      </div>
    </div>
  );
}

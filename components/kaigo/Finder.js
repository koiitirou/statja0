'use client';
import * as React from 'react';

/** 市区町村（保険者）を名前で探す。list: [[コード, 名前, 都道府県]] */
export default function Finder({ list }) {
  const [q, setQ] = React.useState('');
  const [p, setP] = React.useState('');
  const prefs = [...new Set(list.map((x) => x[2]))];
  const word = q.replace(/\s/g, '');
  const hit = word || p ? list.filter((x) => (!p || x[2] === p) && (x[2] + x[1]).includes(word)) : [];
  return (
    <div>
      <div className='st-filterbar'>
        <label>
          都道府県
          <select value={p} onChange={(e) => setP(e.target.value)}>
            <option value=''>すべて</option>
            {prefs.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          名前
          <input type='search' value={q} placeholder='例：札幌市' onChange={(e) => setQ(e.target.value)} />
        </label>
        {(word || p) && <span>{hit.length}件</span>}
      </div>
      <p className='kg-note'>いくつかの市町村が共同で介護保険を運営している地域は、「広域連合」「組合」などの名前で載っています。</p>
      <div className='st-chips'>
        {hit.slice(0, 120).map((x) => (
          <a key={x[0]} href={`/kaigo/area/${x[0]}`}>
            {p ? '' : `${x[2]} `}
            {x[1]}
          </a>
        ))}
      </div>
      {hit.length > 120 && <p className='kg-note'>ほかに{hit.length - 120}件あります。名前で絞り込んでください。</p>}
    </div>
  );
}

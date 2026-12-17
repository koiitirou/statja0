'use client';
// 市のページ：全項目の表（分野ごとに切り替え）
import * as React from 'react';
import { Spark } from '@/components/kaigo/charts';
import { val, sign } from './data';
import { useGcs } from '@/components/data/gcs';

/**
 * rows: [{id, n, g, lv, u, v:最新の金額, k:元データの行番号, r:最新の順位, q:3年平均の順位, x:全国比%}]
 * 各項目の推移（スパークライン）はページに入れず、ブラウザで src（GCS の市のデータ）から読む
 */
export default function ItemTable({ groups, rows, years, city, src }) {
  const d = useGcs(src);
  const [g, setG] = React.useState(groups[0][0]);
  const [q, setQ] = React.useState('');
  const L = years.length - 1;
  const w = q.trim();
  const hit = w ? rows.filter((r) => r.n.includes(w)) : rows.filter((r) => r.g === g);
  return (
    <div>
      <div className='st-chips' role='group' aria-label='分野'>
        {groups.map(([k, n]) => (
          <button key={k} type='button' className={!w && k === g ? 'on' : ''} aria-pressed={!w && k === g} onClick={() => { setQ(''); setG(k); }}>
            {n}
          </button>
        ))}
      </div>
      <div className='st-filterbar' style={{ marginTop: 10 }}>
        <label>
          項目の名前
          <input type='search' value={q} placeholder='例：コーヒー' onChange={(e) => setQ(e.target.value)} />
        </label>
        <span>{hit.length}項目</span>
      </div>
      <div className='st-scroll kk-tall'>
        <table className='st-mini kg-tbl kk-items'>
          <thead>
            <tr>
              <th>項目</th>
              <th>{years[L]}年</th>
              <th>全国との差</th>
              <th>順位</th>
              <th>3年平均の順位</th>
              <th>推移</th>
            </tr>
          </thead>
          <tbody>
            {hit.map((r) => (
              <tr key={r.id}>
                <td style={{ paddingLeft: w ? undefined : 8 + Math.max(0, r.lv - 1) * 9, fontWeight: r.lv < 4 ? 700 : 400 }}>
                  <a href={`/kakei/item/${r.id}`}>{r.n}</a>
                </td>
                <td>{val(r.v, r.u)}</td>
                <td>{sign(r.x)}</td>
                <td>{r.r ? `${r.r}位` : '－'}</td>
                <td>{r.q ? `${r.q}位` : '－'}</td>
                <td>
                  {d && d.rows[r.k] ? <Spark values={d.rows[r.k].s} years={years} name={`${city}の${r.n}`} unit={r.u} suffix='年' /> : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

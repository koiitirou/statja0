'use client';
// 世界ランキングの入口（/world）の一覧：統計ごとの1〜4位の国。分野のボタンと名前で絞り込める。
import { useMemo, useState } from 'react';
import Link from 'next/link';

const STEP = 100;
const nfkc = (s) => s.normalize('NFKC').toLowerCase();
const MUL = { K: 1e3, M: 1e6, B: 1e9, T: 1e12 };
const UNITS = [[1e16, '京'], [1e12, '兆'], [1e8, '億'], [1e4, '万']];
// データの数は「8M」「307B」のように丸めた形で入っている。日本の数え方（万・億・兆）に直す
const jp = (s) => {
  const m = /^(-?[\d.]+)([KMBT])$/.exec(String(s).replace(/\s/g, ''));
  if (!m) return s;
  const n = Number(m[1]) * MUL[m[2]];
  const u = UNITS.find(([v]) => Math.abs(n) >= v);
  return u ? `${(n / u[0]).toLocaleString('ja-JP', { maximumFractionDigits: 1 })}${u[1]}` : n.toLocaleString('ja-JP');
};
const RANKS = ['c1', 'c2', 'c3', 'c4'];

/** data: [{ t: [統計名, ID, 分野], y: 年, c1〜c4: [国名, 国コード, 値] }]、topics: 分野名の並び */
export default function WorldRankList({ data, topics }) {
  const [topic, setTopic] = useState('');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState(null); // { key, dir }。null は元の並び
  const [shown, setShown] = useState(STEP);
  const reset = (f) => (v) => {
    f(v);
    setShown(STEP);
  };
  const rows = useMemo(() => {
    const w = nfkc(q.trim());
    const L = data.filter((r) => (!topic || r.t[2] === topic) && (!w || nfkc(r.t[0]).includes(w) || RANKS.some((k) => nfkc(r[k][0]).includes(w))));
    if (!sort) return L;
    const val = (r) => (sort.key === 'y' ? r.y : r[sort.key][0]);
    return [...L].sort((a, b) => (sort.key === 'y' ? val(a) - val(b) : val(a).localeCompare(val(b), 'ja')) * sort.dir);
  }, [data, topic, q, sort]);
  const by = (key) => {
    setSort((s) => (s && s.key === key ? { key, dir: -s.dir } : { key, dir: key === 'y' ? -1 : 1 }));
    setShown(STEP);
  };
  const Th = ({ k, children }) => (
    <th className={k === 'y' ? 'y' : undefined} aria-sort={sort && sort.key === k ? (sort.dir > 0 ? 'ascending' : 'descending') : undefined}>
      <button type='button' className={sort && sort.key === k ? 'on' : undefined} title={k === 'y' ? '年で並べ替える' : `${children}の国名で並べ替える`} onClick={() => by(k)}>
        {children}
        <span className='st-sort'>{sort && sort.key === k ? (sort.dir > 0 ? '▲' : '▼') : '↕'}</span>
      </button>
    </th>
  );
  const list = rows.slice(0, shown);
  return (
    <section id='list'>
      <h2 className='st-h2'>各統計の世界各国ランキング【国別順位】</h2>
      <div className='st-chips hp-nics' role='group' aria-label='分野'>
        <button type='button' className={topic === '' ? 'on' : undefined} aria-pressed={topic === ''} onClick={() => reset(setTopic)('')}>
          すべて
        </button>
        {topics.map((n) => (
          <button key={n} type='button' className={topic === n ? 'on' : undefined} aria-pressed={topic === n} onClick={() => reset(setTopic)(n)}>
            {n}
          </button>
        ))}
      </div>
      <div className='st-filterbar'>
        <label className='grow'>
          統計・国名 <input type='search' value={q} placeholder='例：人口、GDP、日本' onChange={(e) => reset(setQ)(e.target.value)} />
        </label>
        <span>{rows.length.toLocaleString('ja-JP')}件</span>
      </div>
      <div className='dr-scroll'>
        <table className='st-full dr-table wr-table'>
          <thead>
            <tr>
              <th className='t'>統計</th>
              <Th k='c1'>1位</Th>
              <Th k='c2'>2位</Th>
              <Th k='c3'>3位</Th>
              <Th k='c4'>4位</Th>
              <Th k='y'>年</Th>
            </tr>
          </thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.t[1]}>
                <td className='t'>
                  <Link prefetch={false} href={`/world/${r.t[1]}`}>
                    {r.t[0]}
                  </Link>
                  <small>{r.t[2]}</small>
                </td>
                {RANKS.map((k, i) => (
                  <td key={k} className='c'>
                    <span className={`st-rank r${i < 3 ? i + 1 : ''}`}>{i + 1}</span>
                    <span className='n'>
                      <img src={`/img/wlogo2/${r[k][1]}.png`} width={18} height={12} alt='' loading='lazy' />
                      <Link prefetch={false} href={`/country/${r[k][1]}`}>
                        {r[k][0]}
                      </Link>
                    </span>
                    <b>{jp(r[k][2])}</b>
                  </td>
                ))}
                <td className='y'>{r.y}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!rows.length && <p className='st-note'>当てはまる統計がありません。</p>}
      {rows.length > shown && (
        <button type='button' className='st-more' onClick={() => setShown(shown + STEP)}>
          さらに{Math.min(STEP, rows.length - shown)}件を表示（残り{(rows.length - shown).toLocaleString('ja-JP')}件）
        </button>
      )}
      <p className='st-note'>
        統計ごとに、いちばん新しい年の1〜4位の国と数を並べています。統計名を押すと全部の国の順位と推移、国名を押すとその国のページへ移ります。数は上から2〜3けたに丸めたものです（例：1.2億、3,070億）。見出しの「1位」などを押すと国名の順、「年」を押すと新しい順に並べ替わります。
      </p>
    </section>
  );
}

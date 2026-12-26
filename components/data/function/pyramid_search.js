'use client';
// 人口ピラミッドのページ上部の「人口ピラミッドを調べる」。世界・都道府県・市区町村を切り替えて、名前で探す。
// 市区町村の一覧（1,810件）は、その枠を開いたときに読む。
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import pop_path from '@/components/pop/pop_path.json';
import jpop_path1 from '@/components/pop/jpop_path1.json';

const KINDS = [
  ['wo', '世界'],
  ['jp', '都道府県'],
  ['sh', '市区町村'],
];
const MAX = 60;
const nfkc = (s) => s.normalize('NFKC').toLowerCase();
const WORLD = pop_path.map(({ params: p }) => ({ id: p.iso2, name: p.jpni, row: p.akas }));
const ROWS = [...new Set(WORLD.map((c) => c.row))];
const PREFS = jpop_path1.map(({ params: p }) => ({ id: p.iso2, name: p.jpni }));

/** res3: いま開いているページの項目（pop_path などの1件） */
export default function PyramidSearch({ res3 }) {
  const p0 = res3 ? res3.params : null;
  const [kind, setKind] = useState(p0 ? p0.cl : 'wo');
  const [q, setQ] = useState('');
  const [row, setRow] = useState(p0 && p0.cl === 'wo' && p0.akas ? p0.akas : 'ナ');
  const [pref, setPref] = useState(p0 && p0.cl === 'sh' ? p0.jpni : p0 && p0.cl === 'jp' && p0.iso2 !== '0' ? p0.jpni : '北海道');
  const [towns, setTowns] = useState(null);
  useEffect(() => {
    if (kind !== 'sh' || towns) return;
    import('@/components/pop/jpop_path2.json').then(({ default: j }) => setTowns(j.map(({ params: p }) => ({ id: p.iso2, name: p.kata, pref: p.jpni }))));
  }, [kind, towns]);

  const w = nfkc(q.trim());
  const list = useMemo(() => {
    if (kind === 'wo') return w ? WORLD.filter((c) => nfkc(c.name).includes(w) || nfkc(c.id) === w) : WORLD.filter((c) => c.row === row);
    if (kind === 'jp') return w ? PREFS.filter((c) => nfkc(c.name).includes(w)) : PREFS;
    if (!towns) return [];
    return w ? towns.filter((c) => nfkc(c.name).includes(w) || nfkc(c.pref + c.name).includes(w)) : towns.filter((c) => c.pref === pref);
  }, [kind, w, row, pref, towns]);
  const shown = w ? list.slice(0, MAX) : list;
  const hint = kind === 'wo' ? '例：日本、アメリカ' : kind === 'jp' ? '例：大阪' : '例：天王寺区、横浜市';

  return (
    <section className='st-card ps-box' aria-label='人口ピラミッドを調べる'>
      <h2 className='st-h2'>人口ピラミッドを調べる</h2>
      <div className='st-filterbar'>
        <span className='st-chips' role='group' aria-label='種類'>
          {KINDS.map(([k, t]) => (
            <button key={k} type='button' className={kind === k ? 'on' : undefined} aria-pressed={kind === k} onClick={() => setKind(k)}>
              {t}
            </button>
          ))}
        </span>
        <label className='grow'>
          名前 <input type='search' value={q} placeholder={hint} onChange={(e) => setQ(e.target.value)} />
        </label>
        {kind === 'sh' && !w && (
          <label>
            都道府県{' '}
            <select value={pref} onChange={(e) => setPref(e.target.value)}>
              {PREFS.filter((c) => c.id !== '0').map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {kind === 'wo' && !w && (
        <div className='st-chips ps-rows' role='group' aria-label='国名の行'>
          {ROWS.map((r) => (
            <button key={r} type='button' className={row === r ? 'on' : undefined} aria-pressed={row === r} onClick={() => setRow(r)}>
              {r}
            </button>
          ))}
        </div>
      )}
      {kind === 'sh' && !towns ? (
        <p className='st-note'>市区町村の一覧を読み込んでいます…</p>
      ) : (
        <div className='st-chips ps-list'>
          {shown.map((c) => (
            <Link key={c.id} prefetch={false} href={`/pyramid/${c.id}`} className={p0 && p0.iso2 === c.id ? 'on' : undefined} aria-current={p0 && p0.iso2 === c.id ? 'page' : undefined}>
              {kind === 'sh' && w ? `${c.pref} ${c.name}` : c.name}
            </Link>
          ))}
        </div>
      )}
      {!shown.length && !(kind === 'sh' && !towns) && <p className='st-note'>当てはまるものがありません。</p>}
      {list.length > shown.length && <p className='st-note'>{list.length}件のうち{MAX}件を出しています。名前を続けて入れると絞り込めます。</p>}
    </section>
  );
}

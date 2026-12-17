'use client';
// 薬効分類・病気ごとの処方薬ランキングに出す「いまの出荷状況」。
// まず now.json で供給不足のある成分を調べ、その成分のファイルだけを読む（新しいデータは作らない）。
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { server } from '@/components/config';
import { useSupply } from './data';
import { SOURCE_URL, STATUS, isDrugFile, isShort, jaDate } from './status';

const FOLD = 8;
const nfkc = (s) => s.normalize('NFKC').replace(/\s/g, '');
const read = (gid) =>
  fetch(`${server}/supply/drug/${gid}.json`)
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((d) => (isDrugFile(d) ? d : Promise.reject(new Error('形が違う'))));

/** gids: この表にある成分のID。戻り値：undefined 読み込み中 / null 失敗 / { date, gens, of, gen } */
export function useClassSupply(gids) {
  const now = useSupply('now');
  const key = gids.join();
  const [got, setGot] = useState(undefined);
  useEffect(() => {
    if (now === undefined) return undefined;
    if (!now || !Array.isArray(now.list)) {
      setGot(null);
      return undefined;
    }
    let alive = true;
    const own = new Set(key.split(','));
    const hit = now.list.filter((x) => own.has(x.id) && x.b[0] > 0);
    Promise.all(hit.map((x) => read(x.id)))
      .then((ds) =>
        ds.map((d, i) => {
          const items = d.items.map((x) => ({ id: x.id, n: x.n, c: x.h[x.h.length - 1][1] }));
          const n = (c) => items.filter((x) => x.c === c).length;
          return { gid: hit[i].id, name: hit[i].n, items, all: items.length, 1: n('1'), 2: n('2') };
        }),
      )
      .then((gens) => alive && setGot({ date: now.date, gens: gens.filter((g) => g[1] + g[2] > 0) }))
      .catch(() => alive && setGot(null));
    return () => {
      alive = false;
    };
  }, [now, key]);
  return useMemo(() => {
    if (!got) return got;
    const ids = new Map();
    const names = new Map();
    got.gens.forEach((g) =>
      g.items.forEach((x) => {
        if (!isShort(x.c)) return;
        if (x.id) ids.set(String(x.id), x.c);
        else names.set(`${g.gid} ${nfkc(x.n)}`, x.c);
      }),
    );
    return {
      ...got,
      /** 商品の状況（'1' 出荷調整 / '2' 供給停止 / undefined） */
      of: (id, name, gid) => ids.get(String(id)) || names.get(`${gid} ${nfkc(name)}`),
      gen: new Map(got.gens.map((g) => [g.gid, g])),
    };
  }, [got]);
}

export const Badge = ({ c, n }) => (
  <span className='sp-badge'>
    <i style={{ background: STATUS[c].color }} />
    {STATUS[c].short}
    {n ? <b>{n}</b> : null}
  </span>
);

/** 成分ごとに、何品目が供給不足かを棒で並べる */
export default function ClassSupply({ data, name, total }) {
  const [open, setOpen] = useState(false);
  const gens = useMemo(() => (data ? [...data.gens].sort((a, b) => (b[1] + b[2]) / b.all - (a[1] + a[2]) / a.all || b.all - a.all) : []), [data]);
  const sum = (c) => gens.reduce((s, g) => s + g[c], 0);
  return (
    <section className='st-card' id='supply'>
      <h2 className='st-h2'>{name}の出荷状況（出荷調整・供給停止）</h2>
      {data === undefined && <p className='st-note'>出荷状況を読み込んでいます…</p>}
      {data === null && <p className='st-note'>出荷状況を読み込めませんでした。</p>}
      {data && (
        <p className='sp-gens-lead'>
          {jaDate(data.date)}の記録で、
          {gens.length ? (
            <>
              {total}成分のうち<b>{gens.length}成分</b>に供給不足の品目があります（
              {[1, 2].filter(sum).map((c, i) => (
                <span key={c}>
                  {i > 0 && '、'}
                  {STATUS[c].name} <b>{sum(c)}品目</b>
                </span>
              ))}
              ）。
            </>
          ) : (
            <>出荷調整（限定出荷）・供給停止の品目は見つかりませんでした。</>
          )}
        </p>
      )}
      {gens.length > 0 && (
        <>
          <ul className='sp-gens'>
            {(open ? gens : gens.slice(0, FOLD)).map((g) => (
              <li key={g.gid}>
                <Link prefetch={false} href={`/ndb/prescription/sum_${g.gid}#supply`}>
                  {g.name}
                </Link>
                <span className='n'>
                  {g.all}品目中 <b>{g[1] + g[2]}</b>
                </span>
                <span className='bar' role='img' aria-label={`出荷調整${g[1]}品目、供給停止${g[2]}品目、そのほか${g.all - g[1] - g[2]}品目`}>
                  {[2, 1].map((c) => g[c] > 0 && <i key={c} style={{ flex: g[c], background: STATUS[c].color }} />)}
                  {g.all > g[1] + g[2] && <i style={{ flex: g.all - g[1] - g[2] }} />}
                </span>
              </li>
            ))}
          </ul>
          {gens.length > FOLD && (
            <button type='button' className='st-more' onClick={() => setOpen(!open)}>
              {open ? '少なく表示' : `ほかの${gens.length - FOLD}成分も表示`}
            </button>
          )}
          <p className='sp-gens-key'>
            <Badge c='2' />
            <Badge c='1' />
            <span className='sp-badge'>
              <i style={{ background: '#dfe4ec' }} />
              そのほか（通常出荷など）
            </span>
          </p>
        </>
      )}
      <p className='st-note'>
        出典：<a href={SOURCE_URL} target='_blank' rel='noopener noreferrer'>厚生労働省「医療用医薬品供給状況」</a>を加工して作成。全体の動きは<Link prefetch={false} href='/supply'>薬の出荷調整・供給停止の一覧</Link>で見られます。
      </p>
    </section>
  );
}

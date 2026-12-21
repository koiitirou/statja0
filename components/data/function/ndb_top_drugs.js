'use client';
// 処方薬トップの成分ランキング（売上・処方数）。最新年度の上位だけをページに載せている。
import { useState } from 'react';
import Link from 'next/link';
import { yen } from '@/components/data/function/ndb_insight';

const KBN = { all: 'すべて', nai: '内服', gai: '外用', tyu: '注射' };
const FOLD = 10;

function Table({ id, title, note, sets, main }) {
  const keys = Object.keys(sets);
  const [kbn, setKbn] = useState(keys[0]);
  const [open, setOpen] = useState(false);
  const list = sets[kbn] || [];
  const rows = open ? list : list.slice(0, FOLD);
  const max = list.length ? list[0][main] : 0;
  const val = {
    sls: (r) => yen(r.sls) || '—',
    sum: (r) => (r.sum > 0 ? Math.round(r.sum).toLocaleString('ja-JP') : '—'),
  };
  const other = main === 'sls' ? 'sum' : 'sls';
  const head = { sls: '売上', sum: '処方数' };
  return (
    <section className='st-card' id={id}>
      <h2 className='st-h2'>{title}</h2>
      <div className='st-filterbar'>
        <span className='st-chips'>
          {keys.map((k) => (
            <button key={k} type='button' className={kbn === k ? 'on' : undefined} aria-pressed={kbn === k} onClick={() => setKbn(k)}>
              {KBN[k]}
            </button>
          ))}
        </span>
      </div>
      <div className='nt-scroll'>
        <table className='st-full nt-table'>
          <thead>
            <tr>
              <th>順位</th>
              <th className='name'>成分（代表的な商品名）</th>
              <th>{head[main]}</th>
              <th>{head[other]}</th>
              <th className='name'>薬効分類</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.id}>
                <td><span className={`st-rank r${i < 3 ? i + 1 : ''}`}>{i + 1}</span></td>
                <td className='name'>
                  <Link prefetch={false} href={`/ndb/prescription/sum_${r.id}`}>{r.name}</Link>
                  {r.rep && (
                    <small>
                      <Link prefetch={false} href={`/ndb/prescription/sum_${r.rep[1]}`}>{r.rep[0]}</Link>
                    </small>
                  )}
                </td>
                <td className='main'>
                  <div className='st-vbar'>
                    <b>{val[main](r)}</b>
                    <span className='track'><i style={{ width: `${max > 0 ? Math.max(0, Math.min(100, (r[main] / max) * 100)) : 0}%` }} /></span>
                  </div>
                </td>
                <td>{val[other](r)}</td>
                <td className='name'>
                  <Link prefetch={false} href={`/ndb/${r.eid}`}>{r.enm}</Link>
                  {kbn === 'all' && <small>{KBN[r.kbn]}</small>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {list.length > FOLD && (
        <button type='button' className='st-more' onClick={() => setOpen(!open)}>
          {open ? `上位${FOLD}件だけ表示` : `${list.length}位まで表示`}
        </button>
      )}
      <p className='st-note'>{note}</p>
    </section>
  );
}

export default function NdbTopDrugs({ drugs }) {
  if (!drugs) return null;
  const rep = '商品名は、その成分の先発品のうち売上が最も多いもの（先発品が無いときは後発品を含めて最も多いもの）です。';
  return (
    <>
      <Table
        id='top-sales'
        main='sls'
        title={`売上の多い成分ランキング（${drugs.year}年度）`}
        sets={drugs.sls}
        note={`売上は処方数×薬価で計算しています。${rep}`}
      />
      <Table
        id='top-count'
        main='sum'
        title={`処方数の多い成分ランキング（${drugs.year}年度）`}
        sets={drugs.sum}
        note={`処方数の単位は錠・g・mL・瓶など薬によって違います（同じ区分の中でも違うことがあります）。${rep}`}
      />
    </>
  );
}

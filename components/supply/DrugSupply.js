'use client';
// 処方薬ページに出す「出荷状況の推移」。成分ごとの JSON をブラウザで読む。データが無い成分では何も出さない。
import Link from 'next/link';
import CsvButtons from '@/components/CsvButtons';
import Strip, { StripLegend } from './Strip';
import { SOURCE_URL, STATUS, jaDate, jaMonth, useSupply } from './data';

const csvRows = (d) => [
  ['成分', 'YJコード', '品目', '会社', '記録日', '状況'],
  ...d.items.flatMap((x) => [...x.h].map((c, i) => [d.name, x.y, x.n, x.m, d.days[i], STATUS[c].name])),
  [],
  ['出典：厚生労働省「医療用医薬品供給状況」を加工して作成（統計リアル https://statja.com）'],
];

/** gid: 成分ID（例 6131001_nai）、own: 商品ページなら商品ID（その品目を目立たせる） */
export default function DrugSupply({ gid, own }) {
  const d = useSupply(`item/${gid}`);
  if (!d || !d.items.length) return null;
  const [a0, n0] = d.sum[0];
  const [a1, n1] = d.sum[d.sum.length - 1];
  const last = d.days[d.days.length - 1];
  return (
    <section className='st-card' id='supply'>
      <h2 className='st-h2'>{d.name}の出荷状況の推移</h2>
      <p>
        {jaDate(last)}時点で、{n1}品目のうち<strong>{a1}品目</strong>が供給不足（限定出荷・供給停止）です。
        {n0 > 0 && `${jaMonth(d.days[0])}は${n0}品目のうち${a0}品目でした。`}
      </p>
      <StripLegend />
      <div className='sp-scroll'>
        <table className='sp-table sp-items'>
          <thead>
            <tr>
              <th>品目</th>
              <th>
                <span className='sp-axis'>
                  <span>{jaMonth(d.days[0])}</span>
                  <span>{jaMonth(last)}</span>
                </span>
              </th>
              <th>いまの状況</th>
            </tr>
          </thead>
          <tbody>
            {d.items.map((x) => (
              <tr key={x.y} className={own && x.id === own ? 'own' : undefined}>
                <td>
                  {x.id && x.id !== own ? <Link prefetch={false} href={`/ndb/prescription/sum_${x.id}`}>{x.n}</Link> : x.n}
                  <small>{x.m}</small>
                </td>
                <td>
                  <Strip days={d.days} h={x.h} />
                </td>
                <td>
                  <span className='sp-now'>
                    <i style={{ background: STATUS[x.h[x.h.length - 1]].color }} />
                    {x.s}
                  </span>
                  {x.r && <small>理由：{x.r}</small>}
                  {x.p && <small>解除の見込み：{x.p}</small>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <CsvButtons items={[{ label: '出荷状況の推移', filename: `${d.name}_出荷状況の推移.csv`, rows: () => csvRows(d) }]} />
      <p className='sp-note'>
        記録のある{d.days.length}日分をつないでいます。次の記録までは同じ状況が続いたとみなしているため、変わった日は正確ではありません（特に2026年9月より前）。
        いまの一覧に無い品目は出していません。出典：<a href={SOURCE_URL}>厚生労働省「医療用医薬品供給状況」</a>を加工。
        <Link href='/supply'>薬全体の供給の推移を見る →</Link>
      </p>
    </section>
  );
}

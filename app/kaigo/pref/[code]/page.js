import Link from 'next/link';
import { notFound } from 'next/navigation';
import Shell, { meta } from '@/components/kaigo/Shell';
import { Lines, Spark, Stack } from '@/components/kaigo/charts';
import { LeadBox } from '@/components/ui';
import { kaigo, nf, pct, gap, signed } from '@/components/kaigo/data';
import { FAC, facCols } from '@/components/kaigo/facility';

export const revalidate = false;
export const dynamicParams = true;
export const generateStaticParams = async () => [];

export async function generateMetadata({ params }) {
  const { code } = await params;
  const d = await kaigo(`pref/${code}`);
  if (!d) return { title: '介護の統計' };
  return meta(`${d.name}の介護の統計【要介護認定・認知症・施設の推移】`, `${d.name}で新しく要介護認定を申請した人の、要介護度、認知症、介助の必要な割合を、全国と比べて年ごとにまとめました。`, `/kaigo/pref/${code}`);
}

export default async function PrefPage({ params }) {
  const { code } = await params;
  const [d, ix, fa, ar] = await Promise.all([kaigo(`pref/${code}`), kaigo('index'), kaigo('facility'), kaigo('areas')]);
  if (!d || !ix || !fa || !ar || code === '00') notFound();
  const L = ix.years.length - 1;
  const z = ix.years[L];
  const item = (id) => ix.items.find((i) => i.id === id);
  // 「申請の種類」だけは件数が分母なので、ほかの割合と並べない
  const rows = ix.items.filter((i) => i.id !== '1' && d.items[i.id] && d.items[i.id][0][L] != null).map((i) => ({ i, s: d.items[i.id][0], rank: d.items[i.id][1] }));
  const order = rows.filter((r) => r.i.f[L] >= 5).sort((a, b) => b.s[L] / b.i.f[L] - a.s[L] / a.i.f[L]);
  const say = (r) => `<<${r.i.focus}|/kaigo/item/${r.i.id}>>（${pct(r.s[L])}、全国${pct(r.i.f[L])}）`;
  const high = order.filter((r) => r.s[L] > r.i.f[L]).slice(0, 3);
  const low = order.filter((r) => r.s[L] < r.i.f[L]).slice(-3).reverse();
  const firsts = rows.filter((r) => r.rank === 1).length;
  const lines = [
    `${z}年度に${d.name}で新しく申請した人のうち、要介護3以上と判定されたのは**${pct(d.items['5'][0][L])}**（全国${pct(item('5').f[L])}）で、47都道府県の中で高いほうから${d.items['5'][1]}番目です。`,
    high.length && `全国と比べて割合が高いのは、${high.map(say).join('、')}です。`,
    low.length && `全国と比べて割合が低いのは、${low.map(say).join('、')}です。`,
    firsts > 0 && `${rows.length}項目のうち**${firsts}項目**で、割合が全国で最も高くなっています。`,
  ].filter(Boolean);
  const near = ar.list.filter((a) => a.p === d.name);
  return (
    <Shell title={`${d.name}の介護の統計【${ix.years[0]}〜${z}年度】`} crumbs={[{ name: d.name }]}>
      <LeadBox title={`${d.name}の要点（${z}年度）`} lines={lines} />
      <div className='st-two' style={{ marginTop: 16 }}>
        {['5', '15'].map((id) => (
          <section className='st-card' key={id}>
            <h2 className='st-h2'>{item(id).focus}</h2>
            <Lines
              years={ix.years}
              series={[
                { name: d.name, color: '#257de0', values: d.items[id][0] },
                { name: '全国', color: '#5b6474', values: item(id).f },
              ]}
              label={`${d.name}と全国の推移`}
            />
          </section>
        ))}
      </div>
      <section className='st-card'>
        <h2 className='st-h2'>介護施設の利用者数</h2>
        <Stack cols={facCols(fa, code)} keys={FAC} label={`${d.name}の施設の利用者数`} />
      </section>
      <section className='st-card'>
        <h2 className='st-h2'>{rows.length}項目を、全国と比べる</h2>
        <div className='st-scroll' style={{ maxHeight: 640 }}>
          <table className='st-mini kg-tbl'>
            <caption>{z}年度に新しく申請した人に占める割合。変化は{ix.years[0]}年度からのポイント</caption>
            <thead>
              <tr>
                <th>項目</th>
                <th>{d.name}</th>
                <th>全国</th>
                <th>高い順</th>
                <th>推移</th>
                <th>変化</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.i.id}>
                  <td className='name'>
                    <Link href={`/kaigo/item/${r.i.id}`} prefetch={false}>
                      {r.i.focus}
                    </Link>
                  </td>
                  <td>
                    <b>{pct(r.s[L])}</b>
                  </td>
                  <td>{pct(r.i.f[L])}</td>
                  <td>{r.rank}位</td>
                  <td>
                    <Spark values={r.s} years={ix.years} name={r.i.focus} />
                  </td>
                  <td>{signed(gap(r.s), '')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className='kg-note'>年齢の構成の違いはそろえていません。調査や判定のしかたの地域差も含まれます。</p>
      </section>
      <section className='st-card'>
        <h2 className='st-h2'>
          {d.name}の市区町村など（{near.length}か所）
        </h2>
        <div className='st-chips'>
          {near.map((a) => (
            <Link key={a.c} href={`/kaigo/area/${a.c}`} prefetch={false}>
              {a.n}
              {a.v[L] != null && <small> {nf(a.v[L])}人</small>}
            </Link>
          ))}
        </div>
        <p className='kg-note'>人数は、{z}年度に新しく申請した人です。</p>
      </section>
    </Shell>
  );
}

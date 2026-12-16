import { notFound } from 'next/navigation';
import Shell, { meta } from '@/components/kaigo/Shell';
import People100 from '@/components/kaigo/People100';
import { series, ORDER, KEYS } from '@/components/kaigo/track';
import { Lines } from '@/components/kaigo/charts';
import { LeadBox } from '@/components/ui';
import { kaigo, LEVELS, nf } from '@/components/kaigo/data';

export const revalidate = false;
export const metadata = meta(
  '要介護度は何年でどう変わる？6年後までの追跡【2017〜2023年度】',
  '要支援1から要介護5まで、認定を受けた人が1年後から6年後にどの要介護度になったかを、介護DBオープンデータの追跡表から図にしました。',
  '/kaigo/flow',
);

const RANK = ['非該当', ...LEVELS];
const p = (v) => `${v.toFixed(1)}%`;

/** その要介護度だった人が n 年後に、軽く・同じ・重く・終了になった割合 */
function after(flow, lv, n) {
  const v = series(flow, lv)[n];
  const t = v.reduce((a, x) => a + x, 0);
  const i = ORDER.indexOf(lv);
  const s = (a, b) => (v.slice(a, b).reduce((x, y) => x + y, 0) / t) * 100;
  return { light: s(0, i), same: s(i, i + 1), heavy: s(i + 1, ORDER.length - 1), end: s(ORDER.length - 1, ORDER.length) };
}

export default async function FlowPage() {
  const fl = await kaigo('flow');
  if (!fl) notFound();
  const A = fl.flow['2017'];
  const B = fl.flow['2018'];
  // 更新の申請で、前の認定より軽く・同じ・重くなった割合
  const ren = fl.years.map((y) => {
    const c = [0, 0, 0];
    Object.entries(fl.renew[y].更新).forEach(([a, to]) => {
      if (!LEVELS.includes(a)) return;
      Object.entries(to).forEach(([b, v]) => {
        if (RANK.includes(b)) c[Math.sign(RANK.indexOf(b) - RANK.indexOf(a)) + 1] += v || 0;
      });
    });
    const t = c[0] + c[1] + c[2];
    return c.map((x) => (x / t) * 100);
  });
  const L = ren.length - 1;
  const [s1, k1, k5] = ['要支援1', '要介護1', '要介護5'].map((l) => after(A, l, 6));
  return (
    <Shell title='要介護度は、その後どう変わるか【6年後までの追跡】' crumbs={[{ name: '要介護度のその後' }]}>
      <LeadBox
        title='追跡の要点（2017年度 → 2023年度）'
        lines={[
          `2017年度に要支援1だった人は、6年後に**${p(s1.heavy)}**が重くなり、${p(s1.same)}が要支援1のまま、${p(s1.end)}は認定が終わっていました。`,
          `要介護1だった人は、6年後に**${p(k1.heavy)}**が重くなり、${p(k1.light)}は軽くなりました。`,
          `要介護5だった人で、6年後も認定が続いていたのは**${p(100 - k5.end)}**です。`,
        ]}
      />
      <section className='st-card'>
        <h2 className='st-h2'>100人で見る、6年間の変化</h2>
        <People100 flow={A} />
      </section>
      <section className='st-card'>
        <h2 className='st-h2'>要介護度ごとの、6年後の姿</h2>
        <div className='st-scroll' style={{ maxHeight: 'none' }}>
          <table className='st-mini kg-tbl'>
            <caption>2017年度の要介護度別、2023年度の割合（%）。青い欄は、はじめと同じ要介護度のままだった人</caption>
            <thead>
              <tr>
                <th>はじめ</th>
                <th>人数</th>
                {KEYS.map((k) => (
                  <th key={k.name}>{k.name.replace(/（.*/, '')}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {LEVELS.map((l) => {
                const v = series(A, l)[6];
                const t = v.reduce((a, x) => a + x, 0);
                return (
                  <tr key={l}>
                    <td>{l}</td>
                    <td>{nf(A.after['1'][l][0])}</td>
                    {v.map((x, i) => (
                      <td key={ORDER[i]} style={ORDER[i] === l ? { background: '#e3e9ff', fontWeight: 700 } : undefined}>
                        {((x / t) * 100).toFixed(1)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      <div className='st-two' style={{ marginTop: 16 }}>
        <section className='st-card'>
          <h2 className='st-h2'>1年あとから追うと、違うか</h2>
          <p className='kg-note'>2017年度から追った人と、2018年度から追った人を、同じ「5年後」で比べました。</p>
          <div className='st-scroll' style={{ maxHeight: 'none' }}>
            <table className='st-mini kg-tbl'>
              <thead>
                <tr>
                  <th rowSpan='2'>はじめ</th>
                  <th colSpan='2'>重くなった</th>
                  <th colSpan='2'>認定が終わった</th>
                </tr>
                <tr>
                  <th>2017年度〜</th>
                  <th>2018年度〜</th>
                  <th>2017年度〜</th>
                  <th>2018年度〜</th>
                </tr>
              </thead>
              <tbody>
                {LEVELS.map((l) => {
                  const [a, b] = [after(A, l, 5), after(B, l, 5)];
                  return (
                    <tr key={l}>
                      <td>{l}</td>
                      <td>{l === '要介護5' ? '－' : p(a.heavy)}</td>
                      <td>{l === '要介護5' ? '－' : p(b.heavy)}</td>
                      <td>{p(a.end)}</td>
                      <td>{p(b.end)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
        <section className='st-card'>
          <h2 className='st-h2'>更新のときに、重くなる人の割合</h2>
          <p className='kg-note'>
            更新の申請で前の認定より重くなった人は、{fl.years[0]}年度の{p(ren[0][2])}から、{fl.years[L]}年度は{p(ren[L][2])}になりました。
          </p>
          <Lines
            years={fl.years}
            zero
            label='更新の申請で、前の認定より軽く・同じ・重くなった割合'
            series={[
              { name: '同じ', color: '#5b6474', values: ren.map((r) => r[1]) },
              { name: '重くなった', color: '#257de0', values: ren.map((r) => r[2]) },
              { name: '軽くなった', color: '#159c7c', values: ren.map((r) => r[0]) },
            ]}
          />
        </section>
      </div>
    </Shell>
  );
}

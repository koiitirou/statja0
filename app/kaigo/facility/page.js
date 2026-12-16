import Link from 'next/link';
import { notFound } from 'next/navigation';
import Shell, { meta } from '@/components/kaigo/Shell';
import { Stack } from '@/components/kaigo/charts';
import { LeadBox } from '@/components/ui';
import { kaigo, nf, LEVELS, LEVEL_COLOR } from '@/components/kaigo/data';
import { FAC, facCols } from '@/components/kaigo/facility';

export const revalidate = false;
export const metadata = meta(
  '介護施設の利用者数の推移【2017〜2023年度・都道府県別】',
  '特別養護老人ホーム、老人保健施設、介護医療院などの利用者数の推移と、要介護度の内訳、都道府県別の人数をまとめました。',
  '/kaigo/facility',
);

export default async function FacilityPage() {
  const fa = await kaigo('facility');
  if (!fa) notFound();
  const ys = fa.years;
  const [a, z] = [ys[0], ys[ys.length - 1]];
  const g = (n, c = '00') => fa.data[n][c] || {};
  const v = (n, y) => g(n)[y]?.総数 ?? 0;
  const toku = g('介護老人福祉施設')[z];
  const heavy = ((toku.要介護3 + toku.要介護4 + toku.要介護5) / toku.総数) * 100;
  const codes = Object.keys(fa.prefs).sort();
  return (
    <Shell title={`介護施設の利用者数の推移【${a}〜${z}年度】`} crumbs={[{ name: '介護施設の利用者' }]}>
      <LeadBox
        title={`${z}年度の要点`}
        lines={[
          `利用者が最も多いのは介護老人福祉施設（特別養護老人ホーム）の**${nf(toku.総数)}人**で、${a}年度から${((toku.総数 / v('介護老人福祉施設', a) - 1) * 100).toFixed(1)}%増えました。うち要介護3以上が${heavy.toFixed(1)}%です。`,
          `介護療養型医療施設は${nf(v('介護療養型医療施設', a))}人から**${nf(v('介護療養型医療施設', z))}人**へ減り、介護医療院が${nf(v('介護医療院', z))}人まで増えました。`,
          `介護老人保健施設は${nf(v('介護老人保健施設', a))}人から${nf(v('介護老人保健施設', z))}人へ、少しずつ減っています。`,
        ]}
      />
      <section className='st-card'>
        <h2 className='st-h2'>施設の種類ごとの利用者数</h2>
        <Stack cols={facCols(fa, '00')} keys={FAC} height={320} label='施設の種類ごとの利用者数の推移' />
        <ul className='kg-note' style={{ paddingLeft: 18 }}>
          {FAC.map((f) => (
            <li key={f.name}>
              {f.name}：{f.plain}
            </li>
          ))}
        </ul>
      </section>
      <div className='st-two' style={{ marginTop: 16 }}>
        {FAC.slice(0, 2).map((f) => (
          <section className='st-card' key={f.name}>
            <h2 className='st-h2'>{f.name}：要介護度の内訳</h2>
            <Stack
              share
              cols={ys.map((y) => ({ label: String(y), full: `${y}年度`, values: LEVELS.slice(2).map((l) => g(f.name)[y][l]) }))}
              keys={LEVELS.slice(2).map((l) => ({ name: l, color: LEVEL_COLOR[l], dark: l === '要介護1' }))}
              label={`${f.name}の要介護度の内訳`}
            />
          </section>
        ))}
      </div>
      <section className='st-card'>
        <h2 className='st-h2'>都道府県別の利用者数（{z}年度、人）</h2>
        <div className='st-scroll'>
          <table className='st-mini kg-tbl'>
            <thead>
              <tr>
                <th>都道府県</th>
                {FAC.map((f) => (
                  <th key={f.name}>{f.name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {codes.map((c) => (
                <tr key={c} className={c === '00' ? 'me' : ''}>
                  <td>
                    {c === '00' ? (
                      '全国'
                    ) : (
                      <Link href={`/kaigo/pref/${c}`} prefetch={false}>
                        {fa.prefs[c]}
                      </Link>
                    )}
                  </td>
                  {FAC.map((f) => (
                    <td key={f.name}>{nf(g(f.name, c)[z]?.総数)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </Shell>
  );
}

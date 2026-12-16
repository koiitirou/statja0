import Link from 'next/link';
import { notFound } from 'next/navigation';
import Shell, { meta } from '@/components/kaigo/Shell';
import People100 from '@/components/kaigo/People100';
import Finder from '@/components/kaigo/Finder';
import { Lines, Stack, Spark } from '@/components/kaigo/charts';
import { KpiRow, LeadBox } from '@/components/ui';
import { kaigo, nf, man, pct, gap, signed } from '@/components/kaigo/data';
import { FAC, facCols } from '@/components/kaigo/facility';

export const revalidate = false;
export const metadata = meta(
  '介護の統計【要介護認定・認知症・施設の推移】',
  '要介護度が6年後にどう変わったか、認知症や介助が必要な人の割合、施設の利用者数の推移を、都道府県・市区町村別にまとめました（介護DBオープンデータ）。',
  '/kaigo',
);

const SWAP = ['介護療養型医療施設', '介護医療院'];

export default async function KaigoPage() {
  const [ix, fl, fa, ar] = await Promise.all(['index', 'flow', 'facility', 'areas'].map(kaigo));
  if (!ix || !fl || !fa || !ar) notFound();
  const ys = ix.years;
  const L = ys.length - 1;
  const by = (id) => ix.items.find((i) => i.id === id);
  const apply = by('1');
  const col = (n) => ys.map((y) => apply.all[y][apply.opts.indexOf(n) + 1]);
  const news = ys.map((y) => by('5').all[y][0]);
  const ren = col('更新申請');
  const A = fl.flow['2017'];
  const one = A.after['6']['要介護1'];
  const heavier = (['要介護2', '要介護3', '要介護4', '要介護5'].reduce((a, n) => a + one[A.dest.indexOf(n) + 1], 0) / one[0]) * 100;
  const ended = (one[A.dest.indexOf('有効期間終了(死亡含む)') + 1] / one[0]) * 100;
  return (
    <Shell title='介護の統計'>
      <LeadBox
        title={`${ys[0]}〜${ys[L]}年度の${ys.length}年間で見えること`}
        lines={[
          `${ys[L]}年度に新しく要介護認定を申請した人は**${man(news[L])}人**で、${ys[0]}年度の${man(news[0])}人から${((news[L] / news[0] - 1) * 100).toFixed(1)}%増えました。`,
          `2017年度に要介護1だった人のうち、6年後に**${heavier.toFixed(0)}%**が要介護2以上へ重くなり、${ended.toFixed(0)}%は認定が終わっていました（亡くなった人を含みます）。`,
          `認定の更新の申請は、${ys[2]}年度の${man(ren[2])}件から${ys[3]}年度は**${man(ren[3])}件**へ半分になりました。${ys[L]}年度も${man(ren[L])}件で、元の水準には戻っていません。`,
        ]}
      />
      <KpiRow
        items={[
          { label: '新しく申請した人', value: man(news[L]), unit: '人', note: `${ys[L]}年度` },
          { label: '要介護3以上と判定', value: by('5').f[L].toFixed(1), unit: '%', note: '新しく申請した人のうち' },
          { label: '生活に支障がある認知症', value: by('15').f[L].toFixed(1), unit: '%', note: '新しく申請した人のうち' },
          { label: '市区町村など（保険者）', value: nf(ar.list.length), unit: 'か所', note: '1か所ずつページがあります' },
        ]}
      />

      <section className='st-card' id='flow'>
        <h2 className='st-h2'>2017年度に認定を受けた100人は、6年後どうなったか</h2>
        <People100 flow={A} />
        <p>
          <Link href='/kaigo/flow'>要介護度のその後を、くわしく見る →</Link>
        </p>
      </section>

      <div className='st-two' style={{ marginTop: 16 }}>
        <section className='st-card'>
          <h2 className='st-h2'>長期入院型の施設は、6年で入れ替わった</h2>
          <p className='kg-note'>廃止が決まった「介護療養型医療施設」の利用者が減り、代わりの「介護医療院」（2018年に開始）が増えました。</p>
          <Stack cols={facCols(fa, '00', SWAP)} keys={FAC.filter((f) => SWAP.includes(f.name))} label='介護療養型医療施設と介護医療院の利用者数' />
          <p>
            <Link href='/kaigo/facility'>施設の利用者数を見る →</Link>
          </p>
        </section>
        <section className='st-card'>
          <h2 className='st-h2'>更新の申請は、{ys[3]}年度に半減した</h2>
          <p className='kg-note'>新型コロナの時期には、認定の期間を延ばす特例がありました。認定の有効期間も、2018年と2021年に長くなっています。</p>
          <Lines
            years={ys}
            unit='万件'
            zero
            label='申請の種類別の件数（万件）'
            series={[
              ['更新申請', '#257de0'],
              ['新規申請', '#159c7c'],
              ['区分変更申請', '#eda100'],
            ].map(([n, color]) => ({ name: n, color, values: col(n).map((v) => v / 10000) }))}
          />
          <p>
            <Link href='/kaigo/item/1'>申請の種類を見る →</Link>
          </p>
        </section>
      </div>

      <section className='st-card' id='area'>
        <h2 className='st-h2'>市区町村から探す</h2>
        <Finder list={ar.list.map((a) => [a.c, a.n, a.p])} />
        <h3 style={{ margin: '18px 0 8px', fontSize: '0.95rem' }}>都道府県から探す</h3>
        <div className='st-chips'>
          {Object.keys(ix.prefs)
            .filter((c) => c !== '00')
            .sort()
            .map((c) => (
              <Link key={c} href={`/kaigo/pref/${c}`} prefetch={false}>
                {ix.prefs[c]}
              </Link>
            ))}
        </div>
      </section>

      <section id='items'>
        <h2 className='st-h2' style={{ marginTop: 26 }}>
          項目から探す（{ix.items.length}項目）
        </h2>
        <p className='kg-note'>
          数字は、{ys[L]}年度に新しく申請した人のうち、その状態にあてはまる人の割合です。右端は{ys[0]}年度からの変化（ポイント。「居場所」だけは2018年度から）です。
        </p>
        <div className='kg-items'>
          {ix.groups.map((g) => (
            <div className='st-card' key={g.id}>
              <h3 style={{ margin: 0, fontSize: '1rem' }}>{g.name}</h3>
              <p className='kg-note' style={{ margin: '2px 0 8px' }}>
                {g.desc}
              </p>
              {ix.items
                .filter((i) => i.g === g.id)
                .map((i) => (
                  <Link key={i.id} href={`/kaigo/item/${i.id}`} prefetch={false} className='kg-item' title={`${i.focus}の割合`}>
                    <span>{i.name.replace('（主治医意見書）', '')}</span>
                    <Spark values={i.f} years={ys} name={i.focus} w={56} h={20} />
                    <b>{pct(i.f[L])}</b>
                    <small>{signed(gap(i.f), '')}</small>
                  </Link>
                ))}
            </div>
          ))}
        </div>
      </section>
    </Shell>
  );
}

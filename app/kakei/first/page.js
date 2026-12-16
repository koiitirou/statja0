import { notFound } from 'next/navigation';
import Shell, { meta } from '@/components/kakei/Shell';
import Throne from '@/components/kakei/Throne';
import { LeadBox } from '@/components/ui';
import { kakei, leaf, steady, streak, reign } from '@/components/kakei/data';

export const revalidate = false;
export const metadata = meta('日本一の年表【家計の支出が1位の市の移り変わり】', '食べ物、光熱費、趣味など、家計の支出が日本一多い市を、2000年から年ごとに並べた年表です（家計調査）。', '/kakei/first');

export default async function FirstPage() {
  const ix = await kakei('index');
  if (!ix) notFound();
  const { years, cities, items } = ix;
  const L = years.length - 1;
  const use = items.filter((i) => leaf(i) && steady(i) && i.king.filter((k) => k != null).length >= 10 && !/^他の|その他$/.test(i.n));
  const st = [...use].sort((a, b) => streak(b.king) - streak(a.king));
  const cnt = reign(use.map((i) => i.king[L]));
  const busy = [...use].sort((a, b) => reign(b.king).length - reign(a.king).length)[0];
  const say = (i) => `${cities[i.king[L]].n}の<<${i.n}|/kakei/item/${i.id}>>（${streak(i.king)}年）`;
  return (
    <Shell title={`日本一の年表【${years[0]}〜${years[L]}年】`} crumbs={[{ name: '日本一の年表' }]}>
      <LeadBox
        title='年表の要点'
        lines={[
          `長く1位を続けているのは、${st.slice(0, 4).map(say).join('、')}です。`,
          `${years[L]}年に1位の項目がいちばん多いのは**${cities[cnt[0][0]].n}**で、下の${use.length}項目のうち${cnt[0][1]}項目です。`,
          `1位がよく入れかわるのは<<${busy.n}|/kakei/item/${busy.id}>>で、これまでに${reign(busy.king).length}市が1位になりました。`,
        ]}
      />
      <p className='kg-note'>
        市の順位が比較的安定していて、地域の特色が出やすい{use.length}項目を載せています。ほかの項目の年表は、それぞれの項目のページにあります。
      </p>
      {ix.groups.map(([g, name]) => {
        const rows = use.filter((i) => i.g === g);
        return (
          rows.length > 0 && (
            <section className='st-card' key={g}>
              <h2 className='st-h2'>
                {name}（{rows.length}項目）
              </h2>
              <Throne years={years} cities={cities.map((c) => c.n)} rows={rows.map((i) => ({ id: i.id, name: i.n, king: i.king }))} />
            </section>
          )
        );
      })}
    </Shell>
  );
}

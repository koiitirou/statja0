import Link from 'next/link';
import { notFound } from 'next/navigation';
import Shell, { meta } from '@/components/kakei/Shell';
import Throne from '@/components/kakei/Throne';
import Versus from '@/components/kakei/Versus';
import { Spark } from '@/components/kaigo/charts';
import { LeadBox } from '@/components/ui';
import { kakei, nf, grow, sign, streak, reign, leaf, mean } from '@/components/kakei/data';

export const revalidate = false;
export const metadata = meta(
  '家計の支出ランキング【ぎょうざ・納豆・ラーメンなどの日本一の推移】',
  'ぎょうざ、納豆、中華そば、パン、コーヒーなど、家計の支出が日本一多い市と、その移り変わりを2000年からまとめました。全国の推移は1985年から見られます（家計調査）。',
  '/kakei',
);

// 年表に出す項目（争いの激しいもの、長く続くものを混ぜる）
const BATTLE = ['ぎょうざ', '納豆', '中華そば', '喫茶代', 'パン', '牛肉', 'カップ麺', '清酒', 'かつお', 'まぐろ'];
const SETS = [
  ['米・パン・麺類', ['米', 'パン', '麺類'], '主食の3つです。値段の上がり下がりも含みます。'],
  ['固定電話と携帯電話', ['固定電話通信料', '携帯電話通信料', 'インターネット接続料'], '通信費の中身の移り変わりです。'],
  ['魚と肉', ['生鮮魚介', '生鮮肉'], '生の魚介と、生の肉にかけた金額です。'],
  ['お酒', ['ビール', '発泡酒', 'チューハイ・カクテル', 'ウイスキー'], '家で飲むために買ったお酒です。店で飲んだ分は「飲酒代」に入ります。'],
  ['お茶とコーヒー', ['緑茶', '茶飲料', 'コーヒー', 'コーヒー飲料'], '緑茶とコーヒーは、茶葉や豆・粉など。「飲料」はペットボトルや缶などです。'],
  ['新聞・雑誌・書籍', ['新聞', '雑誌', '書籍'], '紙の読み物にかけた金額です。'],
];

function Change({ rows, years }) {
  return (
    <div className='st-scroll'>
      <table className='st-mini kg-tbl kk-items'>
        <thead>
          <tr>
            <th>項目</th>
            <th>{`${years[0]}〜${String(years[2]).slice(2)}年`}</th>
            <th>{`${years[years.length - 3]}〜${String(years[years.length - 1]).slice(2)}年`}</th>
            <th>変化</th>
            <th>推移</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((i) => (
            <tr key={i.id}>
              <td>
                <Link href={`/kakei/item/${i.id}`} prefetch={false}>
                  {i.n}
                </Link>
              </td>
              <td>{nf(mean(i.nat.slice(0, 3)))}円</td>
              <td>{nf(mean(i.nat.slice(-3)))}円</td>
              <td>
                <b>{sign(grow(i.nat))}</b>
              </td>
              <td>
                <Spark values={i.nat} years={years} name={i.n} unit='円' suffix='年' />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function KakeiPage() {
  const ix = await kakei('index');
  if (!ix) notFound();
  const { years: ys, oldYears: oy, cities, items } = ix;
  const L = ys.length - 1;
  const by = (n) => items.find((i) => i.n === n && i.g <= '10');
  const city = (k) => cities[k].n;
  const plain = items.filter((i) => leaf(i) && !i.note && !/^他の|その他$/.test(i.n));
  const full = plain.filter((i) => i.nat.every((v) => v != null) && mean(i.nat.slice(0, 3)) >= 300).sort((a, b) => grow(b.nat) - grow(a.nat));
  const a = ys.indexOf(2019);
  const shock = plain.filter((i) => i.nat[a] >= 500).sort((p, q) => p.nat[a + 1] / p.nat[a] - q.nat[a + 1] / q.nat[a]);
  const total = items.find((i) => i.n === '消費支出' && i.g === '00');
  const gy = by('ぎょうざ');
  const gr = reign(gy.king);
  const long = plain.filter((i) => streak(i.king) >= 10).sort((p, q) => streak(q.king) - streak(p.king));
  const link = (i) => `<<${i.n}|/kakei/item/${i.id}>>`;
  const least = full[full.length - 1];
  return (
    <Shell title='家計の支出ランキング'>
      <LeadBox
        title={`${ys[0]}〜${ys[L]}年の家計調査で見えること`}
        lines={[
          `${link(gy)}の支出が日本一多い市は、この${ys.length}年で${gr.map(([k, n]) => `${city(k)}が${n}回`).join('、')}。${ys[L]}年は**${city(gy.king[L])}**です。`,
          long.length > 0 && `いちばん長く日本一を守っている例は${city(long[0].king[L])}の${link(long[0])}で、**${streak(long[0].king)}年続けて**1位です。`,
          `この20年あまりで大きく増えたのは${link(full[0])}（${sign(grow(full[0].nat))}）や${link(full[1])}（${sign(grow(full[1].nat))}）、大きく減ったのは${link(least)}（${sign(grow(least.nat))}）です。`,
          `1世帯が1年間に使ったお金は、全部で${nf(total.nat[L] / 10000)}万円でした（${ys[L]}年、全国）。`,
        ].filter(Boolean)}
      />

      <section className='st-card' id='first'>
        <h2 className='st-h2'>日本一の年表</h2>
        <p className='kg-note'>1世帯あたりの支出がいちばん多かった市を、年ごとに色で並べました。帯を触ると、その年の1位が出ます。</p>
        <Throne
          years={ys}
          cities={cities.map((c) => c.n)}
          rows={BATTLE.map(by)
            .filter(Boolean)
            .map((i) => ({ id: i.id, name: i.n, king: i.king }))}
        />
        <p>
          <Link href='/kakei/first'>ほかの項目の日本一の年表を見る →</Link>
        </p>
      </section>

      <section className='st-card' id='versus'>
        <h2 className='st-h2'>
          入れかわった支出（{oy[0]}〜{ys[L]}年、全国）
        </h2>
        <Versus
          years={[...oy, ...ys]}
          sets={SETS.map(([title, names, note]) => ({
            title,
            note,
            items: names
              .map(by)
              .filter(Boolean)
              .map((i) => ({ id: i.id, name: i.n, values: [...i.old, ...i.nat] })),
          }))}
        />
      </section>

      <div className='st-two' style={{ marginTop: 16 }}>
        <section className='st-card'>
          <h2 className='st-h2'>増えた支出</h2>
          <Change rows={full.slice(0, 12)} years={ys} />
        </section>
        <section className='st-card'>
          <h2 className='st-h2'>減った支出</h2>
          <Change rows={full.slice(-12).reverse()} years={ys} />
        </section>
      </div>
      <p className='kg-note'>はじめの3年と最近の3年の平均を比べました。途中で分け方が変わった項目と、「他の…」という項目は除いています。値段の変化も含みます。</p>

      <section className='st-card' id='corona'>
        <h2 className='st-h2'>2020年に急に減った支出は、戻ったか</h2>
        <p className='kg-note'>新型コロナが広がった2020年に、前の年から大きく減った項目です。ほかの理由（制度の変更など）で減ったものも含みます。</p>
        <div className='st-scroll'>
          <table className='st-mini kg-tbl kk-items'>
            <thead>
              <tr>
                <th>項目</th>
                <th>2019年</th>
                <th>2020年</th>
                <th>{ys[L]}年</th>
                <th>2019年と比べて</th>
                <th>推移</th>
              </tr>
            </thead>
            <tbody>
              {shock.slice(0, 14).map((i) => (
                <tr key={i.id}>
                  <td>
                    <Link href={`/kakei/item/${i.id}`} prefetch={false}>
                      {i.n}
                    </Link>
                  </td>
                  <td>{nf(i.nat[a])}円</td>
                  <td>{nf(i.nat[a + 1])}円</td>
                  <td>{nf(i.nat[L])}円</td>
                  <td>
                    <b>{sign((i.nat[L] / i.nat[a] - 1) * 100)}</b>
                  </td>
                  <td>
                    <Spark values={i.nat} years={ys} name={i.n} unit='円' suffix='年' />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className='st-card' id='city'>
        <h2 className='st-h2'>市から探す（{cities.length}市）</h2>
        <p className='kg-note'>その市が日本一の項目、全国より多い・少ない項目が分かります。</p>
        <div className='st-chips'>
          {[...cities]
            .sort((p, q) => p.c.localeCompare(q.c))
            .map((c) => (
              <Link key={c.c} href={`/kakei/city/${c.c}`} prefetch={false}>
                {c.n}
              </Link>
            ))}
        </div>
      </section>

      <section id='items'>
        <h2 className='st-h2' style={{ marginTop: 26 }}>
          項目から探す（{items.length}項目）
        </h2>
        <p className='kg-note'>右の数字は{ys[L]}年の全国の金額、市の名前は最近3年の平均で1位の市です。</p>
        <div className='kg-items'>
          {ix.groups.map(([g, name], gi) => {
            const list = items.filter((i) => i.g === g);
            return (
              <details className='st-card kk-group' key={g} open={gi === 0}>
                <summary>
                  {name}
                  <small>{list.length}項目</small>
                </summary>
                {list.map((i) => (
                  <Link key={i.id} href={`/kakei/item/${i.id}`} prefetch={false} className='kg-item'>
                    <span style={i.lv < 4 ? { fontWeight: 700 } : undefined}>{i.n}</span>
                    <b>
                      {nf(i.nat[L], i.u === '円' ? 0 : 2)}
                      {i.u}
                    </b>
                    <small className='kk-top'>{i.k3 == null || i.u !== '円' ? '' : city(i.k3)}</small>
                  </Link>
                ))}
              </details>
            );
          })}
        </div>
      </section>
    </Shell>
  );
}

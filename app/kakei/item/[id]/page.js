import Link from 'next/link';
import { notFound } from 'next/navigation';
import Shell, { meta } from '@/components/kakei/Shell';
import Throne from '@/components/kakei/Throne';
import Cities from '@/components/kakei/Cities';
import PrefMap from '@/components/kaigo/PrefMap';
import { Lines, Spark } from '@/components/kaigo/charts';
import { KpiRow, LeadBox } from '@/components/ui';
import { kakei, nf, val, sign, grow, streak, reign, STEADY } from '@/components/kakei/data';

export const revalidate = false;
export const dynamicParams = true;
export const generateStaticParams = async () => [];

// 調べた世帯の数などは、市の多い少ないを比べる数字ではない
const COUNT = ['世帯', '一万分比'];

function read(d, ix) {
  const L = d.years.length - 1;
  const yen = d.u === '円';
  const rank = !COUNT.includes(d.u);
  const city = (k) => ix.cities[k];
  const link = (k) => `<<${city(k).n}|/kakei/city/${city(k).c}>>`;
  const order = d.city
    .map((r, k) => [k, r[L]])
    .filter((x) => x[1] != null)
    .sort((a, b) => b[1] - a[1]);
  const i0 = d.nat.findIndex((v) => v != null);
  const g = grow(d.nat);
  const n = streak(d.king);
  const top = reign(d.king);
  const best3 = d.r3.indexOf(1);
  const trend =
    g != null
      ? `${d.years[0]}〜${d.years[2]}年の平均と最近3年の平均を比べると、${Math.abs(g) < 3 ? 'ほぼ同じです' : `${nf(Math.abs(g))}%${g > 0 ? '増えました' : '減りました'}`}。`
      : i0 > 0
        ? `この項目の数字は${d.years[i0]}年からあります。`
        : '';
  const lines = [
    d.nat[L] != null && `全国の${yen ? `1世帯あたりの${d.n}の支出は、年間` : `${d.n}は`}**${val(d.nat[L], d.u)}**でした（${d.years[L]}年）。${trend}`,
    rank &&
      order.length > 2 &&
      order[0][1] > 0 &&
      `${d.years[L]}年に${yen ? 'いちばん多かった' : '数字がいちばん大きかった'}のは${link(order[0][0])}の**${val(order[0][1], d.u)}**${d.nat[L] ? `（全国の${nf(order[0][1] / d.nat[L], 1)}倍）` : ''}。2位は${link(order[1][0])}、3位は${link(order[2][0])}です。${best3 >= 0 && best3 !== order[0][0] ? `最近3年の平均では、${link(best3)}が1位です。` : ''}`,
    rank &&
      d.king.filter((k) => k != null).length >= 3 &&
      (n >= 3 ? `${city(d.king[L]).n}は**${n}年続けて**1位です。` : `${d.years[0]}年からの1位は、${top.slice(0, 3).map(([k, c]) => `${city(k).n}が${c}回`).join('、')}${top.length > 3 ? `など、あわせて${top.length}市` : ''}です。`),
    rank && d.stab != null && d.stab < STEADY && 'この項目は、市の順位が年によって大きく入れかわります。1年だけの順位では、地域の特色とは言いにくい項目です。',
  ].filter(Boolean);
  return { L, yen, rank, order, g, lines };
}

const plain = (t) => t.replace(/\*\*/g, '').replace(/<<([^|]+)\|[^>]+>>/g, '$1');

export async function generateMetadata({ params }) {
  const { id } = await params;
  const [d, ix] = await Promise.all([kakei(`item/${id}`), kakei('index')]);
  if (!d || !ix) return { title: '家計の支出ランキング' };
  const r = read(d, ix);
  return meta(`${d.n}${r.yen ? 'の支出が多い市' : 'の市'}ランキングと推移【${d.years[0]}〜${d.years[r.L]}年】`, plain(r.lines.join('')), `/kakei/item/${id}`);
}

export default async function ItemPage({ params }) {
  const { id } = await params;
  const [d, ix] = await Promise.all([kakei(`item/${id}`), kakei('index')]);
  if (!d || !ix) notFound();
  const { L, yen, rank, order, g, lines } = read(d, ix);
  const { cities } = ix;
  const up = d.up && ix.items.find((i) => i.id === d.up);
  const kids = ix.items.filter((i) => i.up === d.id);
  const rel = kids.length ? kids : up ? ix.items.filter((i) => i.up === d.up && i.id !== d.id) : [];
  const all = [...d.oldYears, ...d.years];
  const nat = [...d.old, ...d.nat];
  const hasOld = d.old.some((v) => v != null);
  const from = Math.max(0, nat.findIndex((v) => v != null));
  const dig = yen ? 0 : 2;
  const many = rank && order.length > 1;
  const low = order[order.length - 1];
  const long = d.nat.filter((v) => v != null).length > 1;
  return (
    <Shell title={`${d.n}${yen ? 'の支出' : ''}の推移と市のランキング【${all[from]}〜${d.years[L]}年】`} crumbs={[{ name: d.n }]}>
      <LeadBox title={`${d.n}の要点`} lines={lines} />
      <KpiRow
        items={[
          { label: '全国', value: nf(d.nat[L], dig), unit: d.u === '一万分比' ? '' : d.u, note: `${d.years[L]}年` },
          ...(many
            ? [
                { label: `1位 ${cities[order[0][0]].n}`, value: nf(order[0][1], dig), unit: d.u, note: `${d.years[L]}年` },
                { label: `最下位 ${cities[low[0]].n}`, value: nf(low[1], dig), unit: d.u, note: `${d.years[L]}年` },
              ]
            : []),
          ...(g != null && rank ? [{ label: `${d.years[0]}年ごろからの変化`, value: Math.abs(g) < 0.5 ? '±0' : `${g > 0 ? '+' : '−'}${nf(Math.abs(g))}`, unit: '%', note: '3年平均どうしの比較' }] : []),
        ]}
      />
      {d.note && <p className='kg-note'>この項目は{d.note.slice(0, 4)}年までと、その後で分け方が違います。変わり目の前後は、そのまま比べられません。</p>}

      <section className='st-card'>
        <h2 className='st-h2'>全国の推移</h2>
        <Lines
          years={all.slice(from)}
          unit={d.u}
          digits={dig}
          suffix='年'
          height={280}
          label={`全国の${d.n}の推移`}
          series={[
            { name: '2人以上の世帯', color: '#257de0', values: nat.slice(from) },
            ...(d.work.some((v) => v != null) ? [{ name: 'うち勤め人の世帯', color: '#eb6834', values: [...d.oldYears.map(() => null), ...d.work].slice(from) }] : []),
          ]}
        />
        {hasOld && <p className='kg-note'>1999年までは、農林漁業の世帯を除いた集計です。</p>}
      </section>

      {rank && d.king.some((k) => k != null) && (
        <section className='st-card'>
          <h2 className='st-h2'>1位の市の移り変わり</h2>
          <Throne years={d.years} cities={cities.map((c) => c.n)} rows={[{ id: d.id, king: d.king, vals: d.king.map((k, j) => (k == null ? null : d.city[k][j])) }]} unit={d.u} />
        </section>
      )}

      {many && long && (
        <section className='st-card'>
          <h2 className='st-h2'>地図で見る</h2>
          <p className='kg-note'>都道府県の色は、県庁のある市の数字で塗っています。県全体の平均ではありません。</p>
          <PrefMap title={d.n} unit={d.u} every={5} years={d.years} nat={d.nat} rows={cities.map((c, i) => ({ c, i })).filter((x) => x.c.m).map((x) => ({ c: x.c.k, name: x.c.p, s: d.city[x.i] }))} />
        </section>
      )}

      {many && <Cities years={d.years} cities={cities} M={d.city} nat={d.nat} avg3={d.avg3} n3={d.n3} unit={d.u} name={d.n} />}

      {rel.length > 0 && (
        <section className='st-card'>
          <h2 className='st-h2'>{kids.length ? `${d.n}の内訳` : `同じ仲間の項目（${up.n}）`}</h2>
          <div className='st-scroll kk-tall'>
            <table className='st-mini kg-tbl kk-items'>
              <thead>
                <tr>
                  <th>項目</th>
                  <th>全国（{d.years[L]}年）</th>
                  <th>{d.years[0]}年ごろから</th>
                  <th>推移</th>
                  <th>1位（3年平均）</th>
                </tr>
              </thead>
              <tbody>
                {rel.map((i) => (
                  <tr key={i.id}>
                    <td>
                      <Link href={`/kakei/item/${i.id}`} prefetch={false}>
                        {i.n}
                      </Link>
                    </td>
                    <td>{val(i.nat[L], i.u)}</td>
                    <td>{sign(grow(i.nat))}</td>
                    <td>
                      <Spark values={i.nat} years={d.years} name={i.n} unit={i.u} suffix='年' />
                    </td>
                    <td>{i.k3 == null ? '－' : cities[i.k3].n}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className='st-card'>
        <h2 className='st-h2'>年ごとの表</h2>
        <div className='st-scroll kk-tall'>
          <table className='st-mini kg-tbl'>
            <thead>
              <tr>
                <th>年</th>
                <th>2人以上の世帯</th>
                <th>うち勤め人の世帯</th>
                {rank && <th>1位の市</th>}
                {rank && <th>1位の市の数字</th>}
              </tr>
            </thead>
            <tbody>
              {all
                .map((y, i) => [y, i, i - d.oldYears.length])
                .reverse()
                .map(([y, i, j]) => {
                  const k = j < 0 ? null : d.king[j];
                  return (
                    <tr key={y}>
                      <td>{y}年</td>
                      <td>{val(nat[i], d.u)}</td>
                      <td>{val(j < 0 ? null : d.work[j], d.u)}</td>
                      {rank && <td>{k == null ? '－' : cities[k].n}</td>}
                      {rank && <td>{k == null ? '－' : val(d.city[k][j], d.u)}</td>}
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </section>
      <p>
        <Link href={up ? `/kakei/item/${up.id}` : '/kakei'}>← {up ? up.n : '家計の支出ランキング'}</Link>
      </p>
    </Shell>
  );
}

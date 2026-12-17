import Link from 'next/link';
import { notFound } from 'next/navigation';
import Shell, { meta } from '@/components/kakei/Shell';
import ItemTable from '@/components/kakei/ItemTable';
import { Lines, Spark } from '@/components/kaigo/charts';
import { KpiRow, LeadBox } from '@/components/ui';
import { kakei, nf, val, sign, mean, leaf, steady } from '@/components/kakei/data';

export const revalidate = false;
export const dynamicParams = true;
export const generateStaticParams = async () => [];

/** 行：i 項目、s 金額、r 年ごとの順位、a3・r3 最近3年の平均とその順位、n3 全国の3年平均 */
function read(d, ix) {
  const L = ix.years.length - 1;
  const rows = ix.items.map((i, k) => ({ i, ...d.rows[k] }));
  // 地域の特色と言いやすい項目だけで、多い・少ないを選ぶ。
  // 住居と教育、仕送りは、払う世帯が限られて 0 円か高額かに分かれやすいので外す
  const use = rows.filter((r) => leaf(r.i) && steady(r.i) && !['02', '08'].includes(r.i.g) && !/^他の|その他$|仕送り/.test(r.i.n) && r.n3 >= 300 && r.s.slice(-3).every((v) => v > 0));
  const many = [...use].sort((a, b) => b.a3 / b.n3 - a.a3 / a.n3);
  const firsts = many.filter((r) => r.r3 === 1);
  const move = use
    .map((r) => ({ ...r, p: mean(r.r.slice(0, 3)), z: mean(r.r.slice(-3)) }))
    .filter((r) => r.p != null && r.z != null)
    .sort((a, b) => b.p - b.z - (a.p - a.z));
  const total = rows.find((r) => r.i.id === '001100000');
  const food = rows.find((r) => r.i.id === '010000000');
  const say = (r) => `<<${r.i.n}|/kakei/item/${r.i.id}>>`;
  const few = many[many.length - 1];
  const lines = [
    firsts.length > 0
      ? `${d.n}が日本一なのは、${firsts.slice(0, 5).map(say).join('、')}${firsts.length > 5 ? 'など' : 'の'}**${firsts.length}項目**です（最近3年の平均）。`
      : `最近3年の平均で1位の項目はありませんが、${many.slice(0, 3).map(say).join('、')}は全国より多い項目です。`,
    `全国と比べてとくに多いのは${say(many[0])}（全国の**${nf(many[0].a3 / many[0].n3, 1)}倍**）、少ないのは${say(few)}（全国の${nf((few.a3 / few.n3) * 100)}%）です。`,
    total.s[L] != null && `1世帯が1年間に使ったお金は全部で**${nf(total.s[L] / 10000)}万円**で、52市の中で${total.r[L]}位でした（${ix.years[L]}年）。`,
    move.length > 0 && move[0].p - move[0].z >= 10 && `順位が大きく上がったのは${say(move[0])}で、${ix.years[0]}年ごろの平均${nf(move[0].p)}位から、最近は平均${nf(move[0].z)}位になりました。`,
  ].filter(Boolean);
  return { L, rows, firsts, many, move, total, food, lines };
}
const plain = (t) => t.replace(/\*\*/g, '').replace(/<<([^|]+)\|[^>]+>>/g, '$1');

export async function generateMetadata({ params }) {
  const { code } = await params;
  const [d, ix] = await Promise.all([kakei(`city/${code}`), kakei('index')]);
  if (!d || !ix) return { title: '家計の支出ランキング' };
  return meta(`${d.n}の家計の特色【日本一の項目と順位の推移】`, plain(read(d, ix).lines.join('')), `/kakei/city/${code}`);
}

function Mini({ rows, years, city, cols }) {
  return (
    <div className='st-scroll'>
      <table className='st-mini kg-tbl kk-items'>
        <thead>
          <tr>
            <th>項目</th>
            {cols.map((c) => (
              <th key={c[0]}>{c[0]}</th>
            ))}
            <th>推移</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.i.id}>
              <td>
                <Link href={`/kakei/item/${r.i.id}`} prefetch={false}>
                  {r.i.n}
                </Link>
              </td>
              {cols.map((c) => (
                <td key={c[0]}>{c[1](r)}</td>
              ))}
              <td>
                <Spark values={r.s} years={years} name={`${city}の${r.i.n}`} unit='円' suffix='年' />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function CityPage({ params }) {
  const { code } = await params;
  const [d, ix] = await Promise.all([kakei(`city/${code}`), kakei('index')]);
  if (!d || !ix) notFound();
  const { L, rows, firsts, many, move, total, food, lines } = read(d, ix);
  const ys = ix.years;
  const amount = ['3年平均', (r) => val(r.a3)];
  const ratio = ['全国との差', (r) => <b>{sign((r.a3 / r.n3 - 1) * 100)}</b>];
  const place = ['順位', (r) => `${r.r3}位`];
  const mv = [
    [`${ys[0]}年ごろ`, (r) => `${nf(r.p)}位`],
    ['最近', (r) => <b>{nf(r.z)}位</b>],
  ];
  const y0 = ys[total.s.findIndex((v) => v != null)];
  return (
    <Shell title={`${d.n}の家計の特色【${y0}〜${ys[L]}年】`} crumbs={[{ name: d.n }]}>
      <LeadBox title={`${d.n}（${d.p}）の要点`} lines={lines} />
      <KpiRow
        items={[
          { label: '1年間の支出', value: nf(total.s[L] / 10000), unit: '万円', note: `52市の中で${total.r[L]}位` },
          { label: 'うち食料', value: nf(food.s[L] / 10000), unit: '万円', note: `52市の中で${food.r[L]}位` },
          { label: '日本一の項目', value: String(firsts.length), unit: '項目', note: '最近3年の平均' },
        ]}
      />
      <section className='st-card'>
        <h2 className='st-h2'>1世帯が1年間に使ったお金</h2>
        <Lines
          years={ys}
          unit='円'
          digits={0}
          suffix='年'
          label={`${d.n}の消費支出の推移`}
          series={[
            { name: d.n, color: '#257de0', values: total.s },
            { name: '全国', color: '#7b8494', values: total.i.nat },
          ]}
        />
      </section>
      {firsts.length > 0 && (
        <section className='st-card'>
          <h2 className='st-h2'>{d.n}が日本一の項目（最近3年の平均）</h2>
          <Mini rows={firsts} years={ys} city={d.n} cols={[amount, ratio, ['1位になった年', (r) => `${r.r.filter((x) => x === 1).length}回`]]} />
        </section>
      )}
      <div className='st-two' style={{ marginTop: 16 }}>
        <section className='st-card'>
          <h2 className='st-h2'>全国より多い項目</h2>
          <Mini rows={many.slice(0, 12)} years={ys} city={d.n} cols={[amount, ratio, place]} />
        </section>
        <section className='st-card'>
          <h2 className='st-h2'>全国より少ない項目</h2>
          <Mini rows={many.slice(-12).reverse()} years={ys} city={d.n} cols={[amount, ratio, place]} />
        </section>
      </div>
      {move.length > 0 && (
        <div className='st-two' style={{ marginTop: 16 }}>
          <section className='st-card'>
            <h2 className='st-h2'>順位が上がった項目</h2>
            <Mini rows={move.slice(0, 10)} years={ys} city={d.n} cols={mv} />
          </section>
          <section className='st-card'>
            <h2 className='st-h2'>順位が下がった項目</h2>
            <Mini rows={move.slice(-10).reverse()} years={ys} city={d.n} cols={mv} />
          </section>
        </div>
      )}
      <p className='kg-note'>上の表は、市の順位が比較的安定していて、全国の支出が年300円以上の項目から選んでいます（住居、教育、仕送りは除く）。順位の変化は、はじめの3年と最近の3年の、順位の平均どうしの比較です。</p>
      <section className='st-card' id='all'>
        <h2 className='st-h2'>全部の項目（{rows.length}項目）</h2>
        <ItemTable
          groups={ix.groups}
          years={ys}
          city={d.n}
          src={`kakei/city/${code}.json`}
          rows={rows.map((r, k) => ({ id: r.i.id, n: r.i.n, g: r.i.g, lv: r.i.lv, u: r.i.u, v: r.s[L], k, r: r.r[L], q: r.r3, x: r.i.nat[L] && r.s[L] != null ? (r.s[L] / r.i.nat[L] - 1) * 100 : null }))}
        />
      </section>
      <section className='st-card'>
        <h2 className='st-h2'>ほかの市を見る</h2>
        <div className='st-chips'>
          {[...ix.cities]
            .filter((c) => c.c !== code)
            .sort((a, b) => a.c.localeCompare(b.c))
            .map((c) => (
              <Link key={c.c} href={`/kakei/city/${c.c}`} prefetch={false}>
                {c.n}
              </Link>
            ))}
        </div>
      </section>
    </Shell>
  );
}

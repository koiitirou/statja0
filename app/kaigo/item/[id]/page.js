import Link from 'next/link';
import { notFound } from 'next/navigation';
import Shell, { meta } from '@/components/kaigo/Shell';
import PrefMap from '@/components/kaigo/PrefMap';
import { Lines, Stack, Spark } from '@/components/kaigo/charts';
import { KpiRow, LeadBox } from '@/components/ui';
import { kaigo, nf, pct, gap, signed, LEVELS, LEVEL_COLOR } from '@/components/kaigo/data';

export const revalidate = false;
export const dynamicParams = true;
export const generateStaticParams = async () => [];

const AGES = ['65歳未満', '65-69歳', '70-74歳', '75-79歳', '80-84歳', '85-89歳', '90-94歳', '95歳以上'];
const AGE_SHORT = ['〜64', '65〜', '70〜', '75〜', '80〜', '85〜', '90〜', '95〜'];
// 内訳の色：左端（問題のない状態）は灰色、右へ行くほど濃い青
const SHADES = {
  2: ['#c3c7d0', '#257de0'],
  3: ['#c3c7d0', '#84b9f3', '#1757ac'],
  4: ['#c3c7d0', '#84b9f3', '#257de0', '#0e3d7e'],
  5: ['#c3c7d0', '#84b9f3', '#519ced', '#1b64be', '#0e3d7e'],
};
const NONE = ['不詳', '記載なし', 'その他'];

/** 注目する選択肢に当てはまる人の割合 */
function share(d, v) {
  if (!v) return null;
  if (d.unit === '%') return v[1];
  if (!v[0] || d.fi.every((i) => v[i + 1] == null)) return null;
  return (d.fi.reduce((a, i) => a + (v[i + 1] || 0), 0) / v[0]) * 100;
}
const ser = (d, ys) => d.years.map((y) => (d.skip.includes(y) ? null : share(d, ys && ys[y])));

function summary(d, prefs) {
  const L = d.years.length - 1;
  const z = d.years[L];
  const nat = ser(d, d.pref['00']);
  const y0 = d.years[nat.findIndex((v) => v != null)];
  const rows = Object.keys(d.pref)
    .filter((c) => c !== '00')
    .map((c) => ({ c, name: prefs[c], s: ser(d, d.pref[c]), n: d.pref[c][z][0] }))
    .filter((r) => r.s[L] != null)
    .sort((a, b) => b.s[L] - a.s[L]);
  const who = d.unit === '件' ? '申請全体のうち' : '新しく申請した人のうち';
  const [h, l] = [rows[0], rows[rows.length - 1]];
  const up = rows.map((r) => ({ ...r, g: gap(r.s) })).sort((a, b) => b.g - a.g);
  const dn = up[up.length - 1];
  const lines = [
    `${z}年度は、${who}${d.focus}が**${pct(nat[L])}**でした。${y0}年度の${pct(nat.find((v) => v != null))}と比べると${signed(gap(nat))}です。`,
    `最も高いのは<<${h.name}|/kaigo/pref/${h.c}>>の**${pct(h.s[L])}**、最も低いのは<<${l.name}|/kaigo/pref/${l.c}>>の**${pct(l.s[L])}**で、${(h.s[L] / l.s[L]).toFixed(1)}倍の開きがあります。`,
  ];
  if (up[0].g > 0.05 && dn.g < -0.05) lines.push(`${y0}年度からの変化を見ると、最も増えたのは${up[0].name}（${signed(up[0].g)}）、最も減ったのは${dn.name}（${signed(dn.g)}）です。`);
  return { L, z, y0, nat, rows, lines, who };
}

export async function generateMetadata({ params }) {
  const { id } = await params;
  const [d, ix] = await Promise.all([kaigo(`item/${id}`), kaigo('index')]);
  if (!d || !ix) return { title: '介護の統計' };
  const text = summary(d, ix.prefs).lines.join('').replace(/\*\*/g, '').replace(/<<([^|]+)\|[^>]+>>/g, '$1');
  return meta(`${d.name.replace(/の割合$/, '')}の割合と推移【都道府県別・年齢別 ${d.years[0]}〜${d.years[d.years.length - 1]}年度】`, text, `/kaigo/item/${id}`);
}

function LevelTable({ d }) {
  const L = d.years.length - 1;
  const rows = LEVELS.filter((l) => d.level[l]).map((l) => ({ l, s: ser(d, d.level[l]) }));
  const max = Math.max(...rows.map((r) => r.s[L] || 0), 1);
  return (
    <table className='st-mini kg-tbl'>
      <thead>
        <tr>
          <th>要介護度</th>
          <th className='l'>割合</th>
          <th>推移</th>
          <th>変化</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.l}>
            <td>{r.l}</td>
            <td className='l'>
              <span className='kg-bar' style={{ width: ((r.s[L] || 0) / max) * 70, background: LEVEL_COLOR[r.l] }} /> {pct(r.s[L])}
            </td>
            <td>
              <Spark values={r.s} years={d.years} name={r.l} color={LEVEL_COLOR[r.l]} />
            </td>
            <td>{signed(gap(r.s), '')}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default async function ItemPage({ params }) {
  const { id } = await params;
  const [d, ix] = await Promise.all([kaigo(`item/${id}`), kaigo('index')]);
  if (!d || !ix) notFound();
  const { L, z, y0, nat, rows, lines, who } = summary(d, ix.prefs);
  const g = ix.groups.find((x) => x.id === d.g);
  const same = ix.items.filter((i) => i.g === d.g && i.id !== d.id);
  const max = rows[0].s[L];
  const age = d.age || {};
  const ageLine = (s) => AGES.map((a) => share(d, age[`${s}|${a}`]?.[z]));
  const isLevel = d.opts.includes('要介護1');
  const known = d.opts.map((o, i) => [o, i]).filter(([o]) => !NONE.includes(o));
  // 選択肢が多い項目は、色で見分けにくいので内訳のグラフを出さず、下の表で見せる
  const colors = isLevel ? known.map(([o]) => LEVEL_COLOR[o]) : SHADES[known.length];
  const showStack = d.unit !== '%' && Boolean(colors);
  const showLevel = d.level && d.level.要介護1 && !isLevel;
  const ageAll = (s, i) => pct(ser(d, age[`${s}|総数`])[i]);
  const i0 = d.years.indexOf(y0);
  return (
    <Shell title={`${d.name}の推移と都道府県ランキング【${d.years[0]}〜${z}年度】`} crumbs={[{ name: d.name }]}>
      <LeadBox title={`${z}年度の要点`} lines={lines} />
      <KpiRow
        items={[
          { label: `全国（${z}年度）`, value: nat[L].toFixed(1), unit: '%', note: d.focus },
          { label: `${y0}年度からの変化`, value: signed(gap(nat), ''), unit: 'ポイント', note: '全国' },
          { label: '最も高い', value: rows[0].name, note: pct(rows[0].s[L]) },
          { label: '最も低い', value: rows[rows.length - 1].name, note: pct(rows[rows.length - 1].s[L]) },
        ]}
      />
      <div className='st-two' style={{ marginTop: 16 }}>
        <section className='st-card'>
          <h2 className='st-h2'>全国の推移</h2>
          <p className='kg-note'>
            {who}、{d.focus}の割合
          </p>
          <Lines years={d.years} series={[{ name: '全国', color: '#257de0', values: nat }]} label={`${d.focus}の割合の推移`} />
          {d.skip.length > 0 && <p className='kg-note'>{d.skip.join('・')}年度は「不詳」が多いため、割合を出していません。</p>}
          {d.mean && <p className='kg-note'>平均の時間：{d.years.map((y) => `${y}年度 ${d.mean[y]}分`).join('、')}</p>}
        </section>
        {showStack ? (
          <section className='st-card'>
            <h2 className='st-h2'>内訳の推移（全国）</h2>
            <Stack
              share
              cols={d.years.filter((y) => !d.skip.includes(y)).map((y) => ({ label: String(y), full: `${y}年度`, values: known.map(([, i]) => d.pref['00'][y][i + 1]) }))}
              keys={known.map(([o], i) => ({ name: o, color: colors[i], dark: isLevel ? ['要支援1', '要介護1', '非該当'].includes(o) : colors[i] === '#c3c7d0' || colors[i] === '#84b9f3' }))}
              label={`${d.name}の内訳の推移`}
            />
          </section>
        ) : (
          showLevel && (
            <section className='st-card'>
              <h2 className='st-h2'>要介護度別（{z}年度）</h2>
              <div className='st-scroll' style={{ maxHeight: 'none' }}>
                <LevelTable d={d} />
              </div>
            </section>
          )
        )}
      </div>

      <section className='st-card' id='map'>
        <PrefMap title={d.focus} years={d.years} rows={rows.map(({ c, name, s }) => ({ c, name, s }))} nat={nat} />
      </section>

      <section className='st-card' id='pref'>
        <h2 className='st-h2'>都道府県ランキング（{z}年度）</h2>
        <div className='st-scroll' style={{ maxHeight: 620 }}>
          <table className='st-mini kg-tbl'>
            <thead>
              <tr>
                <th>順位</th>
                <th className='l'>都道府県</th>
                <th className='l'>割合</th>
                <th>推移</th>
                <th>{y0}年度から</th>
                <th>{d.unit === '件' ? '申請の件数' : '新しく申請した人'}</th>
              </tr>
            </thead>
            <tbody>
              {[{ c: '00', name: '全国', s: nat, n: d.pref['00'][z][0] }, ...rows].map((r, i) => (
                <tr key={r.c} className={i === 0 ? 'me' : ''}>
                  <td>{i || '－'}</td>
                  <td className='l'>
                    {i === 0 ? (
                      r.name
                    ) : (
                      <Link href={`/kaigo/pref/${r.c}`} prefetch={false}>
                        {r.name}
                      </Link>
                    )}
                  </td>
                  <td className='l'>
                    <span className='kg-bar' style={{ width: (r.s[L] / max) * 120, background: i === 0 ? '#5b6474' : undefined }} /> {pct(r.s[L])}
                  </td>
                  <td>
                    <Spark values={r.s} years={d.years} name={r.name} color={i === 0 ? '#5b6474' : '#257de0'} />
                  </td>
                  <td>{signed(gap(r.s), '')}</td>
                  <td>{nf(r.n)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className='kg-note'>年齢の構成の違いはそろえていません。調査や判定のしかたの地域差も含まれます。</p>
      </section>

      <div className={showStack && showLevel ? 'st-two' : undefined} style={{ marginTop: 16 }}>
        {age['総数|総数'] && (
          <section className='st-card'>
            <h2 className='st-h2'>年齢別・男女別（{z}年度）</h2>
            <Lines
              years={AGE_SHORT}
              suffix='歳'
              series={[
                { name: '女性', color: '#159c7c', values: ageLine('女性') },
                { name: '男性', color: '#257de0', values: ageLine('男性') },
              ]}
              zero
              label='年齢別・男女別の割合'
            />
            <p className='kg-note'>
              全年齢では、{y0}年度に女性{ageAll('女性', i0)}・男性{ageAll('男性', i0)}、{z}年度は女性{ageAll('女性', L)}・男性{ageAll('男性', L)}です。
            </p>
          </section>
        )}
        {showStack && showLevel && (
          <section className='st-card'>
            <h2 className='st-h2'>要介護度別（{z}年度）</h2>
            <div className='st-scroll' style={{ maxHeight: 'none' }}>
                <LevelTable d={d} />
              </div>
          </section>
        )}
      </div>

      <section className='st-card'>
        <h2 className='st-h2'>年度別の人数と内訳（全国）</h2>
        <div className='st-scroll' style={{ maxHeight: 'none' }}>
          <table className='st-mini kg-tbl'>
            <thead>
              <tr>
                <th>年度</th>
                <th>総数{d.unit === '件' ? '（件）' : '（人）'}</th>
                {d.opts.map((o) => (
                  <th key={o}>{o}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...d.years].reverse().map((y) => (
                <tr key={y}>
                  <td>{y}</td>
                  {d.pref['00'][y].map((v, i) => (
                    <td key={i}>{nf(v, 1)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {d.unit !== '%' && d.unit !== '件' && <p className='kg-note'>総数は実際の人数です。同じ年度に2回以上申請した人などが複数の欄に入るため、内訳の合計は総数より少し多くなることがあります。</p>}
      </section>

      <section className='st-card'>
        <h2 className='st-h2'>「{g.name}」のほかの項目</h2>
        <div className='st-chips'>
          {same.map((i) => (
            <Link key={i.id} href={`/kaigo/item/${i.id}`} prefetch={false}>
              {i.name.replace('（主治医意見書）', '')}
            </Link>
          ))}
          <Link href='/kaigo#items'>すべての項目</Link>
        </div>
      </section>
    </Shell>
  );
}

import Link from 'next/link';
import { notFound } from 'next/navigation';
import Shell, { meta } from '@/components/kaigo/Shell';
import { Lines, Stack } from '@/components/kaigo/charts';
import { KpiRow, LeadBox } from '@/components/ui';
import { kaigo, nf, pct, gap, signed, LEVELS, LEVEL_COLOR } from '@/components/kaigo/data';
import cit_path from '@/components/cit_path/cit_path.json';

export const revalidate = false;
export const dynamicParams = true;
export const generateStaticParams = async () => [];

export async function generateMetadata({ params }) {
  const { code } = await params;
  const d = await kaigo(`area/${code}`);
  if (!d) return { title: '介護の統計' };
  return meta(`${d.name}（${d.pref}）の要介護認定の推移【${d.years[0]}〜${d.years[d.years.length - 1]}年度】`, `${d.pref}${d.name}で要介護認定を新しく申請した人数と、要介護度の内訳の推移をまとめました。`, `/kaigo/area/${code}`);
}

function YearTable({ d, k, unit }) {
  return (
    <div className='st-scroll' style={{ maxHeight: 'none' }}>
      <table className='st-mini kg-tbl'>
        <thead>
          <tr>
            <th>年度</th>
            <th>総数（{unit}）</th>
            {d.cols[k].map((c) => (
              <th key={c}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[...d.years].reverse().map((y) => (
            <tr key={y}>
              <td>{y}</td>
              {(d[k]?.[y] || Array(d.cols[k].length + 1).fill(null)).map((v, i) => (
                <td key={i}>{nf(v)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function AreaPage({ params }) {
  const { code } = await params;
  const [d, ix, ar] = await Promise.all([kaigo(`area/${code}`), kaigo('index'), kaigo('areas')]);
  if (!d || !ix || !ar) notFound();
  const ys = d.years;
  const L = ys.length - 1;
  const z = ys[L];
  const pc = Object.keys(ix.prefs).find((c) => ix.prefs[c] === d.pref);
  const prefD = pc && (await kaigo(`pref/${pc}`));
  const nat = ix.items.find((i) => i.id === '5');
  const at = (l) => d.cols.level.indexOf(l) + 1;
  const total = ys.map((y) => d.level?.[y]?.[0] ?? null);
  // 伏せられた数（－）があると割合が正しく出ないので、要介護3〜5の数字がそろう年だけ計算する
  const i3 = ['要介護3', '要介護4', '要介護5'].map(at);
  const heavy = ys.map((y) => {
    const v = d.level?.[y];
    return v && v[0] && i3.every((i) => v[i] != null) ? (i3.reduce((a, i) => a + v[i], 0) / v[0]) * 100 : null;
  });
  const first = total.findIndex((v) => v);
  const lines = [];
  if (total[L] && first >= 0 && first < L) {
    const natG = (nat.all[z][0] / nat.all[ys[first]][0] - 1) * 100;
    lines.push(`${z}年度に${d.name}で新しく要介護認定を申請した人は**${nf(total[L])}人**で、${ys[first]}年度の${nf(total[first])}人と比べて${signed((total[L] / total[first] - 1) * 100, '%')}です（全国は${signed(natG, '%')}）。`);
  }
  if (total[L] === 0) lines.push(`${z}年度に新しく申請した人は、元の表では0人です。`);
  if (total[L] == null) lines.push('人口や人数が少ないため、元のデータで数が伏せられています。');
  if (heavy[L] != null) lines.push(`うち要介護3以上と判定されたのは**${pct(heavy[L])}**です（${prefD ? `${d.pref}${pct(prefD.items['5'][0][L])}、` : ''}全国${pct(nat.f[L])}）。`);
  const near = ar.list.filter((a) => a.p === d.pref && a.v[L] != null).sort((a, b) => b.v[L] - a.v[L]);
  const rank = near.findIndex((a) => a.c === code) + 1;
  if (rank && total[L]) lines.push(`新しく申請した人の数は、${d.pref}の中で${rank === 1 ? '最も' : `${rank}番目に`}多くなっています。`);
  const city = cit_path.pref[code.slice(0, 5)];
  const hidden = ys.some((y) => !d.level?.[y] || LEVELS.some((l) => d.level[y][at(l)] == null));
  return (
    <Shell title={`${d.name}（${d.pref}）の要介護認定の推移`} crumbs={[...(pc ? [{ name: d.pref, href: `/kaigo/pref/${pc}` }] : []), { name: d.name }]}>
      <LeadBox title={`${d.name}の要点`} lines={lines} />
      {total[L] != null && (
        <KpiRow
          items={[
            { label: '新しく申請した人', value: nf(total[L]), unit: '人', note: `${z}年度` },
            heavy[L] != null && { label: '要介護3以上と判定', value: heavy[L].toFixed(1), unit: '%', note: `全国 ${pct(nat.f[L])}` },
            first >= 0 && gap(total) != null && { label: `${ys[first]}年度からの増減`, value: `${gap(total) >= 0 ? '+' : '−'}${nf(Math.abs(gap(total)))}`, unit: '人', note: '新しく申請した人' },
          ]}
        />
      )}
      {/広域|組合/.test(d.name) && <p className='kg-note'>{d.name}は、近くの市町村が集まって介護保険を運営している団体です。数字は、参加する市町村の合計です。</p>}
      {total.some(Boolean) && (
        <div className='st-two' style={{ marginTop: 16 }}>
          <section className='st-card'>
            <h2 className='st-h2'>新しく申請した人の、要介護度の内訳</h2>
            <Stack
              cols={ys.map((y) => ({ label: String(y), full: `${y}年度`, values: LEVELS.map((l) => d.level?.[y]?.[at(l)] ?? null) }))}
              keys={LEVELS.map((l) => ({ name: l, color: LEVEL_COLOR[l] }))}
              label={`${d.name}の要介護度の内訳`}
            />
            {hidden && <p className='kg-note'>小さな数は元のデータで伏せられているため、棒に入っていません。</p>}
          </section>
          {heavy.filter((v) => v != null).length > 1 && prefD && (
            <section className='st-card'>
              <h2 className='st-h2'>要介護3以上と判定された割合</h2>
              <Lines
                years={ys}
                series={[
                  { name: d.name, color: '#257de0', values: heavy },
                  { name: d.pref, color: '#159c7c', values: prefD.items['5'][0] },
                  { name: '全国', color: '#5b6474', values: nat.f },
                ]}
                label='要介護3以上と判定された割合の推移'
              />
              {total[L] < 500 && <p className='kg-note'>人数が少ないため、年ごとの上下が大きく出ます。</p>}
            </section>
          )}
        </div>
      )}
      <section className='st-card'>
        <h2 className='st-h2'>年度別の要介護度（新しく申請した人）</h2>
        <YearTable d={d} k='level' unit='人' />
        <h2 className='st-h2' style={{ marginTop: 20 }}>
          年度別の申請の件数
        </h2>
        <YearTable d={d} k='apply' unit='件' />
        <p className='kg-note'>「－」は、人数が少ないため元のデータで伏せられている数です。</p>
      </section>
      <section className='st-card'>
        <h2 className='st-h2'>次に見る</h2>
        <div className='st-chips'>
          {city && (
            <Link href={`/city/cinfo/${city.jis}`} prefetch={false}>
              {city.jsh}のほかの統計（人口・医療・暮らし）
            </Link>
          )}
          {pc && (
            <Link href={`/kaigo/pref/${pc}`} prefetch={false}>
              {d.pref}の介護の統計
            </Link>
          )}
          {near
            .filter((a) => a.c !== code)
            .slice(0, 12)
            .map((a) => (
              <Link key={a.c} href={`/kaigo/area/${a.c}`} prefetch={false}>
                {a.n}
              </Link>
            ))}
        </div>
      </section>
    </Shell>
  );
}

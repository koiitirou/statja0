'use client';
import Link from 'next/link';
import { Box } from '@mui/material';
import { Layout } from '@/components/layout';
import Breadcrumb from '@/components/Breadcrumb';
import { KpiRow, Tag, fmtNum, LeadBox, YearTable, DpcAbout } from '@/components/ui';

export default function DpcPrefClient({ breadcrumbItems, did, insight, columns, nidName, otherPrefs, otherDiseases }) {
  const { ken, dis, year, kpi, nat } = insight;
  // 元データの列をそのまま使う（順位・都道府県・病院名のあとに、件数と在院日数の各列）
  const groups = columns.filter((c) => Array.isArray(c.columns));
  const kpiItems = [
    { label: `治療実績（${ken}・合計）`, value: fmtNum(kpi.total), unit: '件', note: `全国の${kpi.share}%・${nat.prefs}都道府県中${kpi.rankTotal}位` },
    kpi.per != null && { label: '人口10万人あたり', value: kpi.per.toFixed(1), unit: '件', note: `全国 ${nat.per.toFixed(1)}件・${kpi.rankPer}位` },
    { label: '掲載病院数', value: fmtNum(kpi.hospitals), unit: '病院', note: `${year}年度` },
    kpi.stay != null && { label: '平均在院日数', value: kpi.stay.toFixed(1), unit: '日', note: `全国 ${Number(nat.stay).toFixed(1)}日` },
  ].filter(Boolean);

  return (
    <Layout bare>
      <Box className='st-page'>
        <Breadcrumb items={breadcrumbItems} />
        <h1 className='st-h1'>
          {ken}の{dis}の病院ランキング {year}【治療実績・在院日数】
        </h1>
        <Box>
          <Tag>{nidName}</Tag>
          <Tag tone='grey'>DPC {did}</Tag>
          <Tag tone='grey'>{ken}</Tag>
        </Box>

        <LeadBox id='point' title={`${ken}・${year}年度の要点`} lines={insight.lead} />
        <KpiRow items={kpiItems} />

        <Box className='st-card' id='ranking'>
          <h2 className='st-h2'>
            {ken}の{dis}の病院ランキング {year}
          </h2>
          <Box sx={{ overflowX: 'auto' }}>
            <table className='st-full'>
              <thead>
                <tr className='grp'>
                  <th colSpan={3}></th>
                  {groups.map((g) => (
                    <th key={g.Header} colSpan={g.columns.length}>
                      {g.Header}
                    </th>
                  ))}
                </tr>
                <tr>
                  <th>県内順位</th>
                  <th>全国順位</th>
                  <th className='name'>病院名</th>
                  {groups.map((g) => g.columns.map((c) => <th key={c.accessor}>{c.Header}</th>))}
                </tr>
              </thead>
              <tbody>
                {insight.rows.map((r) => (
                  <tr key={r.hkj[1]}>
                    <td>
                      <span className={'st-rank' + (r.prefRank <= 3 ? ' r' + r.prefRank : '')}>{r.prefRank}</span>
                    </td>
                    <td>{r.ran}</td>
                    <td className='name'>
                      <Link prefetch={false} href={'/hospital/' + r.hkj[1]}>
                        {r.hkj[0]}
                      </Link>
                    </td>
                    {groups.map((g) => g.columns.map((c) => <td key={c.accessor}>{r[c.accessor]}</td>))}
                  </tr>
                ))}
              </tbody>
            </table>
          </Box>
          <p className='st-note'>
            全国順位は、全国の掲載病院の中での治療実績（合計）の順位です。全国のランキングと年度ごとの比較は
            <Link prefetch={false} href={`/dpc/${did}`}>
              {dis}の病院ランキング（全国）
            </Link>
            で見られます。
          </p>
        </Box>

        {insight.trend && (
          <Box className='st-card' id='trend'>
            <h2 className='st-h2'>
              {ken}の{dis}の治療実績の推移
            </h2>
            <LeadBox id='trend-point' as='h3' title={`推移の要点（${insight.trend.span}）`} lines={insight.trend.text} />
            <YearTable caption={`${ken}の${dis}の年度別の治療実績（掲載病院の合計）`} rows={insight.trend.rows} />
          </Box>
        )}

        <Box className='st-card' id='others'>
          <h2 className='st-h2'>ほかの都道府県の{dis}</h2>
          <Box className='st-chips'>
            <Link prefetch={false} href={`/dpc/${did}`}>
              全国
            </Link>
            {otherPrefs.map((p) =>
              p.on ? (
                <Link key={p.slug} prefetch={false} href={`/dpc/${did}/${p.slug}`} className='on'>
                  {p.short}
                </Link>
              ) : p.page ? (
                <Link key={p.slug} prefetch={false} href={`/dpc/${did}/${p.slug}`}>
                  {p.short}
                </Link>
              ) : (
                <span key={p.slug} title='掲載病院が少ないため、全国のページでご覧ください'>
                  {p.short}
                </span>
              ),
            )}
          </Box>
          {otherDiseases.length > 0 && (
            <>
              <h2 className='st-h2' style={{ marginTop: 22 }}>
                {ken}のほかの病気
              </h2>
              <Box className='st-chips'>
                {otherDiseases.map((d) => (
                  <Link key={d.did} prefetch={false} href={`/dpc/${d.did}/${breadcrumbSlug(otherPrefs)}`}>
                    {d.dis}
                  </Link>
                ))}
              </Box>
            </>
          )}
        </Box>

        <DpcAbout perCapita />
      </Box>
    </Layout>
  );
}

const breadcrumbSlug = (prefs) => (prefs.find((p) => p.on) || {}).slug;

'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import TrendChart, { seriesColor } from '@/components/data/function/trend_chart';
import { Box } from '@mui/material';
import { Layout } from '@/components/layout';
import Breadcrumb from '@/components/Breadcrumb';
import Search_dpc from '@/components/data/function/search_dpc';
import { KpiRow, Tag, fmtNum, LeadBox, YearTable, DpcAbout } from '@/components/ui';
import { GcsWait, useGcs } from '@/components/data/gcs';

export default function DpcPrefClient({ breadcrumbItems, did, label, insight, columns, nidName, otherPrefs, otherDiseases }) {
  const { ken, dis, year, kpi, nat } = insight;
  // 元データの列をそのまま使う（順位・都道府県・病院名のあとに、件数と在院日数の各列）
  // ページには当年度の分だけ入れ、年度ごとの表（推移）はブラウザで GCS から読む
  const full = useGcs(`insight/dpc_pref/${did}_${insight.sq}.json`);
  const byYear = useMemo(() => (full && full.byYear) || { [year]: { columns, rows: insight.rows } }, [full, year, columns, insight]);
  const years = Object.keys(byYear).sort();
  const [yr, setYr] = useState(year);
  const cur = byYear[yr] || { columns, rows: insight.rows };
  const groups = cur.columns.filter((c) => Array.isArray(c.columns));
  // グラフに出す病院（初期値は最新年度の県内上位3病院）
  const [picked, setPicked] = useState(() => insight.rows.slice(0, 3).map((r) => r.hkj[1]));
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id].slice(-8)));
  const metrics = [
    { key: 'kll', label: '治療実績（合計）', unit: '件' },
    { key: 'prefRank', label: `${ken}内の順位`, unit: '位', rev: true },
    { key: 'ran', label: '全国順位', unit: '位', rev: true },
    { key: 'zll', label: '在院日数（合計）', unit: '日' },
  ];
  const [metric, setMetric] = useState('kll');
  const m = metrics.find((x) => x.key === metric);
  const names = useMemo(() => {
    const o = {};
    years.forEach((y) => byYear[y].rows.forEach((r) => (o[r.hkj[1]] = String(r.hkj[0]).replace(/\s+/g, ' ').trim())));
    return o;
  }, [byYear]);
  const chartData = useMemo(
    () =>
      years.map((y) => {
        const row = { year: y };
        byYear[y].rows.forEach((r) => {
          if (picked.includes(r.hkj[1])) {
            const v = Number(String(r[metric] ?? '').trim());
            row[r.hkj[1]] = String(r[metric] ?? '').trim() === '' || !Number.isFinite(v) ? null : v;
          }
        });
        return row;
      }),
    [byYear, picked, metric],
  );
  const maxKll = cur.rows.reduce((mx, r) => Math.max(mx, Number(r.kll) || 0), 0);
  const kpiItems = [
    { label: `治療実績（${ken}・合計）`, value: fmtNum(kpi.total), unit: '件', note: `全国の${kpi.share}%・${kpi.rankTotal}位` },
    kpi.per != null && { label: '人口10万人あたり', value: kpi.per.toFixed(1), unit: '件', note: `全国 ${nat.per.toFixed(1)}件・${kpi.rankPer}位` },
    { label: '掲載病院数', value: fmtNum(kpi.hospitals), unit: '病院', note: `${year}年度` },
    kpi.stay != null && { label: '平均在院日数', value: kpi.stay.toFixed(1), unit: '日', note: `全国 ${Number(nat.stay).toFixed(1)}日` },
  ].filter(Boolean);

  return (
    <Layout bare>
      <Box className='st-page'>
        <Breadcrumb items={breadcrumbItems} />
        <Search_dpc />
        <h1 className='st-h1'>
          {ken}の{label || dis}の病院ランキング {year}【治療実績・在院日数】
        </h1>
        <Box>
          <Tag>{nidName}</Tag>
          <Tag tone='grey'>DPC {did}</Tag>
          <Tag tone='grey'>{ken}</Tag>
        </Box>

        <LeadBox id='point' title={`${ken}・${year}年度の要点`} lines={insight.lead} />
        <KpiRow items={kpiItems} />

        {insight.trend && (
          <Box className='st-card' id='trend'>
            <h2 className='st-h2'>
              {ken}の{dis}の治療実績の推移
            </h2>
            <div className='st-two'>
            <LeadBox id='trend-point' as='h3' title={`推移の要点（${insight.trend.span}）`} lines={insight.trend.text} />
            <YearTable caption={`${ken}の${dis}の年度別の治療実績（掲載病院の合計）`} rows={insight.trend.rows} />
            </div>
          </Box>
        )}

        <Box className='st-card st-duo' id='hospitals'>
        <div className='st-duo-chart' id='chart'>
          <h2 className='st-h2'>
            {ken}の{dis}の病院別の推移グラフ
          </h2>
          <Box className='st-filterbar'>
            <label>
              表示する値{' '}
              <select value={metric} onChange={(e) => setMetric(e.target.value)}>
                {metrics.map((x) => (
                  <option key={x.key} value={x.key}>
                    {x.label}
                  </option>
                ))}
              </select>
            </label>
            <span className='st-note'>表の左端のチェックで病院を選べます（8病院まで）</span>
          </Box>
          {full ? (
            <TrendChart data={chartData} series={picked.map((id) => ({ key: id, name: names[id] || id }))} unit={m.unit} reversed={!!m.rev} />
          ) : (
            <GcsWait data={full} height={340} />
          )}
        </div>

        <Box className='st-duo-table' id='ranking'>
          <h2 className='st-h2'>
            {ken}の{dis}の病院ランキング {yr}
          </h2>
          <Box className='st-filterbar'>
            <label>
              年度{' '}
              <select value={yr} onChange={(e) => setYr(e.target.value)}>
                {[...years].reverse().map((y) => (
                  <option key={y} value={y}>
                    {y}年度
                  </option>
                ))}
              </select>
            </label>
            <span className='st-note'>{cur.rows.length}病院</span>
          </Box>
          <Box sx={{ overflowX: 'auto' }}>
            <table className='st-full'>
              <thead>
                <tr className='grp'>
                  <th colSpan={4}></th>
                  {groups.map((g) => (
                    <th key={g.Header} colSpan={g.columns.length}>
                      {g.Header}
                    </th>
                  ))}
                </tr>
                <tr>
                  <th aria-label='グラフに表示'></th>
                  <th>県内順位</th>
                  <th>全国順位</th>
                  <th className='name'>病院名</th>
                  {groups.map((g) => g.columns.map((c) => <th key={c.accessor}>{c.Header}</th>))}
                </tr>
              </thead>
              <tbody>
                {cur.rows.map((r) => (
                  <tr key={r.hkj[1]}>
                    <td>
                      <input
                        type='checkbox'
                        checked={picked.includes(r.hkj[1])}
                        onChange={() => toggle(r.hkj[1])}
                        aria-label={`${r.hkj[0]}をグラフに表示`}
                      />
                    </td>
                    <td>
                      <span className={'st-rank' + (r.prefRank <= 3 ? ' r' + r.prefRank : '')}>{r.prefRank}</span>
                    </td>
                    <td>{r.ran}</td>
                    <td className='name'>
                      {picked.includes(r.hkj[1]) && <i className='st-dot' style={{ background: seriesColor(picked.indexOf(r.hkj[1])) }} />}
                      <Link prefetch={false} href={'/hospital/' + r.hkj[1]}>
                        {r.hkj[0]}
                      </Link>
                    </td>
                    {groups.map((g) =>
                      g.columns.map((c) => (
                        <td key={c.accessor}>
                          {c.accessor === 'kll' && maxKll > 0 ? (
                            <span className='st-bar'>
                              {r.kll}
                              <i style={{ width: `${Math.max(2, (Number(r.kll) / maxKll) * 100)}%` }} />
                            </span>
                          ) : (
                            r[c.accessor]
                          )}
                        </td>
                      )),
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </Box>
          <p className='st-note'>
            全国順位は、全国の掲載病院の中での治療実績（合計）の順位です。全国のランキングは
            <Link prefetch={false} href={`/dpc/${did}`}>
              {dis}の病院ランキング（全国）
            </Link>
            で見られます。
          </p>
        </Box>
        </Box>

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


'use client';
import { useGcs } from '@/components/data/gcs';
import { Layout } from '@/components/layout';
import { Box } from '@mui/material';
import Link from 'next/link';
import Retable from '@/components/data/function/city_retable';
import theme from '@/theme';
import Cit_windowed from '@/components/data/function/cit_windowed';
import Breadcrumb from '@/components/Breadcrumb';
import { KpiRow, Tag, LeadBox } from '@/components/ui';

export default function CityCategoryClient({ ssg1, city, total, insight }) {
  const did1 = city;
  const unit1 = ssg1.def.ut1;
  // 年が1つだけの項目は「2020〜2020年」ではなく「2020年」と書く
  const span1 = ssg1.def.tmn == ssg1.def.tmx ? `${ssg1.def.tmx}年` : `${ssg1.def.tmn}〜${ssg1.def.tmx}年`;
  const title1 = `${ssg1.def.tl1}の市区町村ランキング${span1}【順位】`;
  const description1 = ` ${ssg1.def.tmx}年の1位は${
    ssg1.def.pre[0]
  }で${ssg1.def.val[0].toLocaleString()}${unit1}、2位は${
    ssg1.def.pre[1]
  }で${ssg1.def.val[1].toLocaleString()}${unit1}、3位は${
    ssg1.def.pre[2]
  }で${ssg1.def.val[2].toLocaleString()}${unit1}でした。`;

  /////////////////
  const tml = Array.isArray(ssg1.def.tml) ? ssg1.def.tml : [ssg1.def.tml];
  const marks = [];
  for (let i = 0; i < tml.length; i++) {
    var thisYear = {};
    thisYear['value'] = Number(tml[i]);
    marks.push(thisYear);
  }

  //////////////
  const columns = ssg1.tab[ssg1.def.tmx].columns;
  ///////////////
  function numberSort(rowA, rowB, id, desc) {
    let a = Number(rowA.values[id][0]);
    let b = Number(rowB.values[id][0]);

    if (a > b) return 1;
    if (a < b) return -1;
    return 0;
  }
  function numberSor2(rowA, rowB, id, desc) {
    let a = Number(rowA.values[id]);
    let b = Number(rowB.values[id]);

    if (a > b) return 1;
    if (a < b) return -1;
    return 0;
  }
  //////////////

  columns[3].sortType = numberSor2;
  //////////////
  const graphList = [
    { value: 'r', label: '順位', unit: '位', rev: true },
    { value: 'v', label: `${ssg1.def.tl1}`, unit: `${ssg1.def.ut1}`, rev: false },
    { value: 'd', label: '前年比', unit: '%', rev: false },
  ];
  const time_list2 = Array.isArray(ssg1.def.tml) ? ssg1.def.tml : [ssg1.def.tml];

  const fmt = (v) => Number(v).toLocaleString();
  const lead = [
    `${span1}の${ssg1.def.tl1}について、市区町村ランキングを表形式にして、順位をまとめました。`,
    `${ssg1.def.tmx}年の1位は**${ssg1.def.pre[0]}**で**${fmt(ssg1.def.val[0])}${unit1}**、2位は**${ssg1.def.pre[1]}**で**${fmt(ssg1.def.val[1])}${unit1}**、3位は**${ssg1.def.pre[2]}**で**${fmt(ssg1.def.val[2])}${unit1}**でした。`,
  ];
  const kpiItems = [0, 1, 2].map((i) => ({ label: `${i + 1}位（${ssg1.def.tmx}年）`, value: ssg1.def.pre[i], note: `${fmt(ssg1.def.val[i])}${unit1}` }));

  const n2 = (v, d = 2) => new Intl.NumberFormat('ja-JP', { maximumFractionDigits: d }).format(v);
  const meanDigits = insight && Math.abs(insight.kpi.mean) >= 1000 ? 0 : 2;
  const kpi2 = insight
    ? [
        insight.kpi.total != null && { label: '合計', value: n2(insight.kpi.total, 0), unit: unit1, note: `${n2(insight.kpi.n)}市区町村・${insight.year}年` },
        { label: '1市区町村の平均', value: n2(insight.kpi.mean, meanDigits), unit: unit1, note: `${insight.year}年` },
        { label: '中央値（真ん中の順位の値）', value: n2(insight.kpi.median), unit: unit1, note: `${insight.year}年` },
        insight.per && { label: `${insight.per.label}の1位`, value: insight.per.rows[0].name, note: `${n2(insight.per.rows[0].per, insight.per.digits)}${insight.per.unit}（人口1万人以上）` },
      ]
    : [];
  // 最下位。同じ値で並んでいるときは、名前の代わりに市区町村の数を出す
  const low = insight && insight.kpi.bottom;
  const bottom = low && {
    label: `最下位（${insight.year}年）`,
    value: low.ties > 1 ? `${n2(low.ties)}市区町村` : low.name,
    note: `${n2(low.v)}${unit1}${low.ties > 1 ? '（同じ値で並ぶ）' : ''}`,
  };
  const jumps = insight
    ? [
        ['ranking', '順位表'],
        insight.per && ['per', '人口あたり'],
        insight.prefRows && ['pref', '都道府県ごとの1位'],
        insight.trend.length > 0 && ['trend', '推移'],
      ].filter(Boolean)
    : [];

  return (
    <Layout bare>
      <Box className='st-page'>
        <Breadcrumb items={[{ name: 'トップ', href: '/' }, { name: '市区町村ランキング', href: '/city' }, { name: ssg1.def.tl1 }]} />
        <Box className='st-card st-searchtop'>
          <Cit_windowed />
        </Box>
        <h1 className='st-h1'>{title1}</h1>
        <Box>
          <Tag>市区町村</Tag>
          <Tag tone='grey'>単位：{unit1}</Tag>
          <Tag tone='grey'>{span1}</Tag>
        </Box>
        <LeadBox id='point' title={`${ssg1.def.tmx}年の要点`} lines={insight ? [lead[0], ...insight.lead] : lead} />
        <KpiRow items={bottom ? [...kpiItems, bottom] : kpiItems} />
        {insight && <KpiRow items={kpi2} />}
        {insight && insight.scopeNote && <p className='st-source'>合計・平均・中央値などは、{insight.scopeNote}で計算しています。</p>}
        {insight && jumps.length > 1 && (
          <Box className='st-chips' component='nav' aria-label='ページ内の見出し'>
            {jumps.map(([id, t]) => (
              <a key={id} href={`#${id}`}>
                {t}
              </a>
            ))}
          </Box>
        )}
        <div id='ranking' />
        <Retable did1={did1} ssg1={ssg1} total={total} marks={marks} columns={columns} graphList={graphList} time_list2={time_list2} />
        {insight && <CityInsightCards insight={insight} name={ssg1.def.tl1} unit={unit1} city={city} />}
          <p className='st-source'>出典：「政府統計の総合窓口(e-Stat)」</p>
      </Box>
    </Layout>
  );
}

/** 文章と表の欄：人口あたり、都道府県ごとの1位、推移 */
function CityInsightCards({ insight, name, unit, city }) {
  // 年ごとの表（推移）はページに入れず、ブラウザで GCS から読む
  const yearFull = useGcs(insight && insight.hasYearRows ? `insight/city/${city}.json` : null);
  const yearRows = yearFull?.yearRows;
  const nf = (v, d = 2, min = 0) => new Intl.NumberFormat('ja-JP', { minimumFractionDigits: min, maximumFractionDigits: d }).format(v);
  const { per } = insight;
  const cell = (code, label) => (
    <Link href={`/city/cinfo/${code}`} prefetch={false}>
      {label}
    </Link>
  );
  return (
    <>
      {per && (
        <Box className='st-card' id='per'>
          <h2 className='st-h2'>{name}の人口あたりの順位</h2>
          <div className='st-two'>
            <LeadBox id='per-point' as='h3' title={`人口あたりの要点（${insight.year}年）`} lines={insight.perText} />
            <div className='st-scroll'>
              <table className='st-mini st-pper'>
                <caption>
                  {name}の{per.label}の上位100（人口1万人以上の{nf(per.count)}市区町村）
                </caption>
                <thead>
                  <tr>
                    <th>順位</th>
                    <th>市区町村</th>
                    <th>
                      {per.label}（{per.unit}）
                    </th>
                    <th>実際の数（{unit}）</th>
                    <th>実際の数の順位</th>
                  </tr>
                </thead>
                <tbody>
                  {per.rows.map((r) => (
                    <tr key={r.code}>
                      <td>{r.pr}</td>
                      <td>{cell(r.code, r.name)}</td>
                      <td>{nf(r.per, per.digits, per.digits)}</td>
                      <td>{nf(r.v)}</td>
                      <td>{nf(r.rank)}位</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <p className='st-source'>
            {per.label}の値は、{per.popLabel}（{per.popYear}年）で割って計算しています。
          </p>
        </Box>
      )}

      {insight.prefRows && (
        <Box className='st-card' id='pref'>
          <h2 className='st-h2'>{name}の都道府県ごとの1位</h2>
          <div className='st-two'>
            <LeadBox id='pref-point' as='h3' title={`都道府県別の要点（${insight.year}年）`} lines={insight.prefText} />
            <div className='st-scroll'>
              <table className='st-mini st-pper'>
                <caption>{name}が都道府県の中で1位の市区町村</caption>
                <thead>
                  <tr>
                    <th>都道府県</th>
                    <th>1位の市区町村</th>
                    <th>{unit ? `値（${unit}）` : '値'}</th>
                    <th>全国の順位</th>
                    <th>市区町村の数</th>
                  </tr>
                </thead>
                <tbody>
                  {insight.prefRows.map((r) => (
                    <tr key={r.pref}>
                      <td>{r.pref}</td>
                      <td>{r.ties > 1 ? `${nf(r.ties)}市区町村が同じ値` : cell(r.code, r.name)}</td>
                      <td>{nf(r.v)}</td>
                      <td>{nf(r.rank)}位</td>
                      <td>{nf(r.count)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Box>
      )}

      {insight.trend.length > 0 && (
        <Box className='st-card' id='trend'>
          <h2 className='st-h2'>{name}の推移（全体）</h2>
          <div className='st-two'>
            <LeadBox id='trend-point' as='h3' title={`推移の要点（${insight.span}）`} lines={insight.trend} />
            <div className='st-scroll'>
              <table className='st-mini st-pyear'>
                <caption>
                  {name}の年別の{insight.totalLabel}（毎年の値がそろう{nf(insight.commonCount)}市区町村）と1位
                </caption>
                <thead>
                  <tr>
                    <th>年</th>
                    <th>
                      {insight.totalLabel}
                      {unit && `（${unit}）`}
                    </th>
                    <th>{insight.isPt ? `前の年との差（${insight.ptLabel}）` : '前の年との比'}</th>
                    <th>1位</th>
                  </tr>
                </thead>
                <tbody>
                  {!yearRows && (<tr><td colSpan={9}>{yearFull === undefined ? '読み込み中…' : 'データを読み込めませんでした。時間をおいて開き直してください。'}</td></tr>)}
                    {[...(yearRows || [])].reverse().map((r) => (
                    <tr key={r.year}>
                      <td>{r.year}</td>
                      <td>{r.total == null ? '－' : nf(r.total)}</td>
                      <td>{r.yoy == null ? '－' : `${r.yoy >= 0 ? '+' : '−'}${Math.abs(r.yoy).toFixed(2)}${insight.isPt ? '' : '%'}`}</td>
                      <td>{r.top}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <p className='st-source'>市区町村のデータは年を間引いて載せています。「前の年」は、表で1つ前にある年です。</p>
        </Box>
      )}
    </>
  );
}

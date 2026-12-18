'use client';
import { useGcs } from '@/components/data/gcs';
import { Layout } from '@/components/layout';
import Yasai_map from '@/components/data/function/yasai_map';
import RankDuo from '@/components/data/function/rank_duo';
import { normalizeYasai } from '@/components/data/function/pref_insight';
import { useState, useEffect, useMemo } from 'react';
import { server } from '@/components/config';
import { Box } from '@mui/material';
import { json } from 'd3-fetch';
import Link from 'next/link';
import Pr2_windowed from '@/components/data/function/pr2_windowed';
import ref1 from '@/components/prefecture_list2.json';
import Breadcrumb from '@/components/Breadcrumb';
import { KpiRow, Tag, LeadBox } from '@/components/ui';

const fmt = (v) => new Intl.NumberFormat('ja-JP', { maximumFractionDigits: 2 }).format(v);

const VegetableClient = ({ ssg1: initialSsg1, yasai, insight, regions = {}, related = [], group }) => {
  // 年ごとの表（推移）はページに入れず、ブラウザで GCS から読む
  const yearFull = useGcs(insight && insight.hasYearRows ? `insight/yasai/${yasai}.json` : null);
  const yearRows = yearFull?.yearRows;
  var marks = [];
  for (let i = 0; i < initialSsg1.def.tml.length; i++) {
    var thisYear = {};
    thisYear['value'] = Number(initialSsg1.def.tml[i]);
    marks.push(thisYear);
  }

  const [ssg1, setSsg1] = useState(initialSsg1);
  const [isfetch, setIsfetch] = useState(false);

  useEffect(() => {
    if (!isfetch) {
      json(`${server}/yasaijson/${yasai}_int.json`).then((collection) => {
        setSsg1(collection);
      });
      setIsfetch(true);
    }
  }, []);

  // 表とグラフ用に、都道府県ランキングと同じ形へそろえる（地図には元の形のまま渡す）
  const norm0 = useMemo(() => normalizeYasai(initialSsg1, ref1), [initialSsg1]);
  const norm = useMemo(() => normalizeYasai(ssg1, ref1), [ssg1]);
  const marksOk = marks.filter((m) => norm0.def.tml.includes(String(m.value)) || true);

  const def = initialSsg1.def;
  const unit1 = def.ut0;
  const title1 = `${def.tl1 + '収穫量の都道府県ランキング【' + def.tmn + '〜' + def.tmx + '】'}`;

  const graphList = [
    { value: 'r', label: '順位', unit: '位', rev: true },
    { value: 'v', label: '収穫量', unit: unit1, rev: false },
    { value: 'd', label: '前年比', unit: '%', rev: false },
    { value: 'f', label: '前年差', unit: unit1, rev: false },
    { value: 'n', label: '順位差', unit: '位', rev: false },
    { value: 's', label: '作付面積', unit: 'ha', rev: false },
    { value: 'a', label: '10a収量', unit: 'kg', rev: false },
    { value: 'h', label: '出荷量', unit: 't', rev: false },
  ];
  // 元の表にある列（作付面積・10a当たり収量・出荷量）をそのまま出す
  const rawCols = (initialSsg1.tab[def.tmx].columns || []).filter((c) => c.accessor);
  const extraCols = rawCols.map((c) => ({ key: c.accessor, label: c.Header }));

  const kpiItems = insight
    ? [
        { label: `全国の収穫量（${insight.year}年）`, value: fmt(Number(def.sum)), unit: unit1 },
        { label: `1位（${insight.year}年）`, value: insight.kpi.top.name, note: `${fmt(insight.kpi.top.v)}${unit1}` },
        insight.kpi.mean != null && { label: `${insight.kpi.n}都道府県の平均`, value: fmt(insight.kpi.mean), unit: unit1, note: `${insight.year}年` },
        { label: '収穫量のある都道府県', value: String(insight.kpi.n), unit: '都道府県', note: `${insight.year}年` },
      ].filter(Boolean)
    : [];

  return (
    <Layout bare>
      <Box className='st-page'>
        <Breadcrumb items={[{ name: 'トップ', href: '/' }, { name: '都道府県ランキング', href: '/prefecture' }, { name: def.tl1 }]} />
        <Box className='st-card st-searchtop'>
          <Pr2_windowed />
        </Box>
        <h1 className='st-h1'>{title1}</h1>
        <Box>
          {group && <Tag>{group.nam}</Tag>}
          <Tag tone='grey'>単位：{unit1}</Tag>
          <Tag tone='grey'>
            {def.tmn}〜{def.tmx}年
          </Tag>
        </Box>

        {insight ? (
          <LeadBox
            id='point'
            title={`${insight.year}年の要点`}
            lines={[`${insight.year}年の${def.tl1}の収穫量は、日本全国で**${fmt(Number(def.sum))}${unit1}**でした。`, ...insight.lead]}
          />
        ) : (
          <div className='st-lead'>
            <p>
              日本の各都道府県の{def.tl1}収穫量ランキング・順位({def.tmn}〜{def.tmx}年)を表形式にしてまとめました。
            </p>
            <p>
              {def.tl1}の収穫量は日本全国で
              <strong>
                {def.sum}
                {unit1}
              </strong>
              でした。
            </p>
            <p>
              上位から、
              {/* 値のない都道府県は並べない */}
              {def.rnk
                .map((r, i) => i)
                .filter((i) => def.val[i] !== '' && def.val[i] != null)
                .map((i, k, arr) => (
                  <span key={i}>
                    {def.rnk[i]}位は{def.pre[i]}で{Number(def.val[i]).toLocaleString()}
                    {unit1}
                    {def.vlr[i] !== '' && def.vlr[i] != null && ` (${def.vlr[i] >= 0 ? '+' : ''}${def.vlr[i]}%)`}
                    {k < arr.length - 1 ? '、' : 'です。'}
                  </span>
                ))}
            </p>
          </div>
        )}
        {kpiItems.length > 0 && <KpiRow items={kpiItems} />}

        <Box className='st-card st-map' id='map'>
          <Yasai_map ssg1={ssg1} isfetch={isfetch} marks={marks} ref1={ref1} />
        </Box>

        {insight && insight.trend.length > 0 && (
          <Box className='st-card' id='trend'>
            <h2 className='st-h2'>{def.tl1}収穫量の推移（全国）</h2>
            <div className='st-two'>
              <LeadBox id='trend-point' as='h3' title={`推移の要点（${insight.span}）`} lines={insight.trend} />
              <div className='st-scroll'>
                <table className='st-mini st-pyear'>
                  <caption>
                    {def.tl1}収穫量の年別の{insight.totalLabel}と1位
                  </caption>
                  <thead>
                    <tr>
                      <th>年</th>
                      <th>
                        {insight.totalLabel}（{unit1}）
                      </th>
                      <th>前回比</th>
                      <th>1位</th>
                      <th>都道府県数</th>
                    </tr>
                  </thead>
                  <tbody>
                    {!yearRows && (<tr><td colSpan={9}>{yearFull === undefined ? '読み込み中…' : 'データを読み込めませんでした。時間をおいて開き直してください。'}</td></tr>)}
                    {[...(yearRows || [])].reverse().map((r) => (
                      <tr key={r.year}>
                        <td>{r.year}</td>
                        <td>{r.total == null ? '－' : fmt(r.total)}</td>
                        <td>{r.yoy == null ? '－' : `${r.yoy >= 0 ? '+' : '−'}${Math.abs(r.yoy).toFixed(2)}%`}</td>
                        <td>{r.top}</td>
                        <td>{r.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </Box>
        )}

        <RankDuo ssg1={norm} initial={norm0} marks={marksOk} graphList={graphList} regions={regions} extraCols={extraCols} />

        <Box className='st-card' id='related'>
          {related.length > 0 && (
            <>
              <h2 className='st-h2'>{group ? group.nam : '野菜・果物'}の収穫量ランキング</h2>
              <Box className='st-chips'>
                {related.map((v) => (
                  <Link key={v.id} href={'/prefecture/vegetable/' + v.id} prefetch={false} className={v.id == yasai ? 'on' : ''}>
                    {v.nm}
                  </Link>
                ))}
              </Box>
            </>
          )}
          <h2 className='st-h2'>大カテゴリー</h2>
          <Box className='st-chips'>
            <Link href='/prefecture/fruit' prefetch={false}>
              果物
            </Link>
            <Link href='/prefecture/vegetable' prefetch={false}>
              野菜
            </Link>
            <Link href='/prefecture' prefetch={false}>
              都道府県ランキングの一覧
            </Link>
          </Box>
          <p className='st-source'>出典：「政府統計の総合窓口(e-Stat)」</p>
        </Box>
      </Box>
    </Layout>
  );
};

export default VegetableClient;

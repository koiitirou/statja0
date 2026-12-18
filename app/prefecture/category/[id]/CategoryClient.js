'use client';
import { useGcs } from '@/components/data/gcs';
import { Layout } from '@/components/layout';
import Pr2_map from '@/components/data/function/pr2_map';
import RankDuo from '@/components/data/function/rank_duo';
import { useState, useEffect } from 'react';
import { server } from '@/components/config';
import { Box } from '@mui/material';
import { json } from 'd3-fetch';
import Pr2_windowed from '@/components/data/function/pr2_windowed';
import Link from 'next/link';
import React from 'react';
import Breadcrumb from '@/components/Breadcrumb';
import { KpiRow, Tag, LeadBox } from '@/components/ui';

const fmt = (v) => new Intl.NumberFormat('ja-JP', { maximumFractionDigits: 2 }).format(v);

export default function CategoryClient({ ssg1: initialSsg1, id, thisRef0, thisRef1, thisRef2, thisRelated, insight, regions = {} }) {
  // 年ごとの表（推移）はページに入れず、ブラウザで GCS から読む
  const yearFull = useGcs(insight && insight.hasYearRows ? `insight/pref/${id}.json` : null);
  const yearRows = yearFull?.yearRows;
  var marks = [];
  const tml0 = Array.isArray(initialSsg1.def.tml) ? initialSsg1.def.tml : [initialSsg1.def.tml];
  for (let i = 0; i < tml0.length; i++) {
    var thisYear = {};
    thisYear['value'] = Number(tml0[i]);
    marks.push(thisYear);
  }

  const [ssg1, setSsg1] = useState(initialSsg1);
  const [isfetch, setIsfetch] = useState(false);

  useEffect(() => {
    setIsfetch(false);
    setSsg1(initialSsg1);
  }, [id, initialSsg1]);

  useEffect(() => {
    if (!isfetch) {
      json(`${server}/pr2json2/${id}_int.json`).then((collection) => {
        // 年が1つだけの項目は、古いデータだと年の一覧が配列でなく文字になっている
        if (collection.def && !Array.isArray(collection.def.tml)) collection.def.tml = [collection.def.tml];
        setSsg1(collection);
      });
      setIsfetch(true);
    }
  }, [id, isfetch]);

  const def = initialSsg1.def;
  const unit1 = def.ut1;
  // 年が1つだけの項目は「2023〜2023」ではなく「2023年」と書く
  const oneYear = def.tmn == def.tmx;
  const title1 = `${def.tl1}の都道府県ランキング【${oneYear ? def.tmx + '年' : def.tmn + '〜' + def.tmx}】`;

  // 要点が作れなかったときは、これまでの説明文をそのまま出す
  const Rank3 = ({ rnk, pre, val, lpr, prc }) => (
    <>
      {rnk.map((r, i) => (
        <React.Fragment key={i}>
          {r}位は{pre[i]}で{val[i].toLocaleString()}
          {unit1}
          {lpr[i] !== '' && lpr[i] != null && (
            <>
              {' '}(
              <span className={prc[i]}>
                {lpr[i] >= 0 ? '+' : ''}
                {lpr[i]}%
              </span>
              )
            </>
          )}
          {i < rnk.length - 1 ? '、' : 'です。'}
        </React.Fragment>
      ))}
    </>
  );
  const rev3 = (a) => a.slice(-3).reverse();

  const graphList = [
    { value: 'r', label: '順位', unit: '位', rev: true },
    { value: 'v', label: def.tl1, unit: unit1, rev: false },
    { value: 'd', label: '前年比', unit: '%', rev: false },
    { value: 'f', label: '前年差', unit: unit1, rev: false },
    { value: 'n', label: '順位差', unit: '位', rev: false },
  ];

  const perFmt = (v) => new Intl.NumberFormat('ja-JP', { minimumFractionDigits: insight.per.digits, maximumFractionDigits: insight.per.digits }).format(v);
  const kpiItems = insight
    ? [
        { label: `1位（${insight.year}年）`, value: insight.kpi.top.name, note: `${fmt(insight.kpi.top.v)}${unit1}` },
        { label: `${insight.kpi.bottom.rank}位（${insight.year}年）`, value: insight.kpi.bottom.name, note: `${fmt(insight.kpi.bottom.v)}${unit1}` },
        insight.kpi.mean != null && { label: `${insight.kpi.n}都道府県の平均`, value: fmt(insight.kpi.mean), unit: unit1, note: `${insight.year}年` },
        insight.kpi.sum != null
          ? { label: '合計', value: fmt(insight.kpi.sum), unit: unit1, note: `${insight.year}年` }
          : insight.kpi.median != null && { label: '中央値', value: fmt(insight.kpi.median), unit: unit1, note: `${insight.year}年` },
        insight.per && {
          label: `${insight.per.label}の1位`,
          value: insight.per.rows[0].name,
          note: `${perFmt(insight.per.rows[0].per)}${insight.per.unit}`,
        },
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
          <Tag>{thisRef1.params.nam}</Tag>
          <Tag tone='grey'>{thisRef2.nm2}</Tag>
          <Tag tone='grey'>単位：{unit1}</Tag>
          <Tag tone='grey'>
            {oneYear ? `${def.tmx}年` : `${def.tmn}〜${def.tmx}年`}
          </Tag>
        </Box>

        {insight ? (
          <LeadBox id='point' title={`${insight.year}年の要点`} lines={insight.lead} />
        ) : (
          <div className='st-lead'>
            <p>
              日本の各都道府県の{def.tl1}ランキング・順位({oneYear ? `${def.tmx}年` : `${def.tmn}〜${def.tmx}年`})を表形式にしてまとめました。
            </p>
            <p>
              上位から、
              <Rank3 rnk={def.rnk.slice(0, 3)} pre={def.pre.slice(0, 3)} val={def.val.slice(0, 3)} lpr={def.lpr.slice(0, 3)} prc={def.prc.slice(0, 3)} />
            </p>
            <p>
              最下位から、
              <Rank3 rnk={rev3(def.rnk)} pre={rev3(def.pre)} val={rev3(def.val)} lpr={rev3(def.lpr)} prc={rev3(def.prc)} />
            </p>
          </div>
        )}
        {kpiItems.length > 0 && <KpiRow items={kpiItems} />}

        <Box className='st-card st-map' id='map'>
          <Pr2_map ssg1={ssg1} isfetch={isfetch} marks={marks} />
        </Box>

        {insight && insight.area && insight.area.length > 0 && (
          <Box className='st-card' id='area'>
            <h2 className='st-h2'>
              {def.tl1}の{insight.per ? '人口あたり・地方別' : '地方別'}
            </h2>
            <div className='st-two'>
              <LeadBox id='area-point' as='h3' title={`${insight.per ? '人口あたり・地方別' : '地方別'}の要点（${insight.year}年）`} lines={insight.area} />
              <div className='st-scroll'>
                {insight.per ? (
                  <table className='st-mini st-pper'>
                    <caption>
                      {def.tl1}の{insight.per.label}の順位
                    </caption>
                    <thead>
                      <tr>
                        <th>順位</th>
                        <th>都道府県</th>
                        <th>
                          {insight.per.label}（{insight.per.unit}）
                        </th>
                        <th>実際の数（{unit1}）</th>
                        <th>実際の数の順位</th>
                      </tr>
                    </thead>
                    <tbody>
                      {insight.per.rows.map((r) => (
                        <tr key={r.sq}>
                          <td>{r.pr}</td>
                          <td>
                            <Link href={`/prefecture/info/${r.sq}/category`} prefetch={false}>
                              {r.name}
                            </Link>
                          </td>
                          <td>{perFmt(r.per)}</td>
                          <td>{fmt(r.v)}</td>
                          <td>{r.rank}位</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <table className='st-mini st-pper'>
                    <caption>
                      {def.tl1}の地方別の{insight.totalLabel}
                    </caption>
                    <thead>
                      <tr>
                        <th>順位</th>
                        <th>地方</th>
                        <th>
                          {insight.totalLabel}（{unit1 || '値'}）
                        </th>
                        <th>都道府県の数</th>
                        <th>地方の中の1位</th>
                      </tr>
                    </thead>
                    <tbody>
                      {insight.regionRows.map((r, i) => (
                        <tr key={r.name}>
                          <td>{i + 1}</td>
                          <td>{r.name}</td>
                          <td>{fmt(r.v)}</td>
                          <td>{r.count}</td>
                          <td>
                            {r.best}（{r.bestRank}位）
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
            {insight.per && (
              <p className='st-source'>
                {insight.per.label}の値は、同じ出典の総人口（{insight.per.popYear}年）で割って計算しています。
              </p>
            )}
          </Box>
        )}

        {insight && insight.trend.length > 0 && (
          <Box className='st-card' id='trend'>
            <h2 className='st-h2'>{def.tl1}の推移（全国）</h2>
            <div className='st-two'>
              <LeadBox id='trend-point' as='h3' title={`推移の要点（${insight.span}）`} lines={insight.trend} />
              <div className='st-scroll'>
                <table className='st-mini st-pyear'>
                  <caption>
                    {def.tl1}の年別の{insight.totalLabel}と1位・最下位
                  </caption>
                  <thead>
                    <tr>
                      <th>年</th>
                      <th>
                        {insight.totalLabel}（{unit1}）
                      </th>
                      <th>{insight.isPt ? `前回との差（${insight.ptLabel}）` : '前回比'}</th>
                      <th>1位</th>
                      <th>最下位</th>
                    </tr>
                  </thead>
                  <tbody>
                    {!yearRows && (<tr><td colSpan={9}>{yearFull === undefined ? '読み込み中…' : 'データを読み込めませんでした。時間をおいて開き直してください。'}</td></tr>)}
                    {[...(yearRows || [])].reverse().map((r) => (
                      <tr key={r.year}>
                        <td>{r.year}</td>
                        <td>{r.total == null ? '－' : fmt(r.total)}</td>
                        <td>{r.yoy == null ? '－' : `${r.yoy >= 0 ? '+' : '−'}${Math.abs(r.yoy).toFixed(2)}${insight.isPt ? '' : '%'}`}</td>
                        <td>{r.top}</td>
                        <td>{r.bottom}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </Box>
        )}

        <RankDuo ssg1={ssg1} initial={initialSsg1} marks={marks} graphList={graphList} regions={regions} />

        <Box className='st-card' id='related'>
          <Related thisRef0={thisRef0} thisRef1={thisRef1} thisRelated={thisRelated} thisRef2={thisRef2} id={id} />
          <p className='st-source'>出典：「政府統計の総合窓口(e-Stat)」</p>
        </Box>
      </Box>
    </Layout>
  );
}

const Related = ({ thisRef1, thisRelated, thisRef2, thisRef0, id }) => {
  const yasaiRef0 = [
    ['FR', { params: { lnk: 'fruit', nam: '果物' } }],
    ['VE', { params: { lnk: 'vegetable', nam: '野菜' } }],
  ];
  const mergeRef0 = thisRef0.concat(yasaiRef0);

  return (
    <>
      <h2 className='st-h2'>{thisRef2.nm2}に関する項目</h2>
      <Box className='st-chips'>
        {thisRelated.filter(Boolean).map((v, i) => (
          <Link key={'l' + i} href={'/prefecture/category/' + v.params.id} prefetch={false} className={v.params.id == id ? 'on' : ''}>
            {v.params.nm}
          </Link>
        ))}
      </Box>
      <h2 className='st-h2'>{thisRef1.params.nam}に関するカテゴリー</h2>
      <Box className='st-chips'>
        {Object.entries(thisRef1.params.c2s).map((v, i) => (
          <Link key={'m' + i} href={'/prefecture/' + thisRef1.params.lnk + '#grid' + i} prefetch={false}>
            {v[1].nm2}
          </Link>
        ))}
      </Box>
      <h2 className='st-h2'>大カテゴリー</h2>
      <Box className='st-chips'>
        {mergeRef0.map((v, i) => (
          <Link key={'n' + i} href={'/prefecture/' + v[1].params.lnk} prefetch={false}>
            {v[1].params.nam}
          </Link>
        ))}
      </Box>
    </>
  );
};

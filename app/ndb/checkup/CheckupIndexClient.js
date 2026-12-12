'use client';
import { Layout } from '@/components/layout';
import { Box, Chip } from '@mui/material';
import Slider from '@mui/material/Slider';
import React, { useState, Fragment } from 'react';
import classes from '@/components/d3css/mdc.module.css';
import { scaleQuantize } from 'd3-scale';
import Link from 'next/link';
import Breadcrumb from '@/components/Breadcrumb';
import { LeadBox } from '@/components/ui';
import TrendChart from '@/components/data/function/trend_chart';

const color1 = ['#F7FBFF','#DEEBF7','#C6DBEF','#9ECAE1','#6BAED6','#4292C6','#2171B5','#08519C','#08306B'];
const color2 = ['black','black','black','black','black','white','white','white','white'];
const color3 = ['#fee5e8','#fbc5cd','#f79baa','#f17287','#ee7989','#e44f67','#d62345','#ae1a39','#850e2c'];
export const SEX_COLORS = { f: '#e25c7a', m: '#257de0' };

export default function CheckupIndexClient({ checkup_path, summary_mean }) {
  const sum1 = summary_mean;
  const title1 = '特定健診データの平均値';
  const description1 = '特定健診データの平均値の推移を性別・年齢別・都道府県別にまとめました。';
  const eyr = sum1[0].dat.eyr;
  return (
    <Layout bare>
      <Box className='st-page'>
        <Breadcrumb items={[{ name: 'トップ', href: '/' }, { name: '特定健診データ' }]} />
        <h1 className='st-h1'>{title1}</h1>
        <LeadBox
          title='このページについて'
          lines={[
            description1,
            `40〜74歳が受ける特定健診の検査${sum1.length}項目について、${sum1[0].dat.syr}〜${eyr}年度の全国平均を年齢階級別に掲載しています。項目名から、都道府県別の平均値と検査値の区分ごとの割合を確認できます。`,
          ]}
        />
        <Box className='st-card st-searchtop'>
          <Box className='st-card'>
            <h2 className='st-h2'>検査項目を調べる</h2>
            <Box className='st-chips'>
              {sum1.map((v0) => (
                <Link prefetch={false} key={v0.def.i_3} href={'/ndb/checkup/' + v0.def.i_3}>
                  {v0.def.i_0}
                </Link>
              ))}
            </Box>
          </Box>
        </Box>
        <Box className='st-card'>
          <h2 className='st-h2'>特定健診各項目の平均値（合計）{eyr}</h2>
          <p className='st-ck-note'>各項目をクリックすることで詳細データを確認できます。</p>
          <Box className={classes.retable}>
            <table className={classes.table2 + ' st-ck-sum'}>
              <thead><tr><th>項目</th><th>女性</th><th>男性</th><th>単位</th></tr></thead>
              <tbody>
                {sum1.map((v0, i0) => (
                  <Fragment key={'b' + i0}>
                    <tr>
                      <td><Link prefetch={false} href={'/ndb/checkup/' + v0.def.i_3}>{v0.def.i_0}</Link></td>
                      <td>{v0.dat.ref}</td>
                      <td>{v0.dat.rem}</td>
                      <td>{v0.def.unt}</td>
                    </tr>
                  </Fragment>
                ))}
              </tbody>
            </table>
          </Box>
          <p className='st-source'>出典：厚生労働省 NDBオープンデータ（特定健診）</p>
        </Box>
        <Box className='st-ck-grid'>
          {sum1.map((v0, i0) => (<Table1 key={'a' + i0} v0={v0} />))}
        </Box>
      </Box>
    </Layout>
  );
}

const Table1 = ({ v0 }) => {
  const def1 = v0.def.i_0;
  const marks = [];
  v0.dat.yal.forEach((v1) => { marks.push({ value: Number(v1.yrs) }); });
  const [value, setValue] = useState(Number(v0.dat.yal[v0.dat.yal.length - 1].yrs));
  const handleChange = (event, value) => { if (typeof value === 'number') { setValue(value); } };
  const dt1 = v0.dat.yal.find((s) => Number(s.yrs) == value);
  const minmax1 = [v0.dat.mnm, v0.dat.mxm];
  const minmax2 = [v0.dat.mnf, v0.dat.mxf];
  const colorScale1 = scaleQuantize().domain(minmax1).range(color1);
  const colorScale2 = scaleQuantize().domain(minmax1).range(color2);
  const colorScale3 = scaleQuantize().domain(minmax2).range(color3);
  const colorScale4 = scaleQuantize().domain(minmax2).range(color2);
  const trend = v0.dat.yal.map((y) => {
    const t = y.val[y.val.length - 1];
    return { year: y.yrs, f: Number(t.f), m: Number(t.m) };
  });
  return (
    <Box className='st-card st-ck-item' id={v0.def.i_3}>
      <Box className='st-ck-head'>
        <h2 className='st-h2'>{def1}の平均値の推移（年齢別）</h2>
        <Link prefetch={false} href={'/ndb/checkup/' + v0.def.i_3} className='st-linkbtn'>詳細データ</Link>
      </Box>
      <p className='st-ck-note'>合計（40〜74歳）の全国平均　単位：{v0.def.unt}</p>
      <TrendChart
        data={trend}
        series={[{ key: 'f', name: '女性', color: SEX_COLORS.f }, { key: 'm', name: '男性', color: SEX_COLORS.m }]}
        unit={' ' + v0.def.unt}
        height={190}
      />
      <Box className='st-ck-year'>
        <span>表示年度: <b>{value}</b>年</span>
        <Chip label='－' size='small' variant='outlined' onClick={() => { const ind1 = marks.findIndex((ss) => ss.value == value); marks[ind1 - 1] ? setValue(marks[ind1 - 1].value) : null; }} />
        <Chip label='＋' size='small' variant='outlined' onClick={() => { const ind1 = marks.findIndex((ss) => ss.value == value); marks[ind1 + 1] ? setValue(marks[ind1 + 1].value) : null; }} />
        <Slider value={Number(value)} aria-label='表示年度' min={Number(v0.dat.yal[0].yrs)} max={Number(v0.dat.yal[v0.dat.yal.length - 1].yrs)} step={null} valueLabelDisplay='auto' marks={marks} onChange={handleChange} />
      </Box>
      <Box className={classes.retable}>
        <table className={classes.table1}>
          <thead><tr><th>年齢</th><th>女性</th><th>男性</th></tr></thead>
          <tbody>
            {dt1.val.map((v1, i1) => (
              <Fragment key={'h' + i1}>
                {i1 == dt1.val.length - 1 && (<tr><td></td><td></td><td></td></tr>)}
                <tr>
                  <td>{v1.l}</td>
                  <td style={{ color: colorScale4(v1.f), backgroundColor: colorScale3(v1.f) }}>{v1.f}</td>
                  <td style={{ color: colorScale2(v1.m), backgroundColor: colorScale1(v1.m) }}>{v1.m}</td>
                </tr>
              </Fragment>
            ))}
          </tbody>
        </table>
        <Box className='legend legend-horizontal legend-scale' style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span>
            <span className='legend-value'>女性　{minmax2[0]}</span>
            {color3.map((v, i) => (<span key={'s' + i} className='legend-box' style={{ backgroundColor: v }}></span>))}
            <span className='legend-value'>{minmax2[1]} {v0.def.unt}</span>
          </span>
        </Box>
        <Box className='legend legend-horizontal legend-scale' style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span style={{ textAlign: 'right' }}>
            <span className='legend-value'>男性　{minmax1[0]}</span>
            {color1.map((v, i) => (<span key={'s' + i} className='legend-box' style={{ backgroundColor: v }}></span>))}
            <span className='legend-value'>{minmax1[1]} {v0.def.unt}</span>
          </span>
        </Box>
      </Box>
    </Box>
  );
};

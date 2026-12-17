import { Layout } from '@/components/layout';
import React from 'react';
import Pr2_windowed from '@/components/data/function/pr2_windowed';
import PopularClient from '@/components/data/function/popularClient';
import Link from 'next/link';
import Breadcrumb from '@/components/Breadcrumb';
import { Typography, Box, Grid } from '@mui/material';
import pr2_path from '@/components/pr2_path/pr2_path.json';
import { PrefStories } from '@/components/top/Stories';
import top from '@/components/top/prefecture.json';
import yasai_path from '@/components/pr2_path/yasai_path.json';

const region1 = [];
const prefec1 = [];
Object.keys(pr2_path.pref).forEach((v0, i0) => {
  region1.push(pr2_path.pref[v0].region);
  prefec1.push(pr2_path.pref[v0]);
});
const region2 = Array.from(new Set(region1));
const info3 = [];
region2.forEach((v0, i0) => {
  var prefec2 = prefec1.filter((s) => s.region == v0);
  info3.push([v0, prefec2]);
});

export default function PrefecturePage() {
  const title1 = '都道府県データランキング';
  const description1 =
    '日本全国の都道府県データランキングの年次推移を、表・グラフ・地図でまとめました。人口、面積、密度、経済、行政、家計などの指標を調べることができます。';

  var array4 = [...pr2_path.path, ...yasai_path.path];
  var mer_refs = { ...pr2_path.refs };
  Object.keys(yasai_path.refs).forEach((v, i) => {
    mer_refs[v] = yasai_path.refs[v];
  });
  var len1s = [];
  var len2s = [];
  array4.map((s) => {
    len1s.push(s.params.c1);
    len2s.push(s.params.c2);
  });

  var len1_set = Array.from(new Set(len1s));
  var len2_set = Array.from(new Set(len2s));
  var len0 = array4.length;
  var len1 = len1_set.length;
  var len2 = len2_set.length;

  return (
    <Layout bare>
      <Box className='st-page'>
        <Breadcrumb items={[{ name: 'トップ', href: '/' }, { name: '都道府県ランキング' }]} />
        <h1 className='st-h1'>{title1}</h1>
        <div className='st-lead'>
          <p>{description1}</p>
          <p>
            <strong>{len1}</strong>
            の大カテゴリー、<strong>{len2}</strong>の小カテゴリーに分類された
            <strong>{len0}</strong>
            の都道府県データランキングがあります。
          </p>
        </div>
        <Box className='st-card'>
          <Pr2_windowed />
        </Box>
        <Box className='st-card'>
          <h2 className='st-h2'>よく見られている項目</h2>
          <PopularClient path='prefecture' />
        </Box>

        <PrefStories data={top} />

        <Box className='st-card' id='prefs'>
          <h2 className='st-h2'>都道府県一覧</h2>
          <p className='st-note'>各都道府県の人口・面積・教育・財政などの統計データをまとめたページへのリンク一覧です。</p>
          <div className='st-regions'>
            {info3.map((s, index) => (
              <div key={'s-' + index}>
                <h3>{s[0]}</h3>
                <Box className='st-chips'>
                  {s[1].map((t, tIndex) => (
                    <Link key={'t-' + tIndex} href={'/prefecture/info/' + t.td_sq + '/category'} prefetch={false}>
                      <img src={'/img/logo/' + t.td_sq + '.png'} width={14} height={14} alt='' className='st-flag' />
                      {t.td_lt}
                    </Link>
                  ))}
                </Box>
              </div>
            ))}
          </div>
        </Box>

        <h2 className='st-h2 st-sec' id='cats'>都道府県ランキングのカテゴリー一覧</h2>
        <p className='st-note'>各都道府県の人口・面積・教育・財政などの統計データへのリンク一覧です。カッコ内の数字はそのカテゴリーのランキング数です。</p>
        <div className='st-cats'>
          {Object.keys(mer_refs).map((v0, i0) => {
            var params0 = mer_refs[v0].params;
            if (v0 == 'Z') return null;
            return (
              <Box className='st-card' key={'s' + i0}>
                <h3>
                  <Link href={'/prefecture/' + params0.lnk} prefetch={false}>
                    {params0.nam}
                  </Link>
                  <span className='st-count'>{len1s.filter((x) => x == v0).length}</span>
                </h3>
                <ul>
                  {Object.keys(params0.c2s).map((v1, i1) => (
                    <li key={'p' + i1}>
                      <Link href={'/prefecture/' + params0.lnk + '#grid' + i1} prefetch={false}>
                        {params0.c2s[v1].nm2}
                      </Link>
                      <span>（{Array.isArray(params0.c2s[v1].url) ? params0.c2s[v1].url.length : 1}）</span>
                    </li>
                  ))}
                </ul>
              </Box>
            );
          })}
        </div>
        <p className='st-source'>出典：「政府統計の総合窓口(e-Stat)」</p>
      </Box>
    </Layout>
  );
}

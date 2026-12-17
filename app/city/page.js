import { Layout } from '@/components/layout';
import React from 'react';
import Cit_windowed from '@/components/data/function/cit_windowed';
import { Typography, Box, Grid } from '@mui/material';
import { CityStories } from '@/components/top/Stories';
import top from '@/components/top/city.json';
import cit_path from '@/components/cit_path/cit_path.json';
import Link from 'next/link';
import Breadcrumb from '@/components/Breadcrumb';

export default function CityPage() {
  const title1 = '市区町村データランキング';
  const description1 =
    '日本の市区町村データランキングの年次推移を、表・グラフ・地図でまとめました。人口、面積、密度、経済、行政、家計などの指標を調べることができます。';

  return (
    <Layout bare>
      <Box className='st-page'>
        <Breadcrumb items={[{ name: 'トップ', href: '/' }, { name: '市区町村ランキング' }]} />
        <h1 className='st-h1'>{title1}</h1>
        <div className='st-lead'>
          <p>{description1}</p>
        </div>
        <Box className='st-card'>
          <Cit_windowed />
        </Box>
        <CityStories data={top} />
        <h2 className='st-h2 st-sec' id='cats'>市区町村ランキングのカテゴリー一覧</h2>
        <p className='st-note'>各市区町村の人口・面積・教育・財政などの統計データへのリンク一覧です。カッコ内の数字はそのカテゴリーのランキング数です。</p>
        <div className='st-cats'>
          {Object.keys(cit_path.refs).map((v0, i0) => {
            var params0 = cit_path.refs[v0].params;
            if (v0 == 'Z') return null;
            return (
              <Box className='st-card' key={'s' + i0}>
                <h3>
                  <Link href={'/city/' + params0.town} prefetch={false}>
                    {params0.nam}
                  </Link>
                  <span className='st-count'>{params0.url.length}</span>
                </h3>
              </Box>
            );
          })}
        </div>
        <p className='st-source'>出典：「政府統計の総合窓口(e-Stat)」</p>
      </Box>
    </Layout>
  );
}

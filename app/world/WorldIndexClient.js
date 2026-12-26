'use client';
import { Layout } from '@/components/layout';
import { Box, Typography } from '@mui/material';
import React from 'react';
import Windowed from '@/components/data/function/world_windowed';
import WorldRankList from '@/components/data/function/world_rank_list';
import Link from 'next/link';
import PopularClient from '@/components/data/function/popularClient.js';
import { WorldStories } from '@/components/top/Stories';
import Breadcrumb from '@/components/Breadcrumb';

export default function WorldIndexClient({ data, options1, top }) {
  return (
    <Layout bare>
      <Box className='st-page'>
        <Breadcrumb items={[{ name: 'トップ', href: '/' }, { name: '世界ランキング' }]} />
        <h1 className='st-h1'>各統計の世界ランキング【国別順位】</h1>
        <div className='st-lead'>
          <p>各種統計に関する世界ランキング・統計データを1ページにまとめました。各リンク先では国別順位ランキング、経年推移、前年比が一目で分かる表とグラフ、世界地図でまとめています。</p>
          <p>
            【英語版は
            <Link prefetch={false} href={'https://www.statrend.net/world/'}>
              こちら
            </Link>
            】
          </p>
        </div>
        <Box className='st-card'>
          <Windowed />
        </Box>
        <Box className='st-card'>
          <h2 className='st-h2'>よく見られているページ</h2>
          <PopularClient path='world' />
        </Box>
        <WorldStories data={top} />
        <Box className='st-card'>
          <WorldRankList data={data} topics={options1} />
        </Box>
      </Box>
    </Layout>
  );
}

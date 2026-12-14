'use client';
import { Layout } from '@/components/layout';
import { Box, Typography } from '@mui/material';
import Windowed from '@/components/data/function/world_windowed';
import Retable from '@/components/data/function/world_retable_country';
import Link from 'next/link';
import { KpiRow, LeadBox, Tag } from '@/components/ui';
import { countryInsight } from '@/components/data/function/world_insight';
import Breadcrumb from '@/components/Breadcrumb';

export default function CountryClient({
  country,
  columns,
  data,
  cls1,
  options1,
  title,
  description,
}) {
  // sortType functions must be set in client component (can't serialize functions across server/client boundary)
  function NumberSort1(rowA, rowB, id, desc) {
    let a = Number(rowA.values[id]);
    let b = Number(rowB.values[id]);
    if (a > b) return 1;
    if (a < b) return -1;
    return 0;
  }
  function NumberSort2(rowA, rowB, id, desc) {
    let a = Number(rowA.values[id][0]);
    let b = Number(rowB.values[id][0]);
    if (a > b) return 1;
    if (a < b) return -1;
    return 0;
  }
  columns[2].sortType = NumberSort1;
  columns[3].sortType = NumberSort2;

  // 要点（ページ作成時の主な統計100件から作る）
  const insight = countryInsight(data, cls1[country].jpn);

  return (
    <Layout bare>
      <Box className='st-page'>
        <Breadcrumb items={[{ name: 'トップ', href: '/' }, { name: '世界ランキング', href: '/world' }, { name: cls1[country].jpn }]} />
        <Windowed />
        <Typography variant='h1'>{title}</Typography>
        <Box>
          <Tag>世界の統計</Tag>
          <Tag tone='grey'>国別</Tag>
        </Box>
        <LeadBox title={`${cls1[country].jpn}の要点`} lines={insight.lead} id='lead' />
        <KpiRow items={insight.kpi} />
        <Typography variant='body1' sx={{ fontSize: '0.92rem' }}>
          {description}【英語版は
          <Link prefetch={false} href={'https://www.statrend.net/world/country/' + country}>
            こちら
          </Link>
          】
        </Typography>
        <Box className='st-card'>
          <Typography variant='h2'>{cls1[country].jpn}の統計データランキング</Typography>
          <Retable
            columns={columns}
            data0={data}
            cls1={cls1}
            options1={options1}
            country={country}
          />
        </Box>
      </Box>
    </Layout>
  );
}

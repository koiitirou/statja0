'use client';
import { Layout } from '@/components/layout';
import { Box } from '@mui/material';
import Windowed from '@/components/data/function/world_windowed';
import CountryStats, { countryStatRows } from '@/components/data/function/country_stats';
import Link from 'next/link';
import { KpiRow, LeadBox, Tag, NextLinks } from '@/components/ui';
import { countryInsight } from '@/components/data/function/world_insight';
import Breadcrumb from '@/components/Breadcrumb';
import CsvButtons from '@/components/CsvButtons';
import { loadGcs } from '@/components/data/gcs';

export default function CountryClient({ country, data, name, title }) {
  // 要点（ページ作成時の主な統計100件から作る）
  const insight = countryInsight(data, name);

  return (
    <Layout bare>
      <Box className='st-page'>
        <Breadcrumb items={[{ name: 'トップ', href: '/' }, { name: '世界ランキング', href: '/world' }, { name }]} />
        <Box className='st-card st-searchtop'>
          <Windowed />
        </Box>
        <h1 className='st-h1'>
          <img src={`/img/wlogo2/${country}.png`} width={30} height={20} alt='' className='ct-flag' />
          {title}
        </h1>
        <Box>
          <Tag>世界の統計</Tag>
          <Tag tone='grey'>国別</Tag>
        </Box>
        <LeadBox title={`${name}の要点`} lines={insight.lead} id='lead' />
        <KpiRow items={insight.kpi} />
        <CsvButtons items={[{ label: '統計の一覧（全部）', filename: `${name}_統計ランキング.csv`, rows: () => loadGcs(`rn3/${country}_ja.json`).then((j) => countryStatRows(j.data)) }]} />
        <p className='st-note st-pagenote'>
          {name}の<a href='#chart'>推移グラフ</a>と<a href='#ranking'>統計データランキング</a>（値・世界での順位）をまとめました。【英語版は
          <Link prefetch={false} href={'https://www.statrend.net/world/country/' + country}>
            こちら
          </Link>
          】
        </p>
        <CountryStats country={country} name={name} initial={data} />
        <NextLinks
          groups={[
            { title: `${name}の人口`, links: [{ href: `/pyramid/${country}`, label: `${name}の人口ピラミッド` }] },
            { title: '世界ランキング', links: [{ href: '/world', label: '各統計の世界ランキング' }] },
          ]}
        />
      </Box>
    </Layout>
  );
}

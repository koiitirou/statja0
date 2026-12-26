'use client';
import { Layout } from '@/components/layout';
import { Box } from '@mui/material';
import Link from 'next/link';
import Search_country from '@/components/data/function/search_country';
import PopPyramid, { pyramidAgeRows, pyramidYearRows } from '@/components/data/function/pop_pyramid';
import { KpiRow, LeadBox, Tag, NextLinks } from '@/components/ui';
import { GcsWait, useGcs, loadGcs } from '@/components/data/gcs';
import Breadcrumb from '@/components/Breadcrumb';
import CsvButtons from '@/components/CsvButtons';

const KIND = { wo: '世界', jp: '都道府県', sh: '市区町村' };

export default function PyramidClient({ iso2, span, insight, res3, con_name, breadcrumbItems, country }) {
  // 各年の人口（推移）はブラウザで GCS から読む
  const res2 = useGcs(`yr5out/${iso2}.json`);
  const cl = res3 && res3.params.cl;
  const load = () => loadGcs(`yr5out/${iso2}.json`);

  return (
    <Layout bare>
      <Box className='st-page'>
        <Breadcrumb items={breadcrumbItems} />
        <Box className='st-card st-searchtop'>
          <Search_country res3={res3} />
        </Box>
        <h1 className='st-h1'>
          {con_name}の人口ピラミッド【{span[0]}〜{span[1]}年】
        </h1>
        <Box>
          <Tag>人口ピラミッド</Tag>
          {KIND[cl] && <Tag tone='grey'>{KIND[cl]}</Tag>}
          <Tag tone='grey'>
            {span[0]}〜{span[1]}年
          </Tag>
        </Box>
        <LeadBox title={`${insight.year}年の要点`} lines={insight.lead} id='lead' />
        <KpiRow items={insight.kpi} />
        <CsvButtons
          items={[
            { label: '年齢別の人口（全部の年）', filename: `${con_name}_人口ピラミッド_${span[0]}-${span[1]}.csv`, rows: () => load().then(pyramidAgeRows) },
            { label: '総人口・区分人口', filename: `${con_name}_総人口と区分人口_${span[0]}-${span[1]}.csv`, rows: () => load().then(pyramidYearRows) },
          ]}
        />
        <p className='st-note st-pagenote'>
          {con_name}の<a href='#pyramid'>人口ピラミッド（5歳階級）</a>、<a href='#total'>総人口の推移</a>、<a href='#group'>区分人口の推移</a>（年少人口・生産年齢人口・高齢者人口）をまとめました。
          {iso2.length == 2 && (
            <>
              【英語版は
              <Link prefetch={false} href={'https://statrend.net/pyramid/' + iso2}>
                こちら
              </Link>
              】
            </>
          )}
        </p>
        {res2 && res2.length ? <PopPyramid e0={res2} name={con_name} /> : <GcsWait data={res2 && null} height={900} />}
        <NextLinks
          groups={[
            country && { title: `${con_name}の統計`, links: [{ href: `/country/${iso2}`, label: `${con_name}の統計ランキング` }] },
            cl === 'wo' && {
              title: '世界ランキング',
              links: [
                { href: '/world/SP_POP_TOTL', label: '総人口の世界ランキング' },
                { href: '/world', label: '各統計の世界ランキング' },
              ],
            },
          ]}
        />
      </Box>
    </Layout>
  );
}

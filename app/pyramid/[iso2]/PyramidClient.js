'use client';
import { Layout } from '@/components/layout';
import { Box, Typography } from '@mui/material';
import Search_country from '@/components/data/function/search_country';
import Pyramid2 from '@/components/data/function/Pyramid2';
import { KpiRow, LeadBox, Tag } from '@/components/ui';
import { pyramidInsight } from '@/components/data/function/world_insight';
import Breadcrumb from '@/components/Breadcrumb';

export default function PyramidClient({ iso2, res2, res3, con_name, breadcrumbItems }) {
  if (!res2 || res2.length === 0) {
    return (
      <Layout>
        <Box sx={{ p: 1, maxWidth: '1300px', width: 'auto', margin: 'auto' }}>
          <Typography>データが見つかりませんでした。</Typography>
        </Box>
      </Layout>
    );
  }

  // 要点（ページ作成時に読んだ全年のデータから作る）
  const insight = pyramidInsight(res2, con_name);

  return (
    <Layout bare>
      <Box className='st-page'>
        {breadcrumbItems && <Breadcrumb items={breadcrumbItems} />}
        <Search_country res3={res3} />
        <Typography variant='h1'>{con_name}の人口ピラミッド</Typography>
        <Box>
          <Tag>人口ピラミッド</Tag>
          <Tag tone='grey'>
            {res2[0].yrs}〜{res2[res2.length - 1].yrs}年
          </Tag>
        </Box>
        <LeadBox title={`${insight.year}年の要点`} lines={insight.lead} id='lead' />
        <KpiRow items={insight.kpi} />
        <Box className='st-card'>
          <Pyramid2 res2={res2} res3={res3} con_name={con_name} iso2={iso2} />
        </Box>
      </Box>
    </Layout>
  );
}

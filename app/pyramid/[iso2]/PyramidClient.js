'use client';
import { Layout } from '@/components/layout';
import { Box, Typography } from '@mui/material';
import Search_country from '@/components/data/function/search_country';
import Pyramid2 from '@/components/data/function/Pyramid2';
import { KpiRow, LeadBox, Tag } from '@/components/ui';
import { GcsWait, useGcs } from '@/components/data/gcs';
import Breadcrumb from '@/components/Breadcrumb';

export default function PyramidClient({ iso2, span, insight, res3, con_name, breadcrumbItems }) {
  const res2 = useGcs(span ? `yr5out/${iso2}.json` : null);
  if (!span) {
    return (
      <Layout>
        <Box sx={{ p: 1, maxWidth: '1300px', width: 'auto', margin: 'auto' }}>
          <Typography>データが見つかりませんでした。</Typography>
        </Box>
      </Layout>
    );
  }

  return (
    <Layout bare>
      <Box className='st-page'>
        {breadcrumbItems && <Breadcrumb items={breadcrumbItems} />}
        <Search_country res3={res3} />
        <Typography variant='h1'>{con_name}の人口ピラミッド</Typography>
        <Box>
          <Tag>人口ピラミッド</Tag>
          <Tag tone='grey'>
            {span[0]}〜{span[1]}年
          </Tag>
        </Box>
        <LeadBox title={`${insight.year}年の要点`} lines={insight.lead} id='lead' />
        <KpiRow items={insight.kpi} />
        <Box className='st-card'>
          {res2 && res2.length ? <Pyramid2 res2={res2} res3={res3} con_name={con_name} iso2={iso2} /> : <GcsWait data={res2 && null} height={2500} />}
        </Box>
      </Box>
    </Layout>
  );
}

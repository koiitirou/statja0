'use client';
import { Layout } from '@/components/layout';
import { Box, Typography } from '@mui/material';
import dynamic from 'next/dynamic';
import Breadcrumb from '@/components/Breadcrumb';
import { KpiRow, LeadBox, Tag } from '@/components/ui';
import { ndbDrugInsight } from '@/components/data/function/ndb_insight';

const Windowed = dynamic(
  () => import('@/components/data/function/prescription_windowed'),
  { ssr: false }
);
const Pyramid2 = dynamic(
  () => import('@/components/data/function/Prescription_pyramid'),
  { ssr: false }
);

export default function PrescriptionClient({ id2, res2, con_name, breadcrumbItems }) {
  // 見出しと要点はページ作成時に出す（表とグラフはブラウザで描く）
  const insight = ndbDrugInsight(res2);
  const def = res2.def || {};
  return (
    <Layout bare>
      <Box className='st-page'>
        {breadcrumbItems && <Breadcrumb items={breadcrumbItems} />}
        <Windowed />
        <Typography variant='h1'>{con_name}の処方数・売上・薬価の推移</Typography>
        <Box>
          <Tag>処方薬</Tag>
          {def.kbd && <Tag tone='grey'>{def.kbd}</Tag>}
          {def.cls && <Tag tone='grey'>{def.cls}</Tag>}
          {def.enm && <Tag tone='grey'>{def.enm}</Tag>}
        </Box>
        <LeadBox title={`${insight.year}年度の要点`} lines={insight.lead} id='lead' />
        <KpiRow items={insight.kpi} />
        <LeadBox title='推移の要点' lines={insight.trend} id='lead-trend' />
        <Box className='st-card'>
          <Pyramid2 res2={res2} con_name={con_name} />
        </Box>
      </Box>
    </Layout>
  );
}

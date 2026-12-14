'use client';
import { Layout } from '@/components/layout';
import { Box, Typography } from '@mui/material';
import dynamic from 'next/dynamic';
import Breadcrumb from '@/components/Breadcrumb';
import { KpiRow, LeadBox, Tag } from '@/components/ui';
import { medicalInsight } from '@/components/data/function/medical_insight';

const Windowed = dynamic(
  () => import('@/components/data/function/medical_windowed'),
  { ssr: false }
);
const MedicalView = dynamic(
  () => import('@/components/data/function/medical_view'),
  { ssr: false }
);

export default function MedicalClient({ mid, res2, con_name, breadcrumbItems }) {
  // 見出しと要点はページ作成時に出す（表とグラフはブラウザで描く）
  const insight = medicalInsight(res2);
  const def = res2.def || {};
  return (
    <Layout bare>
      <Box className='st-page'>
        {breadcrumbItems && <Breadcrumb items={breadcrumbItems} />}
        <Windowed />
        <Typography variant='h1'>{con_name}の算定回数の推移</Typography>
        <Box>
          <Tag>医科診療行為</Tag>
          {def.sec && <Tag tone='grey'>{def.sec}</Tag>}
          {def.bcd && (
            <Tag tone='grey'>
              {def.bcd} {def.bnm}
            </Tag>
          )}
        </Box>
        <LeadBox title={`${insight.year}年度の要点`} lines={insight.lead} id='lead' />
        <KpiRow items={insight.kpi} />
        <Box className='st-card'>
          <MedicalView mid={mid} res2={res2} con_name={con_name} />
        </Box>
      </Box>
    </Layout>
  );
}

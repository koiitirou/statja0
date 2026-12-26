'use client';
import { Layout } from '@/components/layout';
import { Box, Typography } from '@mui/material';
import dynamic from 'next/dynamic';
import Breadcrumb from '@/components/Breadcrumb';
import { KpiRow, LeadBox, Tag } from '@/components/ui';
import CsvButtons from '@/components/CsvButtons';
import { loadGcs } from '@/components/data/gcs';
import { medicalInsight } from '@/components/data/function/medical_insight';
import { medicalAgeRows, medicalPrefRows, medicalYearRows } from '@/components/data/function/medical_csv';

const Windowed = dynamic(
  () => import('@/components/data/function/medical_windowed'),
  { ssr: false }
);
const MedicalView = dynamic(
  () => import('@/components/data/function/medical_view'),
  { ssr: false }
);

export default function MedicalClient({ mid, res2, trend, con_name, breadcrumbItems }) {
  // 見出しと要点はページ作成時に出す（表とグラフはブラウザで描く）
  const insight = medicalInsight(res2);
  const def = res2.def || {};
  // 全年度のデータは、ボタンを押したときにブラウザで読む
  const full = () => loadGcs(`medical_ts/${mid}.json`);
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
        <CsvButtons
          items={[
            { label: '年度の推移', filename: `${con_name}_年度推移.csv`, rows: () => full().then(medicalYearRows) },
            { label: '年齢・男女別', filename: `${con_name}_年齢男女別.csv`, rows: () => full().then(medicalAgeRows) },
            { label: '都道府県別', filename: `${con_name}_都道府県別.csv`, rows: () => full().then(medicalPrefRows) },
          ]}
        />
        <LeadBox title='推移の要点' lines={trend} id='lead-trend' />
        <Box className='st-card'>
          <MedicalView mid={mid} res2={res2} con_name={con_name} />
        </Box>
      </Box>
    </Layout>
  );
}

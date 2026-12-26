'use client';
import { Layout } from '@/components/layout';
import { Box, Typography } from '@mui/material';
import dynamic from 'next/dynamic';
import Breadcrumb from '@/components/Breadcrumb';
import { KpiRow, LeadBox, NextLinks, Tag } from '@/components/ui';
const Windowed = dynamic(
  () => import('@/components/data/function/medical_windowed'),
  { ssr: false }
);
const MedicalTreemap = dynamic(
  () => import('@/components/data/function/medical_treemap'),
  { ssr: false, loading: () => <div className='sp-wait' style={{ minHeight: 640 }}>読み込み中…</div> }
);

export default function MedicalIndexClient({ insight }) {
  const has = insight && insight.year && insight.groups.length > 0;
  return (
    <Layout bare>
      <Box className='st-page'>
        <Breadcrumb items={[{ name: 'トップ', href: '/' }, { name: '医科診療行為' }]} />
        <Typography variant='h1'>医科診療行為ランキング【算定回数・点数・売上の推移】</Typography>
        <Box>
          <Tag>医科診療行為</Tag>
          <Tag tone='grey'>区分・分類・診療行為</Tag>
          {has && <Tag tone='grey'>{insight.year}年度</Tag>}
        </Box>
        {has && <LeadBox title={`${insight.year}年度の要点`} lines={insight.lead} id='lead' />}
        {has && <KpiRow items={insight.kpi} />}
        <Typography variant='body2' sx={{ mt: 1.5 }}>
          初診料・検査・手術などの診療行為ごとに、算定回数・点数・売上の推移と、男女・年齢・都道府県別の内訳を調べられます。売上は算定回数×点数×10円（1点＝10円）で計算した試算です。出典は厚生労働省 NDBオープンデータです。
        </Typography>
        <Box className='st-card' id='treemap'>
          <MedicalTreemap />
        </Box>
        {has && <NextLinks title={`区分のランキング（${insight.year}年度）`} groups={insight.groups} />}
        <Windowed />
      </Box>
    </Layout>
  );
}

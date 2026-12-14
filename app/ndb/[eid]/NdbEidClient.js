'use client';
import { Layout } from '@/components/layout';
import { Box, Typography } from '@mui/material';
import dynamic from 'next/dynamic';
import Breadcrumb from '@/components/Breadcrumb';
import { KpiRow, LeadBox, Tag } from '@/components/ui';
import { ndbCategoryInsight } from '@/components/data/function/ndb_insight';

const Windowed = dynamic(
  () => import('@/components/data/function/prescription_windowed'),
  { ssr: false }
);
const Retable = dynamic(
  () => import('@/components/data/function/shohou_retable'),
  { ssr: false }
);
const Retable2 = dynamic(
  () => import('@/components/data/function/shohou_retable_generic'),
  { ssr: false }
);

export default function NdbEidClient({ eid, ssg1, ssg2, kbn1, graphList, graphList2, breadcrumbItems }) {
  const did1 = eid;
  const kbnName = kbn1[ssg1.def.kbn];
  // 見出しと要点はページ作成時に出す（表とグラフはブラウザで描く）
  const title1 = `${ssg1.def.enm}の処方薬ランキング${ssg1.def.tmn}〜${ssg1.def.tmx}【売上・処方数・薬価】 【${kbnName}】`;
  const insight = ndbCategoryInsight(ssg1, ssg2, kbnName);
  return (
    <Layout bare>
      <Box className='st-page'>
        {breadcrumbItems && <Breadcrumb items={breadcrumbItems} />}
        <Windowed />
        <Typography variant='h1'>{title1}</Typography>
        <Box>
          <Tag>処方薬</Tag>
          <Tag tone='grey'>{kbnName}</Tag>
          <Tag tone='grey'>
            {ssg1.def.tmn}〜{ssg1.def.tmx}年度
          </Tag>
        </Box>
        <LeadBox title={`${insight.year}年度の要点`} lines={insight.lead} id='lead' />
        <KpiRow items={insight.kpi} />
        <Typography variant='body2' sx={{ mt: 1.5 }}>
          <a href='#ind'>商品名</a>別、<a href='#gen'>一般名</a>（成分）別の順位表と推移グラフがあります。売上は処方数×薬価で計算しています。出典は厚生労働省 NDBオープンデータです。
        </Typography>
        <Box className='st-card'>
          <Retable did1={did1} ssg1={ssg1} ssg2={ssg2} kbn1={kbn1} graphList={graphList} noHead />
        </Box>
        <Box className='st-card'>
          <Retable2 did1={did1} ssg1={ssg2} kbn1={kbn1} graphList={graphList2} />
        </Box>
      </Box>
    </Layout>
  );
}

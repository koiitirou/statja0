'use client';
import { Layout } from '@/components/layout';
import { Box, Typography } from '@mui/material';
import dynamic from 'next/dynamic';
import Breadcrumb from '@/components/Breadcrumb';
import { KpiRow, LeadBox, NextLinks, Tag } from '@/components/ui';
import { yen } from '@/components/data/function/ndb_insight';
import NdbTopDrugs from '@/components/data/function/ndb_top_drugs';
const Windowed = dynamic(
  () => import('@/components/data/function/prescription_windowed'),
  { ssr: false }
);

export default function NdbClient({ insight }) {
  const has = insight && insight.year && insight.groups.length > 0;
  return (
    <Layout bare>
      <Box className='st-page'>
        <Breadcrumb items={[{ name: 'トップ', href: '/' }, { name: '処方薬ランキング' }]} />
        <Typography variant='h1'>処方薬ランキング【売上・処方数・薬価の推移】</Typography>
        <Box>
          <Tag>処方薬</Tag>
          <Tag tone='grey'>内服・外用・注射</Tag>
          {has && <Tag tone='grey'>{insight.year}年度</Tag>}
        </Box>
        {has && <LeadBox title={`${insight.year}年度の要点`} lines={insight.lead} id='lead' />}
        {has && <KpiRow items={insight.kpi} />}
        <Typography variant='body2' sx={{ mt: 1.5 }}>
          商品名・一般名（成分）ごとの処方数・売上・薬価と、男女・年齢・都道府県別の内訳を調べられます。売上は処方数×薬価で計算しています。出典は厚生労働省 NDBオープンデータです。
        </Typography>
        {has && <NdbTopDrugs drugs={insight.drugs} />}
        {has && (
          <NextLinks
            title={`売上の多い薬効分類（${insight.year}年度）`}
            groups={insight.groups.map((g) => ({
              title: g.name,
              note: `${g.rows.length}分類・合計${yen(g.total)}`,
              links: g.rows.slice(0, 10).map((r, i) => ({ href: `/ndb/${r.eid}`, label: `${i + 1}. ${r.enm}`, meta: yen(r.total) })),
            }))}
          />
        )}
        <Windowed />
      </Box>
    </Layout>
  );
}

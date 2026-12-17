'use client';
import { Layout } from '@/components/layout';
import { Box, Typography } from '@mui/material';
import dynamic from 'next/dynamic';
import Breadcrumb from '@/components/Breadcrumb';
import { KpiRow, LeadBox, Tag } from '@/components/ui';
import { ndbCategoryInsight } from '@/components/data/function/ndb_insight';
import CsvButtons from '@/components/CsvButtons';
import { rankingRows } from '@/components/data/function/ndb_csv';
import DrugRank from '@/components/data/function/drug_rank';
import ClassSupply, { useClassSupply } from '@/components/supply/ClassSupply';
import Guard from '@/components/supply/Guard';
import { server } from '@/components/config';

const Windowed = dynamic(
  () => import('@/components/data/function/prescription_windowed'),
  { ssr: false }
);
export default function NdbEidClient({ eid, ssg1, ssg2, kbn1, graphList, graphList2, breadcrumbItems }) {
  const gids = ssg2.tab.data.map((r) => r.dnm[1]);
  const supply = useClassSupply(gids);
  const kbnName = kbn1[ssg1.def.kbn];
  // 見出しと要点はページ作成時に出す（表とグラフはブラウザで描く）
  const title1 = `${ssg1.def.enm}の処方薬ランキング${ssg1.def.tmn}〜${ssg1.def.tmx}【売上・処方数・薬価】 【${kbnName}】`;
  const insight = ndbCategoryInsight(ssg1, ssg2, kbnName);
  // 全年度の表は大きいので、ボタンを押したときに読む
  const loadRows = (kind) => async () => {
    const res = await fetch(`${server}/shohou/${eid}_${kind}_int.json`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return rankingRows(await res.json(), ssg1.def, kind);
  };
  const csvName = `${ssg1.def.enm}_${kbnName}_${ssg1.def.tmn}-${ssg1.def.tmx}`;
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
        <CsvButtons
          items={[
            { label: '商品名別（全年度）', filename: `${csvName}_商品名別.csv`, rows: loadRows('ind') },
            { label: '一般名別（全年度）', filename: `${csvName}_一般名別.csv`, rows: loadRows('gen') },
          ]}
        />
        <Typography variant='body2' sx={{ mt: 1.5 }}>
          <a href='#ind'>商品名</a>別、<a href='#gen'>一般名</a>（成分）別の順位表と推移グラフ、<a href='#supply'>いまの出荷状況</a>があります。売上は処方数×薬価で計算しています。出典は厚生労働省 NDBオープンデータです。
        </Typography>
        <Guard>
          <ClassSupply data={supply} name={`${ssg1.def.enm}（${kbnName}）`} total={gids.length} />
        </Guard>
        <DrugRank eid={eid} initial={ssg1} kind='ind' kbnName={kbnName} graphList={graphList} supply={supply} />
        <DrugRank eid={eid} initial={ssg2} kind='gen' kbnName={kbnName} graphList={graphList2} supply={supply} />
      </Box>
    </Layout>
  );
}

'use client';
import { Layout } from '@/components/layout';
import { Box } from '@mui/material';
import Windowed from '@/components/data/function/world_windowed';
import WorldRank, { worldRankRows } from '@/components/data/function/world_rank';
import Link from 'next/link';
import Breadcrumb from '@/components/Breadcrumb';
import { KpiRow, Tag, LeadBox } from '@/components/ui';
import CsvButtons from '@/components/CsvButtons';
import { loadGcs } from '@/components/data/gcs';

export default function WorldCategoryClient({ did1, ssg1, cls1, title1 }) {
  const fmt = (v) => Number(v).toLocaleString();
  const unit1 = ssg1.def.utm;
  const lead = [
    `${ssg1.def.tmn}〜${ssg1.def.tmx}年の${ssg1.def.idj}について、各国の世界ランキングを表形式にして、国別順位をまとめました。`,
    `${ssg1.def.tmx}年の1位は**${ssg1.def.rre[0]}**で**${fmt(ssg1.def.ral[0])}${unit1}**、2位は**${ssg1.def.rre[1]}**で**${fmt(ssg1.def.ral[1])}${unit1}**、3位は**${ssg1.def.rre[2]}**で**${fmt(ssg1.def.ral[2])}${unit1}**でした。`,
    ssg1.def.dsj,
  ].filter(Boolean);
  const kpiItems = [0, 1, 2].map((i) => ({ label: `${i + 1}位（${ssg1.def.tmx}年）`, value: ssg1.def.rre[i], note: `${fmt(ssg1.def.ral[i])}${unit1}` }));

  return (
    <Layout bare>
      <Box className='st-page'>
        <Breadcrumb items={[{ name: 'トップ', href: '/' }, { name: '世界ランキング', href: '/world' }, { name: title1 }]} />
        <Box className='st-card st-searchtop'>
          <Windowed />
        </Box>
        <h1 className='st-h1'>{title1}</h1>
        <Box>
          <Tag>世界</Tag>
          {ssg1.def.tpj && <Tag tone='grey'>{ssg1.def.tpj}</Tag>}
          {unit1 && <Tag tone='grey'>単位：{unit1}</Tag>}
          <Tag tone='grey'>
            {ssg1.def.tmn}〜{ssg1.def.tmx}年
          </Tag>
        </Box>
        <LeadBox id='point' title={`${ssg1.def.tmx}年の要点`} lines={lead} />
        <KpiRow items={kpiItems} />
        <CsvButtons
          items={[
            { label: '順位表（全年）', filename: `${ssg1.def.idj}_世界ランキング_${ssg1.def.tmn}-${ssg1.def.tmx}.csv`, rows: () => loadGcs(`wo2/${did1}_int.json`).then((j) => worldRankRows(j, cls1)) },
          ]}
        />
        <p className='st-note st-pagenote'>
          <a href='#map'>世界地図</a>、<a href='#chart'>国別の推移グラフ</a>、<a href='#ranking'>順位表</a>があります。出典は世界銀行のデータです。【英語版は
          <Link prefetch={false} href={'https://www.statrend.net/world/category/' + did1}>
            こちら
          </Link>
          】
        </p>
        <WorldRank did1={did1} ssg1={ssg1} cls1={cls1} />
      </Box>
    </Layout>
  );
}

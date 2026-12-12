'use client';
import { Layout } from '@/components/layout';
import { Box, Typography } from '@mui/material';
import Windowed from '@/components/data/function/world_windowed';
import Retable from '@/components/data/function/world_retable';
import Link from 'next/link';
import theme from '@/theme';
import Breadcrumb from '@/components/Breadcrumb';
import { KpiRow, Tag, LeadBox } from '@/components/ui';

export default function WorldCategoryClient({
  did1,
  ssg1,
  marks,
  columns,
  graphList,
  time_list2,
  cls1,
  title1,
  description1,
}) {
  // sortType functions must be set in client component (can't serialize functions across server/client boundary)
  function numberSort(rowA, rowB, id, desc) {
    let a = Number(rowA.values[id][0]);
    let b = Number(rowB.values[id][0]);
    if (a > b) return 1;
    if (a < b) return -1;
    return 0;
  }
  function stringSort(rowA, rowB, id, desc) {
    let a = String(rowA.values[id][0]);
    let b = String(rowB.values[id][0]);
    if (a > b) return 1;
    if (a < b) return -1;
    return 0;
  }
  columns[1].sortType = stringSort;
  columns[2].sortType = numberSort;
  columns[3].sortType = numberSort;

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
          {unit1 && <Tag tone='grey'>単位：{unit1}</Tag>}
          <Tag tone='grey'>
            {ssg1.def.tmn}〜{ssg1.def.tmx}年
          </Tag>
        </Box>
        <LeadBox id='point' title={`${ssg1.def.tmx}年の要点`} lines={lead} />
        <KpiRow items={kpiItems} />
        <p className='st-note st-pagenote'>
          【英語版は
          <Link prefetch={false} href={'https://www.statrend.net/world/category/' + did1}>
            こちら
          </Link>
          】
        </p>
        <Retable did1={did1} ssg1={ssg1} marks={marks} columns={columns} graphList={graphList} time_list2={time_list2} cls1={cls1} />
      </Box>
    </Layout>
  );
}

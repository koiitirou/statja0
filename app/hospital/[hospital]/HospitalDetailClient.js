'use client';
import { Box, Typography } from '@mui/material';
import React, { useState, useEffect } from 'react';
import { Layout } from '@/components/layout';
import Search_dpc from '@/components/data/function/search_dpc';
import HospitalCategory from '@/components/data/function/hospital_category';
import HospitalKihon from '@/components/data/function/hospital_kihon';
import { server } from '@/components/config';
import { json } from 'd3-fetch';
import Breadcrumb from '@/components/Breadcrumb';
import { KpiRow, LeadBox, NextLinks, Tag, fmtNum } from '@/components/ui';
import { hospitalInsight } from '@/components/data/function/hospital_insight';
import { tokens } from '@/theme';
import hospitalList from '@/public/comp/data/link/hospital_ssg_list.json';
import popularHospital from '@/components/ga_popular/hospital.json';

export default function HospitalDetailClient({ ssg2, hospital1 }) {
  const [ydata, setYdata] = useState(null);
  const [isLoaded, setIsLoaded] = useState(false);
  useEffect(() => {
    json(`${server}/hospital3/${hospital1}_int.json`).then((collection) => {
      setYdata(collection);
      setIsLoaded(true);
    });
  }, [hospital1]);

  const title1 = `${ssg2.def.hospital}の手術件数・入院数・治療実績ランキング${ssg2.def.time_list2[0]}〜${ssg2.def.time_list2[ssg2.def.time_list2.length - 1]}`;
  const timeYear = ssg2.def.time_list2[ssg2.def.time_list2.length - 1];
  const desc1 = `${timeYear}年の${ssg2.def.hospital}の入院数(月平均)・手術件数・治療実績・在院日数・その他基本情報をDPCオープンデータをもとにまとめています。ランキング順位は全国、都道府県別に集計しています。`;

  const insight = hospitalInsight(ssg2);

  // 要点の数字（最新年度）。基本情報・治療実績のどちらかが無い病院では、ある分だけ出す。
  const basicYear = ssg2.def.time_basic ? ssg2.def.time_basic[ssg2.def.time_basic.length - 1] : null;
  const basic = basicYear && ssg2.basic ? ssg2.basic[basicYear] : null;
  const catYear = ssg2.def.time_category ? ssg2.def.time_category[ssg2.def.time_category.length - 1] : null;
  const cat = catYear && ssg2.category ? ssg2.category[catYear] : null;
  const cats = cat ? cat.categories : [];
  const nTop1 = cats.filter((c) => Number(c.ark) === 1).length;
  const nTop10 = cats.filter((c) => Number(c.ark) <= 10).length;
  const kpiItems = [
    basic && basic.ambulance && { label: '入院患者数（1ヶ月あたり）', value: fmtNum(basic.ambulance.apn), unit: '件', note: `${basicYear}年度` },
    basic && basic.bed && { label: 'DPC病床', value: fmtNum(basic.bed.dpb), unit: '床', note: basic.bed.dpk },
    cat && { label: '全国1位の病気', value: nTop1, unit: '件', note: `全国10位以内は${nTop10}件（${catYear}年度）` },
    basic && basic.referrel && {
      label: '他院よりの紹介入院の割合',
      value: String(basic.referrel.rfr).trim(),
      unit: '%',
      note: `1ヶ月あたり ${String(basic.referrel.rfn).trim()}件`,
    },
  ];

  // 次に見る
  const topDiseases = [...cats]
    .filter((c) => Number(c.ark) <= 10)
    .sort((a, b) => Number(a.ark) - Number(b.ark) || Number(b.kll) - Number(a.kll))
    .slice(0, 6)
    .map((c) => ({ href: `/dpc/${c.did}`, label: c.dis, meta: `全国${c.ark}位` }));
  const samePref = hospitalList
    .filter((s) => s.params.td_sq == ssg2.def.td_sq && s.params.hospital != hospital1)
    .sort((a, b) => Number(b.params.apn) - Number(a.params.apn))
    .slice(0, 6)
    .map((s) => ({ href: `/hospital/${s.params.hospital}`, label: s.params.hsn, meta: `月${fmtNum(s.params.apn)}件` }));
  const popular = popularHospital
    .filter((v) => !v.p.includes(`/hospital/${hospital1}`))
    .slice(0, 6)
    .map((v) => ({ href: v.p, label: v.t }));

  return (
    <Layout bare>
      <Box className='st-page'>
        <Breadcrumb items={[{ name: 'トップ', href: '/' }, { name: '病院ランキング', href: '/hospital' }, { name: ssg2.def.hospital }]} />
        <Search_dpc />
        <Typography variant='h1'>{title1}</Typography>
        <Box>
          {ssg2.def.td_name && <Tag>{ssg2.def.td_name}</Tag>}
          {cat && cat.nics && cat.nics.map((n) => <Tag key={n} tone='grey'>{n}</Tag>)}
        </Box>
        <Typography variant='body1' sx={{ color: tokens.body, fontSize: '0.92rem' }}>
          {desc1}
        </Typography>

        <LeadBox title={`${insight.year}年度の要点`} lines={insight.lead} id='lead' />

        <KpiRow items={kpiItems} />

        {ssg2.def.time_category && (
          <Box className='st-card' id='category'>
            <HospitalCategory hospital1={hospital1} ssg2={ssg2} isLoaded={isLoaded} ydata={ydata} />
          </Box>
        )}
        <LeadBox title='入院・救急・退院の要点' lines={insight.basic} id='lead-basic' />
        {ssg2.def.time_basic && (
          <Box className='st-card' id='basic'>
            <HospitalKihon hospital1={hospital1} ssg2={ssg2} isLoaded={isLoaded} ydata={ydata} />
          </Box>
        )}

        <NextLinks
          groups={[
            { title: 'この病院が全国上位の病気', note: '病気別の病院ランキングへ', links: topDiseases, more: { href: '/dpc', label: 'DPC病名一覧へ' } },
            {
              title: `${ssg2.def.td_name || ssg2.def.short_name || '同じ都道府県'}の病院`,
              note: '入院患者数（1ヶ月あたり）の多い順',
              links: samePref,
              more: { href: '/hospital', label: '病院一覧へ' },
            },
            { title: 'よく見られている病院', note: 'アクセスの多い病院', links: popular, more: { href: '/bed', label: '病床数ランキングへ' } },
          ]}
        />
      </Box>
    </Layout>
  );
}

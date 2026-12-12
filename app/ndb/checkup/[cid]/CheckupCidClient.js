'use client';
import { Layout } from '@/components/layout';
import { Box } from '@mui/material';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import Breadcrumb from '@/components/Breadcrumb';
import { LeadBox, KpiRow } from '@/components/ui';
import TrendChart from '@/components/data/function/trend_chart';
import checkup_path from '@/components/mdc/exp/checkup_path.json';
import ref1 from '@/components/prefecture_list2.json';

const Checkup = dynamic(() => import('@/components/data/function/checkup_table'), { ssr: false });
const Kubun = dynamic(() => import('@/components/data/function/checkup_table').then((m) => m.Kubun), { ssr: false });

const SEX_COLORS = { f: '#e25c7a', m: '#257de0' };
const signed = (d, digits) => (d > 0 ? '+' : d < 0 ? '−' : '±') + Math.abs(d).toFixed(digits);

export default function CheckupCidClient({ cid, ssg1, ssg2, breadcrumbItems }) {
  const name = ssg1.def.i_0;
  const unit = ssg1.def.unt;
  const years = ssg1.dat;
  const last = years[years.length - 1];
  const prev = years.length > 1 ? years[years.length - 2] : null;
  const nat = last.yal.find((r) => r.p == 's00');
  const natPrev = prev ? prev.yal.find((r) => r.p == 's00') : null;
  const digits = (String(nat.f8).split('.')[1] || '').length;
  const prefs = last.yal.filter((r) => r.p != 's00' && !isNaN(Number(r.f8)) && !isNaN(Number(r.m8)));
  const top = (k, dir) => prefs.reduce((a, b) => ((Number(b[k]) - Number(a[k])) * dir > 0 ? b : a));
  const fHi = top('f8', 1), fLo = top('f8', -1), mHi = top('m8', 1), mLo = top('m8', -1);
  const pn = (r) => ref1[r.p].tln;
  const trend = years.map((y) => {
    const r = y.yal.find((x) => x.p == 's00');
    return { year: String(y.yrs), f: Number(r.f8), m: Number(r.m8) };
  });
  const lines = [
    `${last.yrs}年度の特定健診（40〜74歳）で、${name}の全国平均は女性 ${nat.f8}${unit}、男性 ${nat.m8}${unit}でした。`,
    natPrev
      ? `前年度と比べると、女性は ${signed(Number(nat.f8) - Number(natPrev.f8), digits)}、男性は ${signed(Number(nat.m8) - Number(natPrev.m8), digits)} です。`
      : null,
    `都道府県別では、女性は${pn(fHi)}（${fHi.f8}）が最も高く${pn(fLo)}（${fLo.f8}）が最も低い。男性は${pn(mHi)}（${mHi.m8}）が最も高く${pn(mLo)}（${mLo.m8}）が最も低い。`,
  ].filter(Boolean);
  return (
    <Layout bare>
      <Box className='st-page'>
        {breadcrumbItems && <Breadcrumb items={breadcrumbItems} />}
        <Box className='st-card st-searchtop'>
          <Box className='st-card'>
            <h2 className='st-h2'>検査項目を調べる</h2>
            <Box className='st-chips'>
              {checkup_path.map((v) => (
                <Link prefetch={false} key={v.params.cid} href={'/ndb/checkup/' + v.params.cid} className={v.params.cid == cid ? 'on' : undefined}>
                  {v.params.jpn}
                </Link>
              ))}
            </Box>
          </Box>
        </Box>
        <h1 className='st-h1'>{name}の平均値・区分割合の推移【特定健診データ】</h1>
        <LeadBox title={`${name}の要点`} lines={lines} />
        <KpiRow
          items={[
            { label: `女性の全国平均（${last.yrs}年度）`, value: nat.f8, unit, note: natPrev ? `前年度比 ${signed(Number(nat.f8) - Number(natPrev.f8), digits)}` : undefined },
            { label: `男性の全国平均（${last.yrs}年度）`, value: nat.m8, unit, note: natPrev ? `前年度比 ${signed(Number(nat.m8) - Number(natPrev.m8), digits)}` : undefined },
            { label: '女性で最も高い都道府県', value: pn(fHi), note: `${fHi.f8} ${unit}` },
            { label: '男性で最も高い都道府県', value: pn(mHi), note: `${mHi.m8} ${unit}` },
          ]}
        />
        <Box className='st-card' sx={{ mt: 2 }}>
          <h2 className='st-h2'>{name}の全国平均の推移 {years[0].yrs}〜{last.yrs}（合計・性別）</h2>
          <p className='st-ck-note'>40〜74歳の合計　単位：{unit}</p>
          <TrendChart
            data={trend}
            series={[{ key: 'f', name: '女性', color: SEX_COLORS.f }, { key: 'm', name: '男性', color: SEX_COLORS.m }]}
            unit={' ' + unit}
            height={280}
          />
        </Box>
        <Box className='st-card st-ck-detail'>
          <Checkup ssg1={ssg1} ssg2={ssg2} />
        </Box>
        <Box className='st-card st-ck-detail'>
          <Kubun props={{ ssg1, ssg2 }} />
          <p className='st-source'>出典：厚生労働省 NDBオープンデータ（特定健診）</p>
        </Box>
      </Box>
    </Layout>
  );
}

'use client';
// 医科診療行為の区分ページ（/medical/category/…）と分類ページ（/medical/sub/…）の共通の画面。
import { Layout } from '@/components/layout';
import { Box, Typography } from '@mui/material';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import Breadcrumb from '@/components/Breadcrumb';
import { KpiRow, LeadBox, Tag } from '@/components/ui';
import CsvButtons from '@/components/CsvButtons';
import { loadGcs } from '@/components/data/gcs';
import { medicalGroupInsight } from '@/components/data/function/medical_insight';
import MedicalRank, { medicalRankRows } from '@/components/data/function/medical_rank';

const Windowed = dynamic(() => import('@/components/data/function/medical_windowed'), { ssr: false });

/** res: ページ作成時の表（最新2年分）、name: 区分名・分類名、path: 全年度のファイル、h1: 見出し、tags: 見出しの下の札 */
export default function GroupClient({ res, name, path, h1, tags = [], breadcrumbItems }) {
  // 見出しと要点はページ作成時に出す（全年度の表とグラフはブラウザで GCS から読む）
  const insight = medicalGroupInsight(res, name);
  const years = res.def.years;
  const span = `${years[0]}-${years[years.length - 1]}`;
  const subs = res.subs || [];
  return (
    <Layout bare>
      <Box className='st-page'>
        {breadcrumbItems && <Breadcrumb items={breadcrumbItems} />}
        <Windowed />
        <Typography variant='h1'>{h1}</Typography>
        <Box>
          <Tag>医科診療行為</Tag>
          {tags.map((t) => (
            <Tag key={t} tone='grey'>
              {t}
            </Tag>
          ))}
          <Tag tone='grey'>
            {years[0]}〜{years[years.length - 1]}年度
          </Tag>
        </Box>
        <LeadBox title={`${insight.year}年度の要点`} lines={insight.lead} id='lead' />
        <KpiRow items={insight.kpi} />
        <CsvButtons items={[{ label: '順位表（全年度）', filename: `${name}_医科診療行為_${span}.csv`, rows: () => loadGcs(path).then(medicalRankRows) }]} />
        <Typography variant='body2' sx={{ mt: 1.5 }}>
          診療行為ごとの<a href='#ranking'>推移グラフと順位表</a>
          {subs.length > 0 && (
            <>
              、<a href='#subs'>分類の一覧</a>
            </>
          )}
          があります。売上は算定回数×点数×10円（1点＝10円）で計算した試算です。出典は厚生労働省 NDBオープンデータです。
        </Typography>
        <MedicalRank initial={res} path={path} name={name} />
        {subs.length > 0 && (
          <Box className='st-card' id='subs'>
            <h2 className='st-h2'>
              {name}の分類から絞り込む（{subs.length}分類）
            </h2>
            <div className='st-chips'>
              {subs.map((s) => (
                <Link key={s.bcd} prefetch={false} href={`/medical/sub/${s.bcd}`}>
                  {s.bcd} {s.bnm}（{s.n}）
                </Link>
              ))}
            </div>
            <p className='st-note'>（ ）の中は、その分類に含まれる診療行為の数です。</p>
          </Box>
        )}
      </Box>
    </Layout>
  );
}

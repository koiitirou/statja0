import { Suspense } from 'react';
import { server } from '@/components/config';
import { medicalIndexInsight } from '@/components/data/function/medical_insight';
import MedicalIndexClient from './MedicalIndexClient';

export const dynamic = 'force-static';
export const dynamicParams = true;

const TITLE = '医科診療行為（算定回数）の推移【NDBオープンデータ】';
const DESC = 'NDBオープンデータの医科診療行為（算定回数）の推移。男女別・年齢別・都道府県別に分析。';

// 区分ごとの集計を読み、要点の文と最新年度の数字だけを作る（年度ごとの数字はページに入れず、ブラウザで読む）
const getInsight = async () => {
  const res = await fetch(`${server}/medical_tree/root.json`, { next: { revalidate: false } });
  if (!res.ok) throw new Error(`medical_tree/root.json: HTTP ${res.status}`);
  return medicalIndexInsight(await res.json());
};

export async function generateMetadata() {
  let description = DESC;
  try {
    const ins = await getInsight();
    if (ins.plain) description = `${ins.plain.slice(0, 110)}男女別・年齢別・都道府県別の推移も調べられます。`;
  } catch (e) {}
  return {
    title: TITLE,
    description,
    openGraph: { title: TITLE, description },
    alternates: {
      canonical: 'https://statja.com/medical',
    },
  };
}

export default async function MedicalIndexPage() {
  let insight = null;
  try {
    insight = await getInsight();
  } catch (e) {}
  return (
    <Suspense fallback={null}>
      <MedicalIndexClient insight={insight} />
    </Suspense>
  );
}

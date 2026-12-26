import { notFound } from 'next/navigation';
import { server } from '@/components/config';
import MedicalClient from './MedicalClient';
import JsonLd from '@/components/JsonLd';
import { medicalInsight, medicalTrendInsight } from '@/components/data/function/medical_insight';

export const dynamic = 'force-static';
export const dynamicParams = true;

export async function generateStaticParams() {
  return [];
}

// データが無いとき（404）だけ null。一時的な失敗は例外にして、404 のページが保存されないようにする
async function load(mid) {
  const res = await fetch(`${server}/medical/${mid}.json`, { next: { revalidate: false } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`medical/${mid}.json: HTTP ${res.status}`);
  return res.json();
}

// 全年度のデータは「推移の要点」の文を作るためだけに読む（ページには文だけを入れ、グラフはブラウザで読む）
async function loadTrend(mid) {
  try {
    const res = await fetch(`${server}/medical_ts/${mid}.json`, { next: { revalidate: false } });
    return res.ok ? medicalTrendInsight(await res.json()) : [];
  } catch (e) {
    return [];
  }
}

export async function generateMetadata({ params }) {
  const { mid } = await params;
  const ssg2 = await load(mid);
  if (!ssg2) return { title: `医科診療行為データ ${mid}` };
  const con_name = ssg2.def.nm;
  // 数字入りの説明（作れないときは定型文）
  const plain = medicalInsight(ssg2).plain;
  const description1 = plain ? plain.slice(0, 300) : `${con_name}の算定回数の推移データ。男女別・年齢別・都道府県別に分析。NDBオープンデータをもとに集計。`;
  const title = `${con_name}の【算定回数】の推移`;
  return {
    title,
    description: description1,
    openGraph: { title, description: description1 },
    alternates: { canonical: `https://statja.com/medical/${mid}` },
  };
}

export default async function MedicalPage({ params }) {
  const { mid } = await params;

  const res2 = await load(mid);
  if (!res2) notFound();
  const trend = await loadTrend(mid);

  const con_name = res2.def.nm;
  const { sec, cat, bcd, bnm } = res2.def;
  const breadcrumbItems = [
    { name: 'トップ', href: '/' },
    { name: '医科診療行為', href: '/medical' },
    ...(sec && cat ? [{ name: sec, href: `/medical/category/${cat}` }] : []),
    ...(bcd && bnm ? [{ name: `${bcd} ${bnm}`, href: `/medical/sub/${bcd}` }] : []),
    { name: con_name },
  ];
  const datasetJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: `${con_name}の算定回数の推移`,
    description: `${con_name}の算定回数の推移データです。男女別・年齢別・都道府県別に分析。NDBオープンデータをもとに集計しています。`,
    url: `https://statja.com/medical/${mid}`,
    creator: { '@type': 'Organization', name: '統計リアル', url: 'https://statja.com' },
    license: 'https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/0000177221_00016.html',
  };

  return (
    <>
      <JsonLd data={datasetJsonLd} />
      <MedicalClient mid={mid} res2={res2} trend={trend} con_name={con_name} breadcrumbItems={breadcrumbItems} />
    </>
  );
}

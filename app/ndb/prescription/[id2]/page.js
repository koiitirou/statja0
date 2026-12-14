import { notFound } from 'next/navigation';
import { ndbDrugInsight } from '@/components/data/function/ndb_insight';
import { server } from '@/components/config';
import PrescriptionClient from './PrescriptionClient';
import JsonLd from '@/components/JsonLd';

export const dynamic = 'force-static';
export const dynamicParams = true;

export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }) {
  const { id2 } = await params;
  try {
    const res2 = await fetch(`${server}/prescription/${id2}.json`, { next: { revalidate: false } });
    if (!res2.ok) return { title: `処方薬データ ${id2}` };
    const ssg2 = await res2.json();
    const con_name = ssg2.def.dn2;
    // 数字入りの説明（作れないときは定型文）
    const plain = ndbDrugInsight(ssg2).plain;
    const description1 = plain ? plain.slice(0, 300) : `${con_name}の処方数・売上高・薬価の推移データ。男女別・年齢別・都道府県別に分析。`;
    return {
      title: `${con_name}の【処方数・売上・薬価】の推移`,
      description: description1,
      openGraph: {
        title: `${con_name}の【処方数・売上・薬価】の推移`,
        description: description1,
      },
      alternates: { canonical: `https://statja.com/ndb/prescription/${id2}` },
    };
  } catch (e) {
    return { title: `処方薬データ ${id2}` };
  }
}

export default async function PrescriptionPage({ params }) {
  const { id2 } = await params;

  let res2;
  try {
    const response = await fetch(`${server}/prescription/${id2}.json`, { next: { revalidate: false } });
    res2 = await response.json();
  } catch (e) {
    notFound();
  }

  const con_name = res2.def.dn2;
  const breadcrumbItems = [
    { name: 'トップ', href: '/' },
    { name: '処方ランキング', href: '/ndb' },
    { name: con_name },
  ];
  const datasetJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: `${con_name}の処方数・売上・薬価の推移`,
    description: `${con_name}の処方数・売上高・薬価の推移データです。男女別・年齢別・都道府県別に分析。NDBオープンデータをもとに集計しています。`,
    url: `https://statja.com/ndb/prescription/${id2}`,
    creator: { '@type': 'Organization', name: '統計リアル', url: 'https://statja.com' },
    license: 'https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/0000177182.html',
  };

  return (
    <>
      <JsonLd data={datasetJsonLd} />
      <PrescriptionClient id2={id2} res2={res2} con_name={con_name} breadcrumbItems={breadcrumbItems} />
    </>
  );
}

import { notFound } from 'next/navigation';
import { server } from '@/components/config';
import GroupClient from '../../GroupClient';
import JsonLd from '@/components/JsonLd';

export const dynamic = 'force-static';
export const dynamicParams = true;

export async function generateStaticParams() {
  return [];
}

// データが無いとき（404）だけ null。一時的な失敗は例外にして、404 のページが保存されないようにする
async function load(cat) {
  const res = await fetch(`${server}/medical_cat/${cat}_ssg.json`, { next: { revalidate: false } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`medical_cat/${cat}_ssg.json: HTTP ${res.status}`);
  return res.json();
}

export async function generateMetadata({ params }) {
  const { cat } = await params;
  const ssg = await load(cat);
  if (!ssg) return { title: `医科診療行為カテゴリ ${cat}` };
  const sec = ssg.def.sec;
  const title = `${sec}の算定回数ランキング・推移【医科診療行為】`;
  return {
    title,
    description: `${sec}に分類される医科診療行為の算定回数ランキングと推移。回数・点数・売上（点数×10円）・前年比を比較。NDBオープンデータをもとに集計。`,
    openGraph: {
      title,
      description: `${sec}に分類される医科診療行為の算定回数ランキングと推移。回数・点数・売上・前年比を比較。`,
    },
    alternates: { canonical: `https://statja.com/medical/category/${cat}` },
  };
}

export default async function CategoryPage({ params }) {
  const { cat } = await params;
  const res = await load(cat);
  if (!res) notFound();

  const sec = res.def.sec;
  const breadcrumbItems = [
    { name: 'トップ', href: '/' },
    { name: '医科診療行為', href: '/medical' },
    { name: sec },
  ];
  const datasetJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: `${sec}の算定回数ランキング・推移`,
    description: `${sec}に分類される医科診療行為の算定回数ランキングと推移データです。回数・点数・売上・前年比を比較。NDBオープンデータをもとに集計しています。`,
    url: `https://statja.com/medical/category/${cat}`,
    creator: { '@type': 'Organization', name: '統計リアル', url: 'https://statja.com' },
    license: 'https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/0000177221_00016.html',
  };

  return (
    <>
      <JsonLd data={datasetJsonLd} />
      <GroupClient res={res} name={sec} path={`medical_cat/${res.def.cat}.json`} h1={`${sec}の算定回数ランキング・推移`} tags={['区分']} breadcrumbItems={breadcrumbItems} />
    </>
  );
}

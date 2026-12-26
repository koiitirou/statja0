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
async function load(sub) {
  const res = await fetch(`${server}/medical_sub/${sub}_ssg.json`, { next: { revalidate: false } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`medical_sub/${sub}_ssg.json: HTTP ${res.status}`);
  return res.json();
}

export async function generateMetadata({ params }) {
  const { sub } = await params;
  const ssg = await load(sub);
  if (!ssg) return { title: `医科診療行為 分類 ${sub}` };
  const bnm = ssg.def.bnm;
  const title = `${bnm}（${sub}）の算定回数ランキング・推移【医科診療行為】`;
  return {
    title,
    description: `${bnm}（分類コード${sub}・${ssg.def.sec}）に含まれる医科診療行為の算定回数ランキングと推移。回数・点数・売上・前年比を比較。NDBオープンデータをもとに集計。`,
    openGraph: {
      title,
      description: `${bnm}（${ssg.def.sec}）の医科診療行為の算定回数ランキングと推移。`,
    },
    alternates: { canonical: `https://statja.com/medical/sub/${sub}` },
  };
}

export default async function SubPage({ params }) {
  const { sub } = await params;
  const res = await load(sub);
  if (!res) notFound();

  const { bnm, sec, cat } = res.def;
  const breadcrumbItems = [
    { name: 'トップ', href: '/' },
    { name: '医科診療行為', href: '/medical' },
    { name: sec, href: cat ? `/medical/category/${cat}` : '/medical' },
    { name: `${sub} ${bnm}` },
  ];
  const datasetJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: `${bnm}（${sub}）の算定回数ランキング・推移`,
    description: `${bnm}（${sec}）に含まれる医科診療行為の算定回数ランキングと推移データです。回数・点数・売上・前年比を比較。NDBオープンデータをもとに集計しています。`,
    url: `https://statja.com/medical/sub/${sub}`,
    creator: { '@type': 'Organization', name: '統計リアル', url: 'https://statja.com' },
    license: 'https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/0000177221_00016.html',
  };

  return (
    <>
      <JsonLd data={datasetJsonLd} />
      <GroupClient res={res} name={bnm} path={`medical_sub/${res.def.sub}.json`} h1={`${bnm}（${sub}）の算定回数ランキング・推移`} tags={[sec, `分類 ${sub}`]} breadcrumbItems={breadcrumbItems} />
    </>
  );
}

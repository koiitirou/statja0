import { notFound } from 'next/navigation';
import { ndbDrugInsight } from '@/components/data/function/ndb_insight';
import { server } from '@/components/config';
import PrescriptionClient from './PrescriptionClient';
import JsonLd from '@/components/JsonLd';
import { loadSupply } from '@/components/supply/load';
import { supplyTexts } from '@/components/supply/status';

export const dynamic = 'force-static';
export const dynamicParams = true;

export async function generateStaticParams() {
  return [];
}

// データが無いとき（404）だけ null。一時的な失敗は例外にして、前に作ったページを残す
async function loadDrug(id2) {
  const res = await fetch(`${server}/prescription/${id2}.json`, { next: { revalidate: false } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`prescription/${id2}.json: HTTP ${res.status}`);
  return res.json();
}

export async function generateMetadata({ params }) {
  const { id2 } = await params;
  const ssg2 = await loadDrug(id2);
  if (!ssg2) return { title: `処方薬データ ${id2}` };
  const con_name = ssg2.def.dn2;
  // 数字入りの説明（作れないときは定型文）
  const plain = ndbDrugInsight(ssg2).plain;
  const base = plain || `${con_name}の処方数・売上高・薬価の推移データ。男女別・年齢別・都道府県別に分析。`;
  // いまの出荷状況。供給不足なら題名と説明の先頭に、そうでなければ説明の後ろに入れる
  const cur = await loadSupply(ssg2.def.dc2);
  const own = cur && ssg2.def.ei2 === 'ind' ? cur.items.find((x) => x.id === ssg2.def.i_1) : undefined;
  const sup = supplyTexts(cur, own, con_name);
  const description1 = (!sup ? base : sup.short ? sup.text + base : base.slice(0, 200) + sup.text).slice(0, 300);
  const title = sup && sup.short
    ? `${con_name}の出荷状況【${sup.tag}】と処方数・売上・薬価の推移`
    : `${con_name}の【処方数・売上・薬価】の推移${cur && cur.ever ? 'と出荷状況' : ''}`;
  return {
    title,
    description: description1,
    openGraph: {
      title,
      description: description1,
    },
    alternates: { canonical: `https://statja.com/ndb/prescription/${id2}` },
  };
}

export default async function PrescriptionPage({ params }) {
  const { id2 } = await params;

  const res2 = await loadDrug(id2);
  if (!res2) notFound();

  const con_name = res2.def.dn2;
  const supply = await loadSupply(res2.def.dc2);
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
      <PrescriptionClient id2={id2} res2={res2} con_name={con_name} breadcrumbItems={breadcrumbItems} supply={supply} />
    </>
  );
}

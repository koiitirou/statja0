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
  // 出荷状況は日々変わるので、題名と説明文には今の状況を入れない。どの薬でも同じ言葉
  // （広く：出荷調整、絞られている：限定出荷、止まっている：供給停止）を入れ、中身はブラウザで最新を出す
  const SUPPLY_WORDS = '出荷調整・限定出荷・供給停止';
  const description1 = `${base.slice(0, 230)}出荷状況（${SUPPLY_WORDS}）とその推移も毎日更新しています。`;
  // 題名の主役は処方数・売上・薬価。出荷状況は後ろに添える（検索結果や共有カードで後ろが切れても主題が残る）
  const title = `${con_name}の処方数・売上・薬価の推移と出荷状況（${SUPPLY_WORDS}）`;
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
      {/* 要点の文章と当年の数字だけページに入れる。推移のデータはブラウザで GCS から読む */}
      <PrescriptionClient id2={id2} def={res2.def} insight={ndbDrugInsight(res2)} con_name={con_name} breadcrumbItems={breadcrumbItems} />
    </>
  );
}

import { server } from '@/components/config';
import wor_path from '@/components/wor/wor_path.json';
import { notFound } from 'next/navigation';
import CountryClient from './CountryClient';
import { countryInsight } from '@/components/data/function/world_insight';

const cls1 = wor_path.country;

export const dynamic = 'force-static';
export const dynamicParams = true;

export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }) {
  const { country } = await params;
  if (!cls1[country]) return { title: '世界ランキング' };
  const title = `${cls1[country].jpn}の統計ランキング（人口、面積、経済、貧困など）`;
  let description = `${cls1[country].jpn}の統計データランキング・年次推移をまとめました。詳細データ・順位変化・前年比がわかるページへリンクしています。`;
  // 数字入りの説明（作れないときは定型文のまま）
  try {
    const res1 = await fetch(`${server}/rn3_100/${country}_ja.json`);
    const plain = countryInsight((await res1.json()).data, cls1[country].jpn).plain;
    if (plain) description = plain.slice(0, 300);
  } catch (e) {}
  return {
    title,
    description,
    openGraph: { title, description },
    alternates: { canonical: `https://statja.com/country/${country}` },
  };
}

export default async function CountryPage({ params }) {
  const { country } = await params;
  if (!cls1[country]) notFound();
  const res1 = await fetch(`${server}/rn3_100/${country}_ja.json`);
  // データが無い国は 404。一時的な失敗は例外にして、404 のページを保存させない
  if (res1.status === 404) notFound();
  if (!res1.ok) throw new Error(`rn3_100/${country}_ja.json ${res1.status}`);
  const data = (await res1.json()).data;
  const name = cls1[country].jpn;
  const title = `${name}の統計ランキング（人口、面積、経済、貧困など）`;

  return <CountryClient country={country} data={data} name={name} title={title} />;
}

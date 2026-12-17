import { notFound } from 'next/navigation';
import { server } from '@/components/config';
import array3 from '@/components/path_ndb/sum_prescription_path.json';
import NdbEidClient from './NdbEidClient';
import JsonLd from '@/components/JsonLd';

export const dynamic = 'force-static';
export const dynamicParams = true;

export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }) {
  const { eid } = await params;
  try {
    const res1 = await fetch(`${server}/shohou/${eid}_ind_ssg.json`, { next: { revalidate: false } });
    if (!res1.ok) return { title: `処方薬ランキング ${eid}` };
    const ssg1 = await res1.json();
    return {
      title: `${ssg1.def.enm}の処方薬ランキング【売上・処方数・薬価】と出荷状況`,
      description: `${ssg1.def.enm}の治療薬ランキング一覧です。くすりの処方数・売上・前年比の推移を比較。出荷調整（限定出荷）・供給停止の状況も確認できます。`,
      openGraph: {
        title: `${ssg1.def.enm}の処方薬ランキング【売上・処方数・薬価】と出荷状況`,
        description: `${ssg1.def.enm}の治療薬ランキング一覧です。くすりの処方数・売上・前年比の推移を比較。出荷調整（限定出荷）・供給停止の状況も確認できます。`,
      },
      alternates: { canonical: `https://statja.com/ndb/${eid}` },
    };
  } catch (e) {
    return { title: `処方薬ランキング ${eid}` };
  }
}

export default async function NdbEidPage({ params }) {
  const { eid } = await params;
  const kbn1 = { nai: '内服', gai: '外用', tyu: '注射' };

  let ssg1, ssg2;
  try {
    const [res1, res2] = await Promise.all([
      fetch(`${server}/shohou/${eid}_ind_ssg.json`, { next: { revalidate: false } }),
      fetch(`${server}/shohou/${eid}_gen_ssg.json`, { next: { revalidate: false } }),
    ]);
    ssg1 = await res1.json();
    ssg2 = await res2.json();
  } catch (e) {
    notFound();
  }

  const graphList = [
    { value: 'rnk', label: '順位', unit: '位', rev: true },
    { value: 'sum', label: `処方数`, unit: `${ssg1.def.unt}`, rev: false },
    { value: 'dpf', label: '前年比(処方数)', unit: '%', rev: false },
    { value: 'dp2', label: '薬価', unit: '円', rev: false },
    { value: 'sls', label: '売上', unit: '円', rev: false },
  ];

  const graphList2 = [
    { value: 'rnk', label: '順位', unit: '位', rev: true },
    { value: 'sum', label: `処方数`, unit: '', rev: false },
    { value: 'dpf', label: '前年比(処方数)', unit: '%', rev: false },
    { value: 'sls', label: '売上', unit: '円', rev: false },
    { value: 'gum', label: '後発率', unit: '%', rev: false },
  ];

  const tDis = ssg1.def.dnm;
  const breadcrumbItems = [
    { name: 'トップ', href: '/' },
    { name: '処方ランキング', href: '/ndb' },
    { name: tDis },
  ];
  const datasetJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: `${tDis}の処方ランキング`,
    description: `${tDis}の治療薬ランキング一覧です。くすりの処方数・売上・前年比・薬価の推移を比較。NDBオープンデータをもとに集計しています。`,
    url: `https://statja.com/ndb/${eid}`,
    creator: { '@type': 'Organization', name: '統計リアル', url: 'https://statja.com' },
    license: 'https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/0000177182.html',
  };

  return (
    <>
      <JsonLd data={datasetJsonLd} />
      <NdbEidClient
        eid={eid}
        ssg1={ssg1}
        ssg2={ssg2}
        kbn1={kbn1}
        graphList={graphList}
        graphList2={graphList2}
        breadcrumbItems={breadcrumbItems}
      />
    </>
  );
}

import { notFound } from 'next/navigation';
import { server } from '@/components/config';
import JsonLd from '@/components/JsonLd';
import { buildDpcPrefInsight, plainText } from '@/components/data/function/dpc_insight';
import prefList from '@/public/comp/data/link/dpc_pref_list.json';
import array4 from '@/public/comp/data/link/dpc_ssg_list2.json';
import DpcPrefClient from './DpcPrefClient';

// 「病気 × 都道府県」ページ。最初のアクセス時に作って保存する（ISR）。
// 作る組み合わせは dpc_pref_list.json（scripts/build-dpc-pref-list.mjs）にあるものだけ。
export const dynamicParams = true;
export const revalidate = false;
export async function generateStaticParams() {
  return [];
}

const slugToSq = Object.fromEntries(Object.entries(prefList.prefs).map(([sq, v]) => [v.slug, sq]));

async function load(did, pref) {
  const sq = slugToSq[pref];
  if (!sq || !(prefList.pages[did] || []).includes(sq)) return null;
  const get = async (url) => {
    const res = await fetch(url, { next: { revalidate: false } });
    return res.ok ? res.json() : null;
  };
  const [ssg1, all1, pop1] = await Promise.all([
    get(`${server}/retable/${did}_ssg.json`),
    get(`${server}/retable/${did}_all.json`),
    get(`${server}/pr2json2/A1101_int.json`),
  ]);
  if (!ssg1 || !pop1) return null;
  const insight = buildDpcPrefInsight(ssg1, all1, pop1, sq);
  if (!insight) return null;
  return { ssg1, insight, sq };
}

export async function generateMetadata({ params }) {
  const { did, pref } = await params;
  const d = await load(did, pref);
  if (!d) return { title: 'DPC' };
  const { insight } = d;
  const title = `${insight.ken}の${insight.dis}の病院ランキング【治療実績・在院日数】`;
  const description = plainText(`${insight.lead[0]}${insight.lead[2] || ''}`);
  return {
    title,
    description,
    openGraph: { title, description },
    alternates: { canonical: `https://statja.com/dpc/${did}/${pref}` },
  };
}

export default async function DpcPrefPage({ params }) {
  const { did, pref } = await params;
  const d = await load(did, pref);
  if (!d) notFound();
  const { ssg1, insight, sq } = d;

  // 同じ病気のほかの都道府県、同じ都道府県のほかの病気
  const otherPrefs = Object.entries(prefList.prefs).map(([k, v]) => ({
    short: v.short,
    slug: v.slug,
    on: k === sq,
    page: (prefList.pages[did] || []).includes(k),
  }));
  const otherDiseases = Object.keys(prefList.pages)
    .filter((k) => k !== did && prefList.pages[k].includes(sq))
    .map((k) => {
      const p = array4.find((s) => s.params.did === k);
      return { did: k, dis: p ? p.params.dis : k };
    });

  const breadcrumbItems = [
    { name: 'トップ', href: '/' },
    { name: 'DPC病名一覧', href: '/dpc' },
    { name: insight.dis, href: `/dpc/${did}` },
    { name: insight.ken },
  ];
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: `${insight.ken}の${insight.dis}の病院ランキング`,
    description: `${plainText(insight.lead.join(''))}厚生労働省のDPCオープンデータをもとに集計しています。`,
    url: `https://statja.com/dpc/${did}/${pref}`,
    spatialCoverage: insight.ken,
    temporalCoverage: `${ssg1.definition.time_min1}/${ssg1.definition.time_max1}`,
    creator: { '@type': 'Organization', name: '統計リアル', url: 'https://statja.com' },
    license: 'https://www.mhlw.go.jp/stf/shingi2/0000196043_00012.html',
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <DpcPrefClient
        breadcrumbItems={breadcrumbItems}
        did={did}
        insight={insight}
        columns={ssg1.table.columns}
        nidName={ssg1.definition.nid_name}
        otherPrefs={otherPrefs}
        otherDiseases={otherDiseases}
      />
    </>
  );
}

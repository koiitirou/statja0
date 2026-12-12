import { notFound } from 'next/navigation';
import { server } from '@/components/config';
import DpcDidClient from './DpcDidClient';
import JsonLd from '@/components/JsonLd';
import { buildDpcInsight, plainText } from '@/components/data/function/dpc_insight';
import index_data from '@/components/prefecture/index_data.json';
import prefList from '@/public/comp/data/link/dpc_pref_list.json';
import array4 from '@/public/comp/data/link/dpc_ssg_list2.json';

export const dynamic = 'force-static';
export const dynamicParams = true;

export async function generateStaticParams() {
  return array4.map((s) => ({
    did: s.params.did,
  }));
}

export async function generateMetadata({ params }) {
  const { did } = await params;
  const res = await fetch(`${server}/retable/${did}_ssg.json`, { next: { revalidate: false } });
  if (!res.ok) return { title: 'DPC' };
  const ssg1 = await res.json();
  const tDis = ssg1.definition.dis;
  // 説明文は実際の数字入りにする（作れなければ従来の定型文）
  let desc = `全国都道府県の${tDis}の病院ランキングです。治療実績（入院患者数、症例数）・手術件数・在院日数の推移を比較。`;
  try {
    const ins = buildDpcInsight(ssg1, null);
    if (ins && ins.lead.length) desc = plainText(`${ins.lead[0]}${ins.lead[ins.lead.length - 1].split('。')[0]}。病院別・都道府県別のランキングと年度推移を掲載。`);
  } catch (e) {}
  return {
    title: `${tDis}の病院ランキング【入院数、手術件数】`,
    description: desc,
    openGraph: {
      title: `${tDis}の病院ランキング【入院数、手術件数】`,
      description: desc,
    },
    alternates: { canonical: `https://statja.com/dpc/${did}` },
  };
}

export default async function DpcDidPage({ params }) {
  const { did } = await params;
  const res = await fetch(`${server}/retable/${did}_ssg.json`, { next: { revalidate: false } });
  if (!res.ok) notFound();
  const ssg1 = await res.json();

  // 説明文（要約・推移・都道府県別）は全年度データから計算する。取得できなければ推移だけ省く。
  let all1 = null;
  try {
    const resAll = await fetch(`${server}/retable/${did}_all.json`, { next: { revalidate: false } });
    if (resAll.ok) all1 = await resAll.json();
  } catch (e) {
    all1 = null;
  }
  // 人口（人口10万人あたりの件数と地図に使う）
  let pop1 = null;
  try {
    const resPop = await fetch(`${server}/pr2json2/A1101_int.json`, { next: { revalidate: false } });
    if (resPop.ok) pop1 = await resPop.json();
  } catch (e) {
    pop1 = null;
  }
  let insight = null;
  try {
    insight = buildDpcInsight(ssg1, all1, {
      list: array4.map((s) => s.params),
      pop: pop1,
      regions: index_data,
      prefPages: prefList.pages[did] || [],
      prefSlugs: Object.fromEntries((prefList.pages[did] || []).map((sq) => [prefList.prefs[sq].short, prefList.prefs[sq].slug])),
    });
  } catch (e) {
    insight = null;
  }

  const tArray = array4.find((s) => s.params.did === did) || { params: {} };

  // Build time_list2 from ssg1.definition.time_list1
  const time_list2 = [];
  ssg1.definition.time_list1.forEach((v) => {
    time_list2.push(v.value);
  });

  // Use columns from the JSON itself
  const columns = ssg1.table.columns;
  columns[1].filter = 'includes';
  columns[1].disableSortBy = true;
  columns[1].id = 'prefecture';
  columns[2].accessor = 'hkj';

  // Build yearList
  const yearList = [];
  for (let i = 0; i < ssg1.definition.time_list1.length; i++) {
    var thisYear = {};
    thisYear['value'] = ssg1.definition.time_list1[i].value;
    thisYear['label'] = ssg1.definition.time_list1[i].value;
    yearList.push(thisYear);
  }

  // Build graphList dynamically from columns
  const graphList = [
    { value: 'ran', label: '順位(全国)', unit: '位', rev: true },
  ];
  const vb1 = ['治療実績', '在院日数'];
  const un1 = ['件', '日'];
  ['治療実績(件数)', '在院日数(日)'].forEach((v0, i0) => {
    const found = columns.find((s) => s.Header == v0);
    if (found && found.columns) {
      found.columns.forEach((v1) => {
        var gc1 = { unit: un1[i0], rev: false };
        gc1['value'] = v1.accessor;
        gc1['label'] = `${vb1[i0]}(${v1.Header})`;
        graphList.push(gc1);
      });
    }
  });

  const icdis = tArray.params.icd;
  const tDis = ssg1.definition.dis;
  const breadcrumbItems = [
    { name: 'トップ', href: '/' },
    { name: 'DPC病名一覧', href: '/dpc' },
    { name: tDis },
  ];
  const datasetJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: `${tDis}の病院ランキング`,
    description: insight
      ? `${plainText(insight.lead.join(''))}厚生労働省のDPCオープンデータをもとに集計しています。`
      : `全国都道府県の${tDis}の病院ランキングです。治療実績（入院患者数、症例数）・手術件数・在院日数の推移を比較。DPCオープンデータをもとに集計しています。`,
    temporalCoverage: `${ssg1.definition.time_min1}/${ssg1.definition.time_max1}`,
    spatialCoverage: '日本',
    url: `https://statja.com/dpc/${did}`,
    creator: { '@type': 'Organization', name: '統計リアル', url: 'https://statja.com' },
    license: 'https://www.mhlw.go.jp/stf/shingi2/0000196043_00012.html',
  };

  return (
    <>
      <JsonLd data={datasetJsonLd} />
      <DpcDidClient
        breadcrumbItems={breadcrumbItems}
        ssg1={ssg1}
        did1={did}
        graphList={graphList}
        time_list2={time_list2}
        yearList={yearList}
        columns={columns}
        dhsh={null}
        icdis={icdis}
        insight={insight}
      />
    </>
  );
}

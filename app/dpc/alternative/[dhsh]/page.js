import { notFound } from 'next/navigation';
import { server } from '@/components/config';
import DpcAltDetailClient from './DpcAltDetailClient';
import JsonLd from '@/components/JsonLd';
import { sameDept } from '@/components/data/function/dpc_same_dept';
import array44 from '@/public/comp/data/link/dpc_alternative_path.json';

export const dynamic = 'force-static';
export const dynamicParams = true;

export async function generateStaticParams() {
  return array44.map((s) => ({
    dhsh: s.params.dhsh,
  }));
}

export async function generateMetadata({ params }) {
  const { dhsh } = await params;
  const tArray = array44.find((s) => s.params.dhsh === dhsh);
  if (!tArray) return { title: 'DPC代替' };
  const did = tArray.params.did;
  const res = await fetch(`${server}/retable/${did}_ssg.json`, { next: { revalidate: false } });
  if (!res.ok) return { title: 'DPC代替' };
  const ssg1 = await res.json();
  const tDis = tArray.params.dext;
  return {
    title: `${tDis}の病院ランキング【入院数、手術件数】`,
    description: `全国都道府県の${tDis}の病院ランキングです。治療実績（入院患者数、症例数）・手術件数・在院日数の推移を比較。`,
    openGraph: {
      title: `${tDis}の病院ランキング【入院数、手術件数】`,
      description: `全国都道府県の${tDis}の病院ランキングです。治療実績（入院患者数、症例数）・手術件数・在院日数の推移を比較。`,
    },
    alternates: { canonical: `https://statja.com/dpc/alternative/${dhsh}` },
  };
}

export default async function DpcAltDetailPage({ params }) {
  const { dhsh } = await params;
  const tArray = array44.find((s) => s.params.dhsh === dhsh);
  if (!tArray) notFound();
  const did = tArray.params.did;
  const res = await fetch(`${server}/retable/${did}_ssg.json`, { next: { revalidate: false } });
  if (!res.ok) notFound();
  const ssg1 = await res.json();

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

  const icdis = tArray.params.icdis;
  const tDis = ssg1.definition.dis;
  const breadcrumbItems = [
    { name: 'トップ', href: '/' },
    { name: 'DPC代替一覧', href: '/dpc/alternative' },
    { name: tDis },
  ];
  const datasetJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: `${tDis}の病院ランキング`,
    description: `全国都道府県の${tDis}の病院ランキングです。治療実績（入院患者数、症例数）・手術件数・在院日数の推移を比較。DPCオープンデータをもとに集計しています。`,
    url: `https://statja.com/dpc/alternative/${dhsh}`,
    creator: { '@type': 'Organization', name: '統計リアル', url: 'https://statja.com' },
    license: 'https://www.mhlw.go.jp/stf/shingi2/0000196043_00012.html',
  };

  return (
    <>
      <JsonLd data={datasetJsonLd} />
      <DpcAltDetailClient
        breadcrumbItems={breadcrumbItems}
        ssg1={ssg1}
        did1={did}
        graphList={graphList}
        time_list2={time_list2}
        yearList={yearList}
        columns={columns}
        dhsh={dhsh}
        tArray={tArray}
        icdis={icdis}
        same={sameDept(ssg1.definition)}
      />
    </>
  );
}

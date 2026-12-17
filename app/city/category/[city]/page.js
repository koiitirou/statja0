import CityCategoryClient from './CityCategoryClient';
import { server, ver } from '@/components/config';
import cit_path from '@/components/cit_path/cit_path.json';
import { notFound } from 'next/navigation';
import { plain } from '@/components/data/function/pref_insight_v2';

// 説明文は前もって作って GCS に置いてある（scripts/build-insights.mjs）。無ければ説明文なしで表示する。
async function getInsight(name) {
  try {
    const res = await fetch(`${server}/insight/${name}.json${ver}`, { next: { revalidate: false } });
    return res.ok ? await res.json() : null;
  } catch (e) {
    return null;
  }
}

export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }) {
  const { city } = await params;
  const res = await fetch(`${server}/citjson2/${city}_ssg.json`, { next: { revalidate: false } });
  if (!res.ok) {
    return { title: '市区町村ランキング' };
  }
  const ssg1 = await res.json();

  const title1 = `${ssg1.def.tl1}の市区町村ランキング${ssg1.def.tmn == ssg1.def.tmx ? '' : `${ssg1.def.tmn}〜`}${ssg1.def.tmx}年【順位】`;
  const insight = await getInsight(`city/${city}`);
  const description1 = insight ? `${plain(insight.lead.join(''))}出典は政府統計（e-Stat）です。` : ` ${ssg1.def.tmx}年の1位は${
    ssg1.def.pre[0]
  }で${ssg1.def.val[0].toLocaleString()}${ssg1.def.ut1}、2位は${
    ssg1.def.pre[1]
  }で${ssg1.def.val[1].toLocaleString()}${ssg1.def.ut1}、3位は${
    ssg1.def.pre[2]
  }で${ssg1.def.val[2].toLocaleString()}${ssg1.def.ut1}でした。`;

  return {
    title: title1,
    description: description1,
    openGraph: {
      title: title1,
      description: description1,
    },
    alternates: { canonical: `https://statja.com/city/category/${city}` },
  };
}

export const revalidate = false; // 作り直さない（データ更新時はデプロイで反映）
export const dynamicParams = true;

export default async function CityCategoryPage({ params }) {
  const { city } = await params;

  const res = await fetch(`${server}/citjson2/${city}_ssg.json`, { next: { revalidate: false } });
  if (!res.ok) {
    notFound();
  }
  const full = await res.json();
  // ページには上位100件（最初に表示する分）だけを入れる。残りと過去の年は、開いた人のブラウザが読み込む。
  // shi（全市区町村の名簿）はどのページも使っていないので入れない。
  const tmx = full.def.tmx;
  const ssg1 = {
    def: full.def,
    val: full.val,
    ref: full.ref,
    tab: { [tmx]: { columns: full.tab[tmx].columns, data: full.tab[tmx].data.slice(0, 100) } },
  };
  const total = full.tab[tmx].data.length;
  const insight = await getInsight(`city/${city}`);

  const thisParams = cit_path.path.find((v) => v.params.city == city);
  const thisRef1 = cit_path.refs[thisParams?.params?.c1];

  return (
    <CityCategoryClient ssg1={ssg1} city={city} total={total} insight={insight && { ...insight, yearRows: undefined, hasYearRows: !!(insight.yearRows && insight.yearRows.length) }} />
  );
}

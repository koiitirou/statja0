import CityCategoryClient from './CityCategoryClient';
import { server } from '@/components/config';
import cit_path from '@/components/cit_path/cit_path.json';
import { notFound } from 'next/navigation';
import { buildCityInsight, plain } from '@/components/data/function/pref_insight_v2';

// 【お試し版】説明文を、ページを開いたときにその場で作る。本番に入れるときは、前もって作った JSON を読む形にする。
async function getInsight(id) {
  try {
    const read = async (i) => {
      const r = await fetch(`${server}/citjson2/${i}_int.json`, { cache: 'no-store' });
      return r.ok ? r.json() : null;
    };
    const [d, p1, p2] = await Promise.all([read(id), read('A1101'), read('A2301')]);
    const me = cit_path.path.find((v) => v.params.city == id);
    return d ? buildCityInsight(d, { pops: [p1, p2], c1: me ? me.params.c1 : '' }) : null;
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

  const title1 = `${ssg1.def.tl1}の市区町村ランキング${ssg1.def.tmn}〜${ssg1.def.tmx}年【順位】`;
  const insight = await getInsight(city);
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

export const dynamic = 'force-dynamic'; // お試し版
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
  const insight = await getInsight(city);

  const thisParams = cit_path.path.find((v) => v.params.city == city);
  const thisRef1 = cit_path.refs[thisParams?.params?.c1];

  return (
    <CityCategoryClient ssg1={ssg1} city={city} total={total} insight={insight} />
  );
}

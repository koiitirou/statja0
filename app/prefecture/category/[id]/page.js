import CategoryClient from './CategoryClient';
import { server, ver } from "@/components/config";
import pr2_path from '@/components/pr2_path/pr2_path.json';
import { notFound } from 'next/navigation';
import { buildPrefInsightV2, plain } from '@/components/data/function/pref_insight_v2';

const regions = {};
Object.values(pr2_path.pref).forEach((x) => (regions[x.td_sq] = x.region));

// 【お試し版】新しい説明文を、ページを開いたときにその場で作る。本番に入れるときは、今と同じく前もって作った JSON を読む形に戻す。
async function getInsight(id) {
  try {
    const read = async (i) => {
      const res = await fetch(`${server}/pr2json2/${i}_int.json${ver}`, { cache: 'no-store' });
      return res.ok ? res.json() : null;
    };
    const [d, pop] = await Promise.all([read(id), read('A1101')]);
    const p = pr2_path.path.find((v) => v.params.id == id);
    return d ? buildPrefInsightV2(d, { regions, pop, c1: p ? p.params.c1 : '' }) : null;
  } catch (e) {
    return null;
  }
}

export async function generateStaticParams() {
  return []; // お試し版では前もって作らない
}

export async function generateMetadata({ params }) {
  const { id } = await params;
  const res = await fetch(`${server}/pr2json2/${id}_ssg.json`, { next: { revalidate: false } });
  if (!res.ok) {
    return { title: '都道府県ランキング' };
  }
  const ssg1 = await res.json();

  const title1 = `${
    ssg1.def.tl1 +
    'の都道府県ランキング【' +
    (ssg1.def.tmn == ssg1.def.tmx ? ssg1.def.tmx + '年' : ssg1.def.tmn + '〜' + ssg1.def.tmx) +
    '】'
  }`;

  let description1 = `${ssg1.def.tmx}年の${ssg1.def.tl1}の都道府県ランキング`;
  ssg1.def.ran.forEach((v, i) => {
    description1 = `${description1}${ssg1.def.rnk[i]}位は${
      ssg1.def.pre[i]
    }で${ssg1.def.val[i].toLocaleString()}${ssg1.def.ut1}${
      // 前の年が無い項目は、前年比のかっこを付けない
      ssg1.def.lpr[i] === '' || ssg1.def.lpr[i] == null ? '' : `（${ssg1.def.lpr[i] >= 0 ? '+' : ''}${ssg1.def.lpr[i]}%）`
    }`;
    if (i != ssg1.def.ran.length - 1) {
      description1 = `${description1}、`;
    }
  });
  description1 = `${description1}でした。`;
  const insight = await getInsight(id);
  if (insight) description1 = `${plain(insight.lead.join(''))}出典は政府統計（e-Stat）です。`;

  return {
    title: title1,
    description: description1,
    openGraph: {
      title: title1,
      description: description1,
    },
    alternates: { canonical: `https://statja.com/prefecture/category/${id}` },
  };
}

export const dynamic = 'force-dynamic'; // お試し版
export const dynamicParams = true;

export default async function CategoryPage({ params }) {
  const { id } = await params;

  const res = await fetch(`${server}/pr2json2/${id}_ssg.json`, { next: { revalidate: false } });
  if (!res.ok) {
    notFound();
  }
  const ssg1 = await res.json();
  // 年が1つだけの項目は、古いデータだと年の一覧が配列でなく文字になっている
  if (ssg1.def && !Array.isArray(ssg1.def.tml)) ssg1.def.tml = [ssg1.def.tml];

  const insight = await getInsight(id);

  const thisParams = pr2_path.path.find((v) => v.params.id == id);
  const thisRef0 = Object.entries(pr2_path.refs);
  const thisRef1 = pr2_path.refs[thisParams.params.c1];
  const thisRef2 = { ...thisRef1.params.c2s[thisParams.params.c2] };
  thisRef2.url = Array.isArray(thisRef2.url) ? thisRef2.url : [thisRef2.url];
  const thisRelated = thisRef2.url.map((v) => {
    return pr2_path.path.find((s) => s.params.id == v);
  });

  return (
    <CategoryClient
      ssg1={ssg1}
      id={id}
      thisRef0={thisRef0}
      thisRef1={thisRef1}
      thisRef2={thisRef2}
      thisRelated={thisRelated}
      insight={insight}
      regions={regions}
    />
  );
}

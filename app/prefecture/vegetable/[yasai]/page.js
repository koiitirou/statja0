import { server, ver } from "@/components/config";
import yasai_path from '@/components/pr2_path/yasai_path.json';
import VegetableClient from './VegetableClient';
import pr2_path from '@/components/pr2_path/pr2_path.json';

const regions = {};
Object.values(pr2_path.pref).forEach((x) => (regions[x.td_sq] = x.region));

const array4 = yasai_path.path;

export const dynamic = 'force-static';
export const dynamicParams = true;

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
  return array4.map((s) => ({
    yasai: s.params.yasai,
  }));
}

export async function generateMetadata({ params }) {
  const { yasai } = await params;
  try {
    const res = await fetch(`${server}/yasaijson/${yasai}_ssg.json`, { next: { revalidate: false } });
    const ssg1 = await res.json();
    const title1 = `${ssg1.def.tl1}収穫量の都道府県ランキング【${ssg1.def.tmn}〜${ssg1.def.tmx}】`;
    const unit1 = ssg1.def.ut0;
    let description1 = `${ssg1.def.tmx}年の${ssg1.def.tl1}の収穫量は日本全国で${ssg1.def.sum}${unit1}で、都道府県別に`;
    // 値のない都道府県は並べない
    ssg1.def.rnk.forEach((v, i) => {
      if (ssg1.def.val[i] === '' || ssg1.def.val[i] == null) return;
      const chg = ssg1.def.vlr[i] === '' || ssg1.def.vlr[i] == null ? '' : `（${ssg1.def.vlr[i] >= 0 ? '+' : ''}${ssg1.def.vlr[i]}%）`;
      description1 = `${description1}${ssg1.def.rnk[i]}位は${ssg1.def.pre[i]}で${Number(ssg1.def.val[i]).toLocaleString()}${unit1}${chg}`;
    });
    description1 = `${description1}でした。`;
    return {
      title: title1,
      description: description1,
      openGraph: { title: title1, description: description1 },
      alternates: { canonical: `https://statja.com/prefecture/vegetable/${yasai}` },
    };
  } catch (e) {
    return { title: '野菜統計' };
  }
}

export default async function VegetablePage({ params }) {
  const { yasai } = await params;
  const res = await fetch(`${server}/yasaijson/${yasai}_ssg.json`, { next: { revalidate: false } });
  const ssg1 = await res.json();

  const insight = await getInsight(`yasai/${yasai}`);
  // 同じ分類（野菜・果物）のほかの品目
  const me = array4.find((s) => s.params.yasai == yasai);
  const related = me ? array4.filter((s) => s.params.c1 == me.params.c1).map((s) => ({ id: s.params.yasai, nm: s.params.nm })) : [];
  const group = me && yasai_path.refs[me.params.c1] ? yasai_path.refs[me.params.c1].params : null;

  return <VegetableClient ssg1={ssg1} yasai={yasai} insight={insight && { ...insight, yearRows: undefined, hasYearRows: !!(insight.yearRows && insight.yearRows.length) }} regions={regions} related={related} group={group ? { nam: group.nam, lnk: group.lnk } : null} />;
}

import { Suspense } from 'react';
import { server } from '@/components/config';
import array3 from '@/components/path_ndb/sum_prescription_path.json';
import { ndbIndexInsight } from '@/components/data/function/ndb_insight';
import NdbClient from './NdbClient';

export const dynamic = 'force-static';
export const dynamicParams = true;

const TITLE = '処方薬ランキング【NDB】売上・処方数・薬価の推移';
const DESC = 'NDBオープンデータの処方薬ランキング。内服・外用・注射の売上・処方数・薬価・前年比を比較。';

const toNum = (v) => {
  const n = Number(String(v ?? '').replace(/,/g, ''));
  return Number.isFinite(n) ? n : 0;
};

// 薬効分類ごとの一般名の表（1つ数KB）を読み、売上を合計する。ページ作成時に1回だけ。
async function loadRows() {
  const eids = array3.epath.filter((e) => e.params.cl2 === 'yak').map((e) => e.params);
  const rows = [];
  for (let i = 0; i < eids.length; i += 24) {
    const part = await Promise.all(
      eids.slice(i, i + 24).map(async (p) => {
        try {
          const res = await fetch(`${server}/shohou/${p.eid}_gen_ssg.json`, { next: { revalidate: false } });
          if (!res.ok) return null;
          const j = await res.json();
          const data = (j.tab && j.tab.data) || [];
          const total = data.reduce((s, r) => s + toNum(r.sls), 0);
          const top = [...data]
            .sort((x, y) => toNum(y.sls) - toNum(x.sls))
            .slice(0, 5)
            .map((r) => ({ name: r.dnm[0], id: r.dnm[1], sls: toNum(r.sls) }));
          return { eid: p.eid, enm: j.def.enm, kbn: p.kbn, year: j.def.tmx, total, n: data.length, top };
        } catch (e) {
          return null;
        }
      }),
    );
    rows.push(...part.filter(Boolean));
  }
  return rows;
}

const getInsight = async () => ndbIndexInsight(await loadRows());

export async function generateMetadata() {
  let description = DESC;
  try {
    const ins = await getInsight();
    if (ins.plain) description = ins.plain.slice(0, 150);
  } catch (e) {}
  return {
    title: TITLE,
    description,
    openGraph: { title: TITLE, description },
    alternates: {
      canonical: 'https://statja.com/ndb',
    },
  };
}

export default async function NdbPage() {
  let insight = null;
  try {
    insight = await getInsight();
  } catch (e) {}
  return (
    <Suspense fallback={null}>
      <NdbClient insight={insight} />
    </Suspense>
  );
}

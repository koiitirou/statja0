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

// 薬効分類ごとの一般名・商品名の表（最新年度）を読み、売上を合計する。ページ作成時に1回だけ。
async function loadRows() {
  const eids = array3.epath.filter((e) => e.params.cl2 === 'yak').map((e) => e.params);
  const get = async (eid, kind) => {
    const res = await fetch(`${server}/shohou/${eid}_${kind}_ssg.json`, { next: { revalidate: false } });
    return res.ok ? res.json() : null;
  };
  const rows = [];
  for (let i = 0; i < eids.length; i += 24) {
    const part = await Promise.all(
      eids.slice(i, i + 24).map(async (p) => {
        try {
          const [j, ind] = await Promise.all([get(p.eid, 'gen'), get(p.eid, 'ind').catch(() => null)]);
          if (!j) return null;
          const data = (j.tab && j.tab.data) || [];
          const total = data.reduce((s, r) => s + toNum(r.sls), 0);
          // 成分ごとの代表的な商品：先発品のうち売上が最も多いもの（無ければ後発品を含めて最も多いもの）
          const rep = new Map();
          ((ind && ind.tab && ind.tab.data) || []).forEach((r) => {
            const c = { name: r.dnm[0], id: r.dnm[1], sls: toNum(r.sls), brand: !(r.gn2 && r.gn2[0]) };
            const b = rep.get(r.dng[1]);
            if (!b || (c.brand !== b.brand ? c.brand : c.sls > b.sls)) rep.set(r.dng[1], c);
          });
          const all = data.map((r) => {
            const b = rep.get(r.dnm[1]);
            return { name: r.dnm[0], id: r.dnm[1], sls: toNum(r.sls), sum: toNum(r.sum && r.sum[0]), eid: p.eid, enm: j.def.enm, kbn: p.kbn, year: j.def.tmx, rep: b ? [b.name, b.id] : null };
          });
          const top = [...all].sort((x, y) => y.sls - x.sls).slice(0, 5).map((r) => ({ name: r.name, id: r.id, sls: r.sls }));
          return { eid: p.eid, enm: j.def.enm, kbn: p.kbn, year: j.def.tmx, total, n: data.length, top, all };
        } catch (e) {
          return null;
        }
      }),
    );
    rows.push(...part.filter(Boolean));
  }
  return rows;
}

// 成分の表：売上は全体と区分ごと、処方数は区分ごと（単位が違うので全体では並べない）に上位を取る
const TOP = 30;
function drugTables(rows) {
  const year = Math.max(...rows.map((r) => r.year));
  const all = rows.filter((r) => r.year === year).flatMap((r) => r.all);
  const pick = (key, kbn) =>
    all
      .filter((r) => (!kbn || r.kbn === kbn) && r[key] > 0)
      .sort((x, y) => y[key] - x[key])
      .slice(0, TOP)
      .map(({ year: _y, ...r }) => r);
  const kbns = ['nai', 'gai', 'tyu'].filter((k) => all.some((r) => r.kbn === k));
  return {
    year,
    sls: Object.fromEntries(['', ...kbns].map((k) => [k || 'all', pick('sls', k)])),
    sum: Object.fromEntries(kbns.map((k) => [k, pick('sum', k)])),
  };
}

const getInsight = async () => {
  const rows = await loadRows();
  const drugs = rows.length ? drugTables(rows) : null;
  // 分類ごとの全成分は表を作るときだけ使う（ページには載せない）
  return { ...ndbIndexInsight(rows.map(({ all, ...r }) => r)), drugs };
};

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

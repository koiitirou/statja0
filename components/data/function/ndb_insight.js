// 処方薬ページの説明文。ページ作成時に読むデータだけから作る（追加の読み込みなし）。
// 記法は components/ui.js の rich と同じ（**強調**、<<名前|パス>>）。

const num = (v) => {
  const s = String(v ?? '').replace(/,/g, '').trim();
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};
const f = (n) => (n == null ? '' : Math.round(Number(n)).toLocaleString('ja-JP'));
const b = (t) => `**${t}**`;
const list = (a) => a.join('、');
const signed = (n, d = 1) => `${n > 0 ? '+' : ''}${Number(n).toFixed(d)}%`;
// 金額を「◯億円」「◯万円」に
export const yen = (v) => {
  const n = num(v);
  if (n == null) return '';
  if (Math.abs(n) >= 1e12) return `${(n / 1e12).toFixed(2)}兆円`;
  if (Math.abs(n) >= 1e8) return `${(n / 1e8).toLocaleString('ja-JP', { maximumFractionDigits: 1 })}億円`;
  if (Math.abs(n) >= 1e4) return `${Math.round(n / 1e4).toLocaleString('ja-JP')}万円`;
  return `${f(n)}円`;
};
const strip = (s) => s.replace(/<<([^|>]+)\|[^>]+>>/g, '$1').replace(/\*\*/g, '');

/** 薬効分類ページ（/ndb/[eid]）。ssg1: 商品名の表、ssg2: 一般名の表（どちらも最新年度） */
export function ndbCategoryInsight(ssg1, ssg2, kbnName) {
  const d = ssg2.def || ssg1.def;
  const year = d.tmx;
  const gen = (ssg2.tab && ssg2.tab.data) || [];
  const ind = (ssg1.tab && ssg1.tab.data) || [];
  const G = (r) => `<<${r.dnm[0]}|/ndb/prescription/sum_${r.dnm[1]}>>`;
  const chg = (r) => {
    const v = num(r.dpf && r.dpf[0]);
    return v == null ? '' : `、前年比${signed(v, 2)}`;
  };
  const lead = [];
  const head = `${year}年度の${d.enm}（${kbnName}）`;

  if (gen.length) {
    lead.push(
      `${head}で処方数が多い成分（一般名）は、` +
        list(gen.slice(0, 3).map((r, i) => `${i + 1}位が${G(r)}の${b(f(r.sum[0]))}（売上${yen(r.sls)}${chg(r)}）`)) +
        `です。`,
    );
  }
  const total = gen.reduce((s, r) => s + (num(r.sls) || 0), 0);
  const bySales = [...gen].filter((r) => num(r.sls) != null).sort((x, y) => num(y.sls) - num(x.sls));
  if (bySales.length && total > 0) {
    lead.push(
      `売上の合計は${b(yen(total))}で、成分別では${list(
        bySales.slice(0, 3).map((r) => `${G(r)}（${yen(r.sls)}、${((num(r.sls) / total) * 100).toFixed(1)}%）`),
      )}の順に多くなっています。集計の対象は${b(gen.length + '成分')}・${b(ind.length + '品目')}です。`,
    );
  }
  if (ind.length) {
    lead.push(
      `商品名別では、` +
        list(ind.slice(0, 3).map((r, i) => `${i + 1}位が${r.dnm[0]}の${b(f(r.sum[0]))}${r.dp2 ? `（薬価${r.dp2}円）` : ''}`)) +
        `です。`,
    );
  }
  // 前年より伸びた成分・減った成分（処方数が上位半分のものから）
  const movers = gen.slice(0, Math.max(5, Math.ceil(gen.length / 2))).filter((r) => num(r.dpf && r.dpf[0]) != null);
  if (movers.length >= 4) {
    const up = [...movers].sort((x, y) => num(y.dpf[0]) - num(x.dpf[0]))[0];
    const down = [...movers].sort((x, y) => num(x.dpf[0]) - num(y.dpf[0]))[0];
    if (num(up.dpf[0]) > 0 && num(down.dpf[0]) < 0) {
      lead.push(
        `処方数の多い成分のうち、前年から最も増えたのは${G(up)}（${signed(num(up.dpf[0]), 2)}）、最も減ったのは${G(down)}（${signed(num(down.dpf[0]), 2)}）です。`,
      );
    }
  }
  const gum = gen.filter((r) => num(r.gum) != null && num(r.gum) > 0);
  if (gum.length >= 3) {
    const hi = [...gum].sort((x, y) => num(y.gum) - num(x.gum)).slice(0, 3);
    lead.push(`後発医薬品の割合が高い成分は、${list(hi.map((r) => `${G(r)}（${num(r.gum).toFixed(1)}%）`))}です。`);
  }
  // 数字タイル（名前は長いので注記に回す）
  const kpi = [
    total > 0 && { label: '売上の合計', value: yen(total).replace(/(兆円|億円|万円|円)$/, ''), unit: yen(total).match(/(兆円|億円|万円|円)$/)[0], note: `${year}年度・${kbnName}` },
    gen[0] && { label: '処方数1位の成分', value: f(gen[0].sum[0]), note: gen[0].dnm[0] },
    gen.length && { label: '成分（一般名）', value: gen.length, unit: '成分', note: `商品名は${ind.length}品目` },
    bySales[0] && { label: '売上1位の成分', value: yen(bySales[0].sls).replace(/(兆円|億円|万円|円)$/, ''), unit: yen(bySales[0].sls).match(/(兆円|億円|万円|円)$/)[0], note: bySales[0].dnm[0] },
  ];
  return { year, lead, kpi, plain: strip(lead.slice(0, 2).join('')) };
}

/** 成分ページ（/ndb/prescription/[id2]）。res2: 全年度の男女・年齢別（dat）と都道府県別（pre） */
export function ndbDrugInsight(res2) {
  const def = res2.def || {};
  const name = def.dn2;
  const unit = def.unt || '';
  const years = [...(res2.dat || [])].filter((x) => x && x.val).sort((x, y) => x.yrs - y.yrs);
  if (!years.length) return { year: null, lead: [], trend: [], kpi: [], plain: '' };
  const z = years[years.length - 1];
  const v = z.val;
  const year = z.yrs;
  const lead = [];
  const pct = (a, t) => (t > 0 && a != null ? `${((a / t) * 100).toFixed(1)}%` : null);

  const p1 = [`${year}年度の${name}の処方数は${b(f(v.pp) + unit)}`];
  if (num(v.sl) != null) p1.push(`売上は${b(yen(v.sl))}`);
  let s1 = p1.join('、') + 'でした。';
  if (def.ksk && def.ksk.length) s1 += `主な対象疾患は${list([].concat(def.ksk).slice(0, 3))}です。`;
  lead.push(s1);

  const sex = (num(v.ms) || 0) + (num(v.fs) || 0);
  if (sex > 0) {
    const more = num(v.fs) >= num(v.ms) ? '女性' : '男性';
    lead.push(`男女別では、男性が${pct(num(v.ms), sex)}、女性が${pct(num(v.fs), sex)}で、${b(more)}のほうが多く処方されています。`);
  }
  if (Array.isArray(v.dt) && v.dt.length) {
    const ages = v.dt.map((a) => ({ l: a.l, n: (num(a.m) || 0) + (num(a.f) || 0) })).filter((a) => a.n > 0);
    const tot = ages.reduce((s, a) => s + a.n, 0);
    if (ages.length >= 3 && tot > 0) {
      const top = [...ages].sort((x, y) => y.n - x.n).slice(0, 3);
      lead.push(`年齢別では、${list(top.map((a) => `${a.l}歳が${pct(a.n, tot)}`))}の順に多くなっています。`);
    }
  }
  const place = (num(v.ou) || 0) + (num(v.nn) || 0) + (num(v.ad) || 0);
  if (place > 0) {
    lead.push(`処方の場面は、院外処方が${pct(num(v.ou), place)}、院内処方（外来）が${pct(num(v.nn), place)}、入院が${pct(num(v.ad), place)}です。`);
  }
  const gy = num(v.gy);
  const gn = num(v.gn);
  if (gy != null && gn != null && gy + gn > 0 && gy > 0 && gn > 0) {
    lead.push(`後発医薬品が${b(pct(gy, gy + gn))}、先発医薬品が${pct(gn, gy + gn)}を占めます。`);
  }
  const pz = [...(res2.pre || [])].filter((x) => x && x.val && Array.isArray(x.val.dt)).sort((x, y) => x.yrs - y.yrs).pop();
  if (pz && res2.ref) {
    const ps = pz.val.dt.filter((p) => res2.ref[p.l] && num(p.m) != null).sort((x, y) => num(y.m) - num(x.m));
    if (ps.length >= 3) {
      lead.push(
        `都道府県別では、${list(ps.slice(0, 3).map((p) => `${res2.ref[p.l].td_name}（${f(p.m)}${unit}、${p.n}%）`))}の順に多く処方されています。`,
      );
    }
  }

  // 推移
  const trend = [];
  if (years.length >= 2) {
    const a = years[0];
    const rate = (x, y) => (x > 0 ? ((y - x) / x) * 100 : null);
    const r = rate(num(a.val.pp), num(v.pp));
    if (r != null) {
      trend.push(
        `処方数は、${a.yrs}年度の${f(a.val.pp)}${unit}から${year}年度の${f(v.pp)}${unit}へ、${years.length - 1}年間で${b(signed(r))}となりました。`,
      );
    }
    const prev = years[years.length - 2];
    const r2 = rate(num(prev.val.pp), num(v.pp));
    if (years.length >= 3 && r2 != null) trend.push(`直近では、${prev.yrs}年度から${signed(r2)}です。`);
    const withP = years.filter((y) => num(y.val.pp) != null);
    const mx = [...withP].sort((x, y) => num(y.val.pp) - num(x.val.pp))[0];
    const mn = [...withP].sort((x, y) => num(x.val.pp) - num(y.val.pp))[0];
    if (withP.length >= 3 && mx.yrs !== mn.yrs) {
      trend.push(`${a.yrs}〜${year}年度で処方数が最も多かったのは${mx.yrs}年度（${f(mx.val.pp)}${unit}）、最も少なかったのは${mn.yrs}年度（${f(mn.val.pp)}${unit}）です。`);
    }
    const s0 = num(a.val.sl);
    const s1b = num(v.sl);
    if (s0 != null && s1b != null && s0 > 0) trend.push(`売上は、${a.yrs}年度の${yen(s0)}から${year}年度の${yen(s1b)}へ${signed(rate(s0, s1b))}です。`);
  }
  const sl = num(v.sl);
  const kpi = [
    { label: `処方数（${year}年度）`, value: f(v.pp), unit },
    sl != null && { label: '売上', value: yen(sl).replace(/(兆円|億円|万円|円)$/, ''), unit: yen(sl).match(/(兆円|億円|万円|円)$/)[0], note: `${year}年度` },
    sex > 0 && { label: '女性の割合', value: ((num(v.fs) / sex) * 100).toFixed(1), unit: '%', note: `男性 ${pct(num(v.ms), sex)}` },
    gy != null && gn != null && gy + gn > 0 && { label: '後発医薬品の割合', value: ((gy / (gy + gn)) * 100).toFixed(1), unit: '%', note: '処方数ベース' },
  ];
  return { year, lead, trend, kpi, plain: strip([lead[0], lead[1] || '', trend[0] || ''].join('')) };
}

/**
 * 入口ページ（/ndb）。rows: 薬効分類ごとの集計
 * [{ eid, enm, kbn, year, total, n, top: [{ name, id, sls }] }]
 */
export function ndbIndexInsight(rows) {
  const kbnName = { nai: '内服', gai: '外用', tyu: '注射' };
  const ok = (rows || []).filter((r) => r && r.total > 0);
  if (!ok.length) return { year: null, lead: [], kpi: [], groups: [], plain: '' };
  const year = Math.max(...ok.map((r) => r.year));
  const cur = ok.filter((r) => r.year === year);
  const total = cur.reduce((s, r) => s + r.total, 0);
  const groups = ['nai', 'gai', 'tyu']
    .map((k) => {
      const list1 = cur.filter((r) => r.kbn === k).sort((x, y) => y.total - x.total);
      return { kbn: k, name: kbnName[k], total: list1.reduce((s, r) => s + r.total, 0), rows: list1 };
    })
    .filter((g) => g.rows.length);
  const share = (v) => `${((v / total) * 100).toFixed(1)}%`;
  const C = (r) => `<<${r.enm}（${kbnName[r.kbn]}）|/ndb/${r.eid}>>`;
  const lead = [];
  lead.push(
    `${year}年度のNDBオープンデータに載っている処方薬の売上（処方数×薬価）を合計すると${b(yen(total))}です。` +
      `区分別では、${list(groups.map((g) => `${g.name}が${yen(g.total)}（${share(g.total)}）`))}です。`,
  );
  const top = [...cur].sort((x, y) => y.total - x.total).slice(0, 5);
  lead.push(`売上が多い薬効分類は、${list(top.map((r) => `${C(r)}の${yen(r.total)}`))}の順です。`);
  const drugs = cur
    .flatMap((r) => (r.top || []).map((t) => ({ ...t, kbn: r.kbn })))
    .sort((x, y) => y.sls - x.sls)
    .slice(0, 5);
  if (drugs.length >= 3) {
    lead.push(
      `成分（一般名）別では、${list(
        drugs.map((t) => `<<${t.name}|/ndb/prescription/sum_${t.id}>>（${kbnName[t.kbn]}、${yen(t.sls)}）`),
      )}の売上が多くなっています。`,
    );
  }
  const nGen = cur.reduce((s, r) => s + r.n, 0);
  lead.push(`薬効分類は${b(cur.length + '分類')}、成分はのべ${b(f(nGen) + '成分')}を載せています。下の一覧から薬効分類・効能・疾患ごとの順位表に進めます。`);
  const split = (v) => {
    const s = yen(v);
    const u = s.match(/(兆円|億円|万円|円)$/)[0];
    return { value: s.slice(0, -u.length), unit: u };
  };
  const kpi = [
    { label: '売上の合計', ...split(total), note: `${year}年度` },
    ...groups.map((g) => ({ label: g.name, ...split(g.total), note: `${share(g.total)}・${g.rows.length}分類` })),
  ];
  return { year, lead, kpi, groups, plain: strip(lead.slice(0, 2).join('')) };
}

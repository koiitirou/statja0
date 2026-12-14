// 病院ページの説明文（最新年度の要点）。ページ作成時に読む最新年度のデータ（_ssg.json）だけから作る。
// 記法は components/ui.js の rich と同じ（**強調**、{{病気名|DPCコード}}）。

const num = (v) => {
  const s = String(v ?? '').replace(/,/g, '').trim();
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};
const f = (n) => (n == null ? '' : Number(n).toLocaleString('ja-JP'));
const b = (t) => `**${t}**`;
const D = (c) => `{{${c.dis}|${c.did}}}`;
const list = (a) => a.join('、');

/**
 * @returns {{ year: string|null, lead: string[], basic: string[], plain: string }}
 *   lead: 治療実績の要点、basic: 入院・救急などの要点、plain: meta description 用（記法なし）
 */
export function hospitalInsight(ssg2) {
  const def = ssg2.def || {};
  const pref = def.td_name || def.short_name || '都道府県';
  const catYear = def.time_category ? def.time_category[def.time_category.length - 1] : null;
  const cat = catYear && ssg2.category ? ssg2.category[catYear] : null;
  const rows = (cat ? cat.categories : []).map((c) => ({ ...c, k: num(c.kll), ke: num(c.kes), a: num(c.ark), p: num(c.prk) }));
  const lead = [];

  const byCount = rows.filter((c) => c.k != null).sort((x, y) => y.k - x.k);
  if (byCount.length) {
    const top = byCount.slice(0, 3);
    const rk = (c) => {
      const t = [];
      if (c.p != null) t.push(`${pref}${c.p}位`);
      if (c.a != null) t.push(`全国${c.a}位`);
      return t.length ? `（${t.join('・')}）` : '';
    };
    lead.push(
      `${catYear}年度に治療実績（退院患者数）が多い病気は、` +
        top.map((c, i) => `${i + 1}位が${D(c)}の${b(f(c.k) + '件')}${rk(c)}`).join('、') +
        `です。集計の対象は${b(rows.length + '種類')}の病気です。`,
    );
  }

  const ranked = rows.filter((c) => c.a != null).sort((x, y) => x.a - y.a || (y.k ?? 0) - (x.k ?? 0));
  const top1 = ranked.filter((c) => c.a === 1);
  const top10 = ranked.filter((c) => c.a <= 10);
  if (top1.length) {
    lead.push(
      `全国1位の病気は${b(top1.length + '件')}で、${list(top1.slice(0, 5).map((c) => `${D(c)}（${f(c.k)}件）`))}${top1.length > 5 ? 'など' : ''}です。` +
        `全国10位以内は${b(top10.length + '件')}あります。`,
    );
  } else if (top10.length) {
    lead.push(
      `全国10位以内の病気は${b(top10.length + '件')}で、順位が高いのは${list(top10.slice(0, 5).map((c) => `${D(c)}（全国${c.a}位）`))}です。`,
    );
  } else if (ranked.length) {
    lead.push(`全国での順位が最も高い病気は、${list(ranked.slice(0, 3).map((c) => `${D(c)}（全国${f(c.a)}位）`))}です。`);
  }

  const pref1 = rows.filter((c) => c.p === 1).sort((x, y) => (y.k ?? 0) - (x.k ?? 0));
  if (pref1.length) {
    lead.push(
      `${pref}内で1位の病気は${b(pref1.length + '件')}です（${list(pref1.slice(0, 5).map((c) => D(c)))}${pref1.length > 5 ? 'など' : ''}）。`,
    );
  }

  // 診断分類ごとの合計
  const groups = {};
  byCount.forEach((c) => {
    const g = c.nic || c.nid_name;
    if (!g) return;
    groups[g] = (groups[g] || 0) + c.k;
  });
  const gs = Object.entries(groups).sort((x, y) => y[1] - x[1]);
  const total = byCount.reduce((s, c) => s + c.k, 0);
  if (gs.length >= 3 && total > 0) {
    lead.push(
      `診断分類ごとに合計すると、${list(gs.slice(0, 3).map(([g, v]) => `${g}が${b(f(v) + '件')}（${((v / total) * 100).toFixed(1)}%）`))}の順に多くなっています。`,
    );
  }

  const bySurgery = rows.filter((c) => c.ke != null && c.ke > 0).sort((x, y) => y.ke - x.ke);
  if (bySurgery.length) {
    lead.push(`手術ありの件数が多い病気は、${list(bySurgery.slice(0, 3).map((c) => `${D(c)}（${f(c.ke)}件）`))}です。`);
  }

  // 入院・救急など（基本情報）
  const basicYear = def.time_basic ? def.time_basic[def.time_basic.length - 1] : null;
  const bs = basicYear && ssg2.basic ? ssg2.basic[basicYear] : null;
  const basic = [];
  if (bs) {
    const t = (v) => String(v ?? '').trim();
    const p1 = [];
    if (bs.ambulance && t(bs.ambulance.apn)) p1.push(`入院患者数は1ヶ月あたり${b(f(num(bs.ambulance.apn)) + '件')}`);
    if (bs.bed && bs.bed.bll != null) p1.push(`総病床は${b(f(num(bs.bed.bll)) + '床')}（うちDPC病床${f(num(bs.bed.dpb))}床）`);
    if (p1.length) basic.push(`${basicYear}年度の${p1.join('、')}です。`);
    const p2 = [];
    if (bs.ambulance && t(bs.ambulance.amn)) p2.push(`救急車による搬送が1ヶ月あたり${t(bs.ambulance.amn)}件（入院の${t(bs.ambulance.amr)}%）`);
    if (bs.emergent && t(bs.emergent.e1n)) p2.push(`予定外入院が${t(bs.emergent.e1n)}件（${t(bs.emergent.e1r)}%）`);
    if (bs.referrel && t(bs.referrel.rfn)) p2.push(`他院よりの紹介入院が${t(bs.referrel.rfn)}件（${t(bs.referrel.rfr)}%）`);
    if (p2.length) basic.push(`入院のきっかけ別では、${p2.join('、')}です。`);
    const p3 = [];
    if (bs.discharge && t(bs.discharge.d01)) {
      const home = ['d01', 'd02', 'd03'].reduce((s, k) => s + (num(bs.discharge[k]) || 0), 0);
      p3.push(`家庭への退院が${home.toFixed(1)}%`);
      if (t(bs.discharge.d04)) p3.push(`他の病院・診療所への転院が${t(bs.discharge.d04)}%`);
    }
    if (bs.readmission && t(bs.readmission.r01)) p3.push(`再入院の割合は${t(bs.readmission.r01)}%`);
    if (p3.length) basic.push(`退院後は、${p3.join('、')}です。`);
  }

  const strip = (s) => s.replace(/\{\{([^|}]+)\|[^}]+\}\}/g, '$1').replace(/\*\*/g, '');
  return { year: catYear || basicYear, lead, basic, plain: strip([...lead.slice(0, 2), ...basic.slice(0, 1)].join('')) };
}

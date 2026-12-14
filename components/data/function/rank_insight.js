// 患者数・在院日数・病床数などの病院ランキング（/patient /zaiin /bed）の説明文。
// ページ作成時に読む最新年度の表（row1）だけから作る。記法は components/ui.js の rich と同じ（**強調**、[[病院名|ID]]）。

const num = (v) => {
  const s = String(v ?? '').replace(/,/g, '').trim();
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};
const f = (n, d = 0) => (n == null ? '' : Number(n).toLocaleString('ja-JP', { minimumFractionDigits: d, maximumFractionDigits: d }));
const b = (t) => `**${t}**`;
const list = (a) => a.join('、');
const H = (r) => `[[${r.hs2[0]}|${r.hs2[1]}]]（${r.shn}）`;
const top = (rows, key, n = 3, asc = false) =>
  rows
    .filter((r) => num(r[key]) != null)
    .sort((x, y) => (asc ? num(x[key]) - num(y[key]) : num(y[key]) - num(x[key])))
    .slice(0, n);
// 都道府県ごとの合計の上位
const byPref = (rows, key) => {
  const m = {};
  rows.forEach((r) => {
    const v = num(r[key]);
    if (v != null && r.shn) m[r.shn] = (m[r.shn] || 0) + v;
  });
  return Object.entries(m).sort((x, y) => y[1] - x[1]);
};
// 月平均の入院患者数（apn）で重みづけした平均
const wavg = (rows, key) => {
  let s = 0;
  let w = 0;
  rows.forEach((r) => {
    const v = num(r[key]);
    const a = num(r.apn);
    if (v != null && a != null && a > 0) {
      s += v * a;
      w += a;
    }
  });
  return w > 0 ? s / w : null;
};

export function rankInsight({ category2, ssg2, mdn, columns1 }) {
  const rows = (ssg2 && ssg2.row1) || [];
  const year = ssg2 && ssg2.time1;
  const lead = [];
  const kpi = [];
  if (!rows.length) return { year, lead, kpi, plain: '' };
  const head = `${year}年度`;

  if (category2 === 'patient') {
    const rs = rows.filter((r) => num(r.all) > 0);
    const total = rs.reduce((s, r) => s + num(r.all), 0);
    const t = top(rs, 'all');
    lead.push(`${head}に${mdn}の患者数が多い病院は、${list(t.map((r, i) => `${i + 1}位が${H(r)}の${b(f(num(r.all)) + '人')}`))}です。`);
    lead.push(`${mdn}の患者がいる病院は${b(f(rs.length) + '病院')}で、患者数の合計は${b(f(total) + '人')}です。上位10病院で全体の${((top(rs, 'all', 10).reduce((s, r) => s + num(r.all), 0) / total) * 100).toFixed(1)}%を占めます。`);
    const ty = top(rs, 'yes');
    if (ty.length && num(ty[0].yes) > 0) lead.push(`手術ありの患者数が多いのは、${list(ty.map((r) => `${H(r)}の${f(num(r.yes))}人`))}です。`);
    const ps = byPref(rs, 'all');
    if (ps.length >= 3) lead.push(`都道府県別に合計すると、${list(ps.slice(0, 3).map(([p, v]) => `${p}（${f(v)}人、${((v / total) * 100).toFixed(1)}%）`))}の順に多くなっています。`);
    kpi.push({ label: `患者数の合計（${year}年度）`, value: f(total), unit: '人' }, { label: '病院数', value: f(rs.length), unit: '病院' }, t[0] && { label: '1位の病院の患者数', value: f(num(t[0].all)), unit: '人', note: t[0].hs2[0] });
  } else if (category2 === 'zaiin') {
    const rs = rows.filter((r) => num(r.num) > 0 && num(r.me0) != null);
    const total = rs.reduce((s, r) => s + num(r.num), 0);
    const mean = rs.reduce((s, r) => s + num(r.me0) * num(r.num), 0) / (total || 1);
    lead.push(`${head}の${mdn}の在院日数は、対象の${b(f(rs.length) + '病院')}を患者数で重みづけして平均すると${b(mean.toFixed(1) + '日')}です。`);
    const t = top(rs, 'num');
    lead.push(`患者数が多い病院は、${list(t.map((r) => `${H(r)}（${f(num(r.num))}人、平均${num(r.me0).toFixed(1)}日）`))}です。`);
    const big = rs.filter((r) => num(r.num) >= 100);
    if (big.length >= 6) {
      lead.push(`患者数100人以上の${f(big.length)}病院のうち、平均在院日数が短いのは${list(top(big, 'me0', 3, true).map((r) => `${H(r)}（${num(r.me0).toFixed(1)}日）`))}、長いのは${list(top(big, 'me0').map((r) => `${H(r)}（${num(r.me0).toFixed(1)}日）`))}です。`);
    }
    lead.push('在院日数指標は、全国と同じ患者構成だった場合の在院日数を全国平均と比べた値で、1より大きいほど在院日数が短いことを表します。');
    kpi.push({ label: `平均在院日数（${year}年度）`, value: mean.toFixed(1), unit: '日', note: '患者数で重みづけ' }, { label: '病院数', value: f(rs.length), unit: '病院' }, { label: '患者数の合計', value: f(total), unit: '人' });
  } else if (category2 === 'bed') {
    const rs = rows.filter((r) => num(r.bll) > 0);
    const total = rs.reduce((s, r) => s + num(r.bll), 0);
    const dpc = rs.reduce((s, r) => s + (num(r.dpb) || 0), 0);
    const t = top(rs, 'bll');
    lead.push(`${head}に総病床数が多い病院は、${list(t.map((r, i) => `${i + 1}位が${H(r)}の${b(f(num(r.bll)) + '床')}`))}です。`);
    lead.push(`集計の対象は${b(f(rs.length) + '病院')}で、総病床の合計は${b(f(total) + '床')}、うちDPC病床は${f(dpc)}床（${((dpc / total) * 100).toFixed(1)}%）です。1病院あたりの平均は${f(total / rs.length)}床です。`);
    const n500 = rs.filter((r) => num(r.bll) >= 500).length;
    const n100 = rs.filter((r) => num(r.bll) < 100).length;
    lead.push(`500床以上の病院は${f(n500)}、100床未満の病院は${f(n100)}あります。`);
    const ps = byPref(rs, 'bll');
    if (ps.length >= 3) lead.push(`都道府県別の総病床数は、${list(ps.slice(0, 3).map(([p, v]) => `${p}（${f(v)}床）`))}の順に多くなっています。`);
    kpi.push({ label: `総病床の合計（${year}年度）`, value: f(total), unit: '床' }, { label: '病院数', value: f(rs.length), unit: '病院' }, { label: '500床以上の病院', value: f(n500), unit: '病院' }, { label: '1病院あたりの平均', value: f(total / rs.length), unit: '床' });
  } else {
    // 救急搬送・予定外入院・紹介入院（月平均の件数と割合）、転帰・再入院・入院経路・退院先（割合）
    const cols = [];
    (columns1 || []).forEach((c) => (c.columns ? c.columns.forEach((x) => cols.push({ ...x, group: c.Header })) : null));
    const isCount = (k) => /n$/.test(k) && !/^(o|r|h|d)\d/.test(k);
    const counts = cols.filter((c) => isCount(c.accessor));
    const rates = cols.filter((c) => !isCount(c.accessor));
    const hospitals = rows.filter((r) => num(r.apn) > 0).length || rows.length;
    counts.forEach((c) => {
      const t = top(rows, c.accessor);
      const total = rows.reduce((s, r) => s + (num(r[c.accessor]) || 0), 0);
      const rate = cols.find((x) => x.group === c.group && !isCount(x.accessor));
      if (!t.length) return;
      lead.push(`${head}に${c.group}（${c.Header}）が多い病院は、${list(t.map((r, i) => `${i + 1}位が${H(r)}の${b(f(num(r[c.accessor]), 1) + '件')}${rate && num(r[rate.accessor]) != null ? `（入院の${num(r[rate.accessor]).toFixed(1)}%）` : ''}`))}です。`);
      const ps = byPref(rows, c.accessor);
      lead.push(`全国の合計は1ヶ月あたり${b(f(total) + '件')}で、都道府県別では${list(ps.slice(0, 3).map(([p, v]) => `${p}（${f(v)}件）`))}の順に多くなっています。`);
      kpi.push({ label: `${c.group}（月平均の合計）`, value: f(total), unit: '件', note: `${year}年度` });
    });
    if (rates.length) {
      const av = rates.map((c) => ({ c, v: wavg(rows, c.accessor) })).filter((x) => x.v != null);
      if (av.length && !counts.length) {
        lead.push(`${head}の${mdn}を、入院患者数で重みづけして全病院で平均すると、${list(av.map((x) => `${x.c.Header}が${b(x.v.toFixed(1) + '%')}`))}です。`);
        const main = av[0];
        const big = rows.filter((r) => num(r.apn) >= 300);
        if (big.length >= 6) {
          lead.push(`入院患者数が月300人以上の${f(big.length)}病院のうち、${main.c.Header}の割合が高いのは${list(top(big, main.c.accessor).map((r) => `${H(r)}（${num(r[main.c.accessor]).toFixed(1)}%）`))}、低いのは${list(top(big, main.c.accessor, 3, true).map((r) => `${H(r)}（${num(r[main.c.accessor]).toFixed(1)}%）`))}です。`);
        }
        av.slice(0, 3).forEach((x) => kpi.push({ label: x.c.Header, value: x.v.toFixed(1), unit: '%', note: '全病院の平均' }));
      } else if (av.length) {
        lead.push(`入院患者数で重みづけした全病院の平均は、${list(av.map((x) => `${x.c.group}の${x.c.Header}が${x.v.toFixed(1)}%`))}です。`);
      }
    }
    kpi.push({ label: '病院数', value: f(hospitals), unit: '病院' });
  }
  const strip = (s) => s.replace(/\[\[([^|\]]+)\|[^\]]+\]\]/g, '$1').replace(/\*\*/g, '');
  return { year, lead, kpi: kpi.filter(Boolean).slice(0, 4), plain: strip(lead.slice(0, 2).join('')) };
}

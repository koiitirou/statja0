// 国別ページ（/country）と人口ピラミッド（/pyramid）の説明文。ページ作成時に読むデータだけから作る。
// 記法は components/ui.js の rich と同じ（**強調**、<<名前|パス>>）。

const num = (v) => {
  const s = String(v ?? '').replace(/,/g, '').trim();
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};
const f = (n, d = 0) => (n == null ? '' : Number(n).toLocaleString('ja-JP', { minimumFractionDigits: d, maximumFractionDigits: d }));
const b = (t) => `**${t}**`;
const list = (a) => a.join('、');
const strip = (s) => s.replace(/<<([^|>]+)\|[^>]+>>/g, '$1').replace(/\*\*/g, '');
// 大きな数を 兆・億・万 で読む
export const big = (n) => {
  const a = Math.abs(n);
  if (a >= 1e12) return `${f(n / 1e12, 2)}兆`;
  if (a >= 1e8) return `${f(n / 1e8, a >= 1e10 ? 0 : 2)}億`;
  if (a >= 1e4) return `${f(n / 1e4, a >= 1e6 ? 0 : 1)}万`;
  return f(n);
};

// 国別：rn3_100 の data（{c 分類, t 統計名, v 値, r [順位, 指標コード], y 年}）
export function countryInsight(data, name) {
  const rows = (data || []).filter((r) => r && r.r && num(r.v) != null);
  const lead = [];
  const kpi = [];
  if (!rows.length) return { lead, kpi, plain: '' };
  const get = (code) => rows.find((r) => r.r[1] === code);
  const L = (r, label) => `<<${label || r.t}|/world/${r.r[1]}>>`;
  const rank = (r) => (num(r.r[0]) != null ? `世界${r.r[0]}位` : '');

  const pop = get('SP_POP_TOTL');
  const gdp = get('NY_GDP_MKTP_CD');
  const pc = get('NY_GDP_PCAP_CD');
  const le = get('SP_DYN_LE00_IN');
  const area = get('AG_SRF_TOTL_K2');
  const tfr = get('SP_DYN_TFRT_IN');
  const s1 = [];
  if (pop) s1.push(`${L(pop, '総人口')}は${b(big(num(pop.v)) + '人')}（${pop.y}年、${rank(pop)}）`);
  if (area) s1.push(`${L(area, '総面積')}は${f(num(area.v))}平方キロメートル（${rank(area)}）`);
  if (s1.length) lead.push(`${name}の${list(s1)}です。`);
  const s2 = [];
  if (gdp) s2.push(`${L(gdp, '国内総生産（GDP）')}は${b(big(num(gdp.v)) + 'ドル')}（${gdp.y}年、${rank(gdp)}）`);
  if (pc) s2.push(`${L(pc, '1人当たりGDP')}は${f(num(pc.v))}ドル（${rank(pc)}）`);
  if (s2.length) lead.push(`経済では、${list(s2)}です。`);
  const s3 = [];
  if (le) s3.push(`${L(le, '平均寿命')}は${b(num(le.v) + '年')}（${rank(le)}）`);
  if (tfr) s3.push(`${L(tfr, '合計特殊出生率')}は${num(tfr.v)}（${rank(tfr)}）`);
  if (s3.length) lead.push(`${list(s3)}です。`);

  const ranked = rows.filter((r) => num(r.r[0]) != null).sort((x, y) => num(x.r[0]) - num(y.r[0]));
  if (ranked.length >= 5) {
    lead.push(`主な${rows.length}の統計のうち、世界での順位が高いのは、${list(ranked.slice(0, 5).map((r) => `${L(r)}（${r.r[0]}位）`))}です。`);
    const top10 = ranked.filter((r) => num(r.r[0]) <= 10).length;
    if (top10 > 0) lead.push(`世界10位以内の統計は${b(top10 + '項目')}あります。`);
  }
  if (pop) kpi.push({ label: `総人口（${pop.y}年）`, value: big(num(pop.v)), unit: '人', note: rank(pop) });
  if (gdp) kpi.push({ label: `GDP（${gdp.y}年）`, value: big(num(gdp.v)), unit: 'ドル', note: rank(gdp) });
  if (pc) kpi.push({ label: '1人当たりGDP', value: f(num(pc.v)), unit: 'ドル', note: rank(pc) });
  if (le) kpi.push({ label: `平均寿命（${le.y}年）`, value: String(num(le.v)), unit: '年', note: rank(le) });
  return { lead, kpi, plain: strip(lead.slice(0, 3).join('')) };
}

// 人口ピラミッド：yr5out の配列（{yrs, val:{pp 総人口, ct:{y 年少, m 生産年齢, o 高齢}, dt:[{l 年齢, m 男, f 女}]}}）
export function pyramidInsight(e0, name, thisYear) {
  const lead = [];
  const kpi = [];
  const ys = (e0 || []).filter((v) => v && v.val && num(v.val.pp) != null);
  if (!ys.length) return { year: null, lead, kpi, plain: '' };
  const cy = thisYear || new Date().getFullYear();
  // 画面の初期表示と同じ決め方（今年、無ければ5年きざみの直近、無ければ最初の年）
  const base = ys.find((v) => v.yrs == cy) || ys.find((v) => v.yrs == cy - (cy % 5)) || ys[0];
  const year = base.yrs;
  const pp = num(base.val.pp);
  const share = (v, k) => (v.val.ct && num(v.val.pp) > 0 ? (num(v.val.ct[k]) / num(v.val.pp)) * 100 : null);
  const est = Number(year) > cy ? '（推計）' : '';

  let s1 = `${year}年の${name}の総人口は${b(big(pp) + '人')}${est}です。`;
  if (base.val.ct) s1 += `年少人口（0〜14歳）が${share(base, 'y').toFixed(1)}%、生産年齢人口（15〜64歳）が${share(base, 'm').toFixed(1)}%、高齢者人口（65歳以上）が${b(share(base, 'o').toFixed(1) + '%')}を占めます。`;
  lead.push(s1);

  if (Array.isArray(base.val.dt)) {
    const ms = base.val.dt.reduce((s, a) => s + (num(a.m) || 0), 0);
    const fs = base.val.dt.reduce((s, a) => s + (num(a.f) || 0), 0);
    const ages = base.val.dt.map((a) => ({ l: a.l, n: (num(a.m) || 0) + (num(a.f) || 0) })).sort((x, y) => y.n - x.n);
    if (ms + fs > 0 && ages.length >= 3) {
      lead.push(`男性は${big(ms)}人、女性は${big(fs)}人で、人口が最も多い年齢層は${b(ages[0].l + '歳')}（${big(ages[0].n)}人）、次いで${ages[1].l}歳、${ages[2].l}歳です。`);
    }
  }
  const first = ys[0];
  const last = ys[ys.length - 1];
  const peak = ys.reduce((a, v) => (num(v.val.pp) > num(a.val.pp) ? v : a), ys[0]);
  if (first.yrs != year) {
    const ch = ((pp - num(first.val.pp)) / num(first.val.pp)) * 100;
    lead.push(`${first.yrs}年の${big(num(first.val.pp))}人と比べると、${ch >= 0 ? '+' : ''}${ch.toFixed(1)}%です。`);
  }
  if (peak.yrs == last.yrs && last.yrs != year) {
    lead.push(`総人口は${last.yrs}年まで増え続け、${last.yrs}年には${big(num(last.val.pp))}人になる見通しです。`);
  } else if (peak.yrs != year || last.yrs != year) {
    let s = `${first.yrs}〜${last.yrs}年で総人口が最も多いのは${b(peak.yrs + '年')}の${big(num(peak.val.pp))}人です。`;
    if (last.yrs != year && Number(last.yrs) > cy) {
      const ch = ((num(last.val.pp) - pp) / pp) * 100;
      s += `${last.yrs}年には${big(num(last.val.pp))}人（${year}年から${ch >= 0 ? '+' : ''}${ch.toFixed(1)}%）になる見通しです。`;
    }
    lead.push(s);
  }
  if (base.val.ct && first.val.ct && last.val.ct && first.yrs != last.yrs) {
    const parts = [`${first.yrs}年の${share(first, 'o').toFixed(1)}%`];
    if (first.yrs != year && last.yrs != year) parts.push(`${year}年の${share(base, 'o').toFixed(1)}%`);
    parts.push(`${last.yrs}年の${share(last, 'o').toFixed(1)}%`);
    lead.push(`高齢者人口（65歳以上）の割合は、${parts.join('、')}と推移します。`);
  }
  kpi.push({ label: `総人口（${year}年）`, value: big(pp), unit: '人' });
  if (base.val.ct) {
    kpi.push({ label: '高齢者人口（65歳以上）', value: share(base, 'o').toFixed(1), unit: '%', note: `${big(num(base.val.ct.o))}人` });
    kpi.push({ label: '年少人口（0〜14歳）', value: share(base, 'y').toFixed(1), unit: '%', note: `${big(num(base.val.ct.y))}人` });
  }
  kpi.push({ label: '人口のピーク', value: String(peak.yrs), unit: '年', note: `${big(num(peak.val.pp))}人` });
  return { year, lead, kpi, plain: strip(lead.slice(0, 2).join('')) };
}

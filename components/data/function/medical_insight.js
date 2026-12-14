// 医科診療行為の個別ページの説明文（最新年度）。ページ作成時に読むデータだけから作る。
// 記法は components/ui.js の rich と同じ（**強調**）。
import prefs from '@/components/prefecture_list2.json';

const num = (v) => {
  const s = String(v ?? '').replace(/,/g, '').trim();
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};
const f = (n) => (n == null ? '' : Math.round(Number(n)).toLocaleString('ja-JP'));
const b = (t) => `**${t}**`;
const list = (a) => a.join('、');
const pct = (a, t) => (t > 0 && a != null ? `${((a / t) * 100).toFixed(1)}%` : null);
const yen = (n) => {
  if (Math.abs(n) >= 1e12) return `${(n / 1e12).toFixed(2)}兆円`;
  if (Math.abs(n) >= 1e8) return `${(n / 1e8).toLocaleString('ja-JP', { maximumFractionDigits: 1 })}億円`;
  if (Math.abs(n) >= 1e4) return `${Math.round(n / 1e4).toLocaleString('ja-JP')}万円`;
  return `${f(n)}円`;
};

export function medicalInsight(res2) {
  const def = res2.def || {};
  const dat = res2.dat || {};
  const pre = res2.pre || {};
  const year = def.yrs;
  const name = def.nm;
  const total = num(dat.pp) ?? num(pre.pf);
  const lead = [];
  if (total == null) return { year, lead, kpi: [], plain: '' };

  const ten = num(def.ten);
  let s1 = `${year}年度の${name}の算定回数は${b(f(total) + '回')}でした。`;
  if (ten != null && ten > 0) s1 += `点数は${f(ten)}点（1点10円）で、算定回数×点数で計算した金額は約${b(yen(total * ten * 10))}です。`;
  lead.push(s1);

  const ms = num(dat.ms);
  const fs = num(dat.fs);
  if (ms != null && fs != null && ms + fs > 0) {
    lead.push(`男女別では、男性が${pct(ms, ms + fs)}、女性が${pct(fs, ms + fs)}で、${b(fs >= ms ? '女性' : '男性')}のほうが多く算定されています。`);
  }
  if (Array.isArray(dat.dt)) {
    const ages = dat.dt.map((a) => ({ l: a.l, n: (num(a.m) || 0) + (num(a.f) || 0) })).filter((a) => a.n > 0);
    const tot = ages.reduce((s, a) => s + a.n, 0);
    if (ages.length >= 3 && tot > 0) {
      const top = [...ages].sort((x, y) => y.n - x.n).slice(0, 3);
      lead.push(`年齢別では、${list(top.map((a) => `${a.l}歳が${pct(a.n, tot)}`))}の順に多くなっています。`);
      const old = ages.filter((a) => parseInt(a.l, 10) >= 65).reduce((s, a) => s + a.n, 0);
      const young = ages.filter((a) => parseInt(a.l, 10) < 15).reduce((s, a) => s + a.n, 0);
      lead.push(`65歳以上が${b(pct(old, tot))}、15歳未満が${pct(young, tot)}を占めます。`);
    }
  }
  if (Array.isArray(pre.dt)) {
    const ps = pre.dt.filter((p) => prefs[p.l] && p.l !== 's00' && num(p.m) != null).sort((x, y) => num(y.m) - num(x.m));
    if (ps.length >= 6) {
      lead.push(
        `都道府県別では、${list(ps.slice(0, 3).map((p) => `${prefs[p.l].tln}（${f(p.m)}回、${p.n}%）`))}の順に多く、` +
          `少ないのは${list(ps.slice(-3).reverse().map((p) => `${prefs[p.l].tln}（${f(p.m)}回）`))}です。`,
      );
    }
  }
  const kpi = [
    { label: `算定回数（${year}年度）`, value: f(total), unit: '回' },
    ten != null && ten > 0 && { label: '点数', value: f(ten), unit: '点', note: `1回あたり ${f(ten * 10)}円` },
    ms != null && fs != null && ms + fs > 0 && { label: '女性の割合', value: ((fs / (ms + fs)) * 100).toFixed(1), unit: '%', note: `男性 ${pct(ms, ms + fs)}` },
    ten != null && ten > 0 && (() => {
      const y = yen(total * ten * 10);
      return { label: '金額（算定回数×点数）', value: y.replace(/(兆円|億円|万円|円)$/, ''), unit: y.match(/(兆円|億円|万円|円)$/)[0], note: `${year}年度` };
    })(),
  ];
  return { year, lead, kpi, plain: lead.slice(0, 2).join('').replace(/\*\*/g, '') };
}

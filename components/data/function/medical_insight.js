// 医科診療行為の個別ページの説明文（最新年度）。ページ作成時に読むデータだけから作る。
// 記法は components/ui.js の rich と同じ（**強調**、<<名前|パス>>）。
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
export const yen = (n) => {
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

const signed = (n, d = 1) => `${n > 0 ? '+' : ''}${Number(n).toFixed(d)}%`;
const strip = (s) => s.replace(/<<([^|>]+)\|[^>]+>>/g, '$1').replace(/\*\*/g, '');
const rate = (x, y) => (x > 0 && y != null ? ((y - x) / x) * 100 : null);
// 数字タイル用に「12.3」と「億円」に分ける
const split = (v) => {
  const s = yen(v);
  const u = s.match(/(兆円|億円|万円|円)$/)[0];
  return { value: s.slice(0, -u.length), unit: u };
};
const count = (n) => {
  if (n >= 1e8) return { value: (n / 1e8).toLocaleString('ja-JP', { maximumFractionDigits: 1 }), unit: '億回' };
  if (n >= 1e4) return { value: Math.round(n / 1e4).toLocaleString('ja-JP'), unit: '万回' };
  return { value: f(n), unit: '回' };
};
const countText = (n) => {
  const c = count(n);
  return c.value + c.unit;
};

/** 個別ページの「推移の要点」。ts: medical_ts/<コード>.json（全年度）。文字だけをページに入れる */
export function medicalTrendInsight(ts) {
  const years = [...((ts && ts.dat) || [])].filter((x) => x && x.val && num(x.val.pp) != null).sort((x, y) => x.yrs - y.yrs);
  if (years.length < 2) return [];
  const a = years[0];
  const z = years[years.length - 1];
  const out = [];
  const r = rate(num(a.val.pp), num(z.val.pp));
  if (r != null) out.push(`算定回数は、${a.yrs}年度の${f(a.val.pp)}回から${z.yrs}年度の${f(z.val.pp)}回へ、${years.length - 1}年間で${b(signed(r))}となりました。`);
  const prev = years[years.length - 2];
  const r2 = rate(num(prev.val.pp), num(z.val.pp));
  if (years.length >= 3 && r2 != null) out.push(`直近では、${prev.yrs}年度から${signed(r2)}です。`);
  const mx = [...years].sort((x, y) => num(y.val.pp) - num(x.val.pp))[0];
  const mn = [...years].sort((x, y) => num(x.val.pp) - num(y.val.pp))[0];
  if (years.length >= 3 && mx.yrs !== mn.yrs) {
    out.push(`${a.yrs}〜${z.yrs}年度で算定回数が最も多かったのは${mx.yrs}年度（${f(mx.val.pp)}回）、最も少なかったのは${mn.yrs}年度（${f(mn.val.pp)}回）です。`);
  }
  const t0 = num(a.tn);
  const t1 = num(z.tn);
  if (t0 != null && t1 != null && t0 > 0 && t1 > 0) {
    out.push(
      t0 === t1
        ? `点数は${a.yrs}年度も${z.yrs}年度も${f(t1)}点です。`
        : `点数は、${a.yrs}年度の${f(t0)}点から${z.yrs}年度の${f(t1)}点に変わりました。`,
    );
    const s0 = num(a.val.pp) * t0 * 10;
    const s1 = num(z.val.pp) * t1 * 10;
    if (s0 > 0) out.push(`算定回数×点数で計算した金額は、${a.yrs}年度の${yen(s0)}から${z.yrs}年度の${yen(s1)}へ${signed(rate(s0, s1))}です。`);
  }
  return out;
}

/**
 * 区分ページ・分類ページ。res: 最新年度の順位表（rows: [{mid, nm, ten, cnt, sales, yoy}]、区分は subs も）
 * name: 区分名・分類名
 */
export function medicalGroupInsight(res, name) {
  const def = res.def || {};
  const year = def.yrs;
  const rows = (res.rows || []).filter((r) => num(r.cnt) != null).sort((x, y) => y.cnt - x.cnt);
  if (!rows.length) return { year, lead: [], kpi: [], plain: '' };
  const M = (r) => `<<${r.nm}|/medical/${r.mid}>>`;
  const chg = (r) => (num(r.yoy) == null ? '' : `、前年比${signed(r.yoy)}`);
  const lead = [];
  const top = rows.slice(0, 3);
  lead.push(
    rows.length === 1
      ? `${year}年度の${name}の診療行為は${M(rows[0])}の1件で、算定回数は${b(f(rows[0].cnt) + '回')}${chg(rows[0]) && `（${chg(rows[0]).slice(1)}）`}です。`
      : `${year}年度の${name}で算定回数が多い診療行為は、${list(top.map((r, i) => `${i + 1}位が${M(r)}の${b(f(r.cnt) + '回')}${chg(r) && `（${chg(r).slice(1)}）`}`))}です。`,
  );
  const withSales = rows.filter((r) => num(r.sales) != null && r.sales > 0).sort((x, y) => y.sales - x.sales);
  const total = withSales.reduce((s, r) => s + r.sales, 0);
  const cnt = rows.reduce((s, r) => s + r.cnt, 0);
  if (total > 0) {
    lead.push(
      `算定回数×点数（1点10円）で計算した売上の合計は${b(yen(total))}で、${list(
        withSales.slice(0, 3).map((r) => `${M(r)}（${yen(r.sales)}、${((r.sales / total) * 100).toFixed(1)}%）`),
      )}${withSales.length > 1 ? 'の順に多くなっています' : 'です'}。集計の対象は${b(rows.length + '件')}の診療行為です。`,
    );
  }
  // 前年より伸びた・減った診療行為（算定回数が上位半分のものから。多い区分では上位50件まで）
  const movers = rows.slice(0, Math.max(5, Math.min(50, Math.ceil(rows.length / 2)))).filter((r) => num(r.yoy) != null);
  if (movers.length >= 4) {
    const up = [...movers].sort((x, y) => y.yoy - x.yoy)[0];
    const down = [...movers].sort((x, y) => x.yoy - y.yoy)[0];
    if (up.yoy > 0 && down.yoy < 0) {
      lead.push(`算定回数の多い診療行為のうち、前年から最も増えたのは${M(up)}（${signed(up.yoy)}）、最も減ったのは${M(down)}（${signed(down.yoy)}）です。`);
    }
  }
  const high = rows.filter((r) => num(r.ten) != null && r.ten > 0).sort((x, y) => y.ten - x.ten);
  if (high.length >= 3) lead.push(`1回あたりの点数が高いのは、${list(high.slice(0, 3).map((r) => `${M(r)}（${f(r.ten)}点）`))}です。`);
  const subs = res.subs || [];
  if (subs.length > 1) lead.push(`${name}は${b(subs.length + '分類')}に分かれています。下の一覧から、分類ごとの順位表に進めます。`);
  const kpi = [
    total > 0 && { label: '売上の合計（試算）', ...split(total), note: `${year}年度・算定回数×点数` },
    { label: '算定回数の合計', ...count(cnt), note: `${year}年度` },
    { label: '診療行為', value: f(rows.length), unit: '件', note: subs.length > 1 ? `${subs.length}分類` : def.sec || '' },
    { label: '算定回数1位', ...count(rows[0].cnt), note: rows[0].nm },
  ];
  return { year, lead, kpi, plain: strip(lead.slice(0, 2).join('')) };
}

/** 入口ページ（/medical）。root: medical_tree/root.json（区分ごとの年度別の算定回数・売上）。文字と最新年度の数字だけを返す */
export function medicalIndexInsight(root) {
  const years = (root && root.years) || [];
  const i = years.length - 1;
  const cats = ((root && root.cats) || [])
    .map((c) => ({ cat: c.cat, sec: c.sec, n: c.n, cnt: num(c.cnt[i]) || 0, sales: num(c.sales[i]) || 0, cnt0: num(c.cnt[i - 1]), sales0: num(c.sales[i - 1]), salesA: num(c.sales[0]) || 0 }))
    .filter((c) => c.cnt > 0);
  if (!cats.length) return { year: null, lead: [], kpi: [], groups: [], plain: '' };
  const year = years[i];
  const C = (c) => `<<${c.sec}|/medical/category/${c.cat}>>`;
  const total = cats.reduce((s, c) => s + c.sales, 0);
  const cnt = cats.reduce((s, c) => s + c.cnt, 0);
  const n = cats.reduce((s, c) => s + (c.n || 0), 0);
  const share = (v) => `${((v / total) * 100).toFixed(1)}%`;
  const bySales = [...cats].sort((x, y) => y.sales - x.sales);
  const byCnt = [...cats].sort((x, y) => y.cnt - x.cnt);
  const lead = [];
  lead.push(
    `${year}年度のNDBオープンデータに載っている医科診療行為は${b(cats.length + '区分')}・${b(f(n) + '件')}です。算定回数×点数（1点10円）で計算した売上を合計すると${b(yen(total))}になります。`,
  );
  lead.push(`売上が多い区分は、${list(bySales.slice(0, 5).map((c) => `${C(c)}の${yen(c.sales)}（${share(c.sales)}）`))}の順です。`);
  lead.push(`算定回数が多い区分は、${list(byCnt.slice(0, 3).map((c) => `${C(c)}の${countText(c.cnt)}`))}の順です。`);
  const moved = cats.filter((c) => c.sales0 > 0).map((c) => ({ ...c, r: rate(c.sales0, c.sales) }));
  const BIG = total / 100; // 小さい区分は動きが大きく出るので、売上が全体の1%以上の区分で比べる
  const big = moved.filter((c) => c.sales >= BIG);
  if (big.length >= 4) {
    const up = [...big].sort((x, y) => y.r - x.r)[0];
    const down = [...big].sort((x, y) => x.r - y.r)[0];
    if (up.r > 0 && down.r < 0) lead.push(`前年度と比べて売上が最も増えたのは${C(up)}（${signed(up.r)}）、最も減ったのは${C(down)}（${signed(down.r)}）です（売上が全体の1%以上の区分）。`);
  }
  const total0 = cats.reduce((s, c) => s + (c.sales0 || 0), 0);
  const totalA = cats.reduce((s, c) => s + c.salesA, 0);
  if (i >= 2 && totalA > 0) lead.push(`売上の合計は、${years[0]}年度の${yen(totalA)}から${year}年度の${yen(total)}へ、${i}年間で${b(signed(rate(totalA, total)))}となりました。`);
  const kpi = [
    { label: '売上の合計（試算）', ...split(total), note: `${year}年度・算定回数×点数` },
    { label: '算定回数の合計', ...count(cnt), note: `${year}年度` },
    { label: '診療行為', value: f(n), unit: '件', note: `${cats.length}区分` },
    total0 > 0 && { label: '売上の前年度比', value: signed(rate(total0, total)).replace('%', ''), unit: '%', note: `${years[i - 1]}年度 ${yen(total0)}` },
  ];
  const groups = [
    { title: '売上の多い区分', note: `合計${yen(total)}`, links: bySales.slice(0, 10).map((c, k) => ({ href: `/medical/category/${c.cat}`, label: `${k + 1}. ${c.sec}`, meta: yen(c.sales) })) },
    { title: '算定回数の多い区分', note: `合計${countText(cnt)}`, links: byCnt.slice(0, 10).map((c, k) => ({ href: `/medical/category/${c.cat}`, label: `${k + 1}. ${c.sec}`, meta: countText(c.cnt) })) },
    {
      title: '前年度から売上が伸びた区分',
      note: `${years[i - 1]}年度との比較`,
      links: [...moved].sort((x, y) => y.r - x.r).slice(0, 10).map((c, k) => ({ href: `/medical/category/${c.cat}`, label: `${k + 1}. ${c.sec}`, meta: signed(c.r) })),
    },
  ];
  return { year, lead, kpi, groups, plain: strip(lead.slice(0, 2).join('')) };
}

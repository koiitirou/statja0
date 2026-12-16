// 都道府県ランキングの自動文章（pref_insight.js の buildPrefInsight は野菜・果物で使う）。文章はすべて集計値の当てはめで、推測や理由の説明は含めない。
// 文中の記法： **強調** と <<名前|パス>>（リンク）
const num = (v) => {
  const s = String(v ?? '').replace(/,/g, '').trim();
  const n = Number(s);
  return s === '' || !Number.isFinite(n) ? null : n;
};
const nf = (v, d = 2) => new Intl.NumberFormat('ja-JP', { maximumFractionDigits: d }).format(v).replace(/^-(?=0(\.0+)?$)/, '').replace(/^-/, '−');
const b = (s) => `**${s}**`;
const link = (r) => `<<${r.name}|/prefecture/info/${r.sq}/category>>`;
const sum = (a) => a.reduce((x, y) => x + y, 0);
const desc = (k) => (x, y) => y[k] - x[k];
// 率の変化。2倍を超えたら「◯倍」と書く
const change = (from, to) => {
  const r = ((to - from) / from) * 100;
  if (Math.abs(r) < 0.05) return 'ほぼ横ばい';
  if (r >= 100) return `${(to / from).toFixed(1)}倍`;
  if (r > -100 && r <= -99.95) return 'ほぼ100%減';
  return `${Math.abs(r).toFixed(1)}%${r > 0 ? '増' : '減'}`;
};
const signedPct = (r) => r > -100 && r <= -99.95 ? 'ほぼ−100%' : `${r >= 0 ? '+' : '−'}${Math.abs(r).toFixed(1)}%`;

function rowsOf(d, y) {
  const t = d.tab && d.tab[y];
  if (!t || !Array.isArray(t.data)) return [];
  return t.data
    .map((r) => ({ rank: num(r.r), name: r.p[0], sq: r.p[1], v: num(Array.isArray(r.v) ? r.v[0] : r.v) }))
    .filter((r) => r.rank != null && r.v != null)
    .sort((a, c) => a.rank - c.rank);
}

/** 足し合わせて意味のある項目（人数・件数・金額の総額など）か */
function isTotal(title, unit, vmx) {
  if (/(当たり|あたり|一人|割合|比率|率$|率（|率・|密度|平均|中位|指数|体重|身長|世帯人員（|有業人員|普及度)/.test(title)) return false;
  // 金額は、総額なら桁が大きい。小さいものは1人・1世帯あたりの平均額なので足さない
  const money = { 円: 1e9, 百円: 1e7, 千円: 1e6, 万円: 1e5, 百万円: 1e3, 億円: 10 };
  if (unit in money) return vmx >= money[unit];
  return /^(人|千人|万人|件|戸･件|世帯|戸|住宅|棟|室|台|所|箇所|校|学級|園|館|店|社|法人|団体|団|組|施設|事業所|事業体|署|局|ha|km2|k㎡|㎡|m2|千m2|t|ﾄﾝ|千ﾄﾝ|kg|kl|KL|冊|点|床|回|頭|羽|隻|本|枚|個|契約|加入|泊|人泊|胎|10人|者|両|ｸﾗﾌﾞ|学級･講座|町村|事業場|km|千m3|m3|m3\/年度|m3\/日|千束|基|kw|MWh|Mwh|百万kwh|千MJ|万MJ|TJ|tCO2)$/.test(unit);
}
/** 人口あたりに直す意味のある項目か（人口そのもの・面積・自然は除く） */
const perCapitaOk = (title, unit, c1) =>
  c1 !== 'B' && !/^(ha|km2|k㎡|㎡|m2|千m2)$/.test(unit) && !/(総人口|人口総数|市町村|町村数|昼間人口|将来推計|面積|^人口|人口（|人口$|人口集中|日本人人口|市町村数|市区町村数)/.test(title);

/** 大きさの言い方。[大きいほう, 小さいほう] */
function words(title, unit, total) {
  if (total || /^(人|件|施設|所|校|園|館|床|台|冊|回)$/.test(unit) || /日数/.test(title)) return ['多い', '少ない'];
  if (/^(分|時間|秒|年)$/.test(unit)) return ['長い', '短い'];
  if (/^(%|％|‰|円|百円|千円|万円|円\/m2|℃|歳|倍)$/.test(unit) || /(率|割合|指数|比率)/.test(title)) return ['高い', '低い'];
  return ['大きい', '小さい'];
}

export function buildPrefInsightV2(d, { regions = {}, pop = null, c1 = '' } = {}) {
  const def = d.def;
  const tml = Array.isArray(def.tml) ? def.tml : [def.tml];
  const years = tml.map(String).filter((y) => d.tab && d.tab[y]);
  const last = years[years.length - 1];
  const prev = years[years.length - 2];
  const rows = rowsOf(d, last);
  if (rows.length < 3) return null;
  const unit = String(def.ut1 || '').trim();
  const title = String(def.tl1);
  const isPt = /^(%|％|‰)$/.test(unit); // 割合の差は「ポイント」で書く
  const total = isTotal(title, unit, num(def.vmx) ?? 0);
  // マイナスの値がある項目や、気温・年齢・時間・体格などは、増減を率にせず差で書く
  const hasNeg = years.some((y) => rowsOf(d, y).some((r) => r.v < 0));
  const isDiff = isPt || hasNeg || (!total && /^(℃|歳|年|分|時間|秒|cm|m|kg|-)$/.test(unit));
  const pt = unit === '%' || unit === '％' ? 'ポイント' : unit === '-' ? '' : unit;
  const [big, small] = words(title, unit, total);
  const val = (v) => `${nf(v)}${unit === '-' ? '' : unit}`;
  const n = rows.length;
  const avg = (v) => (total ? val(v) : `${nf(v, Math.abs(v) >= 1000 ? 0 : Math.abs(v) >= 100 ? 1 : 2)}${unit === '-' ? '' : unit}`); // 平均は細かすぎない桁で
  const x1 = (q) => `${q >= 100 ? nf(q, 0) : q.toFixed(1)}倍`;
  const top = rows[0];
  const bottom = rows[n - 1];
  const stat = (y) => {
    const s = (d.val && d.val[y]) || {};
    return { sum: num(s.sv), mean: num(s.mn), median: num(s.md) };
  };
  const st = stat(last);
  const overall = (y) => {
    const vs = rowsOf(d, y).map((r) => r.v);
    // 合計は公開している全国の値を使う（四捨五入した県の値を足すと、末尾が少しずれる）
    const pub = stat(y).sum;
    if (total && pub && vs.length && Math.abs(sum(vs) / pub - 1) < 0.01) return pub;
    return vs.length ? (total ? sum(vs) : sum(vs) / vs.length) : null;
  };
  const all = overall(last);
  const allLabel = total ? (n === 47 ? '全国の合計' : `${n}都道府県の合計`) : `${n}都道府県の平均`;

  // ============ 1. 最新年の要点
  const lead = [];
  const rankList = (list) =>
    list.map((r, i) => `${i > 0 && list[i - 1].rank === r.rank ? '同じく' : ''}${r.rank}位が${link(r)}（${b(val(r.v))}）`).join('、');
  const sameTop = rows.filter((r) => r.v === top.v);
  const sameLow = rows.filter((r) => r.v === bottom.v);
  if (top.v === bottom.v) {
    lead.push(`${last}年の「${title}」は、${n}都道府県すべてで${b(val(top.v))}です。`);
  } else {
    lead.push(
      sameTop.length > 3
        ? `${last}年の「${title}」は、${sameTop.length}都道府県が${b(val(top.v))}で1位に並んでいます。`
        : `${last}年の「${title}」は、${rankList(rows.slice(0, 3))}の順です。`,
    );
    const spread = top.v > 0 && bottom.v > 0 && !/(指数|℃)/.test(title + unit) && top.v / bottom.v >= 1.2 ? `1位は最下位の${b(x1(top.v / bottom.v))}です。` : `1位と最下位の差は${b(isPt ? `${nf(top.v - bottom.v)}${pt}` : val(top.v - bottom.v))}です。`;
    lead.push(
      (sameLow.length > 3
        ? `最も${small}のは${b(val(bottom.v))}で、${sameLow.slice(0, 2).map((r) => r.name).join('、')}など${sameLow.length}都道府県が並んでいます。`
        : `下位は、${rankList(rows.slice(-3))}です。`) + (bottom.v === 0 ? '' : spread),
    );
    if (total && all > 0 && bottom.v >= 0) {
      const share = (k) => (sum(rows.slice(0, k).map((r) => r.v)) / all) * 100;
      lead.push(
        `${allLabel}は${b(val(all))}で、1位の${top.name}が${b(`${share(1).toFixed(1)}%`)}、上位3都道府県で${share(3).toFixed(1)}%、上位10都道府県で${share(10).toFixed(1)}%を占めます。`,
      );
    } else if (total) {
      const neg = rows.filter((r) => r.v < 0).length;
      lead.push(`${allLabel}は${b(val(all))}です。${neg ? `プラスは${rows.filter((r) => r.v > 0).length}都道府県、マイナスは${b(`${neg}都道府県`)}です。` : ''}`);
    } else if (all != null) {
      const above = rows.filter((r) => r.v > all).length;
      lead.push(
        `${allLabel}は${b(avg(all))}${st.median != null ? `、ちょうど真ん中の順位の値（中央値）は${val(st.median)}` : ''}です。平均を上回るのは${b(`${above}都道府県`)}です。`,
      );
    }
  }

  // ============ 2. 人口あたり・地方別
  const area = [];
  let per = null;
  if (total && pop && perCapitaOk(title, unit, c1) && bottom.v >= 0 && n >= 40) {
    const py = Object.keys(pop.tab).sort();
    const popYear = pop.tab[last] ? last : Number(last) > Number(py[py.length - 1]) && Number(last) - Number(py[py.length - 1]) <= 2 ? py[py.length - 1] : null;
    if (popYear) {
      const people = Object.fromEntries(rowsOf(pop, popYear).map((r) => [r.sq, r.v]));
      const withP = rows.filter((r) => people[r.sq]);
      const nat1 = sum(withP.map((r) => r.v)) / sum(withP.map((r) => people[r.sq]));
      const money = /円$/.test(unit);
      // 値が読みやすい大きさになるように、人口の単位を選ぶ
      const yen = { 円: 1, 百円: 100, 千円: 1e3, 万円: 1e4, 百万円: 1e6, 億円: 1e8 }[unit] || 1;
      const head = { 千人: 1000, 万人: 10000 }[unit] || 1;
      const base = money ? 1 : nat1 * head * 1e5 >= 10000 ? 100 : nat1 * head * 1e5 >= 1000 ? 1000 : 1e5;
      const scale = money ? yen : head * base;
      const pu = money ? '円' : head > 1 ? '人' : unit;
      const label = money ? '人口1人あたり' : `人口${base === 1e5 ? '10万' : nf(base)}人あたり`;
      const nat = nat1 * scale;
      if (nat >= 0.05) {
        const dg = money ? 0 : nat >= 10 ? 1 : 2;
        const pv = (v) => `${nf(v, dg)}${pu}`;
        const list = withP.map((r) => ({ ...r, per: (r.v / people[r.sq]) * scale })).sort(desc('per'));
        list.forEach((r, i) => (r.pr = i + 1));
        const [h1, h2, h3] = list;
        const lo = list[list.length - 1];
        const zero = list.filter((r) => r.per === 0).length;
        const t1 = list.find((r) => r.sq === top.sq);
        area.push(
          `${label}に直すと、最も多いのは${link(h1)}の${b(pv(h1.per))}で、${h2.name}の${pv(h2.per)}、${h3.name}の${pv(h3.per)}が続きます。` +
            (zero > 1 ? '' : `最も少ないのは${link(lo)}の${pv(lo.per)}で、`) +
            `全国では${pv(nat)}です。`,
        );
        if (t1)
          area.push(
            t1.pr === 1
              ? `実際の数で1位の${top.name}は、${label}でも${b('1位')}です。`
              : `実際の数で1位の${top.name}は、${label}では${b(`${t1.pr}位`)}（${pv(t1.per)}）です。`,
          );
        const jump = list.map((r) => ({ ...r, j: r.rank - r.pr })).sort(desc('j'))[0];
        if (jump.j >= 10 && jump.sq !== h1.sq) area.push(`順位が最も上がるのは${link(jump)}で、実際の数の${jump.rank}位から${label}では${b(`${jump.pr}位`)}になります。`);
        else if (jump.j >= 10) area.push(`${h1.name}は、実際の数では${h1.rank}位です。`);
        per = { label, unit: pu, digits: dg, nat, popYear, rows: list.map((r) => ({ name: r.name, sq: r.sq, per: r.per, pr: r.pr, v: r.v, rank: r.rank })) };
      }
    }
  }
  let regionRows = null;
  if (n >= 40 && top.v !== bottom.v) {
    const g = {};
    rows.forEach((r) => regions[r.sq] && (g[regions[r.sq]] = g[regions[r.sq]] || []).push(r));
    regionRows = Object.entries(g)
      .map(([name, rs]) => {
        const s = sum(rs.map((r) => r.v));
        return { name, count: rs.length, v: total ? s : s / rs.length, share: total && all > 0 && !rows.some((r) => r.v < 0) ? (s / all) * 100 : null, best: rs[0].name, bestRank: rs[0].rank };
      })
      .sort(desc('v'));
    const [r1, r2] = regionRows;
    const rl = regionRows[regionRows.length - 1];
    if (regionRows.length >= 3) {
      area.push(
        total
          ? `地方別の合計は、${r1.name}が${b(val(r1.v))}${r1.share != null ? `（全国の${r1.share.toFixed(1)}%）` : ''}で最も多く、${r1.share != null ? `${r2.name}の${val(r2.v)}（${r2.share.toFixed(1)}%）が続きます。` : `${rl.name}が${val(rl.v)}で最も少なくなっています。`}`
          : `地方別に都道府県の値を平均すると、${r1.name}が${b(avg(r1.v))}で最も${big.replace(/い$/, 'く')}、${rl.name}が${avg(rl.v)}で最も${small.replace(/い$/, 'く')}なっています。`,
      );
      const t10 = {};
      rows.slice(0, 10).forEach((r) => regions[r.sq] && (t10[regions[r.sq]] = (t10[regions[r.sq]] || 0) + 1));
      const most = Object.entries(t10).sort((x, y) => y[1] - x[1])[0];
      if (!total && most && most[1] >= 5) area.push(`上位10都道府県のうち${b(`${most[1]}つ`)}が${most[0]}です。`);
    }
  }

  // ============ 3. 推移の要点（値のある都道府県が最新年と同じ年だけで比べる）
  const trend = [];
  const sq = new Set(rows.map((r) => r.sq));
  const same = years.filter((y) => {
    const r = rowsOf(d, y);
    return r.length === n && r.every((x) => sq.has(x.sq));
  });
  const series = same.map((y) => ({ y, t: overall(y) }));
  const first = same[0];
  if (same.length >= 2) {
    const a = series[0];
    const z = series[series.length - 1];
    const p = series[series.length - 2];
    const upDown = isPt || unit === '℃' ? ['上昇', '低下'] : ['増', '減'];
    const diffText = (x, w) => {
      if (!isDiff && x > 0) return change(x, w);
      const g = nf(Math.abs(w - x), Math.abs(w - x) >= 1000 ? 0 : 2);
      return g === '0' ? '横ばい' : `${g}${pt}${w > x ? upDown[0] : upDown[1]}`;
    };
    let s = `${allLabel}は、${a.y}年の${avg(a.t)}から${last}年の${b(avg(z.t))}へ、${Number(last) - Number(a.y)}年間で${b(diffText(a.t, z.t))}となりました。`;
    if (same.length >= 3) s += `${Number(last) - Number(p.y) === 1 ? '前年' : `前回の${p.y}年`}と比べると${diffText(p.t, z.t)}です。`;
    trend.push(s);
    if (series.length >= 4) {
      const mx = series.reduce((m, x) => (x.t > m.t ? x : m));
      const mn = series.reduce((m, x) => (x.t < m.t ? x : m));
      if (mx.t !== mn.t) {
        const at = (x) => (x.y === last ? `最新の${last}年` : `${x.y}年`);
        trend.push(`この間で最も${big}のは${at(mx)}（${avg(mx.t)}）、最も${small}のは${at(mn)}（${avg(mn.t)}）です。`);
      }
    }
    // 1位の続き方
    const firsts = (y) => rowsOf(d, y).filter((r) => r.rank === 1);
    const now1 = firsts(last);
    if (now1.length === 1) {
      let i = same.length - 1;
      while (i > 0) {
        const q = firsts(same[i - 1]);
        if (q.length === 1 && q[0].sq === top.sq) i--;
        else break;
      }
      const run = same.length - i;
      const yearly = Number(last) - Number(same[i]) === run - 1;
      const p1 = i > 0 ? firsts(same[i - 1]) : [];
      const before = i > 0 ? (p1.length > 3 ? '' : `${same[i - 1]}年の1位は${p1.map((r) => r.name).join('と')}${p1.length > 1 ? '（同じ値）' : ''}でした。`) : '';
      if (i === 0) trend.push(`1位は、データのある${first}年からずっと${link(top)}です。`);
      else if (run === 1 && p1.some((r) => r.sq === top.sq)) trend.push(`${last}年の1位は${link(top)}だけになりました。${before}`);
      else if (run === 1) trend.push(`${last}年は1位が入れ替わり、${p1.length > 3 || p1.some((r) => r.sq === top.sq) ? '' : `${same[i - 1]}年の${p1.map((r) => r.name).join('と')}に代わって`}${link(top)}が1位になりました。`);
      else trend.push(`1位は${link(top)}で、${same[i]}年から${b(yearly ? `${run}年連続` : `${run}回連続`)}です。${before}`);
    }
    // 直近の順位の動き
    const pr = Object.fromEntries(rowsOf(d, p.y).map((r) => [r.sq, r]));
    const mv = rows.filter((r) => pr[r.sq]).map((r) => ({ ...r, from: pr[r.sq].rank, up: pr[r.sq].rank - r.rank }));
    const up = [...mv].sort(desc('up'))[0];
    const down = [...mv].sort((x, y) => x.up - y.up)[0];
    const since = `${p.y}年`;
    const ties = rows.length - new Set(rows.map((r) => r.v)).size; // 同じ値が多い項目は、順位の動きに意味がない
    if (ties <= n / 2 && up && up.up >= 2 && down.up <= -2)
      trend.push(`${since}から順位を最も上げたのは${link(up)}（${up.from}位→${b(`${up.rank}位`)}）、最も下げたのは${link(down)}（${down.from}位→${b(`${down.rank}位`)}）です。`);
    else if (up && up.up === 0 && down.up === 0) trend.push(`${since}から${last}年にかけて、順位の入れ替わりはありませんでした。`);
    // 増えた県・減った県の数
    const inc = mv.filter((r) => r.v > pr[r.sq].v).length;
    const dec = mv.filter((r) => r.v < pr[r.sq].v).length;
    if (mv.length >= 40 && inc + dec > 0) {
      const w = total ? ['増えた', '減った'] : ['上がった', '下がった'];
      const teiru = (t) => t.replace(/た$/, 'ています');
      const part = [[inc, w[0]], [dec, w[1]]].filter(([c]) => c > 0);
      if (part.length === 1) trend.push(`${since}と比べると、${part[0][0] === mv.length ? `${mv.length}都道府県すべて` : b(`${part[0][0]}都道府県`)}で${part[0][0] === mv.length ? b(teiru(part[0][1])) : teiru(part[0][1])}${part[0][0] === mv.length ? '' : '（残りは同じ値）'}。`);
      else trend.push(`${since}と比べると、${part.map(([c, t]) => `${t}のは${b(`${c}都道府県`)}`).join('、')}です。`);
    }
    // 長期の伸び
    if (same.length >= 3) {
      const f0 = Object.fromEntries(rowsOf(d, first).map((r) => [r.sq, r.v]));
      const g = rows
        .filter((r) => f0[r.sq] != null && (isDiff || (f0[r.sq] > 0 && r.v >= 0)))
        .map((r) => ({ ...r, g: isDiff ? r.v - f0[r.sq] : ((r.v - f0[r.sq]) / f0[r.sq]) * 100 }))
        .sort(desc('g'));
      if (g.length >= 40 && g[0].g !== g[g.length - 1].g) {
        const hi = g[0];
        const lo = g[g.length - 1];
        const gt = (r) => b(isDiff ? `${r.g >= 0 ? '+' : '−'}${nf(Math.abs(r.g))}${pt}` : r.g >= 100 ? x1(r.g / 100 + 1) : signedPct(r.g));
        trend.push(
          hi.g <= 0
            ? `${first}年と比べると、どの都道府県も${total ? '増えて' : '上がって'}いません。下がり方が最も小さいのは${link(hi)}（${gt(hi)}）、最も大きいのは${link(lo)}（${gt(lo)}）です。`
            : `${first}年と比べて最も${total ? '伸びた' : '上がった'}のは${link(hi)}（${gt(hi)}）、最も${lo.g < 0 ? (total ? '減った' : '下がった') : total ? '伸びが小さかった' : '上がり方が小さかった'}のは${link(lo)}（${gt(lo)}）です。`,
        );
      }
      // 差の広がり・縮まり
      const r0 = rowsOf(d, first);
      const t0 = r0[0] ? r0[0].v : 0;
      const l0 = r0.length ? r0[r0.length - 1].v : 0;
      if (l0 > 0 && bottom.v > 0 && !isDiff) {
        const q0 = t0 / l0;
        const q1 = top.v / bottom.v;
        if (q1 >= 1.2 && Math.abs(q1 / q0 - 1) >= 0.1) trend.push(`1位と最下位の開きは、${first}年の${x1(q0)}から${last}年の${b(x1(q1))}へ${q1 > q0 ? '広がりました' : '縮まりました'}。`);
      }
    }
  }

  if (years.length >= 2 && !trend.length) trend.push('年によって値のある都道府県が違うため、年どうしの比較は載せていません。年ごとの値は表をご覧ください。');

  // ---- 年ごとの表
  let before = null;
  const yearRows = years.map((y) => {
    const r = rowsOf(d, y);
    const t = overall(y);
    const ok = before && before.count === r.length;
    const yoy = !ok ? null : isDiff ? t - before.t : before.t > 0 ? ((t - before.t) / before.t) * 100 : null;
    before = { t, count: r.length };
    return { year: y, total: t, yoy, top: r[0] ? r[0].name : '', bottom: r.length ? r[r.length - 1].name : '', count: r.length };
  });

  return {
    v: 2,
    title,
    unit,
    year: last,
    span: first && first !== last ? `${first}〜${last}年` : `${last}年`,
    lead,
    area,
    per,
    regionRows,
    trend,
    isPt: isDiff, // 年ごとの表の増減を、率でなく差で出す
    ptLabel: pt || '値',
    totalLabel: total ? '合計' : '平均',
    yearRows,
    kpi: { top, bottom, mean: st.mean, sum: total ? all : null, median: st.median, n },
  };
}

export const plain = (t) =>
  String(t)
    .replace(/<<([^|>]+)\|[^>]+>>/g, '$1')
    .replace(/\*\*/g, '');

// =====================================================================
// 市区町村ランキングの自動文章
// 表には、政令指定都市とその区、東京23区の合計（特別区部）と各区の両方が入っている。
// 合計・平均・人口あたりなどは二重に数えないよう、「市町村と東京23区」だけで計算する（順位は表のまま）。
// =====================================================================

const kanji = (v) => (v >= 10000 && v % 10000 === 0 ? `${nf(v / 10000)}万` : nf(v));

/** 年ごとの行。公開中の形（行の一覧）と、詰めた形（fmt:2、列の一覧）のどちらも読む */
function cityRows(d, y) {
  const t = d.tab && d.tab[y];
  if (!t) return [];
  const raw = Array.isArray(t.data)
    ? t.data.map((r) => ({ rank: num(r.r), code: r.s[0], full: r.s[1], v: num(r.v[0]) }))
    : (d.codes || []).map((c, i) => ({ rank: num(t.r[i]), code: c, full: d.nm[i], v: num(t.v[i]) }));
  return raw
    .filter((r) => r.rank != null && r.v != null)
    .map((r) => {
      const p = String(r.full).split(/\s+/);
      const ward = p.length >= 3 && /市$/.test(p[1]) && /区$/.test(p[2]); // 政令指定都市の区
      const own = r.code === '13100' ? '東京23区の合計' : p.slice(1).join('');
      return { ...r, pref: p[0], ward, city: ward ? `${p[0]} ${p[1]}` : null, own, name: r.code === '13100' ? own : `${own}（${p[0]}）` };
    })
    .sort((a, c) => a.rank - c.rank || (a.code < c.code ? -1 : 1));
}
/** 二重に数えない行だけにする */
function cityUnits(rows) {
  const full = new Set(rows.map((r) => r.full));
  const tokyo = rows.some((r) => /^131(0[1-9]|1\d|2[0-3])$/.test(r.code));
  return rows.filter((r) => (r.code === '13100' ? !tokyo : !(r.ward && full.has(r.city))));
}
const cityLink = (r) => `<<${r.name}|/city/cinfo/${r.code}>>`;

/** pops: [総人口の全年データ, 住民基本台帳人口の全年データ]。年が近いほうを使う（3年より離れていたら使わない） */
function popNear(pops, year) {
  const c = [];
  pops.filter(Boolean).forEach((d, i) => Object.keys(d.tab).forEach((y) => c.push({ d, y, i, gap: Math.abs(Number(y) - Number(year)) })));
  const best = c.sort((a, b2) => a.gap - b2.gap || b2.i - a.i)[0];
  if (!best || best.gap > 3) return null;
  return { year: best.y, label: best.d.def.tl1, map: Object.fromEntries(cityRows(best.d, best.y).map((r) => [r.code, r.v])) };
}

export function buildCityInsight(d, { pops = [], c1 = '' } = {}) {
  const def = d.def;
  const years = (Array.isArray(def.tml) ? def.tml : [def.tml]).map(String).filter((y) => d.tab && d.tab[y]);
  const last = years[years.length - 1];
  const rows = cityRows(d, last);
  const units = cityUnits(rows);
  if (units.length < 30) return null;
  const unit = String(def.ut1 || '').trim();
  const title = String(def.tl1);
  const isPt = /^(%|％|‰)$/.test(unit);
  const total = isTotal(title, unit, num(def.vmx) ?? 0) || (unit === '' && /契約数$/.test(title)) || (/円$/.test(unit) && /市町村財政/.test(title) && !/当たり/.test(title));
  const hasNeg = years.some((y) => cityRows(d, y).some((r) => r.v < 0));
  const isDiff = isPt || hasNeg || (!total && /^(℃|歳|年|分|時間|秒|cm|m|kg|-)$/.test(unit));
  const pt = unit === '%' || unit === '％' ? 'ポイント' : unit === '-' ? '' : unit;
  const [big, small] = words(title, unit, total);
  const val = (v) => `${nf(v)}${unit === '-' ? '' : unit}`;
  const avg = (v) => `${nf(v, Math.abs(v) >= 1000 ? 0 : Math.abs(v) >= 100 ? 1 : 2)}${unit === '-' ? '' : unit}`;
  const n = units.length;
  const byV = [...units].sort((a, c) => c.v - a.v || (a.code < c.code ? -1 : 1));
  const total1 = sum(units.map((r) => r.v));
  const mean = total1 / n;
  const median = n % 2 ? byV[(n - 1) / 2].v : (byV[n / 2 - 1].v + byV[n / 2].v) / 2;
  const scopeNote = rows.length > n ? '市町村と東京23区で数え、政令指定都市の区と東京23区の合計は含めない' : '';

  // ============ 1. 最新年の要点
  const lead = [];
  const top = rows[0];
  const bottom = rows[rows.length - 1];
  const list3 = (a) => a.map((r, i) => `${i > 0 && a[i - 1].rank === r.rank ? '同じく' : ''}${r.rank}位が${cityLink(r)}の${b(val(r.v))}`).join('、');
  const tieTop = rows.filter((r) => r.v === top.v).length;
  if (top.v === bottom.v) {
    lead.push(`${last}年の「${title}」は、値のあるすべての市区町村で${b(val(top.v))}です。`);
  } else {
    lead.push(tieTop > 3 ? `${last}年の「${title}」は、${nf(tieTop)}市区町村が${b(val(top.v))}で1位に並んでいます。` : `${last}年の「${title}」は、${list3(rows.slice(0, 3))}の順です。`);
    // 上位が「東京23区の合計」や政令市の区で占められるときは、市町村と東京23区だけの上位も出す
    const u3 = byV.slice(0, 3);
    if (total && rows.slice(0, 3).some((r) => r.code === '13100') && !units.some((r) => r.code === '13100'))
      lead.push(`東京23区を区ごとに分けて見ると、${u3.map((r, i) => `${i + 1}番目が${cityLink(r)}の${val(r.v)}`).join('、')}です。`);
    const low = units.filter((r) => r.v === byV[n - 1].v);
    const l1 = byV[n - 1];
    lead.push(
      low.length > 1
        ? `最も${small}のは${b(val(l1.v))}で、${b(`${nf(low.length)}市区町村`)}が並んでいます。`
        : `最も${small}のは${cityLink(l1)}の${b(val(l1.v))}、次いで${cityLink(byV[n - 2])}の${val(byV[n - 2].v)}です。`,
    );
    const above = units.filter((r) => r.v > mean).length;
    if (total && total1 > 0 && !hasNeg) {
      const share = (k) => ((sum(byV.slice(0, k).map((r) => r.v)) / total1) * 100).toFixed(1);
      lead.push(`値のある${nf(n)}市区町村の合計は${b(val(Math.round(total1 * 100) / 100))}で、上位10市区町村で${b(`${share(10)}%`)}${n >= 500 ? `、上位100市区町村で${share(100)}%` : ''}を占めます。`);
      lead.push(`1市区町村あたりの平均は${avg(mean)}、ちょうど真ん中の順位の値（中央値）は${b(avg(median))}です。平均を上回るのは${nf(above)}市区町村（${((above / n) * 100).toFixed(1)}%）です。`);
    } else {
      lead.push(`値のある${nf(n)}市区町村の平均は${b(avg(mean))}、ちょうど真ん中の順位の値（中央値）は${avg(median)}です。平均を上回るのは${nf(above)}市区町村（${((above / n) * 100).toFixed(1)}%）です。`);
    }
  }

  // ============ 2. 人口あたり（人口1万人以上の市区町村）
  const P = popNear(pops, last);
  const people = P ? P.map : {};
  const perText = [];
  let per = null;
  if (P && total && !hasNeg && perCapitaOk(title, unit, c1) && top.v !== bottom.v) {
    const withP = units.filter((r) => people[r.code] > 0);
    const natP = sum(withP.map((r) => people[r.code]));
    const nat1 = natP ? sum(withP.map((r) => r.v)) / natP : 0;
    const money = /円$/.test(unit);
    const head = { 千人: 1000, 万人: 10000 }[unit] || 1;
    const base = money ? 1 : nat1 * head * 1e5 >= 10000 ? 100 : nat1 * head * 1e5 >= 1000 ? 1000 : nat1 * head * 1e5 >= 100 ? 10000 : 1e5;
    const scale = money ? { 円: 1, 百円: 100, 千円: 1e3, 万円: 1e4, 百万円: 1e6, 億円: 1e8 }[unit] || 1 : head * base;
    const nat = nat1 * scale;
    const MIN = 10000;
    const list = withP.filter((r) => people[r.code] >= MIN).map((r) => ({ ...r, per: (r.v / people[r.code]) * scale, people: people[r.code] })).sort(desc('per'));
    if (nat >= 0.05 && list.length >= 100) {
      list.forEach((r, i) => (r.pr = i + 1));
      const pu = money ? '円' : head > 1 ? '人' : unit;
      const label = money ? '人口1人あたり' : `人口${kanji(base)}人あたり`;
      const dg = money ? 0 : nat >= 10 ? 1 : 2;
      const pv = (v) => `${nf(v, dg)}${pu}`;
      const lo = list[list.length - 1];
      const zero = list.filter((r) => r.per === 0).length;
      const [h1, h2, h3] = list;
      perText.push(
        `人口1万人以上の${nf(list.length)}市区町村を${label}に直して比べると、最も多いのは${cityLink(h1)}の${b(pv(h1.per))}で、${h2.name}の${pv(h2.per)}、${h3.name}の${pv(h3.per)}が続きます。`,
        zero > 1 ? `0${pu}は${nf(zero)}市区町村あります。全体では${pv(nat)}です。` : `最も少ないのは${cityLink(lo)}の${pv(lo.per)}で、全体では${pv(nat)}です。`,
      );
      const bigs = list.filter((r) => r.people >= 500000);
      if (bigs.length >= 10) {
        const z = bigs[bigs.length - 1];
        perText.push(`人口50万人以上の${bigs.length}市区に限ると、${cityLink(bigs[0])}の${b(pv(bigs[0].per))}が最も多く、${cityLink(z)}の${pv(z.per)}が最も少なくなっています。`);
      }
      const t10 = {};
      list.slice(0, 100).forEach((r) => (t10[r.pref] = (t10[r.pref] || 0) + 1));
      const tp = Object.entries(t10).sort((x, y) => y[1] - x[1]);
      if (zero < list.length - 100 && tp[0][1] >= 8) perText.push(`上位100市区町村のうち、${tp.slice(0, 3).map(([k, c], i) => (i === 0 ? `${b(`${c}`)}が${k}` : `${c}が${k}`)).join('、')}です。`);
      per = { label, unit: pu, digits: dg, nat, popYear: P.year, popLabel: P.label, count: list.length, rows: list.slice(0, 100).map((r) => ({ code: r.code, name: r.full, per: r.per, pr: r.pr, v: r.v, rank: r.rank })) };
    }
  }

  // ============ 3. 都道府県ごとの1位
  const g = {};
  byV.forEach((r) => (g[r.pref] = g[r.pref] || []).push(r));
  const prefRows = Object.entries(g)
    .map(([pref, rs]) => {
      const s = sum(rs.map((r) => r.v));
      return { pref, jis: rs[0].code.slice(0, 2), count: rs.length, code: rs[0].code, name: rs[0].own, v: rs[0].v, rank: rs[0].rank, ties: rs.filter((r) => r.v === rs[0].v).length, share: total && !hasNeg && s > 0 ? (rs[0].v / s) * 100 : null, mean: s / rs.length };
    })
    .sort((x, y) => (x.jis < y.jis ? -1 : 1));
  const prefText = [];
  if (top.v !== bottom.v && prefRows.length >= 40) {
    if (tieTop <= 3) {
      const c = {};
      byV.slice(0, 100).forEach((r) => (c[r.pref] = (c[r.pref] || 0) + 1));
      const o = Object.entries(c).sort((x, y) => y[1] - x[1]);
      if (byV.length > 300 && byV[99].v !== byV[100].v) prefText.push(`上位100市区町村を都道府県別に数えると、${o.slice(0, 3).map(([k, m], i) => `${k}が${i === 0 ? b(String(m)) : m}`).join('、')}の順に多く、${47 - o.length > 0 ? `1つも入らないのは${47 - o.length}都道府県です` : 'すべての都道府県が入っています'}。`);
    }
    const sh = prefRows.filter((r) => r.share != null && r.count >= 5 && r.ties === 1).sort(desc('share'));
    if (sh.length >= 30) prefText.push(`同じ都道府県の中で1つの市区町村に最も集まっているのは${sh[0].pref}で、${cityLink({ name: sh[0].name, code: sh[0].code })}が${sh[0].pref}全体の${b(`${sh[0].share.toFixed(1)}%`)}を占めます。反対に最も分かれているのは${sh[sh.length - 1].pref}で、1位の${sh[sh.length - 1].name}でも${sh[sh.length - 1].share.toFixed(1)}%です。`);
    if (!total) {
      const m = prefRows.filter((r) => r.count >= 5).sort(desc('mean'));
      const z = m[m.length - 1];
      prefText.push(`都道府県ごとに市区町村の値を平均すると、${m[0].pref}の${b(avg(m[0].mean))}が最も${big}のに対し、${z.pref}は${avg(z.mean)}で最も${small}なっています。`.replace(/が最も(.)/, 'が最も$1').replace(/い(なっています)/, 'く$1'));
    }
    // 市・区と町・村
    const kind = (re) => units.filter((r) => re.test(r.own));
    const A = kind(/[市区]$/);
    const B = kind(/[町村]$/);
    if (A.length >= 50 && B.length >= 50) {
      const m = (a) => sum(a.map((r) => r.v)) / a.length;
      if (!total) prefText.push(`市と区（${nf(A.length)}）の平均は${b(avg(m(A)))}、町と村（${nf(B.length)}）の平均は${b(avg(m(B)))}です。`);
      else if (!hasNeg) prefText.push(`全体のうち${b(`${((sum(B.map((r) => r.v)) / total1) * 100).toFixed(1)}%`)}が、町と村（${nf(B.length)}）の分です。`);
    }
  }

  // ============ 4. 推移（毎年の値がそろう市区町村だけで比べる）
  const trend = [];
  const U = years.map((y) => ({ y, m: new Map(cityUnits(cityRows(d, y)).map((r) => [r.code, r])) }));
  const ok = U.filter((u) => units.filter((r) => u.m.has(r.code)).length >= n * 0.95);
  const common = units.filter((r) => ok.every((u) => u.m.has(r.code)));
  const overall = (u) => {
    const s = sum(common.map((r) => u.m.get(r.code).v));
    return total ? Math.round(s * 100) / 100 : s / common.length;
  };
  const allLabel = `${common.length < n ? `値がそろう${nf(common.length)}市区町村` : `${nf(n)}市区町村`}の${total ? '合計' : '平均'}`;
  const tv = total ? val : avg;
  if (ok.length >= 2 && common.length >= 30) {
    const series = ok.map((u) => ({ y: u.y, t: overall(u) }));
    const a = series[0];
    const p = series[series.length - 2];
    const z = series[series.length - 1];
    const upDown = isPt || unit === '℃' ? ['上昇', '低下'] : ['増', '減'];
    const diffText = (x, w) => {
      if (!isDiff && x > 0) return change(x, w);
      const q = nf(Math.abs(w - x), Math.abs(w - x) >= 1000 ? 0 : 2);
      return q === '0' ? '横ばい' : `${q}${pt}${w > x ? upDown[0] : upDown[1]}`;
    };
    let s = `${allLabel}は、${a.y}年の${tv(a.t)}から${last}年の${b(tv(z.t))}へ、${Number(last) - Number(a.y)}年間で${b(diffText(a.t, z.t))}となりました。`;
    if (series.length >= 3) s += `${Number(last) - Number(p.y) === 1 ? '前年' : `前回の${p.y}年`}と比べると${diffText(p.t, z.t)}です。`;
    trend.push(s);
    const prevM = ok[ok.length - 2].m;
    const inc = common.filter((r) => r.v > prevM.get(r.code).v).length;
    const dec = common.filter((r) => r.v < prevM.get(r.code).v).length;
    const w = total ? ['増えた', '減った'] : ['上がった', '下がった'];
    if (inc + dec > 0) trend.push(`${p.y}年と比べると、${w[0]}のは${b(`${nf(inc)}市区町村`)}（${((inc / common.length) * 100).toFixed(0)}%）、${w[1]}のは${b(`${nf(dec)}市区町村`)}（${((dec / common.length) * 100).toFixed(0)}%）です。`);
    // 長期の伸び：小さい市区町村は率が極端になるので、人口5万人以上で比べる
    const m0 = ok[0].m;
    const floor = isDiff ? -Infinity : total ? 10 : 0; // もとの数が小さすぎるものは、伸び率に意味がない
    const gr = common
      .filter((r) => people[r.code] >= 50000 && m0.get(r.code).v > floor && (isDiff || r.v >= 0))
      .map((r) => ({ ...r, from: m0.get(r.code).v, g: isDiff ? r.v - m0.get(r.code).v : ((r.v - m0.get(r.code).v) / m0.get(r.code).v) * 100 }))
      .sort(desc('g'));
    if (gr.length >= 50 && gr[0].g !== gr[gr.length - 1].g) {
      const gt = (r) => b(isDiff ? `${r.g >= 0 ? '+' : '−'}${nf(Math.abs(r.g))}${pt}` : r.g >= 100 ? x2(r.g / 100 + 1) : signedPct(r.g));
      const hi = gr[0];
      const lo = gr[gr.length - 1];
      trend.push(
        `人口5万人以上の${nf(gr.length)}市区町村で${a.y}年と比べると、最も${total ? '伸びた' : '上がった'}のは${cityLink(hi)}で${val(hi.from)}→${val(hi.v)}（${gt(hi)}）、最も${lo.g < 0 ? (total ? '減った' : '下がった') : total ? '伸びが小さかった' : '上がり方が小さかった'}のは${cityLink(lo)}で${val(lo.from)}→${val(lo.v)}（${gt(lo)}）です。`,
      );
    }
    // 1位の続き方（表の順位で見る）
    const firsts = ok.map((u) => ({ y: u.y, f: cityRows(d, u.y).filter((r) => r.rank === 1) }));
    const now1 = firsts[firsts.length - 1].f;
    if (now1.length === 1) {
      let i = firsts.length - 1;
      while (i > 0 && firsts[i - 1].f.length === 1 && firsts[i - 1].f[0].code === top.code) i--;
      const b4 = i > 0 ? firsts[i - 1] : null;
      if (i === 0) trend.push(`1位は、表にある${firsts[0].y}年からずっと${cityLink(top)}です。`);
      else if (b4.f.length <= 3 && i === firsts.length - 1 && !b4.f.some((r) => r.code === top.code)) trend.push(`${last}年は1位が入れ替わり、${b4.y}年の${b4.f.map((r) => r.name).join('と')}に代わって${cityLink(top)}が1位になりました。`);
      else if (b4.f.length <= 3) trend.push(`1位は${cityLink(top)}で、表にある年では${firsts[i].y}年から続いています。${b4.y}年の1位は${b4.f.map((r) => r.name).join('と')}でした。`);
    }
  }
  if (years.length >= 2 && !trend.length) trend.push('年によって値のある市区町村が大きく違うため、年どうしの比較は載せていません。年ごとの値は表をご覧ください。');
  const okY = new Set(ok.map((u) => u.y));
  const yearRows = U.map((u) => {
    const r = cityRows(d, u.y);
    const cm = okY.has(u.y) && common.length >= 30;
    return { year: u.y, total: cm ? overall(u) : null, count: u.m.size, top: r[0] ? r[0].full : '' };
  });
  yearRows.forEach((r, i) => {
    const q = yearRows[i - 1];
    r.yoy = !q || q.total == null || r.total == null ? null : isDiff ? r.total - q.total : q.total > 0 ? ((r.total - q.total) / q.total) * 100 : null;
  });

  return {
    v: 2,
    title,
    unit,
    year: last,
    span: ok.length >= 2 ? `${ok[0].y}〜${last}年` : `${last}年`,
    scopeNote,
    lead,
    perText,
    per,
    prefText,
    prefRows: prefRows.length >= 40 ? prefRows : null,
    trend,
    yearRows,
    commonCount: common.length,
    isPt: isDiff,
    ptLabel: pt || '値',
    totalLabel: total ? '合計' : '平均',
    kpi: { total: total && !hasNeg ? total1 : null, mean, median, n, bottom: top.v === bottom.v ? null : { name: byV[n - 1].full, rank: byV[n - 1].rank, v: byV[n - 1].v, ties: units.filter((r) => r.v === byV[n - 1].v).length } },
  };
}
const x2 = (q) => `${q >= 100 ? nf(q, 0) : q.toFixed(1)}倍`;

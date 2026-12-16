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

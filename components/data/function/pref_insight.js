// 都道府県ランキングの「要点」をデータから組み立てる（サーバー側で実行。文章はすべて集計値からの定型文）
const num = (v) => {
  const n = Number(String(v ?? '').replace(/,/g, '').trim());
  return String(v ?? '').trim() === '' || !Number.isFinite(n) ? null : n;
};
const f = (v) => new Intl.NumberFormat('ja-JP', { maximumFractionDigits: 2 }).format(v);
const signed = (v, digits = 1) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(digits)}%`;
const b = (s) => `**${s}**`;
const link = (name, sq) => `<<${name}|/prefecture/info/${sq}/category>>`;

function rowsOf(d, y) {
  const t = d.tab && d.tab[y];
  if (!t || !Array.isArray(t.data)) return [];
  return t.data
    .map((r) => ({ rank: num(r.r), name: r.p[0], sq: r.p[1], v: num(Array.isArray(r.v) ? r.v[0] : r.v), d: num(r.d), f: num(r.f) }))
    .filter((r) => r.rank != null && r.v != null)
    .sort((a, c) => a.rank - c.rank);
}

export function buildPrefInsight(d, regions = {}, opts = {}) {
  const def = d.def;
  const years = (def.tml || []).filter((y) => d.tab && d.tab[y]);
  const last = def.tmx;
  const first = years[0];
  const prev = years[years.length - 2];
  const unit = def.ut1 || '';
  const title = def.tl1;
  const rows = rowsOf(d, last);
  if (rows.length < 3) return null;
  const val = (v) => `${f(v)}${unit}`;
  const top = rows[0];
  const bottom = rows[rows.length - 1];
  const n = rows.length;
  const stat = (y) => {
    const s = (d.val && d.val[y]) || {};
    return { sum: num(s.sv), mean: num(s.mn), median: num(s.md) };
  };
  const st = stat(last);
  // 合計を出すのは、足し合わせて意味のある項目だけ（人数・件数・金額など）。割合・平均・密度などは出さない
  const countUnit = /^(人|千人|万人|件|世帯|戸|棟|室|台|所|校|園|館|店|社|団体|施設|事業所|円|千円|万円|百万円|億円|ha|km2|k㎡|㎡|m2|t|kg|kl|冊|点|床|回|頭|羽|隻|本|枚|泊|人泊|人日)$/.test(String(unit).trim());
  const ratioTitle = /(当たり|あたり|割合|比率|率|密度|平均|中位|指数|年齢|寿命|気温|湿度|時間|日数|最高|最低|偏差|係数|倍率|単価|価格|賃金|所得（|１人|1人)/.test(String(title));
  const useSum = st.sum != null && (opts.totalLabel ? true : countUnit && !ratioTitle);
  const totalLabel = opts.totalLabel || (useSum ? `${n}都道府県の合計` : `${n}都道府県の平均`);
  // 年によって値のある都道府県の数が違うときは、順位の上げ下げは比べない
  const sameCoverage = (y1, y2) => rowsOf(d, y1).length === rowsOf(d, y2).length;
  const totalOf = (y) => (useSum ? stat(y).sum : stat(y).mean);

  // ---- 最新年の要点
  const lead = [];
  lead.push(
    `${last}年の「${title}」は、` +
      rows
        .slice(0, 3)
        .map((r) => `${r.rank}位が${link(r.name, r.sq)}の${b(val(r.v))}`)
        .join('、') +
      'でした。',
  );
  lead.push(
    '下位は、' +
      rows
        .slice(-3)
        .map((r) => `${r.rank}位が${link(r.name, r.sq)}の${b(val(r.v))}`)
        .join('、') +
      'です。',
  );
  const s3 = [];
  if (top.v > 0 && bottom.v > 0 && top.v / bottom.v >= 1.05) {
    const ratio = top.v / bottom.v;
    s3.push(`1位の${top.name}は、${bottom.rank}位の${bottom.name}の${b(`${ratio >= 10 ? ratio.toFixed(1) : ratio.toFixed(2)}倍`)}です。`);
  } else if (top.v !== bottom.v) {
    s3.push(`1位の${top.name}と${bottom.rank}位の${bottom.name}の差は${b(val(Math.abs(top.v - bottom.v)))}です。`);
  }
  if (st.mean != null) {
    const above = rows.filter((r) => r.v > st.mean).length;
    s3.push(`${n}都道府県の平均は${b(val(st.mean))}で、平均を上回るのは${b(`${above}都道府県`)}です。`);
  }
  if (useSum && !opts.totalLabel) s3.push(`合計は${val(st.sum)}です。`);
  if (s3.length) lead.push(s3.join(''));
  if (n >= 40) {
    const tally = (list) => {
      const o = {};
      list.forEach((r) => {
        const g = regions[r.sq];
        if (g) o[g] = (o[g] || 0) + 1;
      });
      return Object.entries(o)
        .sort((a, c) => c[1] - a[1])
        .map(([g, c]) => `${g}が${c}`)
        .join('、');
    };
    const t10 = tally(rows.slice(0, 10));
    const b10 = tally(rows.slice(-10));
    if (t10 && b10) lead.push(`上位10都道府県を地方別にみると、${t10}です。下位10都道府県は、${b10}です。`);
  }

  // ---- 推移の要点
  const trend = [];
  if (years.length >= 2) {
    // 1位の連続
    const firstOf = (y) => rowsOf(d, y).filter((r) => r.rank === 1);
    const cur1 = firstOf(last);
    if (cur1.length === 1) {
      let i = years.length - 1;
      while (i > 0) {
        const p1 = firstOf(years[i - 1]);
        if (p1.length === 1 && p1[0].sq === cur1[0].sq) i--;
        else break;
      }
      if (i === 0) trend.push(`1位は${link(top.name, top.sq)}で、データのある${first}年から${last}年まで${b('ずっと1位')}です。`);
      else if (i === years.length - 1) {
        const p1 = firstOf(years[i - 1]);
        trend.push(`${last}年の1位は${link(top.name, top.sq)}で、${years[i - 1]}年の1位（${p1.map((r) => r.name).join('・')}）から入れ替わりました。`);
      } else {
        const p1 = firstOf(years[i - 1]);
        trend.push(
          `1位は${link(top.name, top.sq)}で、${years[i]}年から${last}年まで${b('連続で1位')}です。${years[i - 1]}年の1位は${p1.map((r) => r.name).join('・')}でした。`,
        );
      }
    } else if (cur1.length > 1) {
      trend.push(`${last}年の1位は、${cur1.map((r) => link(r.name, r.sq)).join('と')}が同じ値で並んでいます。`);
    }
    // 順位の変動（前回との比較）
    const pr = {};
    rowsOf(d, prev).forEach((r) => (pr[r.sq] = r));
    const moves = rows.filter((r) => pr[r.sq]).map((r) => ({ ...r, from: pr[r.sq].rank, up: pr[r.sq].rank - r.rank }));
    const up = [...moves].sort((a, c) => c.up - a.up)[0];
    const down = [...moves].sort((a, c) => a.up - c.up)[0];
    const s = [];
    if (!sameCoverage(prev, last)) moves.length = 0;
    if (moves.length && up && up.up > 0) s.push(`${prev}年から順位を最も上げたのは${link(up.name, up.sq)}（${up.from}位→${b(`${up.rank}位`)}）`);
    if (moves.length && down && down.up < 0) s.push(`最も下げたのは${link(down.name, down.sq)}（${down.from}位→${b(`${down.rank}位`)}）`);
    if (s.length) trend.push(s.join('、') + 'です。');
    else if (moves.length) trend.push(`${prev}年から${last}年にかけて、順位の入れ替わりはありませんでした。`);
    // 前回比
    const withD = rows.filter((r) => r.d != null && pr[r.sq]);
    if (withD.length >= 3) {
      const hi = [...withD].sort((a, c) => c.d - a.d)[0];
      const lo = [...withD].sort((a, c) => a.d - c.d)[0];
      const inc = withD.filter((r) => r.d > 0).length;
      const dec = withD.filter((r) => r.d < 0).length;
      if (hi.d !== lo.d)
        trend.push(
          `${prev}年と比べた増減率は、最も高いのが${hi.name}の${b(signed(hi.d, 2))}、最も低いのが${lo.name}の${b(signed(lo.d, 2))}です。増えたのは${inc}都道府県、減ったのは${dec}都道府県でした。`,
        );
    }
    // 全体の長期推移
    const t0 = totalOf(first);
    const t1 = totalOf(last);
    if (t0 != null && t1 != null && t0 > 0) {
      const ch = ((t1 - t0) / t0) * 100;
      trend.push(
        `${totalLabel}は、${first}年の${val(t0)}から${last}年の${b(val(t1))}へ、${b(Math.abs(ch) < 0.05 ? 'ほぼ横ばい' : `${Math.abs(ch).toFixed(1)}%${ch >= 0 ? '増' : '減'}`)}となりました。`,
      );
    }
    // 都道府県ごとの長期の伸び
    const f0 = {};
    rowsOf(d, first).forEach((r) => (f0[r.sq] = r));
    const growth = rows.filter((r) => f0[r.sq] && f0[r.sq].v > 0 && r.v >= 0).map((r) => ({ ...r, g: ((r.v - f0[r.sq].v) / f0[r.sq].v) * 100 }));
    if (growth.length >= 10) {
      const g1 = [...growth].sort((a, c) => c.g - a.g)[0];
      const g2 = [...growth].sort((a, c) => a.g - c.g)[0];
      if (g1.g !== g2.g)
        trend.push(
          g1.g > 0
            ? `${first}年と比べて最も伸びたのは${link(g1.name, g1.sq)}（${signed(g1.g)}）、最も${g2.g < 0 ? '減った' : '伸びが小さかった'}のは${link(g2.name, g2.sq)}（${signed(g2.g)}）です。`
            : `${first}年と比べると、値のあるすべての都道府県で減っています。減り方が最も小さいのは${link(g1.name, g1.sq)}（${signed(g1.g)}）、最も大きいのは${link(g2.name, g2.sq)}（${signed(g2.g)}）です。`,
        );
    }
    // 最大・最小の年
    const series = years.map((y) => ({ y, t: totalOf(y) })).filter((x) => x.t != null);
    if (series.length >= 3) {
      const mx = [...series].sort((a, c) => c.t - a.t)[0];
      const mn = [...series].sort((a, c) => a.t - c.t)[0];
      if (mx.t !== mn.t) trend.push(`${first}〜${last}年の${totalLabel}は、最も大きい年が${mx.y}年（${val(mx.t)}）、最も小さい年が${mn.y}年（${val(mn.t)}）です。`);
    }
  }

  // ---- 年ごとの表
  let before = null;
  const yearRows = years.map((y) => {
    const r = rowsOf(d, y);
    const t = totalOf(y);
    const yoy = before != null && before > 0 && t != null ? ((t - before) / before) * 100 : null;
    if (t != null) before = t;
    return { year: y, total: t, yoy, top: r[0] ? r[0].name : '', bottom: r.length ? r[r.length - 1].name : '', count: r.length };
  });

  return {
    title,
    unit,
    year: last,
    span: `${first}〜${last}年`,
    lead,
    trend,
    totalLabel: opts.shortLabel || (useSum ? '合計' : '平均'),
    yearRows,
    kpi: { top, bottom, mean: st.mean, sum: useSum ? st.sum : null, median: st.median, n },
  };
}

/** 野菜・果物のデータを、都道府県ランキングと同じ形にそろえる（値は変えず、形だけ合わせる） */
export function normalizeYasai(j, ref1 = {}) {
  const name = (sq) => (ref1[sq] ? ref1[sq].tln : sq);
  const tab = {};
  const val = {};
  const years = Object.keys(j.tab);
  years.forEach((y) => {
    const t = j.tab[y];
    const head = t.columns && t.columns[0] && t.columns[0].columns ? t.columns[0].columns : [];
    tab[y] = {
      columns: head,
      data: t.data.map((r) => ({ ...r, p: [name(r.p), r.p] })),
    };
    val[y] = { mn: t.def ? t.def.mn : '', sv: t.def ? t.def.sv : '', md: t.def ? t.def.md : '' };
  });
  const ref = {};
  Object.keys(ref1).forEach((sq) => (ref[sq] = { td_sq: sq, td_name: ref1[sq].tln, short_name: ref1[sq].tsh }));
  const tml = (j.def.tml || []).filter((y) => tab[y]);
  return {
    def: { ...j.def, name: j.def.tl1, tl1: `${j.def.tl1}収穫量`, ut1: j.def.ut0, tml },
    tab,
    val,
    ref,
    lin: j.lin ? { data: tml.map((y) => ({ y, 全国: val[y].sv === '' ? null : val[y].sv, 平均: val[y].mn === '' ? null : val[y].mn })) } : undefined,
  };
}

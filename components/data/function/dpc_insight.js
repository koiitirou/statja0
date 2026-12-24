// DPCページの説明文と集計を、データから計算して組み立てる（サーバー側で実行）。
// 文章はすべて集計値の当てはめで、推測や医学的な説明は含めない。
// 文中の記法： **強調** と [[病院名|病院ID]]（強調＋病院ページへのリンク）

const num = (v) => {
  const n = Number(String(v ?? '').replace(/,/g, '').trim());
  return Number.isFinite(n) ? n : null;
};
const f = (n) => new Intl.NumberFormat('ja-JP').format(n);
const f1 = (n) => (Math.round(n * 10) / 10).toFixed(1);
const pct = (a, b, digits = 1) => (b ? ((a / b) * 100).toFixed(digits) : null);
const rate = (from, to) => (from ? ((to - from) / from) * 100 : null);
const signed = (r) => `${Math.abs(r).toFixed(1)}%${r >= 0 ? '増' : '減'}`;
const cleanName = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const b = (t) => `**${t}**`;
const hospLink = (r) => `[[${cleanName(r.hkj[0])}|${r.hkj[1]}]]`;
// 病院名（都道府県）。その都道府県のページがあれば、都道府県名をそこへのリンクにする：{{茨城|010060/ibaraki}}
const mkHosp = (did, slugs) => (r) => {
  const slug = slugs && slugs[r.pre];
  return `${hospLink(r)}（${slug ? `{{${r.pre}|${did}/${slug}}}` : r.pre}）`;
};
const RANK = ['1位', '2位', '3位'];
// 同数のときは同じ順位にする（299件が2病院なら 1位・1位・3位）
const tieRanks = (ns) => ns.map((n, i) => ns.findIndex((m) => m === n) + 1);
const rankLabels = (ranks) => ranks.map((r, i) => (i > 0 && ranks[i - 1] === r ? `同じく${r}位` : `${r}位`));

// 記法を外した素の文（meta description・構造化データ用）
export function plainText(t) {
  return String(t)
    .replace(/\[\[([^|\]]+)\|[^\]]+\]\]/g, '$1')
    .replace(/\{\{([^|}]+)\|[^}]+\}\}/g, '$1')
    .replace(/<<([^|>]+)\|[^>]+>>/g, '$1')
    .replace(/\*\*/g, '');
}

function yearStats(y) {
  if (!y || !y.table || !Array.isArray(y.table.data)) return null;
  const rows = y.table.data;
  const sum = Array.isArray(y.summary) ? y.summary : [];
  const all = sum.find((s) => s['手術分類'] === '合計');
  const non = sum.find((s) => s['手術分類'] === '手術なし');
  const total = all ? num(all['件数']) : null;
  return {
    total: total ?? rows.reduce((a, r) => a + (num(r.kll) || 0), 0),
    stay: all ? num(all['在院日数']) : null,
    non: non ? num(non['件数']) : 0,
    hospitals: rows.length,
  };
}

// 全年度データを [{year, data(年度の1件分)}] の昇順にする
function yearList(all) {
  if (!all || typeof all !== 'object') return [];
  return Object.keys(all)
    .filter((k) => Array.isArray(all[k]) && all[k][0] && all[k][0].table)
    .sort()
    .map((k) => ({ year: k, data: all[k][0] }));
}

// 推移の文（全国・都道府県ページ共通）。list: [{year,total,stay,hospitals}]
function trendText(subject, list, moves = []) {
  const a = list[0];
  const z = list[list.length - 1];
  const span = `${a.year}〜${z.year}年度`;
  const text = [...moves];
  text.push(
    `${subject}の治療実績の合計は、${a.year}年度の${b(f(a.total) + '件')}から${z.year}年度の${b(f(z.total) + '件')}へ、${list.length - 1}年間で${b(signed(rate(a.total, z.total)))}となりました。`,
  );
  if (list.length >= 3) {
    const prev = list[list.length - 2];
    text.push(
      `直近では、${prev.year}年度の${f(prev.total)}件から${z.year}年度の${f(z.total)}件へ${signed(rate(prev.total, z.total))}です。`,
    );
  }
  if (a.stay != null && z.stay != null) {
    const diff = Math.round((z.stay - a.stay) * 10) / 10;
    if (diff === 0) text.push(`平均在院日数は、${a.year}年度・${z.year}年度とも${f1(z.stay)}日で変わっていません。`);
    else
      text.push(
        `平均在院日数は、${a.year}年度の${f1(a.stay)}日から${z.year}年度の${b(f1(z.stay) + '日')}へ、${Math.abs(diff).toFixed(1)}日${diff < 0 ? '短く' : '長く'}なりました。`,
      );
  }
  let big = null;
  for (let i = 1; i < list.length; i++) {
    const d = rate(list[i - 1].total, list[i].total);
    if (d != null && (!big || Math.abs(d) > Math.abs(big.d))) big = { d, from: list[i - 1], to: list[i] };
  }
  if (big && Math.abs(big.d) >= 5) {
    text.push(
      `前年度からの変化が最も大きかったのは${big.to.year}年度で、${big.from.year}年度の${f(big.from.total)}件から${f(big.to.total)}件へ${signed(big.d)}でした。`,
    );
  }
  const peak = list.reduce((m, x) => (x.total > m.total ? x : m), list[0]);
  const low = list.reduce((m, x) => (x.total < m.total ? x : m), list[0]);
  text.push(
    `${span}の合計は、最も多い年度が${peak.year}年度（${f(peak.total)}件）、最も少ない年度が${low.year}年度（${f(low.total)}件）です。`,
  );
  return {
    span,
    text,
    rows: list.map((x, i) => ({
      year: x.year,
      total: x.total,
      stay: x.stay,
      hospitals: x.hospitals,
      yoy: i > 0 ? rate(list[i - 1].total, x.total) : null,
    })),
  };
}

// 1位の入れ替わり・伸びた病院（rowsOf(年度データ) で対象の病院行を取り出す）
function rankingMoves(years, rowsOf, scope, H = hospLink) {
  const text = [];
  if (years.length < 2) return text;
  const tops = years.map((y) => ({ year: y.year, top: rowsOf(y.data)[0] })).filter((t) => t.top);
  // 最新年度の1位が同数で並んでいるときは、入れ替わりとは言わない
  const lastRows = rowsOf(years[years.length - 1].data);
  const tied = lastRows.length >= 2 && num(lastRows[0].kll) === num(lastRows[1].kll);
  if (tied) {
    const same = lastRows.filter((r) => num(r.kll) === num(lastRows[0].kll)).slice(0, 3);
    text.push(
      `${years[years.length - 1].year}年度の${scope}1位は、${same.map((r) => H(r)).join('と')}が同数（${f(num(lastRows[0].kll))}件）で並んでいます。`,
    );
  } else if (tops.length >= 2) {
    const last = tops[tops.length - 1];
    let streak = 1;
    for (let i = tops.length - 2; i >= 0; i--) {
      if (tops[i].top.hkj[1] === last.top.hkj[1]) streak++;
      else break;
    }
    if (streak === tops.length) {
      text.push(`${scope}1位は、${tops[0].year}〜${last.year}年度の${tops.length}年間ずっと${H(last.top)}です。`);
    } else if (streak >= 2) {
      const since = tops[tops.length - streak];
      const before = tops[tops.length - streak - 1];
      text.push(
        `${scope}1位は${H(last.top)}で、${since.year}年度から${b(streak + '年連続')}です。${before.year}年度の1位は${H(before.top)}でした。`,
      );
    } else {
      const before = tops[tops.length - 2];
      text.push(
        `${last.year}年度は${scope}1位が入れ替わり、${before.year}年度の${H(before.top)}に代わって${H(last.top)}が1位になりました。`,
      );
    }
  }
  // 前年度から最も増えた病院
  const cur = rowsOf(years[years.length - 1].data);
  const prevY = years[years.length - 2];
  const prev = new Map(rowsOf(prevY.data).map((r, i) => [r.hkj[1], { n: num(r.kll) || 0, rank: i + 1 }]));
  let best = null;
  cur.forEach((r) => {
    const p = prev.get(r.hkj[1]);
    const n = num(r.kll) || 0;
    if (p && p.n > 0 && (!best || n - p.n > best.diff)) best = { r, diff: n - p.n, from: p.n, to: n };
  });
  if (best && best.diff >= 10) {
    text.push(
      `${prevY.year}年度から最も増えたのは${H(best.r)}で、${f(best.from)}件から${f(best.to)}件へ${b('+' + f(best.diff) + '件')}（${signed(rate(best.from, best.to))}）でした。`,
    );
  }
  // 上位10に新しく入った病院
  if (cur.length >= 30) {
    const fresh = cur
      .slice(0, 10)
      .map((r, i) => ({ r, now: i + 1, was: prev.get(r.hkj[1]) }))
      .filter((x) => !x.was || x.was.rank > 10)
      .slice(0, 2);
    if (fresh.length) {
      text.push(
        `上位10病院には、${fresh
          .map((x) => `${H(x.r)}（${x.was ? `${prevY.year}年度${x.was.rank}位` : `${prevY.year}年度は掲載なし`}→${x.now}位）`)
          .join('、')}が新たに入りました。`,
      );
    }
  }
  return text;
}

// 都道府県別の集計
export function prefAgg(rows) {
  const map = new Map();
  rows.forEach((r) => {
    const n = num(r.kll) || 0;
    let p = map.get(r.pre);
    if (!p) {
      p = { pre: r.pre, hospitals: 0, total: 0, topName: cleanName(r.hkj[0]), topId: r.hkj[1], topN: n };
      map.set(r.pre, p);
    }
    p.hospitals += 1;
    p.total += n;
    if (n > p.topN) {
      p.topN = n;
      p.topName = cleanName(r.hkj[0]);
      p.topId = r.hkj[1];
    }
  });
  return map;
}

// 人口データ（都道府県ランキングの「総人口」）を引きやすい形にする
function popIndex(pop) {
  if (!pop || !pop.tab || !pop.ref) return null;
  const refs = Object.values(pop.ref); // {td_sq, td_name, short_name, td_et}
  const years = {};
  Object.keys(pop.tab).forEach((y) => {
    const m = {};
    (pop.tab[y].data || []).forEach((d) => {
      m[d.p[1]] = num(d.v[0]);
    });
    years[y] = m;
  });
  const latest = Object.keys(years).sort().pop();
  return {
    refs,
    ref: pop.ref,
    get: (year, sq) => (years[year] || years[latest] || {})[sq] || null,
    total: (year) => Object.values(years[year] || years[latest] || {}).reduce((a, v) => a + (v || 0), 0),
  };
}

/** 全国ページ用 */
export function buildDpcInsight(ssg1, all, opts = {}) {
  const { list, pop, regions, prefPages, prefSlugs } = opts;
  const hosp = mkHosp(ssg1.definition.did, prefSlugs);
  const dis = ssg1.definition.dis;
  const year = String(ssg1.definition.tim);
  const rows = ssg1.table.data;
  const now = yearStats(ssg1);
  if (!now || !now.total || !rows.length) return null;
  const years = yearList(all);

  // ---- 1. 年度の要点
  const lead = [];
  lead.push(
    `${year}年度に「${dis}」の入院治療の実績が公表されている病院は${b(f(now.hospitals) + '病院')}で、治療実績は全国で合計${b(f(now.total) + '件')}でした。`,
  );
  if (Array.isArray(list)) {
    const me = list.find((p) => p.did === ssg1.definition.did);
    if (me) {
      const byAll = [...list].sort((x, y) => y.kll - x.kll);
      const same = byAll.filter((p) => p.nid === me.nid);
      const rAll = byAll.findIndex((p) => p.did === me.did) + 1;
      const rCat = same.findIndex((p) => p.did === me.did) + 1;
      lead.push(
        `件数は、DPCの全${byAll.length}分類のうち${b(rAll + '位')}、${me.nis}（${same.length}分類）の中では${b(rCat + '位')}です。`,
      );
    }
  }
  const withOp = now.total - (now.non || 0);
  const opShare = Number(pct(withOp, now.total));
  if (now.non > 0 && withOp > 0) {
    const tail = now.stay != null ? `平均在院日数は${b(f1(now.stay) + '日')}です。` : '';
    if (opShare >= 90) {
      lead.push(`このうち手術ありが${f(withOp)}件（${b(opShare + '%')}）で、ほとんどが手術を伴う入院です。${tail}`);
    } else if (opShare <= 10) {
      lead.push(`手術なしが${f(now.non)}件（${b(pct(now.non, now.total) + '%')}）で、大半が手術を伴わない入院です。${tail}`);
    } else {
      lead.push(`内訳は手術ありが${f(withOp)}件（${b(opShare + '%')}）、手術なしが${f(now.non)}件（${pct(now.non, now.total)}%）です。${tail}`);
    }
  } else if (now.stay != null) {
    lead.push(`平均在院日数は${b(f1(now.stay) + '日')}です。`);
  }
  const ranked = rows.slice(0, 3).filter((r) => num(r.kll));
  if (ranked.length) {
    const lab = rankLabels(tieRanks(ranked.map((r) => num(r.kll))));
    let s = `治療実績の${ranked.map((r, i) => `${lab[i]}は${hosp(r)}の${b(f(num(r.kll)) + '件')}`).join('、')}でした。`;
    s += `1位の病院は全国の${pct(num(ranked[0].kll), now.total)}%にあたります。`;
    if (rows.length >= 30) {
      const top10 = rows.slice(0, 10).reduce((a, r) => a + (num(r.kll) || 0), 0);
      s += `上位10病院の合計は${f(top10)}件（${pct(top10, now.total)}%）です。`;
    }
    lead.push(s);
  }
  // 手術ありの件数が多い病院（手術と手術なしが混ざる病気だけ。ほぼ全部が手術なら全体の順位と同じになる）
  if (now.non > 0 && opShare >= 10 && opShare < 95) {
    const ops = rows
      .map((r) => ({ r, n: (num(r.kll) || 0) - (num(r.kon) || 0), all: num(r.kll) || 0 }))
      .filter((x) => x.n > 0)
      .sort((x, y) => y.n - x.n)
      .slice(0, 3);
    if (ops.length === 3) {
      lead.push(
        `手術ありの件数に限ると、${ops
          .map((x, i, arr) => `${rankLabels(tieRanks(arr.map((y) => y.n)))[i]}は${hosp(x.r)}の${b(f(x.n) + '件')}（その病院の${pct(x.n, x.all, 0)}%）`)
          .join('、')}です。`,
      );
    }
  }

  // ---- 2. 推移の要点
  let trend = null;
  const stats = years.map((y) => ({ year: y.year, ...(yearStats(y.data) || {}) })).filter((r) => r.total);
  if (stats.length >= 2) {
    trend = trendText(`${dis}の全国`, stats, rankingMoves(years, (d) => d.table.data, '全国', hosp));
  }

  // ---- 3. 都道府県別（人口あたり・地図）
  const P = popIndex(pop);
  const bySq = P ? Object.fromEntries(P.refs.map((r) => [r.short_name, r])) : {};
  const agg = prefAgg(rows);
  const prefRows = [...agg.values()]
    .map((p) => {
      const ref = bySq[p.pre];
      const population = P && ref ? P.get(year, ref.td_sq) : null;
      return {
        ...p,
        sq: ref ? ref.td_sq : null,
        slug: ref ? ref.td_et.toLowerCase() : null,
        per: population ? (p.total / population) * 100000 : null,
        page: !!(ref && prefPages && prefPages.includes(ref.td_sq)),
      };
    })
    .sort((x, y) => y.total - x.total);
  const listed = prefRows.reduce((a, p) => a + p.total, 0);
  const prefText = [];
  let map = null;
  let mapRaw = null;
  const perRows = prefRows.filter((p) => p.per != null).sort((x, y) => y.per - x.per);
  if (P && perRows.length >= 10) {
    const nat = (listed / P.total(year)) * 100000;
    const hi = perRows.slice(0, 3);
    const lo = perRows.slice(-3).reverse();
    prefText.push(
      `人口10万人あたりの治療実績が最も多いのは${b(hi[0].pre)}の${b(f1(hi[0].per) + '件')}で、${hi[1].pre}の${f1(hi[1].per)}件、${hi[2].pre}の${f1(hi[2].per)}件が続きます。最も少ないのは${lo[0].pre}の${f1(lo[0].per)}件で、全国では${f1(nat)}件です。`,
    );
    if (lo[0].per > 0) {
      prefText.push(`最も多い${hi[0].pre}は、最も少ない${lo[0].pre}の${b((hi[0].per / lo[0].per).toFixed(1) + '倍')}です。`);
    }
    if (regions) {
      const reg = Object.entries(regions)
        .map(([name, arr]) => {
          let cases = 0;
          let people = 0;
          arr.forEach((t) => {
            const p = agg.get(t.short_name);
            cases += p ? p.total : 0;
            people += P.get(year, t.td_sq) || 0;
          });
          return { name, per: people ? (cases / people) * 100000 : 0 };
        })
        .sort((x, y) => y.per - x.per);
      if (reg.length >= 3) {
        prefText.push(
          `地方別では、${reg[0].name}が人口10万人あたり${f1(reg[0].per)}件で最も多く、${reg[reg.length - 1].name}が${f1(reg[reg.length - 1].per)}件で最も少なくなっています。`,
        );
      }
    }
    const ys = years.length ? years : [{ year, data: ssg1 }];
    map = buildMap(dis, ys, P, 'per');
    mapRaw = buildMap(dis, ys, P, 'raw');
  }
  if (prefRows.length >= 3) {
    const t3 = prefRows.slice(0, 3);
    const t3sum = t3.reduce((a, p) => a + p.total, 0);
    prefText.push(
      `件数そのもの（掲載病院の合計）では、${t3[0].pre}が${f(t3[0].total)}件（${t3[0].hospitals}病院）、${t3[1].pre}が${f(t3[1].total)}件（${t3[1].hospitals}病院）、${t3[2].pre}が${f(t3[2].total)}件（${t3[2].hospitals}病院）の順に多く、この3都道府県で掲載病院全体の${pct(t3sum, listed)}%を占めます。`,
    );
  }

  return { dis, year, lead, trend, pref: { text: prefText, rows: prefRows, listed, hasPer: perRows.length > 0 }, map, mapRaw };
}

// 既存の都道府県地図（pr2_map.js）がそのまま読める形のデータを作る
function buildMap(dis, years, P, mode = 'per') {
  const tab = {};
  const val = {};
  let vmn = Infinity;
  let vmx = -Infinity;
  let prev = null;
  years.forEach((y) => {
    const agg = prefAgg(y.data.table.data);
    const items = P.refs
      .map((ref) => {
        const p = agg.get(ref.short_name);
        const people = P.get(y.year, ref.td_sq);
        const cases = p ? p.total : 0;
        const v = mode === 'raw' ? cases : people ? Math.round((cases / people) * 100000 * 10) / 10 : 0;
        return { sq: ref.td_sq, name: ref.td_name, v };
      })
      .sort((x, z) => z.v - x.v);
    const cur = {};
    const data = items.map((it, i) => {
      const r = i + 1;
      cur[it.sq] = { v: it.v, r };
      const pv = prev ? prev[it.sq] : null;
      return {
        r: String(r),
        p: [it.name, it.sq],
        v: [it.v, 0, it.sq],
        d: pv && pv.v ? (((it.v - pv.v) / pv.v) * 100).toFixed(2) : 'NaN',
        f: pv ? (Math.round((it.v - pv.v) * 10) / 10).toString() : '0',
        n: pv ? String(r - pv.r) : '0',
      };
    });
    prev = cur;
    tab[y.year] = { data };
    const vs = items.map((it) => it.v);
    vmn = Math.min(vmn, ...vs);
    vmx = Math.max(vmx, ...vs);
    const sum = vs.reduce((a, v) => a + v, 0);
    val[y.year] = { tm: y.year, sv: mode === 'raw' ? sum : '', mn: (sum / vs.length).toFixed(mode === 'raw' ? 0 : 1) };
  });
  const ys = years.map((y) => y.year);
  return {
    def: {
      tl1: mode === 'raw' ? `${dis}の治療実績（掲載病院の合計）` : `${dis}の人口10万人あたり治療実績`,
      ut1: '件',
      unit2: '件',
      vmn,
      vmx,
      tmn: ys[0],
      tmx: ys[ys.length - 1],
      tml: ys,
    },
    val,
    tab,
    ref: P.ref,
  };
}

/** 都道府県ページ用。sq は 's08' のような都道府県コード */
export function buildDpcPrefInsight(ssg1, all, pop, sq) {
  const P = popIndex(pop);
  if (!P || !P.ref[sq]) return null;
  const ref = P.ref[sq];
  const short = ref.short_name;
  const ken = ref.td_name;
  const dis = ssg1.definition.dis;
  const year = String(ssg1.definition.tim);
  const nat = yearStats(ssg1);
  const inPref = (d) => d.table.data.filter((r) => r.pre === short);
  const rows = inPref(ssg1);
  if (!nat || !rows.length) return null;
  const years = yearList(all);

  const total = rows.reduce((a, r) => a + (num(r.kll) || 0), 0);
  const agg = [...prefAgg(ssg1.table.data).values()].sort((x, y) => y.total - x.total);
  const rankTotal = agg.findIndex((p) => p.pre === short) + 1;
  const people = P.get(year, sq);
  const per = people ? (total / people) * 100000 : null;
  const bySq = Object.fromEntries(P.refs.map((r) => [r.short_name, r]));
  const perList = agg
    .map((p) => {
      const pp = bySq[p.pre] ? P.get(year, bySq[p.pre].td_sq) : null;
      return { pre: p.pre, per: pp ? (p.total / pp) * 100000 : null };
    })
    .filter((p) => p.per != null)
    .sort((x, y) => y.per - x.per);
  const rankPer = perList.findIndex((p) => p.pre === short) + 1;
  const listed = agg.reduce((a, p) => a + p.total, 0);
  const natPer = (listed / P.total(year)) * 100000;
  const wStay = (rs) => {
    let w = 0;
    let s = 0;
    rs.forEach((r) => {
      const n = num(r.kll);
      const z = num(r.zll);
      if (n && z != null) {
        w += n;
        s += n * z;
      }
    });
    return w ? Math.round((s / w) * 10) / 10 : null;
  };
  const stay = wStay(rows);

  const lead = [];
  lead.push(
    `${year}年度に${ken}で「${dis}」の入院治療の実績が公表されている病院は${b(f(rows.length) + '病院')}で、治療実績は合計${b(f(total) + '件')}でした。全国の掲載病院の合計（${f(listed)}件）の${b(pct(total, listed) + '%')}にあたり、${agg.length}都道府県のうち${b(rankTotal + '位')}です。`,
  );
  if (per != null) {
    const ratio = natPer ? per / natPer : null;
    const cmp =
      ratio == null
        ? ''
        : ratio >= 1.1
        ? `全国（${f1(natPer)}件）より多く、`
        : ratio <= 0.9
        ? `全国（${f1(natPer)}件）より少なく、`
        : `全国（${f1(natPer)}件）とほぼ同じで、`;
    lead.push(`人口10万人あたりでは${b(f1(per) + '件')}で、${cmp}${perList.length}都道府県のうち${rankPer}位です。`);
  }
  const prefRanks = tieRanks(rows.map((r) => num(r.kll)));
  const top3 = rows.slice(0, 3);
  const lab3 = rankLabels(prefRanks.slice(0, 3));
  lead.push(
    `${ken}内の${top3.map((r, i) => `${lab3[i]}は${hospLink(r)}の${b(f(num(r.kll)) + '件')}（全国${r.ran}位）`).join('、')}でした。`,
  );
  if (stay != null && nat.stay != null) {
    const d = Math.round((stay - nat.stay) * 10) / 10;
    lead.push(
      `掲載病院の平均在院日数（件数で重みづけ）は${b(f1(stay) + '日')}で、全国の${f1(nat.stay)}日${d === 0 ? 'と同じです' : `より${Math.abs(d).toFixed(1)}日${d < 0 ? '短い' : '長い'}です`}。`,
    );
  }

  let trend = null;
  const stats = years
    .map((y) => {
      const rs = inPref(y.data);
      return { year: y.year, total: rs.reduce((a, r) => a + (num(r.kll) || 0), 0), hospitals: rs.length, stay: wStay(rs) };
    })
    .filter((s) => s.total);
  if (stats.length >= 2) {
    trend = trendText(`${ken}の${dis}`, stats, rankingMoves(years, inPref, `${ken}内の`));
  }

  return {
    dis,
    ken,
    short,
    sq,
    year,
    lead,
    trend,
    rows: rows.map((r, i) => ({ ...r, prefRank: prefRanks[i] })),
    byYear: Object.fromEntries(
      (years.length ? years : [{ year, data: ssg1 }]).map((y) => {
        const rs = inPref(y.data);
        const rk = tieRanks(rs.map((r) => num(r.kll)));
        return [y.year, { columns: y.data.table.columns, rows: rs.map((r, i) => ({ ...r, prefRank: rk[i] })) }];
      }),
    ),
    kpi: { hospitals: rows.length, total, share: pct(total, listed), rankTotal, per, rankPer, stay },
    nat: { total: nat.total, listed, per: natPer, stay: nat.stay, prefs: agg.length },
  };
}

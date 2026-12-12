// DPC詳細ページの説明文を、データから計算して組み立てる（サーバー側で実行）。
// 文章はすべて集計値の当てはめで、推測や医学的な説明は含めない。

const num = (v) => {
  const n = Number(String(v ?? '').replace(/,/g, '').trim());
  return Number.isFinite(n) ? n : null;
};
const f = (n) => new Intl.NumberFormat('ja-JP').format(n);
const pct = (a, b, digits = 1) => (b ? ((a / b) * 100).toFixed(digits) : null);
const rate = (from, to) => (from ? ((to - from) / from) * 100 : null);
const signed = (r) => `${Math.abs(r).toFixed(1)}%${r >= 0 ? '増' : '減'}`;
const cleanName = (s) => String(s || '').replace(/\s+/g, ' ').trim();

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
    stayNon: non ? num(non['在院日数']) : null,
    hospitals: rows.length,
  };
}

export function buildDpcInsight(ssg1, all) {
  const dis = ssg1.definition.dis;
  const year = ssg1.definition.tim;
  const rows = ssg1.table.data;
  const now = yearStats(ssg1);
  if (!now || !now.total || !rows.length) return null;

  // 文中の記法： **強調** と [[病院名|病院ID]]（強調＋病院ページへのリンク）
  const b = (t) => `**${t}**`;
  const hosp = (r) => `[[${cleanName(r.hkj[0])}|${r.hkj[1]}]]（${r.pre}）`;

  // ---- 1. 年度の要点
  const lead = [];
  lead.push(
    `${year}年度に「${dis}」の入院治療の実績が公表されている病院は${b(f(now.hospitals) + '病院')}で、治療実績は全国で合計${b(f(now.total) + '件')}でした。`,
  );
  const withOp = now.total - (now.non || 0);
  const opShare = Number(pct(withOp, now.total));
  if (now.non > 0 && withOp > 0) {
    const tail = now.stay != null ? `平均在院日数は${b(now.stay + '日')}です。` : '';
    if (opShare >= 90) {
      lead.push(`このうち手術ありが${f(withOp)}件（${b(opShare + '%')}）で、ほとんどが手術を伴う入院です。${tail}`);
    } else if (opShare <= 10) {
      lead.push(`手術なしが${f(now.non)}件（${b(pct(now.non, now.total) + '%')}）で、大半が手術を伴わない入院です。${tail}`);
    } else {
      lead.push(`内訳は手術ありが${f(withOp)}件（${b(opShare + '%')}）、手術なしが${f(now.non)}件（${pct(now.non, now.total)}%）です。${tail}`);
    }
  } else if (now.stay != null) {
    lead.push(`平均在院日数は${b(now.stay + '日')}です。`);
  }
  const ranked = rows.slice(0, 3).filter((r) => num(r.kll));
  if (ranked.length) {
    const label = ['1位', '2位', '3位'];
    const parts = ranked.map((r, i) => `${label[i]}は${hosp(r)}の${b(f(num(r.kll)) + '件')}`);
    let s = `治療実績の${parts.join('、')}でした。`;
    const topN = num(ranked[0].kll);
    s += `1位の病院は全国の${pct(topN, now.total)}%にあたります。`;
    if (rows.length >= 30) {
      const top10 = rows.slice(0, 10).reduce((a, r) => a + (num(r.kll) || 0), 0);
      s += `上位10病院の合計は${f(top10)}件（${pct(top10, now.total)}%）です。`;
    }
    lead.push(s);
  }

  // ---- 2. 推移の要点（どの年度からどの年度の話かを必ず書く）
  let trend = null;
  if (all && typeof all === 'object') {
    const years = Object.keys(all)
      .filter((k) => Array.isArray(all[k]) && all[k][0])
      .sort();
    const list = years
      .map((k) => ({ year: k, ...(yearStats(all[k][0]) || {}) }))
      .filter((r) => r.total);
    if (list.length >= 2) {
      const a = list[0];
      const z = list[list.length - 1];
      const span = `${a.year}〜${z.year}年度`;
      const text = [];
      const r = rate(a.total, z.total);
      text.push(
        `${dis}の全国の治療実績は、${a.year}年度の${b(f(a.total) + '件')}から${z.year}年度の${b(f(z.total) + '件')}へ、${list.length - 1}年間で${b(signed(r))}となりました。`,
      );
      const peak = list.reduce((m, x) => (x.total > m.total ? x : m), list[0]);
      const low = list.reduce((m, x) => (x.total < m.total ? x : m), list[0]);
      text.push(
        `${span}のうち、最も多かったのは${peak.year}年度の${f(peak.total)}件、最も少なかったのは${low.year}年度の${f(low.total)}件です。`,
      );
      // 前年度からの変化が最も大きかった年
      let big = null;
      for (let i = 1; i < list.length; i++) {
        const d = rate(list[i - 1].total, list[i].total);
        if (!big || Math.abs(d) > Math.abs(big.d)) big = { d, from: list[i - 1], to: list[i] };
      }
      if (big && Math.abs(big.d) >= 5) {
        text.push(
          `前年度からの変化が最も大きかったのは${big.to.year}年度で、${big.from.year}年度の${f(big.from.total)}件から${f(big.to.total)}件へ${b(signed(big.d))}でした。`,
        );
      }
      if (list.length >= 3) {
        const prev = list[list.length - 2];
        const d = rate(prev.total, z.total);
        text.push(`直近では、${prev.year}年度の${f(prev.total)}件から${z.year}年度の${f(z.total)}件へ${signed(d)}です。`);
      }
      if (a.stay != null && z.stay != null) {
        const diff = Math.round((z.stay - a.stay) * 10) / 10;
        if (diff === 0) text.push(`平均在院日数は、${a.year}年度・${z.year}年度とも${z.stay}日で変わっていません。`);
        else
          text.push(
            `平均在院日数は、${a.year}年度の${a.stay}日から${z.year}年度の${b(z.stay + '日')}へ、${Math.abs(diff).toFixed(1)}日${diff < 0 ? '短く' : '長く'}なりました。`,
          );
      }
      trend = {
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
  }

  // ---- 3. 都道府県別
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
  const prefRows = [...map.values()].sort((x, y) => y.total - x.total);
  const listed = prefRows.reduce((a, p) => a + p.total, 0);
  const prefText = [];
  if (prefRows.length >= 3) {
    const t3 = prefRows.slice(0, 3);
    prefText.push(
      `都道府県別に掲載病院の治療実績を合計すると、最も多いのは${b(t3[0].pre)}の${b(f(t3[0].total) + '件')}（${t3[0].hospitals}病院）で、${t3[1].pre}の${f(t3[1].total)}件（${t3[1].hospitals}病院）、${t3[2].pre}の${f(t3[2].total)}件（${t3[2].hospitals}病院）が続きます。`,
    );
    const t3sum = t3.reduce((a, p) => a + p.total, 0);
    prefText.push(
      `この3都道府県で掲載病院全体の${pct(t3sum, listed)}%を占めます。${prefRows.length < 47 ? `実績が公表されている病院があるのは${prefRows.length}都道府県です。` : ''}`,
    );
  }

  return { dis, year, lead, trend, pref: { text: prefText, rows: prefRows, listed } };
}

// 記法を外した素の文（meta description・構造化データ用）
export function plainText(t) {
  return String(t)
    .replace(/\[\[([^|\]]+)\|[^\]]+\]\]/g, '$1')
    .replace(/\*\*/g, '');
}

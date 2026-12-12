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

  // ---- 1. 冒頭の要約
  const lead = [];
  lead.push(
    `${year}年度に「${dis}」の入院治療の実績が公表されている病院は${f(now.hospitals)}病院で、治療実績は全国で合計${f(now.total)}件でした。`,
  );
  const withOp = now.total - (now.non || 0);
  const opShare = Number(pct(withOp, now.total));
  if (now.non > 0 && withOp > 0) {
    const tail = now.stay != null ? `平均在院日数は${now.stay}日です。` : '';
    if (opShare >= 90) {
      lead.push(`このうち手術ありが${f(withOp)}件（${opShare}%）で、ほとんどが手術を伴う入院です。${tail}`);
    } else if (opShare <= 10) {
      lead.push(`手術なしが${f(now.non)}件（${pct(now.non, now.total)}%）で、大半が手術を伴わない入院です。${tail}`);
    } else {
      lead.push(`内訳は手術ありが${f(withOp)}件（${opShare}%）、手術なしが${f(now.non)}件（${pct(now.non, now.total)}%）です。${tail}`);
    }
  } else if (now.stay != null) {
    lead.push(`平均在院日数は${now.stay}日です。`);
  }
  const top = rows[0];
  const topN = num(top.kll);
  if (topN) {
    let s = `治療実績が最も多いのは${cleanName(top.hkj[0])}（${top.pre}）の${f(topN)}件で、全国の${pct(topN, now.total)}%にあたります。`;
    if (rows.length >= 30) {
      const top10 = rows.slice(0, 10).reduce((a, r) => a + (num(r.kll) || 0), 0);
      s += `上位10病院の合計は${f(top10)}件（${pct(top10, now.total)}%）です。`;
    }
    lead.push(s);
  }

  // ---- 2. 年度推移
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
      const b = list[list.length - 1];
      const text = [];
      const r = rate(a.total, b.total);
      text.push(
        `${dis}の治療実績は、${a.year}年度の${f(a.total)}件から${b.year}年度の${f(b.total)}件へ、${signed(r)}となりました。`,
      );
      const peak = list.reduce((m, x) => (x.total > m.total ? x : m), list[0]);
      if (peak.year !== b.year && peak.year !== a.year) {
        text.push(`最も多かったのは${peak.year}年度の${f(peak.total)}件です。`);
      } else if (peak.year === b.year && list.length >= 3) {
        text.push(`${b.year}年度はこの期間で最も多い件数です。`);
      }
      const y19 = list.find((x) => x.year === '2019');
      const y20 = list.find((x) => x.year === '2020');
      if (y19 && y20) {
        const d = rate(y19.total, y20.total);
        if (Math.abs(d) >= 5) text.push(`2020年度は前年度から${signed(d)}でした。`);
      }
      if (a.stay != null && b.stay != null) {
        const diff = Math.round((b.stay - a.stay) * 10) / 10;
        if (diff === 0) text.push(`平均在院日数は${a.year}年度・${b.year}年度とも${b.stay}日で変わっていません。`);
        else
          text.push(
            `平均在院日数は${a.stay}日から${b.stay}日へ、${Math.abs(diff).toFixed(1)}日${diff < 0 ? '短く' : '長く'}なりました。`,
          );
      }
      trend = {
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
      `都道府県別に掲載病院の治療実績を合計すると、最も多いのは${t3[0].pre}の${f(t3[0].total)}件（${t3[0].hospitals}病院）で、${t3[1].pre}の${f(t3[1].total)}件（${t3[1].hospitals}病院）、${t3[2].pre}の${f(t3[2].total)}件（${t3[2].hospitals}病院）が続きます。`,
    );
    const t3sum = t3.reduce((a, p) => a + p.total, 0);
    prefText.push(
      `この3都道府県で掲載病院全体の${pct(t3sum, listed)}%を占めます。${prefRows.length < 47 ? `実績が公表されている病院があるのは${prefRows.length}都道府県です。` : ''}`,
    );
  }

  return { dis, year, lead, trend, pref: { text: prefText, rows: prefRows, listed } };
}

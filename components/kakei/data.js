// 家計調査のページで共通に使う、読み込みと計算・言葉
import { server, ver, fetchOpts } from '@/components/config';

/** データが無い（403・404）ときだけ null。通信の失敗は例外にして、「ページなし」が固定されるのを防ぐ */
export async function kakei(name) {
  const res = await fetch(`${server}/kakei/${name}.json${ver}`, fetchOpts);
  if (res.ok) return res.json();
  if (res.status === 403 || res.status === 404) return null;
  throw new Error(`kakei/${name}: ${res.status}`);
}

export const nf = (v, d = 0) => (v == null ? '－' : new Intl.NumberFormat('ja-JP', { maximumFractionDigits: d }).format(v));
/** 数と単位。円は整数、人や％は小数2けたまで */
export const val = (v, u = '円') => (v == null ? '－' : `${nf(v, u === '円' ? 0 : 2)}${u === '一万分比' ? '' : u}`);
export const mean = (a) => (a.length && a.every((v) => v != null) ? a.reduce((x, v) => x + v, 0) / a.length : null);
/** 最初の3年と最後の3年の平均を比べた増減（%） */
export const grow = (a) => {
  const p = mean(a.slice(0, 3));
  const q = mean(a.slice(-3));
  return p && q != null ? (q / p - 1) * 100 : null;
};
export const sign = (v, d = 0) => (v == null ? '－' : Math.abs(v) < 0.5 * 10 ** -d ? '±0%' : `${v > 0 ? '+' : '−'}${nf(Math.abs(v), d)}%`);
/** 続けて1位だった、いちばん新しい年までの年数 */
export const streak = (king) => {
  const k = king[king.length - 1];
  if (k == null) return 0;
  let n = 0;
  for (let i = king.length - 1; i >= 0 && king[i] === k; i--) n += 1;
  return n;
};
/** 1位になった回数。[[市の番号, 回数]] を多い順に */
export const reign = (king) => {
  const m = new Map();
  king.forEach((k) => k != null && m.set(k, (m.get(k) || 0) + 1));
  return [...m].sort((a, b) => b[1] - a[1]);
};
/** 年ごとの順位が安定していて、地域の特色と言いやすい項目か（となりの年どうしの順位の相関） */
export const STEADY = 0.4;
export const steady = (i) => i.stab != null && i.stab >= STEADY;
/** いちばん細かい支出の項目か */
export const leaf = (i) => i.lv === 5 && i.g >= '01' && i.g <= '10';

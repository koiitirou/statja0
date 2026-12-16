// 要介護度の追跡（表3-A）を、画面で使う形にする計算。サーバーとブラウザの両方で使う
import { LEVELS, LEVEL_COLOR, END } from './data';

export const ORDER = ['非該当', ...LEVELS, END];
export const KEYS = ORDER.map((n) => ({
  name: n === END ? '認定が終わった（死亡を含む）' : n === '非該当' ? '非該当（介護の必要なし）' : n,
  color: n === END ? LEVEL_COLOR.終了 : LEVEL_COLOR[n],
  dark: [END, '非該当', '要支援1', '要介護1'].includes(n),
}));

/** 合計がちょうど100になるように丸める */
export function to100(v) {
  const t = v.reduce((a, x) => a + x, 0);
  const q = v.map((x) => (x / t) * 100);
  const r = q.map(Math.floor);
  const left = 100 - r.reduce((a, x) => a + x, 0);
  q.map((x, i) => [x - r[i], i])
    .sort((a, b) => b[0] - a[0])
    .slice(0, left)
    .forEach(([, i]) => (r[i] += 1));
  return r;
}

/** その要介護度だった人の、0〜n年後の内訳（ORDER の順） */
export function series(flow, lv) {
  const steps = [ORDER.map((n) => (n === lv ? 1 : 0))];
  Object.keys(flow.after).forEach((k) => {
    const r = flow.after[k][lv];
    steps.push(ORDER.map((n) => r[flow.dest.indexOf(n) + 1] || 0));
  });
  return steps;
}

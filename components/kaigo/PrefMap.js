'use client';
// 都道府県ランキングと同じ地図（年のスライダーつき）に、介護の割合を渡す
import Pr2_map from '@/components/data/function/pr2_map';

/** years: [年]、rows: [{c:'01', name, s:[年ごとの割合]}]、nat: 全国の割合 */
export default function PrefMap({ title, years, rows, nat, unit = '%', every = 1 }) {
  const use = years.map((y, i) => [y, i]).filter(([, i]) => nat[i] != null);
  const all = rows.flatMap((r) => r.s).filter((v) => v != null);
  const r2 = (v) => Math.round(v * 100) / 100;
  const tab = {};
  const val = {};
  let prev = null;
  use.forEach(([y, i]) => {
    const data = rows
      .filter((r) => r.s[i] != null)
      .sort((a, b) => b.s[i] - a.s[i])
      .map((r, k) => {
        const b = prev && prev[r.c];
        return { p: ['', `s${r.c}`], v: [r2(r.s[i])], r: k + 1, d: b && b.v ? (r.s[i] / b.v - 1) * 100 : 'NaN', f: b ? r2(r.s[i] - b.v) : 0, n: b ? k + 1 - b.r : 0 };
      });
    prev = {};
    data.forEach((x) => {
      prev[x.p[1].slice(1)] = { v: x.v[0], r: x.r };
    });
    tab[y] = { data };
    val[y] = { mn: r2(nat[i]), sv: '' };
  });
  const ref = {};
  rows.forEach((r) => {
    ref[`s${r.c}`] = { td_name: r.name, short_name: r.name === '北海道' ? r.name : r.name.replace(/[都府県]$/, '') };
  });
  const def = { tl1: title, ut1: unit, unit2: unit, tmn: use[0][0], tmx: use[use.length - 1][0], vmn: Math.min(...all), vmx: Math.max(...all) };
  return <Pr2_map ssg1={{ def, tab, val, ref }} isfetch marks={use.map(([y]) => ({ value: y, label: (years[years.length - 1] - y) % every ? '' : String(y) }))} />;
}

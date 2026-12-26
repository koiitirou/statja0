// 医科診療行為の個別ページの CSV。ts: medical_ts/<コード>.json（全年度）をブラウザで読んで作る。
import prefs from '@/components/prefecture_list2.json';

const asc = (a) => [...(a || [])].filter((x) => x && x.val).sort((x, y) => x.yrs - y.yrs);

/** 年度ごとの算定回数・男女・点数・売上 */
export function medicalYearRows(ts) {
  const out = [['年度', '算定回数', '女性', '男性', '点数', '売上（算定回数×点数×10円）']];
  asc(ts.dat).forEach((d) => out.push([d.yrs, d.val.pp, d.val.fs, d.val.ms, d.tn, d.tn != null && d.val.pp != null ? d.val.pp * d.tn * 10 : null]));
  return out;
}

/** 年度×年齢（5歳ごと）の男女別の算定回数 */
export function medicalAgeRows(ts) {
  const out = [['年度', '年齢', '女性', '男性']];
  asc(ts.dat).forEach((d) => (d.val.dt || []).forEach((a) => out.push([d.yrs, a.l, a.f, a.m])));
  return out;
}

/** 年度×都道府県の算定回数 */
export function medicalPrefRows(ts) {
  const out = [['年度', '都道府県', '算定回数', '全国に占める割合（%）']];
  asc(ts.pre).forEach((d) => (d.val.dt || []).forEach((p) => out.push([d.yrs, prefs[p.l] ? prefs[p.l].tln : p.l, p.m, p.n])));
  return out;
}

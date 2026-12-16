// 介護DBオープンデータのページで共通に使う、読み込みと色・言葉
import { server, ver, fetchOpts } from '@/components/config';

/** データが無い（403・404）ときだけ null。通信の失敗は例外にして、「ページなし」が固定されるのを防ぐ */
export async function kaigo(name) {
  const res = await fetch(`${server}/kaigo/${name}.json${ver}`, fetchOpts);
  if (res.ok) return res.json();
  if (res.status === 403 || res.status === 404) return null;
  throw new Error(`kaigo/${name}: ${res.status}`);
}

export const LEVELS = ['要支援1', '要支援2', '要介護1', '要介護2', '要介護3', '要介護4', '要介護5'];
// 要支援は緑2段、要介護は青5段（重いほど濃い）。認定の外に出た人は灰色と黄色
export const LEVEL_COLOR = {
  非該当: '#eda100',
  要支援1: '#5fcbb3',
  要支援2: '#159c7c',
  要介護1: '#84b9f3',
  要介護2: '#519ced',
  要介護3: '#257de0',
  要介護4: '#1757ac',
  要介護5: '#0e3d7e',
  終了: '#c3c7d0',
};
export const END = '有効期間終了(死亡含む)';
export const LEVEL_NOTE = {
  要支援1: '日常生活はほぼ自分でできるが、家事などに少し支援が必要',
  要支援2: '要支援1より動く力が落ち、支援が必要',
  要介護1: '立ち上がりや歩行が不安定で、部分的に介助が必要',
  要介護2: '食事やトイレなどにも見守りや介助が必要になる',
  要介護3: 'トイレや着替えなど、日常生活のほぼ全部に介助が必要',
  要介護4: '介助なしで日常生活を送ることが難しい',
  要介護5: '意思の伝達も難しく、ほぼ寝たきりの状態',
};
export const SOURCE =
  '出典：厚生労働省「介護DBオープンデータ」（第1回〜第4回）を加工して作成。元の表は1の位を四捨五入し、小さな数（都道府県では10人未満など）は伏せてあります。';

export const nf = (v, d = 0) => (v == null ? '－' : new Intl.NumberFormat('ja-JP', { maximumFractionDigits: d }).format(v));
export const pct = (v, d = 1) => (v == null ? '－' : `${v.toFixed(d)}%`);
export const man = (v) => (v >= 10000 ? `${nf(v / 10000, 1)}万` : nf(v));
/** 最初と最後の値の差 */
export const gap = (a) => {
  const x = a.filter((v) => v != null);
  return x.length > 1 ? x[x.length - 1] - x[0] : null;
};
export const signed = (v, u = 'ポイント', d = 1) => (v == null ? '－' : Math.abs(v) < 0.05 ? (u ? 'ほぼ同じ' : '0.0') : `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(d)}${u}`);

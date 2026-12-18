// 「病気 × 都道府県」ページを作る組み合わせの一覧を作る。
//   node scripts/build-dpc-pref-list.mjs
// 条件：対象の病気（DIDS）で、その都道府県の掲載病院が MIN_HOSPITALS 件以上。
// 出力：public/comp/data/link/dpc_pref_list.json（ページの可否判定・サイトマップ・リンクに使う）
// DPCデータを更新したら実行し直して、出力をコミットする。
import fs from 'fs';
import path from 'path';

const MIN_HOSPITALS = 5;
// 第1段階：よく見られている病気
const DIDS = [
  '010160', '060565', '090010', '060160', '140210', '160870', '010010', '010060',
  '010090', '050050', '060020', '060340', '070343', '110080', '130030',
  // 第2段階（2026-12）：Search Console で検索での表示が多かった病気
  '020200', '040110', '130040', '140140', '130060', '120060', '070030', '080110',
  '100020', '010130', '060235', '06007x', '020110', '060180', '100180', '050070',
];
// 検索で使われている呼び名（DPC の正式な名前と違うもの）。ページの題を「呼び名（正式な名前）」にする。
// 別名のページ（/dpc/alternative）を都道府県別に作ると同じ中身が2つになるので、題に入れるだけにしている。
const NAMES = {
  '090010': '乳がん', '060020': '胃がん', '110080': '前立腺がん', '050050': '狭心症', '060340': '胆管結石',
  '020200': '加齢黄斑変性', '130040': '多発性骨髄腫', '140140': '口唇口蓋裂', '120060': '子宮筋腫', '080110': '天疱瘡',
  '100020': '甲状腺がん', '060235': '痔ろう', '06007x': '膵臓がん', '020110': '白内障', '060180': 'クローン病',
  '100180': '原発性アルドステロン症', '050070': '心房細動',
};
const BASE = 'https://storage.googleapis.com/statapi1/retable';
const root = process.cwd();
const index = JSON.parse(fs.readFileSync(path.join(root, 'components/prefecture/index_data.json'), 'utf8'));
const prefs = Object.values(index).flat(); // {td_sq, short_name, td_et, td_lt}
const byShort = Object.fromEntries(prefs.map((p) => [p.short_name, p]));

const pages = {};
let total = 0;
for (const did of DIDS) {
  const res = await fetch(`${BASE}/${did}_ssg.json`);
  if (!res.ok) throw new Error(`${did}: ${res.status}`);
  const d = await res.json();
  const count = {};
  d.table.data.forEach((r) => (count[r.pre] = (count[r.pre] || 0) + 1));
  const list = prefs.filter((p) => (count[p.short_name] || 0) >= MIN_HOSPITALS).map((p) => p.td_sq);
  pages[did] = list;
  total += list.length;
  console.log(did, d.definition.dis, list.length);
}
const out = {
  min: MIN_HOSPITALS,
  prefs: Object.fromEntries(prefs.map((p) => [p.td_sq, { slug: p.td_et.toLowerCase(), name: p.td_lt, short: p.short_name }])),
  pages,
  names: NAMES,
};
fs.writeFileSync(path.join(root, 'public/comp/data/link/dpc_pref_list.json'), JSON.stringify(out));
console.log('pages', total, Object.keys(byShort).length);

// 特定健診の個別ページ用に、最新年度だけの JSON（ph2/<cid>_ssg.json）を作る。
//   node scripts/build-checkup-ssg.mjs
// ページを作るときはこれだけを読む。全年度（ph2/<cid>_mean.json、kub/<cid>_kubun.json）は
// 表を出すときにブラウザが取りにいく。
// 出力：<置き場>/checkup/out/ph2/<cid>_ssg.json → gs://statapi1/ph2/ へアップロード
// 特定健診のデータ（ph2/*_mean.json）を更新したら実行し直す。
import fs from 'fs';
import path from 'path';

const root = process.cwd();
const DATA = process.env.STATJA_DATA_DIR || 'C:/Folder/statja-data';
const OUT = path.join(DATA, 'checkup', 'out', 'ph2');
const BASE = 'https://storage.googleapis.com/statapi1/ph2';
const list = JSON.parse(fs.readFileSync(path.join(root, 'components/mdc/exp/checkup_path.json'), 'utf8'));
fs.mkdirSync(OUT, { recursive: true });

for (const { params } of list) {
  const cid = params.cid;
  const res = await fetch(`${BASE}/${cid}_mean.json`);
  if (!res.ok) throw new Error(`${cid}: ${res.status}`);
  const j = await res.json();
  const years = j.dat;
  const last = years[years.length - 1];
  const prev = years.length > 1 ? years[years.length - 2] : null;
  const nat = (y) => y.yal.find((r) => r.p == 's00');
  const out = {
    def: { i_0: j.def.i_0, i_3: j.def.i_3, unt: j.def.unt },
    yrs: years.map((y) => y.yrs),
    last, // 最新年度（全国と47都道府県）
    prev: prev ? { yrs: prev.yrs, f8: nat(prev).f8, m8: nat(prev).m8 } : null, // 前年度の全国平均
    trend: years.map((y) => ({ year: String(y.yrs), f: Number(nat(y).f8), m: Number(nat(y).m8) })), // 全国平均の推移
  };
  fs.writeFileSync(path.join(OUT, `${cid}_ssg.json`), JSON.stringify(out));
  console.log(cid, last.yrs, JSON.stringify(out).length);
}
console.log('→', OUT);

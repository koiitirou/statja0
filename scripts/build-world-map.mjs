// 世界トップの「国を押すと…」の欄に出す世界地図（国の形）を作る。
//   node scripts/build-world-map.mjs
// 入力：components/wor/w110m_iso2.json（国の形）、components/top/world.json（欄に出す国）
// 出力：public/top/world_map.json  { w, h, c: [[国コード, SVG の path]] }（ブラウザが欄を出すときに読む）
// 国の形のデータか、欄に出す国が変わったら実行し直して、出力をコミットする。
import fs from 'fs';
import path from 'path';
import { feature } from 'topojson-client';
import { geoNaturalEarth1, geoPath } from 'd3-geo';

const root = process.cwd();
const rj = (p) => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));
const topo = rj('components/wor/w110m_iso2.json');
const have = new Set(rj('components/top/world.json').cs.map((c) => c.k));
const ALIAS = { XXK: 'XK', PSX: 'PS' }; // 地図のコード → データのコード
const W = 1000;

const fc = feature(topo, topo.objects.world);
fc.features = fc.features.filter((f) => f.id !== 'AQ' && f.id !== 'ATF');
const proj = geoNaturalEarth1().fitWidth(W, fc);
const gp = geoPath(proj).digits(1);
const [[, y0], [, y1]] = gp.bounds(fc);
proj.translate([proj.translate()[0], proj.translate()[1] - y0]);
const H = Math.ceil(y1 - y0);

let on = 0;
const c = fc.features
  .map((f) => {
    const k = ALIAS[f.id] || f.id;
    const ok = have.has(k);
    if (ok) on++;
    return [ok ? k : '', gp(f)]; // データの無い国は、押せない形としてだけ出す
  })
  .filter((x) => x[1]);
const out = path.join(root, 'public/top/world_map.json');
fs.writeFileSync(out, JSON.stringify({ w: W, h: H, c }));
console.log('国の形', c.length, '押せる国', on, '高さ', H, 'bytes', fs.statSync(out).size);

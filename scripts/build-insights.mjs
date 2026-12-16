// ページの説明文（要点・推移・都道府県別の文章）を前もって作り、GCS に置く JSON にする。
//   node scripts/build-insights.mjs            （全部）
//   node scripts/build-insights.mjs dpc        （dpc / pref / city / yasai のどれかだけ）
// ページは作られるときにこの JSON を1つ読むだけにする（全年度データはサーバー側で読まない）。
// 入力：このPCのデータ置き場（STATJA_DATA_DIR、既定 C:/Folder/statja-data）
//   dpc/out/retable/<did>_ssg.json, <did>_all.json
//   city/out/citjson2/<id>_int.json
//   prefecture/out/pr2json2/<id>_int.json（無ければ live）, prefecture/live/yasaijson/<id>_int.json
// 出力：<置き場>/insight/out/insight/{dpc,dpc_pref,pref,city,yasai}/*.json → gs://statapi1/insight/ へアップロード
// データ（DPC・都道府県・市区町村・野菜）を更新したら実行し直す。
import fs from 'fs';
import os from 'os';
import path from 'path';
import { pathToFileURL } from 'url';

const root = process.cwd();
const DATA = process.env.STATJA_DATA_DIR || 'C:/Folder/statja-data';
const OUT = path.join(DATA, 'insight', 'out', 'insight');
const only = process.argv[2];
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const rj = (p) => read(path.join(root, p));
const write = (dir, name, obj) => {
  fs.mkdirSync(path.join(OUT, dir), { recursive: true });
  fs.writeFileSync(path.join(OUT, dir, `${name}.json`), JSON.stringify(obj));
};
// ページと同じ関数で作る（.js を ES モジュールとして読むため、一時的に .mjs にコピーする）
const load = async (rel) => {
  const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'insight-')), path.basename(rel).replace(/\.js$/, '.mjs'));
  fs.copyFileSync(path.join(root, rel), tmp);
  return import(pathToFileURL(tmp).href);
};
const { buildDpcInsight, buildDpcPrefInsight } = await load('components/data/function/dpc_insight.js');
const { buildPrefInsight, normalizeYasai } = await load('components/data/function/pref_insight.js');
const { buildPrefInsightV2, buildCityInsight } = await load('components/data/function/pref_insight_v2.js');

const pr2_path = rj('components/pr2_path/pr2_path.json');
const regions = {};
Object.values(pr2_path.pref).forEach((x) => (regions[x.td_sq] = x.region));
const count = {};
const fail = [];

if (!only || only === 'dpc') {
  const dir = path.join(DATA, 'dpc', 'out', 'retable');
  const array4 = rj('public/comp/data/link/dpc_ssg_list2.json');
  const prefList = rj('public/comp/data/link/dpc_pref_list.json');
  const index_data = rj('components/prefecture/index_data.json');
  const pop1 = read(path.join(DATA, 'prefecture', 'live', 'pr2json2', 'A1101_int.json'));
  count.dpc = 0;
  count.dpc_pref = 0;
  for (const s of array4) {
    const did = s.params.did;
    try {
      const ssg1 = read(path.join(dir, `${did}_ssg.json`));
      const allPath = path.join(dir, `${did}_all.json`);
      const all1 = fs.existsSync(allPath) ? read(allPath) : null;
      const pages = prefList.pages[did] || [];
      const insight = buildDpcInsight(ssg1, all1, {
        list: array4.map((x) => x.params),
        pop: pop1,
        regions: index_data,
        prefPages: pages,
        prefSlugs: Object.fromEntries(pages.map((sq) => [prefList.prefs[sq].short, prefList.prefs[sq].slug])),
      });
      if (insight) {
        write('dpc', did, insight);
        count.dpc++;
      }
      for (const sq of pages) {
        const ins = buildDpcPrefInsight(ssg1, all1, pop1, sq);
        if (ins) {
          write('dpc_pref', `${did}_${sq}`, ins);
          count.dpc_pref++;
        }
      }
    } catch (e) {
      fail.push(`dpc ${did}: ${e.message}`);
    }
  }
}

if (!only || only === 'pref') {
  // 作り直したデータ（out）があればそれを使う。無ければ公開中の控え（live）
  const outDir = path.join(DATA, 'prefecture', 'out', 'pr2json2');
  const dir = fs.existsSync(outDir) ? outDir : path.join(DATA, 'prefecture', 'live', 'pr2json2');
  const pop = read(path.join(dir, 'A1101_int.json')); // 人口あたりの計算に使う総人口
  count.pref = 0;
  for (const s of pr2_path.path) {
    const id = s.params.id;
    try {
      const p = path.join(dir, `${id}_int.json`);
      if (!fs.existsSync(p)) continue;
      const insight = buildPrefInsightV2(read(p), { regions, pop, c1: s.params.c1 });
      if (insight) {
        write('pref', id, insight);
        count.pref++;
      }
    } catch (e) {
      fail.push(`pref ${id}: ${e.message}`);
    }
  }
}

if (!only || only === 'city') {
  const dir = path.join(DATA, 'city', 'out', 'citjson2');
  // 人口あたりの計算に使う人口（総人口と、住民基本台帳人口の総数）。年の近いほうを使う
  const pops = ['A1101', 'A2301'].map((i) => read(path.join(dir, `${i}_int.json`)));
  count.city = 0;
  for (const s of rj('components/cit_path/cit_path.json').path) {
    const id = s.params.city;
    try {
      const p = path.join(dir, `${id}_int.json`);
      if (!fs.existsSync(p)) continue;
      const insight = buildCityInsight(read(p), { pops, c1: s.params.c1 });
      if (insight) {
        write('city', id, insight);
        count.city++;
      }
    } catch (e) {
      fail.push(`city ${id}: ${e.message}`);
    }
  }
}

if (!only || only === 'yasai') {
  const dir = path.join(DATA, 'prefecture', 'live', 'yasaijson');
  const ref1 = rj('components/prefecture_list2.json');
  count.yasai = 0;
  for (const s of rj('components/pr2_path/yasai_path.json').path) {
    const id = s.params.yasai;
    try {
      const p = path.join(dir, `${id}_int.json`);
      if (!fs.existsSync(p)) continue;
      const insight = buildPrefInsight(normalizeYasai(read(p), ref1), regions, { totalLabel: '全国の収穫量', shortLabel: '全国の収穫量' });
      if (insight) {
        write('yasai', id, insight);
        count.yasai++;
      }
    } catch (e) {
      fail.push(`yasai ${id}: ${e.message}`);
    }
  }
}

console.log('作った数', count, '→', OUT);
if (fail.length) console.log('作れなかったもの', fail.length, fail.slice(0, 10));

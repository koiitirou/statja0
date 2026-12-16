// ヘッダーの全体検索が読み込む索引を public/search/*.json に書き出す。
// 各一覧JSON（ページ生成に使っているものと同じ）から [表示名, URL, 補足] の配列を作るだけ。
// `npm run dev` / `npm run build` の前に自動で走る（package.json の predev / prebuild）。
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const J = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const out = join(root, 'public', 'search');
mkdirSync(out, { recursive: true });

const dpc = J('public/comp/data/link/dpc_ssg_list2.json');
const dpcAlt = J('public/comp/data/link/dpc_alternative_path.json');
const hospital = J('public/comp/data/link/hospital_ssg_list.json');
const pr2 = J('components/pr2_path/pr2_path.json');
const yasai = J('components/pr2_path/yasai_path.json');
const cit = J('components/cit_path/cit_path.json');
const wor = J('components/wor/wor_path.json');
const pop0 = J('components/pop/pop_path.json');
const pop1 = J('components/pop/jpop_path1.json');
const pop2 = J('components/pop/jpop_path2.json');
const medical = J('components/path_ndb/medical_path.json');
const drug = J('components/path_ndb/sum_prescription_path.json');
const checkup = J('components/mdc/exp/checkup_path.json');
const kaigo = J('components/kaigo/kaigo_path.json');
const kakei = J('components/kakei/kakei_path.json');

// g: グループのキー（components/GlobalSearch.js の GROUPS と対応）
const files = {
  // 病院をさがす
  hospital: [
    { g: 'dpc', items: dpc.map((s) => [s.params.dis, `/dpc/${s.params.did}`, s.params.nis]) },
    { g: 'dpc', items: dpcAlt.map((s) => [s.params.dext, `/dpc/alternative/${s.params.dhsh}`, s.params.dis]) },
    { g: 'hospital', items: hospital.map((s) => [s.params.hsn, `/hospital/${s.params.hospital}`, s.params.short_name]) },
  ],
  // 地域の統計
  region: [
    { g: 'prefecture', items: pr2.path.map((s) => [s.params.nm, `/prefecture/category/${s.params.id}`, '']) },
    { g: 'prefecture', items: yasai.path.map((s) => [s.params.nm, `/prefecture/vegetable/${s.params.yasai}`, '収穫量']) },
    { g: 'city', items: cit.path.map((s) => [s.params.nm, `/city/category/${s.params.city}`, '']) },
    { g: 'city', items: Object.values(cit.pref).map((s) => [s.jln, `/city/cinfo/${s.jis}`, '市区町村データ']) },
    { g: 'world', items: wor.path.map((s) => [s.params.nm2, `/world/${s.params.category}`, '']) },
    { g: 'world', items: Object.values(wor.country).map((s) => [s.jpn, `/country/${s.is2}`, '国別データ']) },
    {
      g: 'pyramid',
      items: [...pop0, ...pop1, ...pop2].map((s) => [
        s.params.cl === 'sh' ? `${s.params.name} ${s.params.kata}` : s.params.jpni,
        `/pyramid/${s.params.iso2}`,
        '人口ピラミッド',
      ]),
    },
  ],
  // 医療の統計
  medical: [
    { g: 'medical', items: [['薬の供給不足の推移（限定出荷・供給停止・出荷調整）', '/supply', '処方薬']] },
    { g: 'medical', items: medical.path.map((s) => [s.params.nm, `/medical/${s.params.mid}`, s.params.sec]) },
    { g: 'medical', items: medical.subpath.map((s) => [s.params.bnm, `/medical/sub/${s.params.sub}`, `${s.params.sec}・分類`]) },
    { g: 'medical', items: medical.epath.map((s) => [s.params.sec, `/medical/category/${s.params.cat}`, '区分']) },
    { g: 'checkup', items: checkup.map((s) => [s.params.jpn, `/ndb/checkup/${s.params.cid}`, '特定健診']) },
  ],
  drug: [
    {
      g: 'drug',
      items: drug.path.map((s) => [
        s.params.ei2 === 'gen' ? `【一般名】${s.params.dn2}` : s.params.dn2,
        `/ndb/prescription/${s.params.id2}`,
        '',
      ]),
    },
    { g: 'drug', items: drug.epath.map((s) => [s.params.enm, `/ndb/${s.params.eid}`, '薬効分類']) },
  ],
  // 家計の支出ランキング
  kakei: [
    {
      g: 'kakei',
      items: [
        ['家計の支出ランキング（家計調査）', '/kakei', ''],
        ['家計の支出 日本一の年表', '/kakei/first', ''],
      ],
    },
    { g: 'kakei', items: kakei.items.map(([id, nm, grp]) => [nm, `/kakei/item/${id}`, grp]) },
    { g: 'kakei', items: kakei.cities.map(([c, nm, pref]) => [`${nm}の家計`, `/kakei/city/${c}`, pref]) },
  ],
  // 介護の統計
  kaigo: [
    {
      g: 'kaigo',
      items: [
        ['介護の統計（要介護認定・認知症・施設）', '/kaigo', ''],
        ['要介護度のその後（6年後までの追跡）', '/kaigo/flow', ''],
        ['介護施設の利用者数（特養・老健・介護医療院）', '/kaigo/facility', ''],
      ],
    },
    { g: 'kaigo', items: kaigo.items.map(([id, nm, grp]) => [nm, `/kaigo/item/${id}`, grp]) },
    { g: 'kaigo', items: Object.entries(kaigo.prefs).map(([c, nm]) => [`${nm}の介護`, `/kaigo/pref/${c}`, '都道府県']) },
    { g: 'kaigo', items: kaigo.areas.map(([c, nm, pref]) => [`${nm}の介護`, `/kaigo/area/${c}`, pref]) },
  ],
};

let total = 0;
for (const [name, groups] of Object.entries(files)) {
  const n = groups.reduce((a, g) => a + g.items.length, 0);
  total += n;
  writeFileSync(join(out, `${name}.json`), JSON.stringify(groups));
  console.log(`search index: ${name}.json ${n} 件`);
}
console.log(`search index: 合計 ${total} 件 → public/search/`);

// 世界ランキングのページが国のタブに使う、国だけの一覧（wor_path.json 全体は検索欄に触れたときに読む）
writeFileSync(join(root, 'components/wor/country_list.json'), JSON.stringify(wor.country));

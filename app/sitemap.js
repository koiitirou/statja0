import fs from 'fs';
import path from 'path';

const SITE_URL = 'https://statja.com';
// Sitemaps spec caps a single file at 50,000 URLs. We have >50k, so split with
// generateSitemaps(). Keep chunks comfortably under the cap.
const CHUNK = 45000;

function readJson(filePath) {
  const fullPath = path.join(process.cwd(), filePath);
  return JSON.parse(fs.readFileSync(fullPath, 'utf-8'));
}

function buildAll() {
  const now = new Date().toISOString();
  const entry = (p) => ({ url: `${SITE_URL}${p}`, lastModified: now, changeFrequency: 'daily', priority: 0.7 });

  // Static pages
  const staticPaths = ['/', '/bed', '/city', '/dpc', '/dpc/alternative', '/hospital', '/ndb', '/ndb/checkup', '/supply', '/supply/changes', '/supply/better', '/supply/worse', '/supply/trend', '/supply/impact', '/supply/list', '/medical', '/prefecture', '/world', '/post/privacypolicy'];
  const urls = staticPaths.map(entry);

  // /hospital/[hospital]
  const hospital_ssg_list = readJson('public/comp/data/link/hospital_ssg_list.json');
  hospital_ssg_list.forEach((s) => urls.push(entry(`/hospital/${s.params.hospital}`)));

  // /dpc/[did]
  const dpc_ssg_list2 = readJson('public/comp/data/link/dpc_ssg_list2.json');
  dpc_ssg_list2.forEach((s) => urls.push(entry(`/dpc/${s.params.did}`)));

  // /dpc/[did]/[pref] - 病気×都道府県（掲載病院が一定数以上の組み合わせだけ）
  const dpc_pref = readJson('public/comp/data/link/dpc_pref_list.json');
  Object.entries(dpc_pref.pages).forEach(([did, sqs]) =>
    sqs.forEach((sq) => urls.push(entry(`/dpc/${did}/${dpc_pref.prefs[sq].slug}`))),
  );

  // /dpc/alternative/[dhsh]
  const dpc_alt = readJson('public/comp/data/link/dpc_alternative_path.json');
  dpc_alt.forEach((s) => urls.push(entry(`/dpc/alternative/${s.params.dhsh}`)));

  // /bed/[bed]
  const bed_path = readJson('public/comp/data/link/bed_path.json');
  bed_path.forEach((s) => urls.push(entry(`/bed/${s.params.bed}`)));

  // /ndb/[eid]
  const path1 = readJson('public/comp/data/link/path1.json');
  path1.forEach((s) => urls.push(entry(`/ndb/${s.params.eid}`)));

  // /ndb/[eid] - epath has 2,953 category-level NDB prescription pages
  const sum_presc = readJson('components/path_ndb/sum_prescription_path.json');
  sum_presc.epath.forEach((s) => urls.push(entry(`/ndb/${s.params.eid}`)));

  // /ndb/prescription/[id2] - path array has all 18,902 individual prescription entries
  sum_presc.path.forEach((s) => urls.push(entry(`/ndb/prescription/${s.params.id2}`)));

  // /ndb/checkup/[cid]
  const checkup = readJson('components/mdc/exp/checkup_path.json');
  checkup.forEach((s) => urls.push(entry(`/ndb/checkup/${s.params.cid}`)));

  // /medical/[mid] - 医科診療行為（算定回数）
  const medical = readJson('components/path_ndb/medical_path.json');
  medical.path.forEach((s) => urls.push(entry(`/medical/${s.params.mid}`)));
  // /medical/category/[cat] - 区分別ランキング
  (medical.epath || []).forEach((s) => urls.push(entry(`/medical/category/${s.params.cat}`)));
  // /medical/sub/[sub] - 分類別ランキング
  (medical.subpath || []).forEach((s) => urls.push(entry(`/medical/sub/${s.params.sub}`)));

  // /pyramid/[iso2]
  const pop0 = readJson('components/pop/pop_path.json');
  const pop1 = readJson('components/pop/jpop_path1.json');
  const pop2 = readJson('components/pop/jpop_path2.json');
  [...pop0, ...pop1, ...pop2].forEach((s) => urls.push(entry(`/pyramid/${s.params.iso2}`)));

  // /world/[category]
  const wor = readJson('components/wor/wor_path.json');
  wor.topic.forEach((t) => t.itm.forEach((item) => urls.push(entry(`/world/${item}`))));

  // /country/[country]
  Object.keys(wor.country).forEach((code) => urls.push(entry(`/country/${code}`)));

  // /prefecture/[lnk]
  const pr2 = readJson('components/pr2_path/pr2_path.json');
  Object.values(pr2.refs).forEach((v) => urls.push(entry(`/prefecture/${v.params.lnk}`)));

  // /prefecture/category/[id] - use the flat path array
  pr2.path.forEach((s) => urls.push(entry(`/prefecture/category/${s.params.id}`)));

  // /prefecture/info/[...prefec] - 47 prefectures × (14 pr2 + 2 yasai) lnk values
  const ref2 = readJson('components/prefecture_list2.json');
  const yasai = readJson('components/pr2_path/yasai_path.json');
  const allLnks = Object.values(pr2.refs).map((v) => v.params.lnk);
  if (yasai.refs) Object.values(yasai.refs).forEach((v) => allLnks.push(v.params.lnk));
  Object.keys(ref2).forEach((prefCode) => {
    if (prefCode !== 's00') {
      allLnks.forEach((lnk) => urls.push(entry(`/prefecture/info/${prefCode}/${lnk}`)));
    }
  });

  // /prefecture/vegetable/[yasai]
  yasai.path.forEach((s) => urls.push(entry(`/prefecture/vegetable/${s.params.yasai}`)));

  // /city/category/[city]
  const cit = readJson('components/cit_path/cit_path.json');
  cit.path.forEach((s) => urls.push(entry(`/city/category/${s.params.city}`)));

  // /city/cinfo/[cinfo]
  Object.keys(cit.pref).forEach((code) => urls.push(entry(`/city/cinfo/${code}`)));

  // /patient/[mdc] and /zaiin/[mdc]
  const mdcs = ['m00','m01','m02','m03','m04','m05','m06','m07','m08','m09','m10','m11','m12','m13','m14','m15','m16','m17','m18'];
  mdcs.forEach((m) => { urls.push(entry(`/patient/${m}`)); urls.push(entry(`/zaiin/${m}`)); });

  // /kaigo - 入口・追跡・施設、項目、都道府県、市区町村（保険者）
  const kaigo = readJson('components/kaigo/kaigo_path.json');
  ['/kaigo', '/kaigo/flow', '/kaigo/facility'].forEach((p) => urls.push(entry(p)));
  kaigo.items.forEach(([id]) => urls.push(entry(`/kaigo/item/${id}`)));
  Object.keys(kaigo.prefs).forEach((c) => urls.push(entry(`/kaigo/pref/${c}`)));
  kaigo.areas.forEach(([c]) => urls.push(entry(`/kaigo/area/${c}`)));

  // /kakei - 入口・年表、項目、市
  const kakei = readJson('components/kakei/kakei_path.json');
  ['/kakei', '/kakei/first'].forEach((p) => urls.push(entry(p)));
  kakei.items.forEach(([id]) => urls.push(entry(`/kakei/item/${id}`)));
  kakei.cities.forEach(([c]) => urls.push(entry(`/kakei/city/${c}`)));

  return urls;
}

// Split into <=50,000-URL chunks. Next.js serves these at /sitemap/[id].xml
// and a sitemap index at /sitemap.xml.
export async function generateSitemaps() {
  const total = buildAll().length;
  const count = Math.max(1, Math.ceil(total / CHUNK));
  return Array.from({ length: count }, (_, id) => ({ id }));
}

export default function sitemap({ id }) {
  const all = buildAll();
  const i = Number(id) || 0;
  return all.slice(i * CHUNK, (i + 1) * CHUNK);
}

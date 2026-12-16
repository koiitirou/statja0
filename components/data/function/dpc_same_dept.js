import dpcList from '@/public/comp/data/link/dpc_ssg_list2.json';

/** 同じ診療科で件数の多い病気。サーバー側で6件に絞って渡す（一覧全体をブラウザに送らない） */
export const sameDept = (def) =>
  dpcList
    .filter((s) => s.params.nid == def.nid && s.params.did != def.did)
    .sort((a, b) => Number(b.params.kll) - Number(a.params.kll))
    .slice(0, 6)
    .map(({ params: p }) => ({ did: p.did, dis: p.dis, kll: p.kll }));

import { server, ver } from '@/components/config';

/** ページ作成時に使う「今の状況」。推移はページに入れず、ブラウザで読む（DrugSupply.js）。1日ごとに取り直す */
export async function loadSupply(gid) {
  if (!gid) return null;
  const res = await fetch(`${server}/supply/item/${gid}.json${ver}`, { next: { revalidate: 86400 } });
  if (res.status === 404) return null;
  // 一時的な失敗は例外にする（前に作ったページがそのまま使われる）
  if (!res.ok) throw new Error(`supply/item/${gid}.json: HTTP ${res.status}`);
  const d = await res.json();
  return {
    date: d.days[d.days.length - 1],
    first: d.days[0],
    name: d.name,
    // 一度も供給不足の記録が無い成分では、目立つ表示をしない
    ever: [...d.items, ...d.old].some((x) => x.h.some((r) => r[1] === '1' || r[1] === '2')),
    items: d.items.map(({ y, n, m, id, s, r, p, h }) => ({ y, n, m, id, s, r, p, c: h[h.length - 1][1] })),
  };
}

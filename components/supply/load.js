import { server, ver } from '@/components/config';
import { summarize } from './status';

/**
 * ページ作成時に使う「今の状況」（題名・説明文・本文の文字）。推移は入れない。
 * 費用を抑えるため、時間での作り直しはしない（revalidate: false）。見る人には、ブラウザが最新のものに差し替える。
 */
export async function loadSupply(gid) {
  if (!gid) return null;
  const res = await fetch(`${server}/supply/item/${gid}.json${ver}`, { next: { revalidate: false } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`supply/item/${gid}.json: HTTP ${res.status}`);
  return summarize(await res.json());
}

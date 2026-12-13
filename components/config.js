const isServer = typeof window === 'undefined';
// In dev, route server-side fetches through the local origin so that any JSON
// placed under public/statapi1/** is served locally first (afterFiles rewrite
// proxies everything else to GCS). In prod, fetch GCS directly.
const isDev = process.env.NODE_ENV !== 'production';
const devPort = process.env.PORT || '3000';
const gcs = 'https://storage.googleapis.com/statapi1';
// ブラウザからは、本番（statja.com）では GCS へ直接取りにいく（Vercel を経由させない）。
// バケットの CORS が許可しているのは statja.com だけなので、プレビューや開発では /statapi1 の中継を使う。
export const server = isServer
  ? isDev
    ? `http://localhost:${devPort}/statapi1`
    : gcs
  : window.location.hostname === 'statja.com'
    ? gcs
    : '/statapi1';

// In dev, don't cache JSON fetches (so regenerated public/statapi1 files always show).
// In prod, cache forever (ISR static data).
export const fetchOpts = isDev ? { cache: 'no-store' } : { next: { revalidate: false } };

// 出荷状況の共通部品。サーバー側（ページ作成時）とブラウザの両方で使う。
// 状況の1文字（data-pipeline/supply/build.py と同じ）
export const STATUS = {
  0: { name: '通常出荷', color: '#5cb583' },
  // 広く使われている「出荷調整」を主にし、厚労省の区分名「限定出荷」を添える。絞っている（1）と止まっている（2）は混ぜない
  1: { name: '出荷調整（限定出荷）', short: '出荷調整', color: '#d98200' },
  2: { name: '供給停止', short: '供給停止', color: '#c22f3d' },
  3: { name: '薬価削除（販売終了へ）', color: '#8a93a3' },
  '-': { name: '記録なし', color: 'transparent' },
};
export const SOURCE_URL = 'https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/kenkou_iryou/iryou/kouhatu-iyaku/04_00003.html';
export const jaDate = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return `${y}年${m}月${d}日`;
};
export const jaMonth = (s) => {
  const [y, m] = s.split('-').map(Number);
  return `${y}年${m}月`;
};
/** 表の見出し用の短い日付。例：11/16（年は表の上の「◯年◯月◯日の記録と比較」で分かる） */
export const jaShort = (s) => {
  const [, m, d] = s.split('-').map(Number);
  return `${m}/${d}`;
};
/** 何か月前か。記録が少ない時期は、実際の間隔をそのまま出す */
export const ago = (from, to) => {
  const n = (Date.parse(to) - Date.parse(from)) / 864e5;
  if (n <= 10) return n >= 5 ? '約1週間前' : `${n}日前`;
  const m = Math.round(n / 30.4);
  if (m >= 12) return m % 12 ? `約${Math.floor(m / 12)}年${m % 12}か月前` : `${m / 12}年前`;
  return m === 6 ? '半年前' : `${m === 1 ? '' : '約'}${m}か月前`;
};
/** 期間の切り替えボタンの文字。例：1か月、8か月、1年3か月 */
export const span = (from, to) => ago(from, to).replace(/^約|前$/g, '');
export const isShort = (c) => c === '1' || c === '2';

const nfkc = (s) => s.normalize('NFKC').replace(/\s/g, '');
const FORM =
  /(口腔内崩壊錠|OD錠|徐放錠|腸溶錠|チュアブル錠|錠|徐放カプセル|カプセル|ドライシロップ|シロップ|細粒|顆粒|散|内用液|内服液|内服ゼリー|ゼリー|外用ポンプスプレー|外用液|外用スプレー|スプレー|クリーム|ローション|軟膏|ゲル|テープ|パップ|パッチ|点眼液|点眼|点鼻液|点耳液|坐剤|坐薬|静注用|静注液|静注|点滴静注|筋注|皮下注|注射用|注射液|注)/;

/** 後発品は「クリーム2%」のような剤形と規格、先発品などは品名そのもの */
export function shortName(n) {
  const s = nfkc(n);
  if (!/「.*」/.test(s)) return s;
  const t = s.replace(/「.*?」/g, '');
  const i = t.search(FORM);
  return i > 0 ? t.slice(i) : t;
}

/** 会社ごとにまとめる：[[会社, [品名, …]], …] */
export function byMaker(items) {
  const m = new Map();
  items.forEach((x) => m.set(x.m, [...(m.get(x.m) || []), shortName(x.n)]));
  return [...m];
}

const days_ = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5;
/** 状況が「いつから」か。runs の i 番目について、確かな日か、どの記録の間かを文字にする */
export function since(runs, i, days) {
  const [d, , sure] = runs[i];
  if (i === 0) return d === days[0] ? `${jaDate(d)}より前から` : `${jaDate(d)}までに`;
  if (sure) return `${jaDate(d)}から`;
  const before = days.filter((x) => x < d).pop();
  return !before || days_(before, d) <= 14 ? `${jaDate(d)}ごろから` : `${jaMonth(before)}〜${before.slice(0, 4) === d.slice(0, 4) ? `${Number(d.slice(5, 7))}月` : jaMonth(d)}の間から`;
}
/** その日の状況 */
export function statusAt(runs, d) {
  let c = '-';
  for (const r of runs) if (r[0] <= d) c = r[1];
  return c;
}

/** 成分ファイルが今の画面の読める形か（更新の境目に、残っていた古い形を読んでも落ちないように） */
export const isDrugFile = (d) =>
  !!d && [d.days, d.items, d.old].every(Array.isArray) && d.days.length > 0 && [...d.items, ...d.old].every((x) => Array.isArray(x.h) && x.h.length > 0 && x.h.every((r) => Array.isArray(r) && r[1] in STATUS));

/** 記録日は共通の days.json を使う（変わらない成分のファイルは上げ直さないため、中の日付が古いことがある）。読めなければ中のものを使う */
export const withDays = (d, days) =>
  Array.isArray(days) && days.length >= d.days.length && days.every((x) => /^\d{4}-\d\d-\d\d$/.test(x)) ? { ...d, days } : d;

/** 成分ファイルから、今の状況だけを取り出す（ページ作成時と、ブラウザでの差し替えで同じものを使う） */
export function summarize(d) {
  return {
    date: d.days[d.days.length - 1],
    first: d.days[0],
    name: d.name,
    // 一度も供給不足の記録が無い成分では、目立つ表示をしない
    ever: [...d.items, ...d.old].some((x) => x.h.some((r) => isShort(r[1]))),
    // ページに埋め込むので、空の項目は持たせない
    items: d.items.map(({ y, n, m, id, s, r, p, h }) => {
      const c = h[h.length - 1][1];
      return { y, n, m, c, ...(id && { id }), ...(c !== '0' && { s, ...(r && { r }), ...(p && { p }), t: since(h, h.length - 1, d.days) }) };
    }),
  };
}

/** 今の状況の数 */
export function tally(items) {
  const t = { all: items.length, 0: 0, 1: 0, 2: 0, 3: 0, '-': 0 };
  items.forEach((x) => (t[x.c] += 1));
  t.short = t[1] + t[2];
  return t;
}

// 言い分け：両方を合わせて言うときは「供給不足」、どちらか一方だけなら「出荷調整」か「供給停止」と名指しする
const both = (t) => t[1] > 0 && t[2] > 0;
const kind = (t) => (both(t) ? '供給不足' : t[2] ? '供給停止' : '出荷調整（限定出荷）');
const parts = (t) => [t[1] && `出荷調整${t[1]}`, t[2] && `供給停止${t[2]}`].filter(Boolean).join('・');

/** ページ作成時に出す文章と題名。cur は loadSupply の戻り値、own はこのページの品目（一般名ページでは無し） */
export function supplyTexts(cur, own, name) {
  if (!cur) return null;
  const on = jaDate(cur.date);
  const t = tally(cur.items);
  if (own) {
    const st = own.c === '-' ? '状況の記入なし' : own.c === '3' ? '薬価削除の予定（販売終了へ）' : own.s || STATUS[own.c].name;
    const why = [own.r && `理由は「${own.r}」`, own.p && `解除の見込みは「${own.p}」`].filter(Boolean).join('、');
    const ok = cur.items.filter((x) => x !== own && x.c === '0').length;
    return {
      c: own.c,
      short: isShort(own.c),
      tag: STATUS[own.c].short || STATUS[own.c].name,
      line: st,
      text: `${name}の出荷状況は、${on}時点で${own.c === '1' ? `出荷調整中です。厚生労働省の区分は「${st}」` : `「${st}」`}です${isShort(own.c) && own.t ? `（${own.t}）` : ''}。${isShort(own.c) && why ? `${why}とされています。` : ''}${
        own.c !== '0' && ok ? `同じ成分では、ほかに${ok}品目が通常出荷です。` : ''
      }`,
    };
  }
  const c = t[2] ? '2' : t[1] ? '1' : '0';
  return {
    c,
    short: t.short > 0,
    tag: t.short ? both(t) ? '出荷調整・供給停止あり' : `${STATUS[c].short}あり` : '',
    line: t.short ? `${t.all}品目中${t.short}品目が${kind(t)}${both(t) ? `（${parts(t)}）` : ''}` : `供給不足の品目なし（全${t.all}品目）`,
    text: t.short
      ? `${name}の出荷状況は、${on}時点で${t.all}品目のうち${t.short}品目が${kind(t)}${both(t) ? `（${parts(t)}）` : ''}、${t[0]}品目が通常出荷です。`
      : `${name}の出荷状況は、${on}時点で出荷調整（限定出荷）・供給停止の品目はありません（全${t.all}品目）。`,
  };
}

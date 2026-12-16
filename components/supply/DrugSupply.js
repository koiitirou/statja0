'use client';
// 処方薬ページの「出荷状況」。今の状況（cur）はページ作成時に文字で出し、推移はブラウザで読む。
//   一般名のページ：成分全体の推移と、どの会社が出せているか
//   商品のページ　：その品目の推移と、通常出荷の同成分品
import { useEffect, useState } from 'react';
import Link from 'next/link';
import CsvButtons from '@/components/CsvButtons';
import ShareChart from './ShareChart';
import Strip, { StripLegend } from './Strip';
import { SOURCE_URL, STATUS, jaDate, jaMonth, useSupply } from './data';
import { byMaker, isShort, shortName, supplyTexts } from './status';

const FOLD = 10;
const LONG = 14;
const ORDER = ['2', '1', '0', '3', '-'];

/** ページ上部の1行。一度も供給不足の記録が無い成分では出さない */
export function SupplyLine({ cur, own, name }) {
  if (!cur || !cur.ever) return null;
  const t = supplyTexts(cur, own, name);
  return (
    <a className='sp-line' href='#supply'>
      <i style={{ background: STATUS[t.c].color }} />
      <span>いまの出荷：<b>{t.line}</b></span>
      <span className='go'>くわしく ↓</span>
    </a>
  );
}

function Makers({ items, c }) {
  const L = items.filter((x) => x.c === c);
  if (!L.length) return null;
  const many = L.length > LONG;
  return (
    <div className='sp-makers'>
      <h3>
        <i style={{ background: STATUS[c].color }} />
        {STATUS[c].name} <b>{L.length}</b>
      </h3>
      <ul className={many ? 'many' : undefined}>
        {byMaker(L).map(([m, ns]) => (
          <li key={m}>
            <b>{m}</b>
            <span>{many ? `${ns.length}品目` : [...new Set(ns)].join('・')}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const Product = ({ x }) => (x.id ? <Link prefetch={false} href={`/ndb/prescription/sum_${x.id}`}>{x.n}</Link> : x.n);

const csvRows = (d) => [
  ['成分', 'YJコード', '品目', '会社', '始まった日', '状況', '日付の確かさ'],
  ...d.items.flatMap((x) => x.h.map((r, i) => [d.name, x.y, x.n, x.m, r[0], STATUS[r[1]].name, i === 0 ? '最初の記録日（始まりは不明）' : r[2] ? '更新日の記載あり' : '変化に気づいた記録日'])),
  [],
  ['出典：厚生労働省「医療用医薬品供給状況」を加工して作成（統計リアル https://statja.com）'],
];

const FILTERS = [
  ['all', 'すべて', () => true],
  ['short', '供給不足', (x) => isShort(x.c)],
  ['ok', '通常出荷', (x) => x.c === '0'],
];

/** 一般名のページ：推移と、品目ごとの帯 */
function General({ cur, gid }) {
  const d = useSupply(`item/${gid}`);
  const [f, setF] = useState('all');
  const [open, setOpen] = useState(false);
  const runs = new Map((d ? d.items : []).map((x) => [x.y, x.h]));
  // 供給不足の品目を先に。その中は処方数の多い順（元の並び）のまま
  const hit = cur.items.filter(FILTERS.find((x) => x[0] === f)[2]).sort((a, b) => ORDER.indexOf(a.c) - ORDER.indexOf(b.c));
  const shown = open ? hit : hit.slice(0, FOLD);
  return (
    <>
      <div className='sp-groups'>
        {['2', '1', '0', '3'].map((c) => <Makers key={c} items={cur.items} c={c} />)}
      </div>
      <h3 className='sp-h3'>供給不足の品目数の推移</h3>
      {d ? <ShareChart d={d} /> : <div className='sp-share sp-wait'>{d === null ? '推移のデータを読み込めませんでした。' : '読み込み中…'}</div>}
      <p className='sp-note'>グラフに触れると、その日に供給不足だった会社が出ます。</p>
      <div className='sp-tools'>
        <h3 className='sp-h3'>品目ごとの移り変わり</h3>
        <div className='sp-seg' role='group' aria-label='品目の絞り込み'>
          {FILTERS.map(([k, label, ok]) => (
            <button type='button' key={k} aria-pressed={f === k} onClick={() => setF(k)}>
              {label} {cur.items.filter(ok).length}
            </button>
          ))}
        </div>
      </div>
      <StripLegend />
      <ul className='sp-rows'>
        {shown.map((x) => (
          <li key={x.y}>
            <div className='nm'><Product x={x} /><small>{x.m}</small></div>
            {runs.has(x.y) ? <Strip first={cur.first} last={cur.date} runs={runs.get(x.y)} /> : <div className='sp-strip' />}
            <div className='st'>
              {x.s || STATUS[x.c].name}
              {x.c !== '0' && (x.r || x.p) && <small>{[x.r, x.p && `見込み：${x.p}`].filter(Boolean).join('／')}</small>}
            </div>
          </li>
        ))}
        {!hit.length && <li>当てはまる品目はありません。</li>}
      </ul>
      {shown.length < hit.length && (
        <button type='button' className='sp-more' onClick={() => setOpen(true)}>残り{hit.length - shown.length}品目を表示</button>
      )}
      {d && <CsvButtons items={[{ label: '出荷状況の推移', filename: `${d.name}_出荷状況の推移.csv`, rows: () => csvRows(d) }]} />}
    </>
  );
}

/** 商品のページ：この品目の帯と、通常出荷の同成分品 */
function Own({ cur, gid, own }) {
  const d = useSupply(`item/${gid}`);
  const me = d && d.items.find((x) => x.y === own.y);
  const form = (x) => shortName(x.n);
  const ok = cur.items.filter((x) => x !== own && x.c === '0').sort((a, b) => (form(b) === form(own)) - (form(a) === form(own)));
  return (
    <>
      {d !== null && (
        <>
          <div className='sp-axis sp-note'><span>{jaMonth(cur.first)}</span><span>{jaMonth(cur.date)}</span></div>
          {me ? <Strip first={cur.first} last={cur.date} runs={me.h} /> : <div className='sp-strip' />}
          <StripLegend />
        </>
      )}
      {me && me.h.length > 1 && (
        <ol className='sp-log'>
          {me.h.slice(1).reverse().slice(0, 5).map((r) => (
            <li key={r[0] + r[1]}>{jaDate(r[0])}{r[2] ? 'から' : 'までに'} <b>{STATUS[r[1]].name}</b></li>
          ))}
        </ol>
      )}
      {own.c !== '0' && ok.length > 0 && (
        <>
          <h3 className='sp-h3'>通常出荷の同じ成分の薬（{ok.length}品目）</h3>
          <ul className='sp-alt'>
            {ok.slice(0, 8).map((x) => <li key={x.y}><Product x={x} /><small>{x.m}</small></li>)}
          </ul>
        </>
      )}
      <p><Link prefetch={false} href={`/ndb/prescription/sum_${gid}#supply`}>{cur.name}の全{cur.items.length}品目の出荷状況を見る →</Link></p>
    </>
  );
}

/** #supply 付きで開かれたとき、上のグラフが後から伸びても出荷状況の位置に合わせ直す（操作されたらやめる） */
function useStayAtHash() {
  useEffect(() => {
    if (window.location.hash !== '#supply') return undefined;
    const go = () => document.getElementById('supply')?.scrollIntoView({ behavior: 'instant', block: 'start' });
    const tick = setInterval(go, 250);
    const events = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
    const stop = () => {
      clearInterval(tick);
      clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, stop));
    };
    const timer = setTimeout(stop, 5000);
    go();
    events.forEach((e) => window.addEventListener(e, stop, { passive: true }));
    return stop;
  }, []);
}

export default function DrugSupply({ cur, gid, own, name }) {
  useStayAtHash();
  if (!cur) return null;
  const t = supplyTexts(cur, own, name);
  return (
    <section className='st-card' id='supply'>
      <h2 className='st-h2'>{name}の出荷状況と推移</h2>
      <p>{t.text}{!cur.ever && `${jaMonth(cur.first)}からの記録でも、供給不足になった品目はありません。`}</p>
      {own && (cur.ever || own.c !== '0') && <Own cur={cur} gid={gid} own={own} />}
      {!own && cur.ever && <General cur={cur} gid={gid} />}
      <p className='sp-note'>
        {cur.ever && '変わった日は、厚生労働省の資料に更新日があるものはその日、無いものは変化に気づいた記録日です。'}
        薬の変更は医師・薬剤師に相談してください。出典：<a href={SOURCE_URL}>厚生労働省「医療用医薬品供給状況」</a>を加工。
        <Link href='/supply'>薬全体の供給の推移 →</Link>
      </p>
    </section>
  );
}

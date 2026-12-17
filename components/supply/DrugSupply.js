'use client';
// 処方薬ページの「出荷状況」。今の状況（cur）はページ作成時に文字で出し、推移（d）はブラウザで読む。
//   一般名のページ：成分全体の推移と、どの会社が出せているか
//   商品のページ　：その品目の推移と、通常出荷の同成分品
import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import CsvButtons from '@/components/CsvButtons';
import Strip, { Axis, StripLegend } from './Strip';
import { SOURCE_URL, STATUS, jaDate, jaMonth } from './data';
import { byMaker, isShort, shortName, since, statusAt, supplyTexts } from './status';

const Wait = () => <div className='sp-wait'>読み込み中…</div>;
const ShareChart = dynamic(() => import('./ShareChart'), { ssr: false, loading: Wait });

/** 画面に近づいたら true。グラフはそれまで描かない */
function useNear() {
  const ref = useRef(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (near || !ref.current) return undefined;
    const ob = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && setNear(true), { rootMargin: '500px' });
    ob.observe(ref.current);
    return () => ob.disconnect();
  }, [near]);
  return [ref, near];
}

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

function Makers({ items, c, picked, onPick }) {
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
            <button type='button' aria-pressed={picked === m} onClick={() => onPick(picked === m ? null : m)}>
              <b>{m}</b>
              <span>{many ? `${ns.length}品目` : [...new Set(ns)].join('・')}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

const Product = ({ x }) => (x.id ? <Link prefetch={false} href={`/ndb/prescription/sum_${x.id}`}>{x.n}</Link> : x.n);

const csvRows = (d) => [
  ['薬（一般名）', 'YJコード', '品目', '会社', '始まった日', '状況', '日付の確かさ'],
  ...d.items.flatMap((x) => x.h.map((r, i) => [d.name, x.y, x.n, x.m, r[0], STATUS[r[1]].name, i === 0 ? '最初の記録日（始まりは不明）' : r[2] ? '更新日の記載あり' : '変化に気づいた記録日'])),
  [],
  ['出典：厚生労働省「医療用医薬品供給状況」を加工して作成（統計リアル https://statja.com）'],
];

const FILTERS = [
  ['all', 'すべて', () => true],
  ['short', '供給不足', (x) => isShort(x.c)],
  ['ok', '通常出荷', (x) => x.c === '0'],
];

/** 変わった日の一覧（新しい順） */
const Log = ({ runs, days }) => (
  <ol className='sp-log'>
    {runs.map((r, i) => (
      <li key={r[0] + r[1]}>
        <i style={{ background: STATUS[r[1]].color }} />
        {since(runs, i, days)} <b>{STATUS[r[1]].name}</b>
      </li>
    )).reverse()}
  </ol>
);

function Row({ x, runs, days, day, onDay }) {
  const [open, setOpen] = useState(false);
  const c = day && runs ? statusAt(runs, day) : x.c;
  return (
    <li>
      <div className='nm'><Product x={x} /><small>{x.m}</small></div>
      {runs ? <Strip days={days} runs={runs} day={day} onDay={onDay} /> : <div className='sp-strip' />}
      <div className='st'>
        <span className='sp-now'><i style={{ background: STATUS[c].color }} />{day ? STATUS[c].name : x.s || STATUS[c].name}</span>
        {runs && runs.length > 1 && <button type='button' className='sp-hist' aria-expanded={open} onClick={() => setOpen(!open)}>履歴{open ? ' ×' : ''}</button>}
        {x.c !== '0' && <small className={day ? 'hide' : undefined}>{x.t && <b>{x.t}</b>}<span>{[x.r, x.p && `見込み：${x.p}`].filter(Boolean).join('／')}</span></small>}
      </div>
      {open && runs && <div className='log'><Log runs={runs} days={days} /></div>}
    </li>
  );
}

/** 一般名のページ：推移と、品目ごとの帯。day を選ぶと、グラフと全部の帯がその日に揃う */
function General({ cur, d }) {
  const [f, setF] = useState('all');
  const [mk, setMk] = useState(null);
  const [day, setDay] = useState(null);
  const [open, setOpen] = useState(false);
  const [ref, near] = useNear();
  const list = useRef(null);
  const runs = new Map((d ? d.items : []).map((x) => [x.y, x.h]));
  const pool = mk ? cur.items.filter((x) => x.m === mk) : cur.items;
  // 供給不足の品目を先に。その中は処方数の多い順（元の並び）のまま
  const hit = pool.filter(FILTERS.find((x) => x[0] === f)[2]).sort((a, b) => ORDER.indexOf(a.c) - ORDER.indexOf(b.c));
  const shown = open || mk ? hit : hit.slice(0, FOLD);
  const pick = (m) => {
    setMk(m);
    setF('all');
    if (m) list.current?.scrollIntoView({ block: 'nearest' });
  };
  const back = (e) => e.pointerType === 'mouse' && setDay(null);
  const then = day && d ? [...d.items, ...d.old].map((x) => statusAt(x.h, day)).filter((c) => c !== '-') : null;
  return (
    <div ref={ref}>
      <div className='sp-groups'>
        {['2', '1', '0', '3'].map((c) => <Makers key={c} items={cur.items} c={c} picked={mk} onPick={pick} />)}
      </div>
      <div onPointerLeave={back}>
        <h3 className='sp-h3'>供給不足の品目数の推移</h3>
        <div className='sp-share'>
          {d === null ? <div className='sp-wait'>推移のデータを読み込めませんでした。</div> : d && near ? <ShareChart d={d} day={day} onDay={setDay} /> : <Wait />}
        </div>
        <p className='sp-day' aria-live='polite'>
          {then ? (
            <>
              <b>{jaDate(day)}</b>：{then.length}品目中<b>{then.filter(isShort).length}品目</b>が供給不足
              <button type='button' onClick={() => setDay(null)}>いまに戻す</button>
            </>
          ) : (
            'グラフや下の帯に触れると、その日の状況に切り替わります。'
          )}
        </p>
        <div className='sp-tools' ref={list}>
          <h3 className='sp-h3'>
            品目ごとの移り変わり
            {mk && <button type='button' className='sp-hist' onClick={() => setMk(null)}>{mk} だけ表示中 ×</button>}
          </h3>
          <div className='sp-seg' role='group' aria-label='品目の絞り込み'>
            {FILTERS.map(([k, label, ok]) => (
              <button type='button' key={k} aria-pressed={f === k} onClick={() => setF(k)}>
                {label} {pool.filter(ok).length}
              </button>
            ))}
          </div>
        </div>
        <StripLegend />
        <ul className='sp-rows'>
          <li className='ax'><span /><Axis first={cur.first} last={cur.date} /><span /></li>
          {shown.map((x) => <Row key={x.y} x={x} runs={runs.get(x.y)} days={d ? d.days : null} day={day} onDay={setDay} />)}
          {!hit.length && <li>当てはまる品目はありません。</li>}
        </ul>
      </div>
      {shown.length < hit.length && (
        <button type='button' className='sp-more' onClick={() => setOpen(true)}>残り{hit.length - shown.length}品目を表示</button>
      )}
      {d && <CsvButtons items={[{ label: '出荷状況の推移', filename: `${d.name}_出荷状況の推移.csv`, rows: () => csvRows(d) }]} />}
    </div>
  );
}

/** 商品のページ：この品目の帯と、通常出荷の同成分品 */
function Own({ cur, gid, own, d }) {
  const [day, setDay] = useState(null);
  const me = d && d.items.find((x) => x.y === own.y);
  const form = (x) => shortName(x.n);
  const ok = cur.items.filter((x) => x !== own && x.c === '0').sort((a, b) => (form(b) === form(own)) - (form(a) === form(own)));
  return (
    <>
      {d !== null && (
        <div onPointerLeave={(e) => e.pointerType === 'mouse' && setDay(null)}>
          <Axis first={cur.first} last={cur.date} />
          {me ? <Strip days={d.days} runs={me.h} day={day} onDay={setDay} /> : <div className='sp-strip' />}
          <p className='sp-day'>{day && me ? <><b>{jaDate(day)}</b>：{STATUS[statusAt(me.h, day)].name}</> : '帯に触れると、その日の状況が出ます。'}</p>
          <StripLegend />
        </div>
      )}
      {me && <Log runs={me.h} days={d.days} />}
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

export default function DrugSupply({ cur, gid, own, name, d }) {
  useStayAtHash();
  if (!cur) return null;
  const t = supplyTexts(cur, own, name);
  return (
    <section className='st-card' id='supply'>
      <h2 className='st-h2'>{name}の出荷状況と推移</h2>
      <p>{t.text}{!cur.ever && `${jaMonth(cur.first)}からの記録でも、供給不足になった品目はありません。`}</p>
      {own && (cur.ever || own.c !== '0') && <Own cur={cur} gid={gid} own={own} d={d} />}
      {!own && cur.ever && <General cur={cur} d={d} />}
      <p className='sp-note'>
        {cur.ever && '変わった日は、厚生労働省の資料に更新日があるものはその日、無いものは変化に気づいた記録日です。'}
        薬の変更は医師・薬剤師に相談してください。出典：<a href={SOURCE_URL}>厚生労働省「医療用医薬品供給状況」</a>を加工。
        <Link href='/supply'>薬全体の供給の推移 →</Link>
      </p>
    </section>
  );
}

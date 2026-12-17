'use client';
import { useState } from 'react';
import Link from 'next/link';
import CsvButtons from '@/components/CsvButtons';
import Trend, { Spark } from './Trend';
import { jaDate, jaMonth, useSupply } from './data';
import { ago, jaShort } from './status';

const FORM = { nai: '内服', gai: '外用', tyu: '注射' };
const qty = (r) => (r.q >= 1e8 ? `${(r.q / 1e8).toFixed(1)}億` : `${Math.round(r.q / 1e4).toLocaleString('ja-JP')}万`) + r.u;
const Name = ({ r }) => (
  <>
    {r.id ? <Link prefetch={false} href={`/ndb/prescription/sum_${r.id}#supply`}>{r.n}</Link> : r.n}
    {r.c && <small>{r.c}（{FORM[r.f]}）</small>}
  </>
);
const SRC = ['出典：厚生労働省「医療用医薬品供給状況」を加工して作成（統計リアル https://statja.com）'];

export function TrendCard({ panel, first }) {
  const t = useSupply('trend');
  return (
    <section className='st-card' id='trend'>
      <h2 className='st-h2'>限定出荷と供給停止の推移</h2>
      {t === undefined && <div className='sp-wait' style={{ height: 330 }}>読み込み中…</div>}
      {t === null && <div className='sp-wait'>推移のデータを読み込めませんでした。</div>}
      {t && (
        <>
          <Trend rows={t.all} />
          <CsvButtons
            items={[
              {
                label: '品目数の推移',
                filename: '薬の供給不足の推移.csv',
                rows: () => [['記録日', '限定出荷', '供給停止', '薬価削除による限定・停止', '全品目'], ...t.all, [], SRC],
              },
            ]}
          />
        </>
      )}
      <p className='sp-note'>
        点は記録のある日です。2026年9月より前は記録が少なく、間は線でつないでいます。薬価削除（販売終了に向かう品目）は含みません。
        すべての記録にそろっている{panel[0].toLocaleString('ja-JP')}品目だけで比べても、{jaMonth(first)}の{panel[1].toLocaleString('ja-JP')}品目から{panel[2].toLocaleString('ja-JP')}品目に変わっています。
      </p>
    </section>
  );
}

function MovedTable({ rows, from }) {
  const t = useSupply('trend');
  if (!rows.length) return <p>当てはまる成分はありません。</p>;
  // 線は、比べている期間だけを描く
  const k = t ? t.all.findIndex((x) => x[0] >= from) : 0;
  return (
    <div className='sp-scroll'>
      <table className='sp-table'>
        <thead>
          <tr>
            <th>成分</th>
            <th className='n'>{jaShort(from)}</th>
            <th>割合の推移</th>
            <th className='n'>いま</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.n + r.f}>
              <td><Name r={r} /></td>
              <td className='n'>{r.a.join('/')}</td>
              <td>{t && t.ing[r.id] && <Spark days={t.all.slice(k).map((x) => x[0])} ser={t.ing[r.id].slice(k)} />}</td>
              <td className='n'><strong>{r.b.join('/')}</strong></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** 改善・悪化した成分。比べる時期（1か月前・半年前に近い記録）を切り替えられる */
export function Moved({ periods, date }) {
  const [i, setI] = useState(0);
  const p = periods[i];
  return (
    <>
      <div className='sp-tools' style={{ marginTop: 16 }}>
        <div className='sp-seg' role='group' aria-label='比べる時期'>
          {periods.map((x, k) => (
            <button type='button' key={x.from} aria-pressed={i === k} onClick={() => setI(k)}>{ago(x.from, date)}と比べる</button>
          ))}
        </div>
        <span className='sp-note'>{jaDate(p.from)}の記録と比較</span>
      </div>
      <div className='st-two' style={{ marginTop: 8 }}>
        {[['better', '改善した成分'], ['worse', '悪化した成分']].map(([k, title]) => (
          <section className='st-card' id={k} key={k}>
            <h2 className='st-h2'>{title}</h2>
            <p className='sp-note'>供給不足の品目数／全品目数</p>
            <MovedTable rows={p[k]} from={p.from} />
          </section>
        ))}
      </div>
    </>
  );
}

export function ImpactTable({ rows }) {
  return (
    <div className='sp-scroll'>
      <table className='sp-table'>
        <thead>
          <tr>
            <th>成分</th>
            <th className='n'>処方数（2024年度）</th>
            <th colSpan={2}>影響を受ける割合</th>
            <th className='n'>供給不足／品目</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.n + r.f}>
              <td><Name r={r} /></td>
              <td className='n'>{qty(r)}</td>
              <td><div className='sp-bar'><i style={{ width: `${r.s}%` }} /></div></td>
              <td className='n'><strong>{r.s.toFixed(0)}%</strong></td>
              <td className='n'>{r.b.join('/')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const STEP = 20;
const More = ({ shown, total, onClick }) =>
  shown < total ? (
    <button type='button' className='sp-more' onClick={onClick}>
      残り{(total - shown).toLocaleString('ja-JP')}件を表示
    </button>
  ) : null;

function ChangeList({ title, rows }) {
  const [all, setAll] = useState(false);
  const list = all ? rows : rows.slice(0, 8);
  return (
    <div>
      <h3 className='sp-h3'>{title}（{rows.length}品目）</h3>
      <ul className='sp-change'>
        {list.map((x) => (
          <li key={x.n + x.m}>
            {x.id ? <Link prefetch={false} href={`/ndb/prescription/sum_${x.id}#supply`}>{x.n}</Link> : x.n}
            <small>{x.p} → {x.s}{x.r && `／理由：${x.r}`}</small>
          </li>
        ))}
      </ul>
      <More shown={list.length} total={rows.length} onClick={() => setAll(true)} />
    </div>
  );
}

/** 直近の変化と、成分の一覧（大きいのでブラウザで読む） */
export function LatestLists() {
  const d = useSupply('now');
  const [q, setQ] = useState('');
  const [all, setAll] = useState(false);
  if (d === undefined) return <div className='st-card sp-wait'>読み込み中…</div>;
  if (d === null) return <div className='st-card sp-wait'>一覧のデータを読み込めませんでした。</div>;
  const key = q.normalize('NFKC').trim();
  const hit = key ? d.list.filter((r) => (r.n + r.c).normalize('NFKC').includes(key)) : d.list;
  const shown = all || key ? hit : hit.slice(0, STEP);
  return (
    <>
      <section className='st-card' id='change'>
        <h2 className='st-h2'>最近の変化</h2>
        <p className='sp-note'>{jaDate(d.change.from)}の記録と、{jaDate(d.date)}の記録を比べました。</p>
        <div className='st-two'>
          <ChangeList title='悪くなった' rows={d.change.down} />
          <ChangeList title='良くなった' rows={d.change.up} />
        </div>
      </section>
      <section className='st-card' id='list'>
        <h2 className='st-h2'>供給不足の品目がある成分の一覧（{d.list.length}成分）</h2>
        <p className='sp-note'>成分を開くと、品目ごとの移り変わりと、通常出荷の品目が分かります。</p>
        <div className='st-filterbar'>
          <div className='grow'><input type='search' aria-label='成分・薬効で絞り込む' placeholder='成分・薬効で絞り込む（例：アモキシシリン、血圧）' value={q} onChange={(e) => setQ(e.target.value)} /></div>
        </div>
        <div className='sp-scroll'>
          <table className='sp-table'>
            <thead>
              <tr>
                <th>成分</th>
                <th className='n'>{jaMonth(d.first)}</th>
                <th className='n'>いま</th>
                <th className='n'>いまの割合</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.n + r.f + r.c}>
                  <td><Name r={r} /></td>
                  <td className='n'>{r.a[1] ? r.a.join('/') : '—'}</td>
                  <td className='n'><strong>{r.b.join('/')}</strong></td>
                  <td className='n'>{Math.round((r.b[0] / r.b[1]) * 100)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!hit.length && <p>当てはまる成分はありません。供給不足の品目が無い成分は、この一覧に出ません。</p>}
        <More shown={shown.length} total={hit.length} onClick={() => setAll(true)} />
        <CsvButtons
          items={[
            {
              label: '成分の一覧',
              filename: `供給不足の成分_${d.date}.csv`,
              rows: () => [
                ['成分', '薬効分類', '区分', `供給不足の品目数_${d.first}`, `全品目数_${d.first}`, `供給不足の品目数_${d.date}`, `全品目数_${d.date}`],
                ...d.list.map((r) => [r.n, r.c, FORM[r.f], ...r.a, ...r.b]),
                [],
                SRC,
              ],
            },
          ]}
        />
      </section>
    </>
  );
}

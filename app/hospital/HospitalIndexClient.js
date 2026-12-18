'use client';
// 病院の一覧（入院患者数の多い順）。表の「推移」は入院患者数の年度ごとの動きで、ページには入れずブラウザで GCS から読む。
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Box } from '@mui/material';
import { Layout } from '@/components/layout';
import Breadcrumb from '@/components/Breadcrumb';
import Search_dpc from '@/components/data/function/search_dpc';
import PopularClient from '@/components/data/function/popularClient.js';
import array4 from '@/public/comp/data/link/hospital_ssg_list.json';
import index_data from '@/components/prefecture/index_data.json';
import { Spark } from '@/components/kaigo/charts';
import { useGcs } from '@/components/data/gcs';
import { trendTone, ToneMark, TONE_NOTE } from '@/components/data/function/trend_tone';

const PREFS = Object.values(index_data).flatMap((L) => L.map((t) => t.short_name));
const num = (v) => {
  const s = String(v ?? '').replace(/,/g, '').trim();
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};
const show = (v) => {
  const n = num(v);
  return n == null ? '' : n.toLocaleString('ja-JP');
};
// 入院患者数の多い順に並んでいるので、その並びを順位にする
const ROWS = array4.map((s, i) => ({ ...s.params, rank: i + 1 }));
const MAX_APN = num(ROWS[0].apn) || 1;
const COLS = [
  ['bll', '総病床'],
  ['dpb', 'DPC病床'],
  ['apn', '全患者'],
  ['amn', '救急車搬送'],
  ['e1n', '予定外'],
  ['e2n', '救急医療'],
  ['rfn', '他院紹介'],
];
const PER = 100;

export default function HospitalIndexClient() {
  const trend = useGcs('hospital3/list_apn.json');
  const [pref, setPref] = useState('');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState({ key: 'apn', dir: -1 });
  const [page, setPage] = useState(0);
  const [hash, setHash] = useState('');
  const by = (k) => {
    setSort((s) => (s.key === k ? { key: k, dir: -s.dir } : { key: k, dir: -1 }));
    setPage(0);
  };
  const rows = useMemo(() => {
    const w = q.trim();
    const L = ROWS.filter((r) => (!pref || r.short_name === pref) && (!w || r.hsn.includes(w)));
    if (sort.key === 'apn' && sort.dir < 0) return L;
    return L.map((r) => ({ r, v: num(r[sort.key]) })).sort((a, b) => (a.v == null) - (b.v == null) || (a.v - b.v) * sort.dir || a.r.rank - b.r.rank).map((x) => x.r);
  }, [pref, q, sort]);
  const pages = Math.max(1, Math.ceil(rows.length / PER));
  const now = Math.min(page, pages - 1);
  const view = rows.slice(now * PER, now * PER + PER);

  // ほかのページの「#病院の番号」から来たときは、その病院のあるページを開いて、その行まで動かす
  useEffect(() => {
    const h = decodeURIComponent(window.location.hash.replace('#', ''));
    const i = h ? ROWS.findIndex((r) => r.hospital === h) : -1;
    if (i < 0) return;
    setHash(h);
    setPage(Math.floor(i / PER));
  }, []);
  useEffect(() => {
    if (hash) document.getElementById(hash)?.scrollIntoView({ block: 'center' });
  }, [hash]);

  const desc2 = `入院患者数(月平均)ランキングの第1位は${ROWS[0].hsn}で${ROWS[0].apn}人、第2位は${ROWS[1].hsn}で${ROWS[1].apn}人、第3位は${ROWS[2].hsn}で${ROWS[2].apn}人、第4位は${ROWS[3].hsn}で${ROWS[3].apn}人でした。`;
  const years = trend ? trend.years : [];
  const go = (p) => {
    setPage(p);
    document.getElementById('ranking')?.scrollIntoView();
  };

  return (
    <Layout bare>
      <Box className='st-page'>
        <Breadcrumb items={[{ name: 'トップ', href: '/' }, { name: '病院ランキング' }]} />
        <Search_dpc />
        <h1 className='st-h1'>DPC病院一覧と治療実績【入院患者数ランキング（月平均数）】</h1>
        <div className='st-lead'>
          <p>{desc2}</p>
          <p>DPC病院一覧から、全国・各都道府県の病院の診療実績（症例数、手術数、在院日数）を比較することができます。</p>
        </div>
        <Box className='st-card'>
          <h2 className='st-h2'>よく見られている病院</h2>
          <PopularClient path='hospital' />
          <h2 className='st-h2 hp-h2b'>よく見られている疾患名・病気</h2>
          <PopularClient path='dpc' />
        </Box>
        <Box className='st-card' id='ranking'>
          <h2 className='st-h2'>病院の一覧（入院患者数の多い順）</h2>
          <div className='st-filterbar'>
            <label>
              都道府県{' '}
              <select value={pref} onChange={(e) => { setPref(e.target.value); setPage(0); }}>
                <option value=''>すべて</option>
                {PREFS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>
            <label className='grow'>
              病院名 <input type='search' value={q} placeholder='例：大学病院' onChange={(e) => { setQ(e.target.value); setPage(0); }} />
            </label>
            <span>{rows.length.toLocaleString('ja-JP')}病院</span>
          </div>
          <Box sx={{ overflowX: 'auto' }}>
            <table className='st-full hp-table hp-list'>
              <thead>
                <tr className='grp'>
                  <th colSpan={3}></th>
                  <th colSpan={2}>病床数</th>
                  <th colSpan={6}>入院患者数（月あたりの数）</th>
                </tr>
                <tr>
                  <th>順位</th>
                  <th className='l'>都道府県</th>
                  <th className='name'>病院名</th>
                  {COLS.map(([k, t]) => (
                    <SortTh key={k} k={k} t={t} sort={sort} by={by} spark={k === 'apn'} />
                  ))}
                </tr>
              </thead>
              <tbody>
                {view.map((r) => {
                  const s = trend && trend.apn[r.hospital];
                  const tone = s ? trendTone(s) : null;
                  return (
                    <tr key={r.hospital} id={r.hospital} className={r.hospital === hash ? 'hit' : undefined}>
                      <td>
                        <span className={'st-rank' + (r.rank <= 3 ? ' r' + r.rank : '')}>{r.rank}</span>
                      </td>
                      <td className='l'>{r.short_name}</td>
                      <td className='name'>
                        <Link prefetch={false} href={'/hospital/' + r.hospital}>
                          {r.hsn}
                        </Link>
                      </td>
                      <td>{show(r.bll)}</td>
                      <td>{show(r.dpb)}</td>
                      <td>
                        <span className='st-bar'>
                          {show(r.apn)}
                          <i style={{ width: `${Math.max(2, ((num(r.apn) || 0) / MAX_APN) * 100)}%` }} />
                        </span>
                      </td>
                      <td className='spark'>
                        {tone && (
                          <>
                            <Spark values={s} years={years} name={`${r.hsn}の入院患者数（月あたり）`} unit='件' color={tone.color} />
                            <ToneMark tone={tone} />
                          </>
                        )}
                      </td>
                      <td>{show(r.amn)}</td>
                      <td>{show(r.e1n)}</td>
                      <td>{show(r.e2n)}</td>
                      <td>{show(r.rfn)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Box>
          <div className='hp-pager'>
            <button type='button' disabled={now === 0} onClick={() => go(0)} aria-label='最初のページ'>«</button>
            <button type='button' disabled={now === 0} onClick={() => go(now - 1)}>‹ 前へ</button>
            <span>
              {now + 1} / {pages} ページ
            </span>
            <button type='button' disabled={now >= pages - 1} onClick={() => go(now + 1)}>次へ ›</button>
            <button type='button' disabled={now >= pages - 1} onClick={() => go(pages - 1)} aria-label='最後のページ'>»</button>
          </div>
          <p className='st-note'>
            順位は入院患者数（全患者）の多い順です。見出しを押すと並べ替えられます。「推移」は入院患者数の{years.length > 1 ? `${years[0]}〜${years[years.length - 1]}年度` : '年度ごと'}の動きで、線の高さは行ごとの最小〜最大です。
            {TONE_NOTE}
            {trend === null && '推移のデータを読み込めませんでした。時間をおいて開き直してください。'}
          </p>
        </Box>
      </Box>
    </Layout>
  );
}

function SortTh({ k, t, sort, by, spark }) {
  return (
    <>
      <th aria-sort={sort.key === k ? (sort.dir > 0 ? 'ascending' : 'descending') : undefined}>
        <button type='button' className={sort.key === k ? 'on' : undefined} title={`${t}で並べ替える`} onClick={() => by(k)}>
          {t}
          <span className='st-sort'>{sort.key === k ? (sort.dir > 0 ? '▲' : '▼') : '↕'}</span>
        </button>
      </th>
      {spark && <th className='spark'>推移</th>}
    </>
  );
}

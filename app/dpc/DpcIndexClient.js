'use client';
// DPCの病気名の一覧（治療実績の多い順）。表の「推移」は全国の治療実績の年度ごとの動きで、ページには入れずブラウザで GCS から読む。
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Box } from '@mui/material';
import { Layout } from '@/components/layout';
import Breadcrumb from '@/components/Breadcrumb';
import Search_dpc from '@/components/data/function/search_dpc';
import PopularClient from '@/components/data/function/popularClient.js';
import array4 from '@/public/comp/data/link/dpc_ssg_list2.json';
import index from '@/public/comp/data/link/dpc_index.json';
import { Spark } from '@/components/kaigo/charts';
import { LeadBox } from '@/components/ui';
import { useGcs } from '@/components/data/gcs';
import { trendTone, TONE_NOTE } from '@/components/data/function/trend_tone';

const num = (v) => {
  const s = String(v ?? '').replace(/,/g, '').trim();
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};
const int = (v) => (v == null ? '' : v.toLocaleString('ja-JP'));
const day = (v) => (v == null ? '' : v.toFixed(1));
const KEYS = ['kll', 'kes', 'kon', 'zll', 'zes', 'zon'];
// 治療実績（合計）の多い順に並べ、その並びを順位にする
const ROWS = array4
  .map((s) => {
    const p = s.params;
    const r = { did: p.did, dis: p.dis, nic: p.nic || '' };
    KEYS.forEach((k) => (r[k] = num(p[k])));
    return r;
  })
  .sort((a, b) => (b.kll || 0) - (a.kll || 0))
  .map((r, i) => ({ ...r, rank: i + 1 }));
const MAX = ROWS[0].kll || 1;
const TOTAL = ROWS.reduce((s, r) => s + (r.kll || 0), 0);
// 診断分類のボタンは、MDC の番号の順に並べる
const NICS = Array.from(new Map(array4.map((s) => s.params).filter((p) => p.nic).sort((a, b) => String(a.nid).localeCompare(String(b.nid))).map((p) => [p.nic, 1])).keys());
const YEAR = index.year;
const COLS = [
  ['kll', '合計'],
  ['kes', '手術あり'],
  ['kon', '手術なし'],
  ['zll', '合計'],
  ['zes', '手術あり'],
  ['zon', '手術なし'],
];

// 要点（ページに入っている最新年度の一覧から作る）
const link = (r) => `<<${r.dis}|/dpc/${r.did}>>`;
const pct = (v) => `${((v / TOTAL) * 100).toFixed(1)}%`;
const LEAD = (() => {
  const t = ROWS.slice(0, 3);
  const byNic = NICS.map((n) => ({ n, v: ROWS.filter((r) => r.nic === n).reduce((s, r) => s + (r.kll || 0), 0) })).sort((a, b) => b.v - a.v).slice(0, 3);
  const withBoth = ROWS.filter((r) => r.kes != null && r.kon != null);
  const ope = withBoth.reduce((s, r) => s + r.kes, 0);
  const all = withBoth.reduce((s, r) => s + r.kes + r.kon, 0);
  const BIG = 10000;
  const long = ROWS.filter((r) => r.kll >= BIG && r.zll != null).sort((a, b) => b.zll - a.zll).slice(0, 3);
  return [
    `${YEAR}年度のDPCデータに載っている病気は**${ROWS.length}種類**、治療実績（退院患者数）は合わせて**${int(TOTAL)}件**です。`,
    `治療実績が多いのは、1位が${link(t[0])}の**${int(t[0].kll)}件**、2位が${link(t[1])}の**${int(t[1].kll)}件**、3位が${link(t[2])}の**${int(t[2].kll)}件**です。`,
    `診断分類ごとに合計すると、${byNic.map((x) => `${x.n}が**${int(x.v)}件**（${pct(x.v)}）`).join('、')}の順に多くなっています。`,
    all > 0 ? `手術の有無が分かれている病気では、手術ありが**${int(ope)}件**（${((ope / all) * 100).toFixed(1)}%）です。` : '',
    long.length === 3 ? `治療実績が${int(BIG)}件以上の病気のうち、在院日数が長いのは${long.map((r) => `${link(r)}（${day(r.zll)}日）`).join('、')}です。` : '',
  ].filter(Boolean);
})();

export default function DpcIndexClient() {
  const trend = useGcs('retable/list_kll.json');
  const [nic, setNic] = useState('');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState({ key: 'kll', dir: -1 });
  const by = (k) => setSort((s) => (s.key === k ? { key: k, dir: -s.dir } : { key: k, dir: -1 }));
  const rows = useMemo(() => {
    const w = q.trim();
    const L = ROWS.filter((r) => (!nic || r.nic === nic) && (!w || r.dis.includes(w)));
    if (sort.key === 'kll' && sort.dir < 0) return L;
    return [...L].sort((a, b) => (a[sort.key] == null) - (b[sort.key] == null) || (a[sort.key] - b[sort.key]) * sort.dir || a.rank - b.rank);
  }, [nic, q, sort]);
  const years = trend ? trend.years : [];

  return (
    <Layout bare>
      <Box className='st-page'>
        <Breadcrumb items={[{ name: 'トップ', href: '/' }, { name: 'DPC病名一覧' }]} />
        <Search_dpc />
        <h1 className='st-h1'>DPC病気名一覧【治療実績ランキング】</h1>
        <LeadBox title={`${YEAR}年度の要点`} lines={LEAD} />
        <Box className='st-card' id='ranking'>
          <h2 className='st-h2'>病気名の一覧（治療実績の多い順） {YEAR}年度</h2>
          <div className='st-chips hp-nics' role='group' aria-label='診断分類'>
            <button type='button' className={nic === '' ? 'on' : undefined} aria-pressed={nic === ''} onClick={() => setNic('')}>
              すべて
            </button>
            {NICS.map((n) => (
              <button key={n} type='button' className={nic === n ? 'on' : undefined} aria-pressed={nic === n} onClick={() => setNic(n)}>
                {n}
              </button>
            ))}
          </div>
          <div className='st-filterbar'>
            <label className='grow'>
              病気名 <input type='search' value={q} placeholder='例：肺炎' onChange={(e) => setQ(e.target.value)} />
            </label>
            <span>{rows.length.toLocaleString('ja-JP')}件</span>
          </div>
          <Box sx={{ overflowX: 'auto' }}>
            <table className='st-full hp-table hp-list'>
              <thead>
                <tr className='grp'>
                  <th colSpan={2}></th>
                  <th colSpan={4}>治療実績（件数）</th>
                  <th colSpan={3}>在院日数（日）</th>
                </tr>
                <tr>
                  <th>順位</th>
                  <th className='name'>病気名</th>
                  {COLS.map(([k, t]) => (
                    <SortTh key={k} k={k} t={t} sort={sort} by={by} spark={k === 'kll'} />
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const s = trend && trend.kll[r.did];
                  const tone = s ? trendTone(s) : null;
                  return (
                    <tr key={r.did}>
                      <td>
                        <span className={'st-rank' + (r.rank <= 3 ? ' r' + r.rank : '')}>{r.rank}</span>
                      </td>
                      <td className='name'>
                        <Link prefetch={false} href={'/dpc/' + r.did}>
                          {r.dis}
                        </Link>
                        <small>{r.nic}</small>
                      </td>
                      <td>
                        <span className='st-bar'>
                          {int(r.kll)}
                          <i style={{ width: `${Math.max(2, ((r.kll || 0) / MAX) * 100)}%` }} />
                        </span>
                      </td>
                      <td className='spark'>{tone && <Spark values={s} years={years} name={`${r.dis}の治療実績（全国）`} unit='件' color={tone.color} w={60} />}</td>
                      <td>{int(r.kes)}</td>
                      <td>{int(r.kon)}</td>
                      <td>{day(r.zll)}</td>
                      <td>{day(r.zes)}</td>
                      <td>{day(r.zon)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Box>
          <p className='st-note'>
            順位は全国の治療実績（合計）の多い順です。見出しを押すと並べ替えられます。「推移」は全国の治療実績（合計）の{years.length > 1 ? `${years[0]}〜${years[years.length - 1]}年度` : '年度ごと'}の動きで、線の高さは行ごとの最小〜最大です。
            {TONE_NOTE}
            診断群分類の見直しで、年度によって病気の区切りが変わっていることがあります。
            {trend === null && '推移のデータを読み込めませんでした。時間をおいて開き直してください。'}
          </p>
        </Box>
        <div className='st-lead'>
          <p>DPC病気名一覧を治療実績の多い順にランキング形式で表示しています。各病気名のページでは、年度ごとの治療実績、手術件数、在院日数と、病院ごとのランキングが確認できます。</p>
        </div>
        <Box className='st-card'>
          <h2 className='st-h2'>よく見られている疾患名・病気</h2>
          <PopularClient path='dpc' />
          <h2 className='st-h2 hp-h2b'>よく見られている病院</h2>
          <PopularClient path='hospital' />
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

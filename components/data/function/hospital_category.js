'use client';
// 病院ページ：病気ごとの治療実績。上に推移のグラフ、下に表（各行に治療実績の推移の小さなグラフ）。
// ページに入っているのは最新年度だけ。ほかの年度（full）はブラウザで GCS から読む。
import Link from 'next/link';
import { useMemo, useState } from 'react';
import TrendChart, { seriesColor } from '@/components/data/function/trend_chart';
import { Spark } from '@/components/kaigo/charts';
import { GcsWait } from '@/components/data/gcs';
import { trendTone, TONE_NOTE } from '@/components/data/function/trend_tone';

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
const MAX = 8;
const SPARK_W = 60;

export default function HospitalCategory({ ssg2, full }) {
  const pref = ssg2.def.short_name;
  const metrics = [
    { key: 'kll', label: '治療実績（合計）', unit: '件' },
    { key: 'kes', label: '治療実績（手術あり）', unit: '件' },
    { key: 'kon', label: '治療実績（手術なし）', unit: '件' },
    { key: 'prk', label: `順位（${pref}）`, unit: '位', rev: true },
    { key: 'ark', label: '順位（全国）', unit: '位', rev: true },
    { key: 'zll', label: '在院日数（合計）', unit: '日' },
    { key: 'zes', label: '在院日数（手術あり）', unit: '日' },
    { key: 'zon', label: '在院日数（手術なし）', unit: '日' },
  ];
  // 推移をスマホでも最初から見える位置に置くため、病気名のすぐ右に「合計」と「推移」を並べる
  const cols = [
    ['kll', '合計'],
    ['prk', pref],
    ['ark', '全国'],
    ['kes', '手術あり'],
    ['kon', '手術なし'],
    ['zll', '合計'],
    ['zes', '手術あり'],
    ['zon', '手術なし'],
  ];
  const latest = ssg2.def.time_category[ssg2.def.time_category.length - 1];
  const byYear = useMemo(() => (full && full.category) || { [latest]: ssg2.category[latest] }, [full, ssg2, latest]);
  const years = useMemo(() => Object.keys(byYear).sort(), [byYear]);
  const [yr, setYr] = useState(latest);
  const cur = byYear[yr] || ssg2.category[latest];

  const [metric, setMetric] = useState('kll');
  const m = metrics.find((x) => x.key === metric);
  // グラフに出す病気（初期値は最新年度の治療実績が多い3つ）
  const [picked, setPicked] = useState(() =>
    ssg2.category[latest].categories
      .map((r, i) => ({ r, i, n: num(r.kll) }))
      .filter((x) => x.n != null)
      .sort((a, b) => b.n - a.n || a.i - b.i)
      .slice(0, 3)
      .map((x) => x.r.did),
  );
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id].slice(-MAX)));

  // 病気ごとの年度別の行
  const hist = useMemo(() => {
    const o = {};
    years.forEach((y) =>
      byYear[y].categories.forEach((r) => {
        const h = (o[r.did] ||= { by: {} });
        h.by[y] = r;
        h.name = r.dis; // 名前は新しい年度のものを使う
      }),
    );
    return o;
  }, [byYear, years]);
  const chartData = useMemo(
    () => years.map((y) => ({ year: y, ...Object.fromEntries(picked.map((id) => [id, hist[id] && hist[id].by[y] ? num(hist[id].by[y][metric]) : null])) })),
    [years, hist, picked, metric],
  );

  const [nic, setNic] = useState('');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState({ key: 'kll', dir: -1 });
  const by = (k) => setSort((s) => (s.key === k ? { key: k, dir: -s.dir } : { key: k, dir: k === 'prk' || k === 'ark' ? 1 : -1 }));
  const rows = useMemo(() => {
    const w = q.trim();
    const L = cur.categories.filter((r) => (!nic || r.nic === nic) && (!w || r.dis.includes(w)));
    // 値の無い行は、どちら向きに並べても最後
    return L.map((r, i) => ({ r, i, v: num(r[sort.key]) })).sort((a, b) => (a.v == null) - (b.v == null) || (a.v - b.v) * sort.dir || a.i - b.i).map((x) => x.r);
  }, [cur, nic, q, sort]);
  const maxKll = cur.categories.reduce((mx, r) => Math.max(mx, num(r.kll) || 0), 0);
  const nics = cur.nics || [];

  return (
    <div className='hp-block'>
      <div id='category-chart'>
        <h2 className='st-h2'>{ssg2.def.hospital}の症例数ランキング・手術件数・在院日数の推移グラフ</h2>
        <div className='st-filterbar'>
          <label>
            表示する値{' '}
            <select value={metric} onChange={(e) => setMetric(e.target.value)}>
              {metrics.map((x) => (
                <option key={x.key} value={x.key}>
                  {x.label}
                </option>
              ))}
            </select>
          </label>
          <span className='st-note'>下の表の左端のチェックで病気を選べます（{MAX}つまで）</span>
        </div>
        {full ? (
          <TrendChart data={chartData} series={picked.map((id) => ({ key: id, name: hist[id] ? hist[id].name : id }))} unit={m.unit} reversed={!!m.rev} />
        ) : (
          <GcsWait data={full} height={340} />
        )}
      </div>

      <div id='category-table' className='hp-sec'>
        <h2 className='st-h2'>
          {ssg2.def.hospital}の症例数ランキング・手術件数・在院日数 {yr}
        </h2>
        {nics.length > 1 && (
          <div className='st-chips hp-nics' role='group' aria-label='診断分類'>
            <button type='button' className={nic === '' ? 'on' : undefined} aria-pressed={nic === ''} onClick={() => setNic('')}>
              すべて
            </button>
            {nics.map((n) => (
              <button key={n} type='button' className={nic === n ? 'on' : undefined} aria-pressed={nic === n} onClick={() => setNic(n)}>
                {n}
              </button>
            ))}
          </div>
        )}
        <div className='st-filterbar'>
          <label>
            年度{' '}
            <select value={yr} onChange={(e) => setYr(e.target.value)}>
              {[...years].reverse().map((y) => (
                <option key={y} value={y}>
                  {y}年度
                </option>
              ))}
            </select>
          </label>
          <label className='grow'>
            病気名 <input type='search' value={q} placeholder='例：肺炎' onChange={(e) => setQ(e.target.value)} />
          </label>
          <span>{rows.length}件</span>
        </div>
        <div className='st-scroll hp-scroll'>
          <table className='st-full hp-table'>
            <thead>
              <tr className='grp'>
                <th colSpan={2}></th>
                <th colSpan={2}>治療実績（件数）</th>
                <th colSpan={2}>順位</th>
                <th colSpan={2}>手術の有無別（件数）</th>
                <th colSpan={3}>在院日数（日）</th>
              </tr>
              <tr>
                <th aria-label='グラフに表示'></th>
                <th className='name'>病気名</th>
                {cols.map(([k, t], i) => (
                  <FragmentTh key={k} k={k} t={t} sort={sort} by={by} spark={i === 0} />
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const on = picked.indexOf(r.did);
                return (
                  <tr key={r.did}>
                    <td>
                      <input type='checkbox' checked={on >= 0} onChange={() => toggle(r.did)} aria-label={`${r.dis}をグラフに表示`} />
                    </td>
                    <td className='name'>
                      {on >= 0 && <i className='st-dot' style={{ background: seriesColor(on) }} />}
                      <Link prefetch={false} href={'/dpc/' + r.did}>
                        {r.dis}
                      </Link>
                      <small>{r.nic}</small>
                    </td>
                    <td>
                      {num(r.kll) != null && maxKll > 0 ? (
                        <span className='st-bar'>
                          {show(r.kll)}
                          <i style={{ width: `${Math.max(2, (num(r.kll) / maxKll) * 100)}%` }} />
                        </span>
                      ) : (
                        show(r.kll)
                      )}
                    </td>
                    <td className='spark'>
                      {full && hist[r.did] && <Trend values={years.map((y) => (hist[r.did].by[y] ? num(hist[r.did].by[y].kll) : null))} years={years} name={`${r.dis}の治療実績（合計）`} />}
                    </td>
                    {['prk', 'ark'].map((k) => {
                      const v = num(r[k]);
                      return <td key={k}>{v == null ? '' : <span className={'st-rank' + (v <= 3 ? ' r' + v : '')}>{v}</span>}</td>;
                    })}
                    <td>{show(r.kes)}</td>
                    <td>{show(r.kon)}</td>
                    <td>{show(r.zll)}</td>
                    <td>{show(r.zes)}</td>
                    <td>{show(r.zon)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className='st-note'>
          見出しを押すと並べ替えられます。「推移」は治療実績（合計）の{years.length > 1 ? `${years[0]}〜${years[years.length - 1]}年度` : '年度ごと'}の動きで、線の高さは行ごとの最小〜最大です。
          {TONE_NOTE}
          {full === null && '年度ごとのデータを読み込めなかったため、最新年度だけを出しています。'}
        </p>
      </div>
    </div>
  );
}

function Trend({ values, years, name }) {
  const tone = trendTone(values);
  if (!tone) return null;
  return (
    <>
      <Spark values={values} years={years} name={name} unit='件' color={tone.color} w={SPARK_W} />
    </>
  );
}

/** 並べ替えのできる見出し。手術なしの後ろに「推移」の列を足す */
function FragmentTh({ k, t, sort, by, spark }) {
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

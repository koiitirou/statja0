'use client';
import { Layout } from '@/components/layout';
import Pr2_map from '@/components/data/function/pr2_map';
import TrendChart, { seriesColor } from '@/components/data/function/trend_chart';
import { useState, useEffect, useMemo } from 'react';
import { server } from '@/components/config';
import { Box } from '@mui/material';
import Slider from '@mui/material/Slider';
import { json } from 'd3-fetch';
import Pr2_windowed from '@/components/data/function/pr2_windowed';
import Link from 'next/link';
import React from 'react';
import Breadcrumb from '@/components/Breadcrumb';
import { KpiRow, Tag, LeadBox } from '@/components/ui';

const fmt = (v) => new Intl.NumberFormat('ja-JP', { maximumFractionDigits: 2 }).format(v);
const REGIONS = ['北海道・東北', '関東', '中部', '関西', '中国・四国', '九州・沖縄'];

export default function CategoryClient({ ssg1: initialSsg1, id, thisRef0, thisRef1, thisRef2, thisRelated, insight, regions = {} }) {
  var marks = [];
  for (let i = 0; i < initialSsg1.def.tml.length; i++) {
    var thisYear = {};
    thisYear['value'] = Number(initialSsg1.def.tml[i]);
    marks.push(thisYear);
  }

  const [ssg1, setSsg1] = useState(initialSsg1);
  const [isfetch, setIsfetch] = useState(false);

  useEffect(() => {
    setIsfetch(false);
    setSsg1(initialSsg1);
  }, [id, initialSsg1]);

  useEffect(() => {
    if (!isfetch) {
      json(`${server}/pr2json2/${id}_int.json`).then((collection) => {
        setSsg1(collection);
      });
      setIsfetch(true);
    }
  }, [id, isfetch]);

  const def = initialSsg1.def;
  const unit1 = def.ut1;
  const title1 = `${def.tl1 + 'の都道府県ランキング【' + def.tmn + '〜' + def.tmx + '】'}`;

  // 要点が作れなかったときは、これまでの説明文をそのまま出す
  const Rank3 = ({ rnk, pre, val, lpr, prc }) => (
    <>
      {rnk.map((r, i) => (
        <React.Fragment key={i}>
          {r}位は{pre[i]}で{val[i].toLocaleString()}
          {def.unit2} (
          <span className={prc[i]}>
            {lpr[i] >= 0 ? '+' : ''}
            {lpr[i]}%
          </span>
          ){i < rnk.length - 1 ? '、' : 'です。'}
        </React.Fragment>
      ))}
    </>
  );
  const rev3 = (a) => a.slice(-3).reverse();

  const graphList = [
    { value: 'r', label: '順位', unit: '位', rev: true },
    { value: 'v', label: def.tl1, unit: unit1, rev: false },
    { value: 'd', label: '前年比', unit: '%', rev: false },
    { value: 'f', label: '前年差', unit: unit1, rev: false },
    { value: 'n', label: '順位差', unit: '位', rev: false },
  ];

  const kpiItems = insight
    ? [
        { label: `1位（${insight.year}年）`, value: insight.kpi.top.name, note: `${fmt(insight.kpi.top.v)}${unit1}` },
        { label: `${insight.kpi.bottom.rank}位（${insight.year}年）`, value: insight.kpi.bottom.name, note: `${fmt(insight.kpi.bottom.v)}${unit1}` },
        insight.kpi.mean != null && { label: `${insight.kpi.n}都道府県の平均`, value: fmt(insight.kpi.mean), unit: unit1, note: `${insight.year}年` },
        insight.kpi.sum != null
          ? { label: '合計', value: fmt(insight.kpi.sum), unit: unit1, note: `${insight.year}年` }
          : insight.kpi.median != null && { label: '中央値', value: fmt(insight.kpi.median), unit: unit1, note: `${insight.year}年` },
      ].filter(Boolean)
    : [];

  return (
    <Layout bare>
      <Box className='st-page'>
        <Breadcrumb items={[{ name: 'トップ', href: '/' }, { name: '都道府県ランキング', href: '/prefecture' }, { name: def.tl1 }]} />
        <h1 className='st-h1'>{title1}</h1>
        <Box>
          <Tag>{thisRef1.params.nam}</Tag>
          <Tag tone='grey'>{thisRef2.nm2}</Tag>
          <Tag tone='grey'>単位：{unit1}</Tag>
          <Tag tone='grey'>
            {def.tmn}〜{def.tmx}年
          </Tag>
        </Box>

        {insight ? (
          <LeadBox id='point' title={`${insight.year}年の要点`} lines={insight.lead} />
        ) : (
          <div className='st-lead'>
            <p>
              日本の各都道府県の{def.tl1}ランキング・順位({def.tmn}〜{def.tmx}年)を表形式にしてまとめました。
            </p>
            <p>
              上位から、
              <Rank3 rnk={def.rnk.slice(0, 3)} pre={def.pre.slice(0, 3)} val={def.val.slice(0, 3)} lpr={def.lpr.slice(0, 3)} prc={def.prc.slice(0, 3)} />
            </p>
            <p>
              最下位から、
              <Rank3 rnk={rev3(def.rnk)} pre={rev3(def.pre)} val={rev3(def.val)} lpr={rev3(def.lpr)} prc={rev3(def.prc)} />
            </p>
          </div>
        )}
        {kpiItems.length > 0 && <KpiRow items={kpiItems} />}

        <Box className='st-card st-map' id='map'>
          <Pr2_map ssg1={ssg1} isfetch={isfetch} marks={marks} />
        </Box>

        {insight && insight.trend.length > 0 && (
          <Box className='st-card' id='trend'>
            <h2 className='st-h2'>{def.tl1}の推移（全国）</h2>
            <div className='st-two'>
              <LeadBox id='trend-point' as='h3' title={`推移の要点（${insight.span}）`} lines={insight.trend} />
              <div className='st-scroll'>
                <table className='st-mini st-pyear'>
                  <caption>
                    {def.tl1}の年別の{insight.totalLabel}と1位・最下位
                  </caption>
                  <thead>
                    <tr>
                      <th>年</th>
                      <th>
                        {insight.totalLabel}（{unit1}）
                      </th>
                      <th>前年比</th>
                      <th>1位</th>
                      <th>最下位</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...insight.yearRows].reverse().map((r) => (
                      <tr key={r.year}>
                        <td>{r.year}</td>
                        <td>{r.total == null ? '－' : fmt(r.total)}</td>
                        <td>{r.yoy == null ? '－' : `${r.yoy >= 0 ? '+' : '−'}${Math.abs(r.yoy).toFixed(2)}%`}</td>
                        <td>{r.top}</td>
                        <td>{r.bottom}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </Box>
        )}

        <RankDuo ssg1={ssg1} initial={initialSsg1} marks={marks} graphList={graphList} regions={regions} />

        <Box className='st-card' id='related'>
          <Related thisRef0={thisRef0} thisRef1={thisRef1} thisRelated={thisRelated} thisRef2={thisRef2} id={id} />
          <p className='st-source'>出典：「政府統計の総合窓口(e-Stat)」</p>
        </Box>
        <Box className='st-card'>
          <Pr2_windowed />
        </Box>
      </Box>
    </Layout>
  );
}

/** 推移グラフとランキング表（表のチェックでグラフに出す都道府県を選ぶ） */
function RankDuo({ ssg1, initial, marks, graphList, regions }) {
  const def = initial.def;
  const unit1 = def.ut1;
  const full = ssg1 && ssg1.lin && ssg1.def.cat === def.cat ? ssg1 : null; // 全年度のデータ（読み込み後）
  const src = full || initial;
  const [year, setYear] = useState(Number(def.tmx));
  const [graph, setGraph] = useState('v');
  const [picked, setPicked] = useState(() => initial.tab[def.tmx].data.slice(0, 3).map((r) => r.p[1]));
  const [extra, setExtra] = useState([]); // 「平均」「全国」
  const [region, setRegion] = useState('');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState({ key: 'r', dir: 1 });
  useEffect(() => {
    setYear(Number(def.tmx));
    setPicked(initial.tab[def.tmx].data.slice(0, 3).map((r) => r.p[1]));
    setExtra([]);
  }, [def.cat]);

  const g = graphList.find((x) => x.value === graph);
  const toggle = (sq) => setPicked((p) => (p.includes(sq) ? p.filter((x) => x !== sq) : [...p, sq].slice(-8)));
  const tab = src.tab[year] || src.tab[def.tmx];
  const data = tab.data;
  const isFirst = year == Number(def.tmn);
  const stat = src.val && src.val[year];

  // 棒は「その年の最小〜最大」を0〜100%にした既存の値（v[1]）を使う。平均の位置も同じ物差しで出す
  const meanPos = useMemo(() => {
    const vs = data.map((r) => Number(r.v[0])).filter(Number.isFinite);
    const mx = Math.max(...vs);
    const mn = Math.min(...vs);
    const m = stat ? Number(stat.mn) : NaN;
    return Number.isFinite(m) && mx > mn ? ((m - mn) / (mx - mn)) * 100 : null;
  }, [data, stat]);

  const view = useMemo(() => {
    const val = (r, k) => (k === 'p' ? String(r.p[0]) : k === 'v' ? Number(r.v[0]) : Number(r[k]));
    let rows = data.filter((r) => (!region || regions[r.p[1]] === region) && (!q || String(r.p[0]).includes(q.trim())));
    rows = [...rows].sort((a, c) => {
      const x = val(a, sort.key);
      const y = val(c, sort.key);
      return (x > y ? 1 : x < y ? -1 : 0) * sort.dir;
    });
    return rows;
  }, [data, region, q, sort, regions]);

  const names = useMemo(() => {
    const o = {};
    Object.values(src.ref || {}).forEach((r) => (o[r.td_sq] = r.td_name));
    return o;
  }, [src]);

  const chartData = useMemo(() => {
    if (!full) return [];
    return full.def.tml
      .filter((y) => full.tab[y])
      .map((y, i) => {
        const row = { year: y };
        full.tab[y].data.forEach((r) => {
          if (!picked.includes(r.p[1])) return;
          const raw = graph === 'v' ? r.v[0] : r[graph];
          const n = Number(raw);
          if (raw === '' || raw == null || !Number.isFinite(n)) return;
          if (graph !== 'r' && graph !== 'v' && i === 0) return; // 最初の年は前年との比較なし
          row[r.p[1]] = graph === 'n' ? -n : n; // 順位差は「上がった＝プラス」で表示（表と同じ）
        });
        if (graph === 'v') {
          const l = full.lin.data.find((x) => String(x.y) === String(y));
          if (l) extra.forEach((k) => l[k] != null && (row[k] = Number(l[k])));
        }
        return row;
      });
  }, [full, picked, graph, extra]);
  const series = [...picked.map((sq) => ({ key: sq, name: names[sq] || sq })), ...(graph === 'v' ? extra.map((k) => ({ key: k, name: k === '全国' ? '全国（合計）' : '47都道府県の平均' })) : [])];
  const hasExtra = full && full.lin && full.lin.data[0];

  const cols = [
    { key: 'r', label: '順位' },
    { key: 'p', label: '都道府県' },
    { key: 'v', label: (tab.columns && tab.columns[2] && tab.columns[2].Header) || def.tl1 },
    { key: 'd', label: '前年比' },
    { key: 'f', label: '前年差' },
    { key: 'n', label: '順位差' },
  ];
  const tone = (n) => (n < 0 ? 'st-mi' : n > 0 ? 'st-pl' : 'st-ne');
  const step = (dir) => {
    const i = marks.findIndex((m) => m.value == year);
    if (marks[i + dir] && full) setYear(marks[i + dir].value);
  };

  return (
    <Box className='st-card st-duo' id='hospitals'>
      <div className='st-duo-chart' id='chart'>
        <h2 className='st-h2'>
          {def.tl1}の都道府県別の経年推移グラフ【{def.tmn}〜{def.tmx}】
        </h2>
        <Box className='st-filterbar'>
          <label>
            表示する値{' '}
            <select value={graph} onChange={(e) => setGraph(e.target.value)}>
              {graphList.map((x) => (
                <option key={x.value} value={x.value}>
                  {x.label}
                </option>
              ))}
            </select>
          </label>
          {graph === 'v' && hasExtra && (
            <span className='st-chips'>
              {['平均', '全国'].map(
                (k) =>
                  full.lin.data[0][k] != null && (
                    <button key={k} type='button' className={extra.includes(k) ? 'on' : ''} onClick={() => setExtra((e) => (e.includes(k) ? e.filter((x) => x !== k) : [...e, k]))}>
                      {k === '全国' ? '全国（合計）' : '平均'}
                    </button>
                  ),
              )}
            </span>
          )}
        </Box>
        {full ? <TrendChart data={chartData} series={series} unit={g.unit} reversed={!!g.rev} /> : <p className='st-note'>グラフのデータを読み込んでいます…</p>}
        <p className='st-note'>表の左端のチェックで、グラフに出す都道府県を選べます（8つまで）。</p>
      </div>

      <Box className='st-duo-table' id='ranking'>
        <h2 className='st-h2' id='ind'>
          {def.tl1}の都道府県別のランキング順位表 {year}年
        </h2>
        <Box className='st-filterbar st-yearbar'>
          <span>
            表示年度: <b>{year}</b>年
          </span>
          <span className='st-chips'>
            <button type='button' onClick={() => step(-1)} aria-label='前の年'>
              －
            </button>
            <button type='button' onClick={() => step(1)} aria-label='次の年'>
              ＋
            </button>
          </span>
          <Box sx={{ flex: '1 1 180px', px: 1.5, minWidth: 160 }}>
            <Slider
              size='small'
              valueLabelDisplay='auto'
              value={Number(year)}
              aria-label='表示年度'
              min={Number(def.tmn)}
              max={Number(def.tmx)}
              step={null}
              marks={marks}
              disabled={!full}
              onChange={(e, v) => typeof v === 'number' && src.tab[v] && setYear(v)}
            />
          </Box>
          {stat && (
            <span className='st-note'>
              平均：{Number(stat.mn).toLocaleString()}
              {unit1}
              {stat.sv !== '' && stat.sv != null ? `　合計：${Number(stat.sv).toLocaleString()}${unit1}` : ''}
            </span>
          )}
        </Box>
        <Box className='st-filterbar'>
          <span className='st-chips'>
            <button type='button' className={region === '' ? 'on' : ''} onClick={() => setRegion('')}>
              全国
            </button>
            {REGIONS.map((r) => (
              <button key={r} type='button' className={region === r ? 'on' : ''} onClick={() => setRegion(r)}>
                {r}
              </button>
            ))}
          </span>
          <input className='st-input' value={q} onChange={(e) => setQ(e.target.value)} placeholder='都道府県名で絞り込む' aria-label='都道府県名で絞り込む' />
        </Box>
        <table className='st-full st-prank'>
          <thead>
            <tr>
              <th />
              {cols.map((c) => (
                <th key={c.key} onClick={() => setSort((s) => ({ key: c.key, dir: s.key === c.key ? -s.dir : c.key === 'r' || c.key === 'p' ? 1 : -1 }))} style={{ cursor: 'pointer' }}>
                  {c.label}
                  <span className='st-sort'>{sort.key === c.key ? (sort.dir > 0 ? '▲' : '▼') : ''}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.map((r) => {
              const sq = r.p[1];
              const on = picked.includes(sq);
              const d = Number(r.d);
              const f = Number(r.f);
              const n = Number(r.n) * -1;
              return (
                <tr key={sq}>
                  <td>
                    <input type='checkbox' checked={on} onChange={() => toggle(sq)} aria-label={`${r.p[0]}をグラフに表示`} />
                  </td>
                  <td>
                    <span className={`st-rank r${Number(r.r) <= 3 ? Number(r.r) : ''}`}>{r.r}</span>
                  </td>
                  <td className='name'>
                    {on && <i className='st-dot' style={{ background: seriesColor(picked.indexOf(sq)) }} />}
                    <img src={'/img/logo/' + sq + '.png'} width={16} height={16} alt='' className='st-flag' />
                    <Link prefetch={false} href={'/prefecture/info/' + sq + '/category/'}>
                      {r.p[0]}
                    </Link>
                  </td>
                  <td>
                    <div className='st-vbar'>
                      <b>{r.v[0].toLocaleString()}</b>
                      <span className='track'>
                        <i style={{ width: `${Math.max(0, Math.min(100, Number(r.v[1])))}%` }} />
                        {meanPos != null && <em style={{ left: `${meanPos}%` }} title='47都道府県の平均' />}
                      </span>
                    </div>
                  </td>
                  <td className={tone(d)}>{isFirst ? '' : `${d < 0 ? '' : '+'}${d.toFixed(2)}%`}</td>
                  <td className={tone(f)}>{isFirst ? '' : `${f < 0 ? '' : '+'}${f.toLocaleString()}`}</td>
                  <td className={tone(n)}>{isFirst || n === 0 ? '' : `${n < 0 ? '' : '+'}${n}`}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {meanPos != null && <p className='st-note'>棒はその年の最小〜最大を端から端までにした長さ、縦の線は平均の位置です。</p>}
      </Box>
    </Box>
  );
}

const Related = ({ thisRef1, thisRelated, thisRef2, thisRef0, id }) => {
  const yasaiRef0 = [
    ['FR', { params: { lnk: 'fruit', nam: '果物' } }],
    ['VE', { params: { lnk: 'vegetable', nam: '野菜' } }],
  ];
  const mergeRef0 = thisRef0.concat(yasaiRef0);

  return (
    <>
      <h2 className='st-h2'>{thisRef2.nm2}に関する項目</h2>
      <Box className='st-chips'>
        {thisRelated.filter(Boolean).map((v, i) => (
          <Link key={'l' + i} href={'/prefecture/category/' + v.params.id} prefetch={false} className={v.params.id == id ? 'on' : ''}>
            {v.params.nm}
          </Link>
        ))}
      </Box>
      <h2 className='st-h2'>{thisRef1.params.nam}に関するカテゴリー</h2>
      <Box className='st-chips'>
        {Object.entries(thisRef1.params.c2s).map((v, i) => (
          <Link key={'m' + i} href={'/prefecture/' + thisRef1.params.lnk + '#grid' + i} prefetch={false}>
            {v[1].nm2}
          </Link>
        ))}
      </Box>
      <h2 className='st-h2'>大カテゴリー</h2>
      <Box className='st-chips'>
        {mergeRef0.map((v, i) => (
          <Link key={'n' + i} href={'/prefecture/' + v[1].params.lnk} prefetch={false}>
            {v[1].params.nam}
          </Link>
        ))}
      </Box>
    </>
  );
};

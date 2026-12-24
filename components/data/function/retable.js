'use client';
// 病気ごとの病院ランキング（/dpc/<病気> と /dpc/alternative/<別名>）。
// 上に病院別の推移グラフ、下に表（各行に「手術あり」の件数の推移の小さなグラフ）。最初の並びは手術ありの件数の多い順。
// ページに入っているのは最新年度だけ。ほかの年度（retable/<did>_all.json）はブラウザで GCS から読む。
import { useMemo, useState, memo } from 'react';
import React from 'react';
import { Box, Typography, Accordion, AccordionSummary, AccordionDetails } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import index_data from '@/components/prefecture/index_data.json';
import classes from '@/components/d3css/retable.module.css';
import Link from 'next/link';
import popularDpc from '@/components/ga_popular/dpc.json';
import { KpiRow, NextLinks, Tag, fmtNum, LeadBox, YearTable, DpcAbout } from '@/components/ui';
import TrendChart, { seriesColor } from '@/components/data/function/trend_chart';
import Pr2_map from '@/components/data/function/pr2_map';
import { GcsWait, useGcs } from '@/components/data/gcs';
import { Spark } from '@/components/kaigo/charts';
import { trendTone, TONE_NOTE } from '@/components/data/function/trend_tone';
import { prefAgg } from '@/components/data/function/dpc_insight';
import { tokens } from '@/theme';

const num = (v) => {
  const t = String(v ?? '').replace(/,/g, '').trim();
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
};
const show = (v) => {
  const n = num(v);
  return n == null ? '' : n.toLocaleString('ja-JP');
};
const MAX = 8; // グラフに出せる病院の数
const PER = 100; // 表の1ページの行数
const sub = (cols, head) => (cols.find((c) => c.Header === head) || {}).columns || [];
/** 手術あり＝「合計」「手術なし」以外の件数の列（手術の種類ごと）の合計。どれも空なら null */
const surgKeys = (cols) => sub(cols, '治療実績(件数)').map((c) => c.accessor).filter((k) => k !== 'kll' && k !== 'kon');
const withKes = (rows, keys) =>
  rows.map((r) => {
    const a = keys.map((k) => num(r[k])).filter((v) => v != null);
    return { ...r, kes: a.length ? a.reduce((x, y) => x + y, 0) : null };
  });

///////////////////////
///////////////都道府県
var options1 = [];
const o1 = Object.entries(index_data);
o1.forEach((s) => {
  s[1].forEach((t) => {
    options1.push(t.short_name);
  });
});

// 都道府県別の表の小さな推移グラフ
function PrefSpark({ values, years, name }) {
  const tone = values ? trendTone(values) : null;
  return tone ? <Spark values={values} years={years} name={name} unit='件' color={tone.color} w={60} /> : null;
}

//////////////////////////
////////////////App ()
const App = ({ ssg1, did1, graphList, time_list2, yearList, columns, dhsh, tArray, icdis, insight, same = [] }) => {
  // 年度ごとの地図（推移）はページに入れず、ブラウザで GCS から読む
  const mapFull = useGcs(insight && insight.hasMap ? `insight/dpc/${did1}.json` : null);
  /////////////////
  const tDis = dhsh ? tArray.params.dext : ssg1.definition.dis;
  const DisDes = ({ tDis, ssg1, did1 }) => {
    return dhsh ? (
      <Typography variant='body1'>
        　※「{tDis}」はDPC分類「
        <Link prefetch={false} href={'/dpc/' + did1}>
          {ssg1.definition.dis}
        </Link>
        」 に含まれるため、参考として「{ssg1.definition.dis}
        」の治療実績についてまとめています。
      </Typography>
    ) : (
      ' '
    );
  };

  const [mapMode, setMapMode] = useState('per');
  const [year, setYear] = useState(String(ssg1.definition.tim));
  const full = useGcs(`retable/${did1}_all.json`);
  // 都道府県別の表：地図の年度バーと同じ年度にする。最新年度はページに入っている分、ほかの年度はブラウザで読んだ分から作る
  const [mapYear, setMapYear] = useState(insight ? String(insight.year) : '');
  const prefView = useMemo(() => {
    if (!insight) return null;
    const m = mapFull && mapFull.map;
    const ys = m ? m.def.tml.map(String) : [];
    const sqOf = {};
    insight.pref.rows.forEach((p) => (sqOf[p.pre] = p));
    if (m) Object.values(m.ref).forEach((r) => (sqOf[r.short_name] = sqOf[r.short_name] || { sq: r.td_sq, slug: r.td_et.toLowerCase(), page: false }));
    const at = (src, y) => Object.fromEntries(((src.tab[y] || {}).data || []).map((d) => [d.p[1], d.v[0]]));
    const series = (src) => {
      const byY = ys.map((y) => at(src, y));
      return (sq) => byY.map((o) => (o[sq] == null ? null : o[sq]));
    };
    let rows = insight.pref.rows;
    let shown = String(insight.year);
    if (mapYear !== shown && m && full && full[mapYear]) {
      const per = at(m, mapYear);
      rows = [...prefAgg(full[mapYear][0].table.data).values()]
        .map((p) => {
          const b = sqOf[p.pre] || {};
          return { ...p, sq: b.sq, slug: b.slug, page: !!b.page, per: b.sq && per[b.sq] != null ? per[b.sq] : null };
        })
        .sort((x, y) => y.total - x.total);
      shown = mapYear;
    }
    return { rows, year: shown, years: ys, per: m ? series(m) : null, raw: mapFull && mapFull.mapRaw ? series(mapFull.mapRaw) : null };
  }, [insight, mapFull, full, mapYear]);
  const summary = (full && full[year] && full[year][0]) || ssg1;
  const years = useMemo(() => (full ? Object.keys(full).sort() : time_list2.map(String)), [full, time_list2]);
  const cols = summary.table.columns;
  const countCols = sub(cols, '治療実績(件数)');
  const stayCols = sub(cols, '在院日数(日)');
  const keys = useMemo(() => surgKeys(cols), [cols]);
  const hasKes = keys.length > 0;
  // 最初の並びと、表の中の推移に使う値：手術ありが半分以上の病気は「手術あり」、手術の少ない病気（肺炎など）は「合計」。
  // 年度を切り替えても変わらないよう、最新年度（ページに入っている分）で決める
  const useKes = useMemo(() => {
    const L = withKes(ssg1.table.data, surgKeys(ssg1.table.columns));
    const sum = (k) => L.reduce((a, r) => a + (num(r[k]) || 0), 0);
    return sum('kes') >= sum('kll') * 0.5 && sum('kes') > 0;
  }, [ssg1]);
  const main = useKes ? 'kes' : 'kll';
  const mainLabel = useKes ? '手術あり' : '合計';
  // 件数の列の並び：最初の並びに使う値を先頭に置き、そのすぐ右に推移を出す
  const kesCol = { accessor: 'kes', Header: '手術あり' };
  const countList = useKes ? [kesCol, ...countCols] : [...countCols.filter((c) => c.accessor === 'kll'), ...(hasKes ? [kesCol] : []), ...countCols.filter((c) => c.accessor !== 'kll')];
  const data = useMemo(() => withKes(summary.table.data, keys), [summary, keys]);

  // 病院ごとの年度別の行（グラフと、表の中の推移に使う）
  const hist = useMemo(() => {
    const o = {};
    if (!full) return o;
    years.forEach((y) => {
      const t = full[y][0].table;
      withKes(t.data, surgKeys(t.columns)).forEach((r) => {
        const h = (o[r.hkj[1]] ||= { by: {} });
        h.by[y] = r;
        h.name = r.hkj[0]; // 名前は新しい年度のものを使う
      });
    });
    return o;
  }, [full, years]);

  const metrics = useMemo(
    () => [
      ...(useKes ? [{ value: 'kes', label: '治療実績(手術あり)', unit: '件' }] : []),
      ...graphList.filter((g) => g.value !== 'ran'),
      ...(hasKes && !useKes ? [{ value: 'kes', label: '治療実績(手術あり)', unit: '件' }] : []),
      { value: 'ran', label: '順位(全国・合計)', unit: '位', rev: true },
    ],
    [graphList, hasKes, useKes],
  );
  const [metric, setMetric] = useState(main);
  const m = metrics.find((x) => x.value === metric) || metrics[0];
  // グラフに出す病院（初期値は、最初の並びの上から3つ）
  const [picked, setPicked] = useState(() =>
    withKes(ssg1.table.data, surgKeys(ssg1.table.columns))
      .map((r, i) => ({ r, i, v: num(r[main]) }))
      .filter((x) => x.v != null)
      .sort((a, b) => b.v - a.v || a.i - b.i)
      .slice(0, 3)
      .map((x) => x.r.hkj[1]),
  );
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id].slice(-MAX)));
  const nameOf = (id) => String((hist[id] && hist[id].name) || (data.find((r) => r.hkj[1] === id) || { hkj: [id] }).hkj[0]).replace(/\s+/g, ' ').trim();
  const chartData = useMemo(
    () => years.map((y) => ({ year: y, ...Object.fromEntries(picked.map((id) => [id, hist[id] && hist[id].by[y] ? num(hist[id].by[y][m.value]) : null])) })),
    [years, hist, picked, m],
  );

  const [pref, setPref] = useState('');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState({ key: main, dir: -1 });
  const [pageNo, setPageNo] = useState(0);
  const by = (k) => {
    setSort((t) => (t.key === k ? { key: k, dir: -t.dir } : { key: k, dir: k === 'ran' ? 1 : -1 }));
    setPageNo(0);
  };
  const rows = useMemo(() => {
    const w = q.trim();
    const L = data.filter((r) => (!pref || r.pre === pref) && (!w || String(r.hkj[0]).includes(w)));
    // 値の無い行は、どちら向きに並べても最後
    return L.map((r, i) => ({ r, i, v: num(r[sort.key]) })).sort((a, b) => (a.v == null) - (b.v == null) || (a.v - b.v) * sort.dir || a.i - b.i).map((x) => x.r);
  }, [data, pref, q, sort]);
  const pages = Math.max(1, Math.ceil(rows.length / PER));
  const now = Math.min(pageNo, pages - 1);
  const view = rows.slice(now * PER, now * PER + PER);
  const maxMain = rows.reduce((mx, r) => Math.max(mx, num(r[main]) || 0), 0);
  const go = (n) => {
    setPageNo(n);
    document.getElementById('ranking')?.scrollIntoView();
  };

  const title1 = `${tDis}の病院ランキング${ssg1.definition.time_min1}〜${ssg1.definition.time_max1}【入院数、手術件数】`;
  const description1 = `全国都道府県の${tDis}の病院ランキングです。治療実績（入院患者数、症例数）・手術件数・在院日数の推移を比較。${ssg1.definition.time_max1}年の1位は${ssg1.definition.rank123_pre[0]}で${ssg1.definition.rank123_val[0]}件、2位は${ssg1.definition.rank123_pre[1]}で${ssg1.definition.rank123_val[1]}件、3位は${ssg1.definition.rank123_pre[2]}で${ssg1.definition.rank123_val[2]}件でした。`;

  const rep1 = {
    dpc: '病気名一覧',
    hospital: '病院一覧',
    alternative: '一般病名',
  };
  rep1[ssg1.definition.did] = tDis;
  rep1[dhsh] = tDis;

  // 都道府県の絞り込み（下の「都道府県でしぼる」や都道府県の表からも使う）
  const filterByPref = (name) => {
    setPref(name || '');
    setPageNo(0);
    const el = document.getElementById('ranking');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // 要点の数字（選択中の年度に追従）
  const sumAll = summary.summary.find((s) => s.手術分類 == '合計') || summary.summary[summary.summary.length - 1];
  const top1 = summary.table.data[0];
  const kpiItems = [
    sumAll && { label: '治療実績（全国・合計）', value: fmtNum(sumAll.件数), unit: '件', note: `${summary.definition.tim}年度` },
    sumAll && { label: '平均在院日数（合計）', value: sumAll.在院日数, unit: '日', note: `${summary.definition.tim}年度` },
    { label: '掲載病院数', value: fmtNum(summary.table.data.length), unit: '病院', note: `${summary.definition.tim}年度` },
    top1 && { label: '全国1位', value: fmtNum(top1.kll), unit: '件', note: `${top1.hkj[0]}（${top1.pre}）` },
  ];

  // 次に見る
  const sameDept = same.map((s) => ({ href: `/dpc/${s.did}`, label: s.dis, meta: `${fmtNum(s.kll)}件` }));
  const popular = popularDpc
    .filter((v) => !v.p.includes(`/dpc/${ssg1.definition.did}`))
    .slice(0, 6)
    .map((v) => ({ href: v.p, label: v.t }));
  const prefFilterValue = pref;

  return (
    <Box>
      <Typography variant='h1' component='h1'>
        {title1}
      </Typography>
      <Box>
        <Tag>{ssg1.definition.nid_name}</Tag>
        <Tag tone='grey'>DPC {ssg1.definition.did}</Tag>
      </Box>
      {!(insight && insight.lead.length > 0) && (
        <Typography variant='body1' sx={{ color: tokens.body, fontSize: '0.92rem' }}>
          {description1}
        </Typography>
      )}
      {insight && <LeadBox id='point' title={`${insight.year}年度の要点`} lines={insight.lead} />}
      <Box marginTop='10px'>
        <DisDes tDis={tDis} ssg1={ssg1} did1={did1} />
      </Box>
      <Box marginTop='10px' marginBottom='10px'>
        <Accordion>
          <AccordionSummary
            expandIcon={<ExpandMoreIcon />}
            aria-controls='panel1-content'
            id='panel1-header'
            sx={{ justifyContent: 'flex-start' }}
          >
            {`・${ssg1.definition.dis}に含まれる病気名リスト`}
          </AccordionSummary>
          <AccordionDetails>{icdis}</AccordionDetails>
        </Accordion>
      </Box>

      <KpiRow items={kpiItems} />

      {insight && insight.trend && (
        <Box className='st-card' id='trend'>
          <Typography variant='h2' component='h2'>
            {insight.dis}の治療実績の推移（全国）
          </Typography>
          <div className='st-two'>
            <LeadBox id='trend-point' as='h3' title={`推移の要点（${insight.trend.span}）`} lines={insight.trend.text} />
            <YearTable caption={`${insight.dis}の年度別の治療実績（全国）`} rows={insight.trend.rows} />
          </div>
        </Box>
      )}

      <Box className='st-card' id='hospitals'>
        <div id='chart'>
          <h2 className='st-h2'>{ssg1.definition.dis}の治療実績・手術件数・在院日数の推移グラフ</h2>
          <div className='st-filterbar'>
            <label>
              表示する値{' '}
              <select value={m.value} onChange={(e) => setMetric(e.target.value)}>
                {metrics.map((x) => (
                  <option key={x.value} value={x.value}>
                    {x.label}
                  </option>
                ))}
              </select>
            </label>
            <span className='st-note'>下の表の左端のチェックで病院を選べます（{MAX}つまで）</span>
          </div>
          {full ? (
            <TrendChart data={chartData} series={picked.map((id) => ({ key: id, name: nameOf(id) }))} unit={m.unit} reversed={!!m.rev} height={360} />
          ) : (
            <GcsWait data={full} height={360} />
          )}
        </div>

        <div id='ranking' className='hp-sec'>
          <h2 className='st-h2'>
            {ssg1.definition.dis}の病院ランキング {year}
          </h2>
          <div className='st-filterbar'>
            <label>
              年度{' '}
              <select value={year} onChange={(e) => { setYear(e.target.value); setPageNo(0); }}>
                {[...years].reverse().map((y) => (
                  <option key={y} value={y}>
                    {y}年度
                  </option>
                ))}
              </select>
            </label>
            <label>
              都道府県{' '}
              <select value={pref} onChange={(e) => { setPref(e.target.value); setPageNo(0); }}>
                <option value=''>全国</option>
                {options1.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </label>
            <label className='grow'>
              病院名 <input type='search' aria-label='病院名で絞り込む' value={q} placeholder='病院名で絞り込む' onChange={(e) => { setQ(e.target.value); setPageNo(0); }} />
            </label>
            <span>{rows.length.toLocaleString('ja-JP')}病院</span>
          </div>
          <div className='st-scroll hp-scroll'>
            <table className='st-full hp-table'>
              <thead>
                <tr className='grp'>
                  <th colSpan={3}></th>
                  <th colSpan={countList.length + 1}>治療実績（件数）</th>
                  <th colSpan={stayCols.length}>在院日数（日）</th>
                </tr>
                <tr>
                  <th aria-label='グラフに表示'></th>
                  <SortTh k='ran' t='順位' sort={sort} by={by} />
                  <th className='name'>病院名</th>
                  {countList.map((c, i) => (
                    <React.Fragment key={c.accessor}>
                      <SortTh k={c.accessor} t={c.Header} sort={sort} by={by} />
                      {i === 0 && <th className='spark'>推移</th>}
                    </React.Fragment>
                  ))}
                  {stayCols.map((c) => (
                    <SortTh key={c.accessor} k={c.accessor} t={c.Header} sort={sort} by={by} />
                  ))}
                </tr>
              </thead>
              <tbody>
                {view.map((r, i) => {
                  const id = r.hkj[1];
                  const on = picked.indexOf(id);
                  const bar = (v) =>
                    num(v) != null && maxMain > 0 ? (
                      <span className='st-bar'>
                        {show(v)}
                        <i style={{ width: `${Math.max(2, (num(v) / maxMain) * 100)}%` }} />
                      </span>
                    ) : (
                      show(v)
                    );
                  const spark = (
                    <td className='spark'>
                      {full && hist[id] && <RowTrend values={years.map((y) => (hist[id].by[y] ? num(hist[id].by[y][main]) : null))} years={years} name={`${r.hkj[0]}の治療実績（${mainLabel}）`} />}
                    </td>
                  );
                  return (
                    <tr key={`${id}-${i}`}>
                      <td>
                        <input type='checkbox' checked={on >= 0} onChange={() => toggle(id)} aria-label={`${r.hkj[0]}をグラフに表示`} />
                      </td>
                      <td>
                        <span className={'st-rank' + (Number(r.ran) <= 3 ? ' r' + r.ran : '')}>{r.ran}</span>
                      </td>
                      <td className='name'>
                        {on >= 0 && <i className='st-dot' style={{ background: seriesColor(on) }} />}
                        <Link prefetch={false} href={'/hospital/' + id}>
                          {r.hkj[0]}
                        </Link>
                        <small>{r.pre}</small>
                      </td>
                      {countList.map((c, i) => (
                        <React.Fragment key={c.accessor}>
                          <td>{i === 0 ? bar(r[c.accessor]) : show(r[c.accessor])}</td>
                          {i === 0 && spark}
                        </React.Fragment>
                      ))}
                      {stayCols.map((c) => (
                        <td key={c.accessor}>{show(r[c.accessor])}</td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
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
            最初は{useKes ? '「手術あり」' : '治療実績（合計）'}の多い順です。{hasKes && '「手術あり」は、手術の種類ごとの件数を足した値です。'}見出しを押すと並べ替えられます。「順位」は治療実績（合計）の全国順位です。
            「推移」は{mainLabel}の件数の{years.length > 1 ? `${years[0]}〜${years[years.length - 1]}年度` : '年度ごと'}の動きで、線の高さは行ごとの最小〜最大です。{TONE_NOTE}
            {full === null && '年度ごとのデータを読み込めなかったため、最新年度だけを出しています。'}
          </p>
          <p className='st-note'>*各病院で件数が10件未満のものは集計されていません。</p>
          <p className='st-note'>*各病院のDPC病床におけるデータのみの集計で、全体を反映していません。</p>
        </div>
      </Box>

      {insight && insight.pref.rows.length > 0 && (
        <Box className='st-card' id='prefecture'>
          <Typography variant='h2'>
            {insight.dis}の都道府県別の治療実績 {insight.year}
          </Typography>
          <Box className='st-insight'>
            <LeadBox id='pref-point' as='h3' title={`地域の要点（${insight.year}年度）`} lines={insight.pref.text} />
            {insight.hasMap && (
              <Box className='st-map'>
                <Box className='st-chips' role='group' aria-label='地図に表示する値'>
                  <button type='button' className={mapMode === 'per' ? 'on' : ''} onClick={() => setMapMode('per')}>
                    人口10万人あたり
                  </button>
                  <button type='button' className={mapMode === 'raw' ? 'on' : ''} onClick={() => setMapMode('raw')}>
                    件数（実数）
                  </button>
                </Box>
                {mapFull && mapFull.map ? (
                  <Pr2_map
                    key={mapMode}
                    year={mapYear}
                    onYear={setMapYear}
                    ssg1={mapMode === 'raw' ? mapFull.mapRaw : mapFull.map}
                    isfetch={true}
                    marks={mapFull.map.def.tml.map((y) => ({ value: Number(y) }))}
                  />
                ) : (
                  <GcsWait data={mapFull && null} height={600} />
                )}
                <p className='st-note'>
                  {mapMode === 'raw'
                    ? '病院のある都道府県ごとに、掲載病院の治療実績を合計した値です。'
                    : '病院のある都道府県ごとに掲載病院の治療実績を合計し、人口10万人あたりに直した値です。ほかの都道府県から入院する人も含みます。'}
                </p>
              </Box>
            )}
            <h3 className='st-h3 st-pref-year'>
              都道府県別の表 <b>{prefView.year}年度</b>
              {insight.hasMap && <small>地図の年度を動かすと、この表も同じ年度に変わります。</small>}
            </h3>
            <Box sx={{ overflowX: 'auto' }}>
              <table className='st-mini st-pref'>
                <thead>
                  <tr>
                    <th>都道府県</th>
                    <th>掲載病院数</th>
                    <th>治療実績の合計（件）</th>
                    {prefView.raw && <th className='spark'>推移</th>}
                    {insight.pref.hasPer && <th>人口10万人あたり（件）</th>}
                    {insight.pref.hasPer && prefView.per && <th className='spark'>推移</th>}
                    <th className='name'>最も多い病院</th>
                    <th>件数</th>
                  </tr>
                </thead>
                <tbody>
                  {prefView.rows.map((p) => (
                    <tr key={p.pre}>
                      <td>
                        {p.page ? (
                          <Link prefetch={false} href={`/dpc/${did1}/${p.slug}`}>
                            {p.pre}
                          </Link>
                        ) : (
                          <button
                            type='button'
                            className='st-linkbtn'
                            onClick={() => filterByPref(p.pre)}
                          >
                            {p.pre}
                          </button>
                        )}
                      </td>
                      <td>{fmtNum(p.hospitals)}</td>
                      <td>{fmtNum(p.total)}</td>
                      {prefView.raw && (
                        <td className='spark'>
                          <PrefSpark values={p.sq ? prefView.raw(p.sq) : null} years={prefView.years} name={`${p.pre}の治療実績の合計`} />
                        </td>
                      )}
                      {insight.pref.hasPer && <td>{p.per == null ? '－' : p.per.toFixed(1)}</td>}
                      {insight.pref.hasPer && prefView.per && (
                        <td className='spark'>
                          <PrefSpark values={p.sq ? prefView.per(p.sq) : null} years={prefView.years} name={`${p.pre}の人口10万人あたり`} />
                        </td>
                      )}
                      <td className='name'>
                        <Link prefetch={false} href={'/hospital/' + p.topId}>
                          {p.topName}
                        </Link>
                      </td>
                      <td>{fmtNum(p.topN)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Box>
            <p className='st-note'>
              {insight.pref.rows.some((p) => p.page)
                ? '都道府県名を押すと、その都道府県の病院ランキングのページを開きます。'
                : '都道府県名を押すと、上の病院ランキングをその都道府県で絞り込みます。'}
              合計は掲載病院（年10件以上）の分で、全国合計とは一致しません。
              {prefView.years.length > 1 && `「推移」は${prefView.years[0]}〜${prefView.years[prefView.years.length - 1]}年度の動きで、線の高さは行ごとの最小〜最大です。${TONE_NOTE}`}
            </p>
          </Box>
        </Box>
      )}

      <Box className={['st-card', classes.retable].join(' ')} id='summary'>
        <Kihon ssg1={ssg1} summary={summary} />
      </Box>

      <DpcAbout perCapita={!!(insight && insight.hasMap)} />

      <NextLinks
        groups={[
          {
            title: '同じ診断分類の病気',
            note: `${ssg1.definition.nid_name} ・ 全国の治療実績`,
            links: sameDept,
            more: { href: '/dpc', label: 'DPC病名一覧へ' },
          },
          {
            title: '都道府県でしぼる',
            note: `${ssg1.definition.dis}の病院ランキングを都道府県別に表示`,
            children: (
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '6px', pb: 1.5 }}>
                {['', ...options1].map((p) => {
                  const on = (prefFilterValue || '') === p;
                  return (
                    <Box
                      component='button'
                      type='button'
                      key={p || 'all'}
                      onClick={() => filterByPref(p)}
                      sx={{
                        border: 0,
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                        fontSize: 12.8,
                        borderRadius: '99px',
                        px: '11px',
                        py: '3px',
                        bgcolor: on ? tokens.primary : tokens.bg,
                        color: on ? '#fff' : tokens.body,
                        fontWeight: on ? 600 : 400,
                      }}
                    >
                      {p || '全国'}
                    </Box>
                  );
                })}
              </Box>
            ),
          },
          {
            title: 'よく見られている病気',
            note: 'アクセスの多い病院ランキング',
            links: popular,
            more: { href: '/dpc/alternative', label: '病気名一覧へ' },
          },
        ]}
      />
    </Box>
  );
};

export default App;

function RowTrend({ values, years, name }) {
  const tone = trendTone(values);
  if (!tone) return null;
  return <Spark values={values} years={years} name={name} unit='件' color={tone.color} w={60} />;
}

/** 並べ替えのできる見出し */
function SortTh({ k, t, sort, by }) {
  return (
    <th aria-sort={sort.key === k ? (sort.dir > 0 ? 'ascending' : 'descending') : undefined}>
      <button type='button' className={sort.key === k ? 'on' : undefined} title={`${t}で並べ替える`} onClick={() => by(k)}>
        {t}
        <span className='st-sort'>{sort.key === k ? (sort.dir > 0 ? '▲' : '▼') : '↕'}</span>
      </button>
    </th>
  );
}

// eslint-disable-next-line react/display-name
const Kihon = memo((props) => {
  return (
    <>
      <Typography variant='h2' component='h2'>
        {props.ssg1.definition.dis}の手術分類別の治療実績と在院日数 {props.summary.definition.tim}
      </Typography>
      <Typography variant='body1'>診断分類：{props.ssg1.definition.nid_name}</Typography>
      <table className={classes.table2}>
        <thead>
          <tr>
            <th>手術分類</th>
            <th>治療実績 (件)</th>
            <th>在院日数 (日)</th>
          </tr>
        </thead>
        <tbody>
          {props.summary.summary.map((s, i1) => {
            return (
              <tr key={'t' + i1}>
                <td>{s.手術分類}</td>
                <td>{s.件数}</td>
                <td>{s.在院日数}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
});

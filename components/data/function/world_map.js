'use client';
// 世界ランキングの個別ページの世界地図（国ごとの値を色の濃さで示す）。
// 色の区切りは最新年の国を5つに等分した値で、年を切り替えても同じ区切りのまま比べられる。
// 拡大は右下のボタンで（マウスのホイールはページのスクロールに使う）。
import { useMemo, useState } from 'react';
import Slider from '@mui/material/Slider';
import { ComposableMap, ZoomableGroup, Geographies, Geography } from 'react-simple-maps';
import features1 from '@/components/wor/w110m_iso2.json';
import { Tip, useTip } from '@/components/kaigo/Tip';

const COLORS = ['#e6ecfc', '#b9c8f6', '#7f98ea', '#3f5fd3', '#1f3690'];
const NONE = '#eceff4';
const HOME = { coordinates: [0, 20], zoom: 1 };
const ok = (v) => v !== '' && v != null && Number.isFinite(Number(v));
const UNITS = [[1e12, '兆'], [1e8, '億'], [1e4, '万']];
// 凡例の区切りは短く（1.2億、3,400、0.56）
export const shortNum = (n) => {
  const a = Math.abs(n);
  const u = UNITS.find(([v]) => a >= v);
  if (u) return `${Number((n / u[0]).toPrecision(3)).toLocaleString('ja-JP')}${u[1]}`;
  return Number(n.toPrecision(3)).toLocaleString('ja-JP', { maximumFractionDigits: 4 });
};

/** src: 全年度（読み込み前は最新年だけ）のデータ、cls1: 国コード→国名、full: 全年度を読み込み済みか */
export default function WorldMap({ src, cls1, full }) {
  const def = src.def;
  const years = (Array.isArray(def.tml) ? def.tml : [def.tml]).map(Number);
  const [year, setYear] = useState(Number(def.tmx));
  const [view, setView] = useState(HOME);
  const { box, tip, setTip, onPointerLeave } = useTip();
  const tab = src.tab[year] || src.tab[def.tmx];
  const byId = useMemo(() => new Map(tab.data.map((r) => [r.i, r])), [tab]);

  // 最新年の値を小さい順に並べ、5つに等分する区切り
  const cuts = useMemo(() => {
    const vs = src.tab[def.tmx].data.filter((r) => ok(r.v[0])).map((r) => Number(r.v[0])).sort((a, b) => a - b);
    if (vs.length < 5) return [];
    return [...new Set([1, 2, 3, 4].map((k) => vs[Math.floor((vs.length * k) / 5)]))];
  }, [src, def.tmx]);
  const colors = cuts.length === 4 ? COLORS : COLORS.slice(COLORS.length - cuts.length - 1);
  const fill = (r) => (r && ok(r.v[0]) ? colors[cuts.filter((c) => Number(r.v[0]) >= c).length] : NONE);

  const step = (d) => {
    const y = years[years.indexOf(year) + d];
    if (full && y && src.tab[y]) setYear(y);
  };
  const zoom = (k) => setView((v) => ({ ...v, zoom: Math.max(1, Math.min(8, v.zoom * k)) }));
  const show = (e, id) => setTip({ id, x: e.clientX, y: e.clientY });
  const cur = tip && byId.get(tip.id);
  const d = cur && ok(cur.d) ? Number(cur.d) : null;

  return (
    <>
      <h2 className='st-h2'>
        {def.idj}の世界地図 {year}年
      </h2>
      <div className='st-filterbar st-yearbar'>
        <span>
          <b>{year}</b>年
        </span>
        <span className='st-chips'>
          <button type='button' onClick={() => step(-1)} aria-label='前の年'>－</button>
          <button type='button' onClick={() => step(1)} aria-label='次の年'>＋</button>
        </span>
        <div className='dr-slide'>
          <Slider size='small' value={year} aria-label='表示する年' min={years[0]} max={years[years.length - 1]} step={null} valueLabelDisplay='auto' marks={years.map((value) => ({ value }))} disabled={!full} onChange={(e, v) => full && src.tab[v] && setYear(v)} />
        </div>
      </div>
      <div className='wm-box' ref={box} onPointerLeave={onPointerLeave}>
        <ComposableMap height={400} projection='geoMercator' projectionConfig={{ center: [0, 20], scale: 130 }}>
          <ZoomableGroup center={view.coordinates} zoom={view.zoom} maxZoom={8} translateExtent={[[0, 0], [800, 400]]} filterZoomEvent={(e) => e && e.type !== 'wheel' && e.type !== 'dblclick'} onMoveEnd={(p) => setView(p)}>
            <Geographies geography={features1}>
              {({ geographies }) =>
                geographies.map((geo) => (
                  <Geography
                    key={geo.rsmKey}
                    geography={geo}
                    stroke='#fff'
                    strokeWidth={0.4}
                    fill={tip && tip.id === geo.id ? '#f47230' : fill(byId.get(geo.id))}
                    onPointerMove={(e) => e.pointerType === 'mouse' && show(e, geo.id)}
                    onClick={(e) => show(e, geo.id)}
                    style={{ default: { outline: 'none' }, hover: { outline: 'none' }, pressed: { outline: 'none' } }}
                  />
                ))
              }
            </Geographies>
          </ZoomableGroup>
        </ComposableMap>
        <div className='wm-zoom st-chips'>
          <button type='button' onClick={() => zoom(1.6)} aria-label='地図を大きくする'>＋</button>
          <button type='button' onClick={() => zoom(1 / 1.6)} aria-label='地図を小さくする'>－</button>
          <button type='button' onClick={() => setView(HOME)}>戻す</button>
        </div>
      </div>
      {tip && (
        <Tip
          at={tip}
          title={`${cls1[tip.id] ? cls1[tip.id].jpn : tip.id}　${year}年`}
          rows={
            cur && ok(cur.v[0])
              ? [
                  { name: def.idj, value: `${Number(cur.v[0]).toLocaleString('ja-JP', { maximumFractionDigits: 2 })}${def.utm || ''}`, color: fill(cur) },
                  { name: '順位', value: `${cur.r}位` },
                  ...(d != null && year !== years[0] ? [{ name: '前年比', value: `${d > 0 ? '+' : ''}${d.toFixed(2)}%` }] : []),
                ]
              : [{ name: def.idj, value: 'データなし' }]
          }
        />
      )}
      <ul className='st-legend wm-legend'>
        {colors.map((c, i) => (
          <li key={c}>
            <i style={{ background: c }} />
            {i === 0 ? `${shortNum(cuts[0])}未満` : i === colors.length - 1 ? `${shortNum(cuts[i - 1])}以上` : `${shortNum(cuts[i - 1])}〜`}
          </li>
        ))}
        <li>
          <i style={{ background: NONE }} />
          データなし
        </li>
      </ul>
      <p className='st-note'>
        色の区切りは、{def.tmx}年の国を値の小さい順に5つに等分したものです{def.utm ? `（単位：${def.utm}）` : ''}。年を切り替えても区切りは変わりません。国に触れると、その年の値・順位・前年比が出ます。
        {full === null && '過去の年のデータを読み込めませんでした。時間をおいて開き直してください。'}
      </p>
    </>
  );
}

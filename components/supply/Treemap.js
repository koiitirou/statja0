'use client';
// 影響する量（いま供給不足の品目が1年間に処方されていた量）を面積にした図。薬を押すとその薬のページへ（指のときは1回目で詳しい数字、2回目でページ）
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

// 影響する割合の段階（薄い→濃い）と、その上の文字の色
const STEPS = [
  [25, '#dbe3fb', '#111827', '25%未満'],
  [50, '#a3b6f3', '#111827', '25〜50%'],
  [75, '#4a68d6', '#ffffff', '50〜75%'],
  [Infinity, '#26409f', '#ffffff', '75%以上'],
];
const step = (s) => STEPS.find(([max]) => s < max);
const LIMIT = 40;

/** 正方形に近い形で敷きつめる（squarified treemap）。items は大きい順で、戻り値は [{ ...item, x, y, w, h }] */
export function squarify(items, W, H) {
  const total = items.reduce((a, x) => a + x.v, 0);
  if (!total || !W || !H) return [];
  const k = (W * H) / total;
  const out = [];
  let [x, y, w, h, i] = [0, 0, W, H, 0];
  while (i < items.length) {
    const side = Math.min(w, h);
    const worst = (sum, max, min) => Math.max((side * side * max) / (sum * sum), (sum * sum) / (side * side * min));
    let n = 1;
    let sum = items[i].v * k;
    const max = sum;
    let best = worst(sum, max, sum);
    while (i + n < items.length) {
      const a = items[i + n].v * k;
      const next = worst(sum + a, max, a);
      if (next > best) break;
      best = next;
      sum += a;
      n += 1;
    }
    const thick = sum / side;
    let at = 0;
    for (let j = i; j < i + n; j++) {
      const len = (items[j].v * k) / thick;
      out.push(w >= h ? { ...items[j], x, y: y + at, w: thick, h: len } : { ...items[j], x: x + at, y, w: len, h: thick });
      at += len;
    }
    if (w >= h) {
      x += thick;
      w -= thick;
    } else {
      y += thick;
      h -= thick;
    }
    i += n;
  }
  return out;
}

const vol = (q) => (q >= 1e8 ? `${(q / 1e8).toFixed(1)}億` : `${Math.round(q / 1e4).toLocaleString('ja-JP')}万`);

/** rows: 一覧の行のうち、影響する量を計算できるもの */
export default function Treemap({ rows }) {
  const box = useRef(null);
  const [W, setW] = useState(0);
  const [byClass, setByClass] = useState(false);
  const [cls, setCls] = useState(null);
  const [on, setOn] = useState(null);
  const [zoom, setZoom] = useState(null);
  const back = useRef(null);
  const peek = useRef(false); // 指での1回目。ページへ行かず、下に詳しい数字を出すだけにする
  const opened = useRef(0);
  useEffect(() => {
    const o = new ResizeObserver(([e]) => setW(Math.floor(e.contentRect.width)));
    o.observe(box.current);
    return () => o.disconnect();
  }, []);

  const drugs = rows.filter((r) => !cls || r.c === cls).map((r) => ({ key: r.n + r.f + r.c, name: r.n, v: (r.q * r.s) / 100, r }));
  const groups = new Map();
  rows.forEach((r) => {
    const g = groups.get(r.c) || { key: r.c, name: r.c, v: 0, n: 0 };
    g.v += (r.q * r.s) / 100;
    g.n += 1;
    groups.set(r.c, g);
  });
  const classes = byClass && !cls;
  const items = (classes ? [...groups.values()] : drugs).sort((a, b) => b.v - a.v);
  const H = W && W < 600 ? 440 : 420;
  const tiles = squarify(items.slice(0, LIMIT), W, H);
  const sel = tiles.find((t) => t.key === on) || tiles[0];
  const mode = (v) => {
    setZoom(null);
    setByClass(v);
    setCls(null);
    setOn(null);
  };
  // 押した分類の四角が広がりながら、中の薬に分かれる
  const open = (c, t) => {
    opened.current = Date.now();
    setCls(c);
    setOn(null);
    setZoom(t && { '--x': `${t.x}px`, '--y': `${t.y}px`, '--sx': t.w / W, '--sy': t.h / H });
  };
  useEffect(() => {
    if (cls) back.current?.focus({ preventScroll: true });
  }, [cls]);
  return (
    <>
      <div className='sp-periods' role='group' aria-label='表示の単位'>
        <button type='button' aria-pressed={!byClass} onClick={() => mode(false)}>薬ごと</button>
        <button type='button' aria-pressed={byClass} onClick={() => mode(true)}>分類ごと</button>
      </div>
      {cls && <p className='sp-hit'><button type='button' ref={back} onClick={() => open(null)}>← すべての分類</button><b>{cls}</b>{vol(groups.get(cls)?.v || 0)}錠・カプセル/年（{groups.get(cls)?.n || 0}種類）</p>}
      <p className='sp-note'>
        {classes ? '分類を押すと、その中の薬に分かれます。' : (
          <>
            <span className='sp-mouse'>薬を押すと、その薬の出荷状況のページへ移ります。</span>
            <span className='sp-touch'>薬を押すと詳しい数字が出ます。もう一度押すと、その薬のページへ移ります。</span>
          </>
        )}
      </p>
      <div className='sp-tree' ref={box} style={{ height: H }}>
        <div key={cls || String(byClass)} className={zoom ? 'sp-zoom' : undefined} style={zoom || undefined}>
        {tiles.map((t) => {
          const [, bg, fg] = classes ? STEPS[2] : step(t.r.s);
          const size = Math.max(11, Math.min(19, Math.sqrt(t.w * t.h) / 8));
          const text = t.w > 46 && t.h > 30;
          const id = t.r?.id;
          const Cell = id ? Link : 'button';
          return (
            <Cell
              {...(id ? { href: `/ndb/prescription/sum_${id}#supply`, prefetch: false } : { type: 'button' })}
              key={t.key}
              className={`sp-cell${!classes && sel.key === t.key ? ' on' : ''}`}
              aria-label={`${t.name} 1年に${vol(t.v)}錠・カプセル${classes ? `。押すと${t.n}種類の薬に分かれます` : ''}`}
              style={{ left: t.x, top: t.y, width: Math.max(1, t.w - 2), height: Math.max(1, t.h - 2), background: bg, color: fg, fontSize: size }}
              onPointerDown={(e) => { peek.current = e.pointerType === 'touch' && on !== t.key; }}
              onMouseEnter={() => setOn(t.key)}
              onFocus={() => setOn(t.key)}
              onClick={(e) => {
                if (classes) return open(t.key, t);
                // 分類を開いた直後の2度押しでも、ページへは行かない
                if (peek.current || Date.now() - opened.current < 500) e.preventDefault();
                peek.current = false;
                setOn(t.key);
              }}
            >
              <>
                {text && <span style={{ WebkitLineClamp: Math.max(1, Math.floor((t.h - (t.h > 52 ? 26 : 8)) / (size * 1.3))) }}>{t.name}</span>}
                {text && t.h > 52 && <b>{vol(t.v)}</b>}
              </>
            </Cell>
          );
        })}
        </div>
      </div>
      {sel && (
        <div className='sp-tree-info'>
          <p>
            <b>{sel.name}</b>
            {sel.r && <small>{sel.r.c}</small>}
          </p>
          <p>
            影響する量 <b>{vol(sel.v)}{sel.r ? sel.r.u : '錠・カプセル'}/年</b>
            {sel.r ? `（この薬の処方数の${sel.r.s.toFixed(0)}%）・${sel.r.b[1]}品目中${sel.r.b[0]}品目が供給不足` : `・${sel.n}種類の薬`}
          </p>
          {sel.r?.id && <Link prefetch={false} href={`/ndb/prescription/sum_${sel.r.id}#supply`}>品目ごとの出荷状況を見る →</Link>}
        </div>
      )}
      {!classes && (
        <ul className='st-legend'>
          <li>影響する割合：</li>
          {STEPS.map(([, c, , label]) => <li key={label}><i style={{ background: c }} />{label}</li>)}
        </ul>
      )}
      <p className='sp-note'>
        面積は「影響する量」です。いま供給不足の品目（出荷調整と供給停止の合計）が、2024年度の1年間に処方されていた量で、実際に足りない量ではありません。錠剤・カプセルで計算できる薬の{items.length > LIMIT ? `うち、多い順に${LIMIT}${classes ? '分類' : '種類'}` : `${items.length}${classes ? '分類' : '種類'}`}を出しています。
      </p>
    </>
  );
}

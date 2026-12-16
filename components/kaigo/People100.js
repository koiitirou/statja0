'use client';
// 「100人で見る」：要介護度の認定を受けた人を100人に縮めて、n年後の姿を色で見せる
import * as React from 'react';
import { LEVELS, LEVEL_NOTE, nf } from './data';
import { Stack } from './charts';
import { Tip, useTip } from './Tip';
import { ORDER, KEYS, to100, series } from './track';

export default function People100({ flow, base = 2017, start = '要介護1' }) {
  const [lv, setLv] = React.useState(start);
  const data = series(flow, lv);
  const last = data.length - 1;
  const { box, tip, setTip, onPointerLeave } = useTip();
  const point = (e) => {
    const k = e.target.dataset && e.target.dataset.k;
    if (k != null) setTip({ k: Number(k), x: e.clientX, y: e.clientY });
  };
  const [n, setN] = React.useState(last);
  const [play, setPlay] = React.useState(false);
  React.useEffect(() => {
    if (!play) return undefined;
    const t = setTimeout(() => (n >= last ? setPlay(false) : setN(n + 1)), n === 0 ? 700 : 950);
    return () => clearTimeout(t);
  }, [play, n, last]);
  const start0 = () => {
    if (play) return setPlay(false);
    setN(0);
    return setPlay(true);
  };
  const go = (v) => {
    setPlay(false);
    setN(v);
  };
  const cnt = to100(data[n]);
  const dots = cnt.flatMap((c, i) => Array(c).fill(i));
  const me = ORDER.indexOf(lv);
  const s = (a, b) => cnt.slice(a, b).reduce((x, v) => x + v, 0);
  return (
    <div className='kg-people'>
      <div className='st-chips' role='group' aria-label='はじめの要介護度'>
        {LEVELS.map((x) => (
          <button key={x} type='button' className={x === lv ? 'on' : ''} aria-pressed={x === lv} onClick={() => setLv(x)}>
            {x}
          </button>
        ))}
      </div>
      <p className='kg-note'>
        {lv}：{LEVEL_NOTE[lv]}。{base}年度に申請して{lv}だった{nf(flow.after['1'][lv][0])}人の、その後を100人に縮めました。
      </p>
      <div className='kg-slider'>
        <button type='button' onClick={start0}>
          {play ? '止める' : '▶ 動かす'}
        </button>
        <input type='range' min='0' max={last} value={n} aria-label='何年後か' aria-valuetext={`${n}年後`} onChange={(e) => go(Number(e.target.value))} />
        <b>{n === 0 ? `はじめ（${base}年度）` : `${n}年後（${base + n}年度）`}</b>
      </div>
      <div className='st-two'>
        <div>
          <div className='kg-dots' ref={box} onPointerDown={point} onPointerMove={point} onPointerLeave={onPointerLeave} role='img' aria-label={`100人にたとえると、${KEYS.map((k, i) => `${k.name}${cnt[i]}人`).join('、')}`}>
            {dots.map((i, k) => (
              <i key={k} data-k={i} style={{ background: KEYS[i].color, opacity: tip && tip.k !== i ? 0.3 : 1 }} />
            ))}
          </div>
          {tip && (
            <Tip
              at={tip}
              title={n === 0 ? `はじめ（${base}年度）` : `${n}年後（${base + n}年度）`}
              rows={[{ name: KEYS[tip.k].name, color: KEYS[tip.k].color, value: `100人中 ${cnt[tip.k]}人` }]}
              foot={n > 0 && `${n - 1 === 0 ? 'はじめ' : `${n - 1}年後`}は ${to100(data[n - 1])[tip.k]}人`}
            />
          )}
          <div className='kg-sum'>
            <span>
              軽くなった<b>{s(0, me)}</b>人
            </span>
            <span>
              同じ<b>{cnt[me]}</b>人
            </span>
            {lv !== '要介護5' && (
              <span>
                重くなった<b>{s(me + 1, ORDER.length - 1)}</b>人
              </span>
            )}
            <span>
              認定が終わった<b>{cnt[ORDER.length - 1]}</b>人
            </span>
          </div>
          <p className='kg-note'>「認定が終わった」は、亡くなった人と、更新をしなかった人などの合計です。元の表では分けられていません。</p>
          <p className='kg-note'>
            国が1人ずつ記録をつないで、はじめの年と、それぞれの年の要介護度を数えた表から作りました。公表されているのは人数だけなので、丸の1つ1つは決まった1人ではなく、途中でどの要介護度を通ったかも分かりません。申請がなかった年は、前と同じ要介護度として数えられています。
          </p>
        </div>
        <Stack
          share
          cols={data.map((v, i) => ({ label: i === 0 ? 'はじめ' : `${i}年後`, full: i === 0 ? 'はじめ' : `${i}年後（${base + i}年度）`, values: v }))}
          keys={KEYS}
          label={`${lv}だった人のその後の割合`}
          picked={n}
          onPick={go}
        />
      </div>
    </div>
  );
}

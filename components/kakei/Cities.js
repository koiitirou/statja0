'use client';
// 1つの項目の市ランキング（年・3年平均の切り替え）と、選んだ市の推移
import * as React from 'react';
import { Lines, Spark } from '@/components/kaigo/charts';
import { nf, val, sign } from './data';

const C = ['#257de0', '#eb6834', '#159c7c', '#eda100', '#6a4ce2'];
const MAX = C.length;

/** cities: [{c,n,p}]、M: [市][年]、nat: [年]、avg3: [市]、n3: 全国の3年平均 */
export default function Cities({ years, cities, M, nat, avg3, n3, unit, name }) {
  const L = years.length - 1;
  const [t, setT] = React.useState('1');
  const [yi, setYi] = React.useState(L);
  const v = (k) => (t === '3' ? avg3[k] : M[k][yi]);
  const base = t === '3' ? n3 : nat[yi];
  const list = cities.map((c, k) => ({ c, k, v: v(k) })).filter((x) => x.v != null).sort((a, b) => b.v - a.v);
  list.forEach((x, i) => {
    x.r = i && list[i - 1].v === x.v ? list[i - 1].r : i + 1;
  });
  const [pick, setPick] = React.useState(() => cities.map((c, k) => [k, M[k][L]]).filter((x) => x[1] != null).sort((a, b) => b[1] - a[1]).slice(0, 3).map((x) => x[0]));
  const toggle = (k) => setPick((p) => (p.includes(k) ? p.filter((x) => x !== k) : p.length >= MAX ? [...p.slice(1), k] : [...p, k]));
  // 外した市の色がほかの市に移らないよう、色は市ごとに覚えておく
  const tone = React.useRef({});
  pick.forEach((k) => {
    if (!tone.current[k] || pick.some((q) => q !== k && tone.current[q] === tone.current[k])) tone.current[k] = C.find((c) => !pick.some((q) => q !== k && tone.current[q] === c));
  });
  const max = Math.max(...list.map((x) => x.v), 1e-9);
  const d = unit === '円' ? 0 : 2;
  return (
    <>
      <section className='st-card'>
        <h2 className='st-h2'>市ごとの推移</h2>
        <p className='kg-note'>下の表の市の名前の左を押すと、{MAX}市まで線を入れかえられます。</p>
        <Lines
          years={years}
          unit={unit}
          digits={d}
          suffix='年'
          height={300}
          label={`${name}の市ごとの推移`}
          series={[...pick.map((k) => ({ name: cities[k].n, color: tone.current[k], values: M[k] })), { name: '全国', color: '#7b8494', values: nat }]}
        />
      </section>
      <section className='st-card' id='ranking'>
        <h2 className='st-h2'>52市のランキング（{t === '3' ? `${years[L - 2]}〜${years[L]}年の平均` : `${years[yi]}年`}）</h2>
        <div className='st-chips' role='group' aria-label='期間'>
          <button type='button' className={t === '1' ? 'on' : ''} aria-pressed={t === '1'} onClick={() => setT('1')}>
            1年ごと
          </button>
          <button type='button' className={t === '3' ? 'on' : ''} aria-pressed={t === '3'} onClick={() => setT('3')}>
            最近3年の平均
          </button>
        </div>
        {t === '1' && (
          <div className='kg-slider'>
            <input type='range' min='0' max={L} value={yi} aria-label='年' aria-valuetext={`${years[yi]}年`} onChange={(e) => setYi(Number(e.target.value))} />
            <b>{years[yi]}年</b>
          </div>
        )}
        {list.length === 0 ? (
          <p className='kg-note'>この年は調査されていません。</p>
        ) : (
          <div className='st-scroll kk-tall'>
            <table className='st-mini kg-tbl kk-rank'>
              <thead>
                <tr>
                  <th>線</th>
                  <th>順位</th>
                  <th className='l'>市</th>
                  <th className='l'>{unit === '円' ? '金額' : '数'}</th>
                  <th>全国との差</th>
                  <th>推移</th>
                </tr>
              </thead>
              <tbody>
                {base != null && (
                  <tr className='me'>
                    <td />
                    <td>－</td>
                    <td className='l'>全国</td>
                    <td className='l'>
                      <span className='kg-bar' style={{ width: `calc(var(--kk-bar) * ${base / max})`, background: '#7b8494' }} /> {val(base, unit)}
                    </td>
                    <td>－</td>
                    <td>
                      <Spark values={nat} years={years} name='全国' unit={unit} suffix='年' color='#7b8494' />
                    </td>
                  </tr>
                )}
                {list.map((x) => (
                  <tr key={x.c.c}>
                    <td>
                      <button type='button' className='kk-pick' aria-pressed={pick.includes(x.k)} aria-label={`${x.c.n}の線を${pick.includes(x.k) ? '消す' : '出す'}`} style={pick.includes(x.k) ? { background: tone.current[x.k], borderColor: tone.current[x.k] } : undefined} onClick={() => toggle(x.k)} />
                    </td>
                    <td>{x.r}</td>
                    <td className='l'>
                      <a href={`/kakei/city/${x.c.c}`}>{x.c.n}</a>
                    </td>
                    <td className='l'>
                      <span className='kg-bar' style={{ width: `calc(var(--kk-bar) * ${x.v / max})` }} /> {val(x.v, unit)}
                    </td>
                    <td>{base ? sign((x.v / base - 1) * 100) : '－'}</td>
                    <td>
                      <Spark values={M[x.k]} years={years} name={x.c.n} unit={unit} suffix='年' />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className='kg-note'>順位は、その年に数字のある{nf(list.length)}市の中で、多い順です。</p>
      </section>
    </>
  );
}

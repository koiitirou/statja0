'use client';
// 地域のトップページの読みものと図。文の中の言葉と、図の見出し・県名・国名が、そのランキングやページへのリンクになっている。
// 中身は data-pipeline/top/build.py が作る（components/top/*.json）。
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';

const Go = ({ h, children, className }) => <Link href={h} prefetch={false} className={className}>{children}</Link>;

/** 文。リンクにする言葉は { t, h } */
const Text = ({ p }) => <p className='tp-text'>{p.map((s, i) => (s.h ? <Go key={i} h={s.h}>{s.t}</Go> : <span key={i}>{s.t}</span>))}</p>;

const Jump = ({ items }) => (
  <nav className='st-chips tp-jump' aria-label='このページの中'>
    {items.map(([id, t]) => <a key={id} href={`#${id}`}>{t}</a>)}
  </nav>
);

const Theme = ({ t, children }) => (
  <section className='st-card tp-theme' id={t.id}>
    <p className='tp-tab'>{t.tab}</p>
    <h2 className='st-h2'>{t.q}</h2>
    <Text p={t.p} />
    {children}
    {t.note && <p className='st-note'>{t.note}</p>}
  </section>
);

// ------------------------------------------------------------ 都道府県
// 四角で並べた日本地図の置き場所 [列, 行, 幅]
const TILE = {
  s01: [11, 1, 2], s02: [11, 2, 2], s05: [11, 3], s03: [12, 3], s06: [11, 4], s04: [12, 4],
  s17: [7, 5], s16: [8, 5], s15: [9, 5, 2], s07: [11, 5, 2],
  s35: [2, 6], s32: [3, 6], s31: [4, 6], s28: [5, 6], s26: [6, 6], s18: [7, 6], s21: [8, 6], s20: [9, 6], s10: [10, 6], s09: [11, 6], s08: [12, 6],
  s34: [3, 7], s33: [4, 7], s27: [5, 7], s29: [6, 7], s25: [7, 7], s23: [8, 7], s19: [9, 7], s11: [10, 7], s13: [11, 7], s12: [12, 7],
  s41: [1, 8], s40: [2, 8], s44: [3, 8], s30: [5, 8, 2], s24: [7, 8], s22: [8, 8, 2], s14: [10, 8, 2],
  s42: [1, 9], s43: [2, 9], s45: [3, 9], s38: [5, 9], s37: [6, 9],
  s46: [2, 10, 2], s39: [5, 10], s36: [6, 10], s47: [1, 11],
};

/** 47都道府県を点で並べた帯。点を押すと、その県を選ぶ */
function Strip({ row, prefs, sel, pick }) {
  const [hov, setHov] = useState(null);
  const has = row.v.map((v, i) => [v, i]).filter(([v]) => v !== null);
  const [min, max] = [Math.min(...has.map(([v]) => v)), Math.max(...has.map(([v]) => v))];
  const x = (v) => 2 + ((v - min) / (max - min || 1)) * 96;
  const lo = row.v.indexOf(min);
  const hi = row.v.indexOf(max);
  const at = (e) => {
    const b = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - b.left) / b.width) * 100;
    return has.reduce((a, c) => (Math.abs(x(c[0]) - px) < Math.abs(x(a[0]) - px) ? c : a))[1];
  };
  const now = hov ?? sel;
  const v = row.v[now];
  return (
    <div className='tp-row'>
      <p className='tp-row-h'><Go h={row.h}>{row.n}</Go><small>{row.y}年</small></p>
      <div className='tp-strip' onClick={(e) => pick(at(e))} onPointerMove={(e) => e.pointerType === 'mouse' && setHov(at(e))} onPointerLeave={() => setHov(null)}>
        <svg viewBox='0 0 100 20' preserveAspectRatio='none' aria-hidden='true'>
          <path d='M0 10H100' className='axis' />
          <path d={has.map(([a]) => `M${x(a).toFixed(1)} 10h.01`).join('')} className='dots' />
        </svg>
        {v !== null && <i style={{ left: `${x(v)}%` }} />}
      </div>
      <div className='tp-ends'>
        <span><Go h={`/prefecture/info/${prefs[lo].k}/category`}>{prefs[lo].s}</Go> {row.t[lo]}</span>
        <span><Go h={`/prefecture/info/${prefs[hi].k}/category`}>{prefs[hi].s}</Go> {row.t[hi]}</span>
      </div>
      <p className='tp-me'><b>{prefs[now].n}</b> {v === null ? 'データなし' : `${row.t[now]}（${1 + has.filter(([a]) => a > v).length}位）`}</p>
    </div>
  );
}

function Since({ s }) {
  const ys = s.s.map((a) => a[0]);
  const top = Math.max(...s.s.map((a) => a[1]));
  const [y0, y1] = [ys[0], ys[ys.length - 1]];
  const d = s.s.map(([y, v], i) => `${i ? 'L' : 'M'}${(((y - y0) / (y1 - y0)) * 100).toFixed(1)} ${(34 - (v / top) * 32).toFixed(1)}`).join('');
  return (
    <Go h={s.h} className='tp-since'>
      <b>{s.n}</b>
      <svg viewBox='0 0 100 36' preserveAspectRatio='none' aria-hidden='true'>
        <path d={`${d}L100 35L0 35Z`} className='area' />
        <path d={d} className='line' />
      </svg>
      <span><small>{y0}年</small>{s.a}</span>
      <span><small>{y1}年</small>{s.b}</span>
    </Go>
  );
}

export function PrefStories({ data }) {
  const { prefs, themes, since } = data;
  const [sel, setSel] = useState(prefs.findIndex((p) => p.k === 's13'));
  const first = themes.map((t) => [t.id, t.tab]);
  return (
    <>
      <Jump items={[['no1', '県の日本一'], ...first, ['since', '昔と今'], ['prefs', '都道府県一覧'], ['cats', 'カテゴリー']]} />
      <section className='st-card' id='no1'>
        <h2 className='st-h2'>県を押すと、全国上位の項目がわかる</h2>
        <div className='tp-no1'>
          <div className='tp-map' role='group' aria-label='都道府県を選ぶ'>
            {prefs.map((p, i) => {
              const [c, r, w = 1] = TILE[p.k];
              return <button key={p.k} type='button' aria-pressed={i === sel} aria-label={p.n} style={{ gridColumn: `${c} / span ${w}`, gridRow: r }} onClick={() => setSel(i)}>{p.s}</button>;
            })}
          </div>
          <div>
            {prefs.map((p, i) => (
              <div key={p.k} hidden={i !== sel}>
                <h3 className='tp-pref'><Go h={`/prefecture/info/${p.k}/category`}>{p.n}</Go></h3>
                <ul className='tp-best'>
                  {p.best.map((b) => (
                    <li key={b.h}><span className={b.r === 1 ? 'on' : undefined}>{b.r}位</span><Go h={b.h}>{b.n}</Go><small>{b.t}</small></li>
                  ))}
                </ul>
                <p className='st-note'><Go h={`/prefecture/info/${p.k}/category`}>{p.n}の順位をすべて見る →</Go></p>
              </div>
            ))}
          </div>
        </div>
        <p className='st-note'>順位は、値の大きいほうから数えています。選んだ県は、下の図でも赤い点で出ます。</p>
      </section>
      {themes.map((t) => (
        <Theme key={t.id} t={t}>
          <div className='tp-rows'>{t.rows.map((r) => <Strip key={r.h} row={r} prefs={prefs} sel={sel} pick={setSel} />)}</div>
        </Theme>
      ))}
      <section className='st-card' id='since'>
        <h2 className='st-h2'>全国の数字は、こう変わった</h2>
        <div className='tp-sinces'>{since.map((s) => <Since key={s.h} s={s} />)}</div>
      </section>
    </>
  );
}

// ------------------------------------------------------------ 市区町村
// 都道府県ごとの市区町村（[コード, 名前, [[項目の番号, 順位, 値]]]）。最初の都道府県はページに入っていて、ほかは押したときに読む
const cityCache = new Map();
const loadCities = (k) => {
  if (!cityCache.has(k)) {
    cityCache.set(k, fetch(`/top/city/${k}.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
      .then((L) => (Array.isArray(L) ? L : Promise.reject(new Error('shape')))));
    cityCache.get(k).catch(() => cityCache.delete(k));
  }
  return cityCache.get(k);
};

function CityBest({ data }) {
  const { prefs, pool, first } = data;
  const [pref, setPref] = useState(prefs.findIndex((p) => p.k === first));
  const [got, setGot] = useState({ [first]: data.cs }); // 読み終えた都道府県。失敗は null
  const [sel, setSel] = useState({}); // 都道府県ごとに選んでいる市区町村
  const p = prefs[pref];
  const cs = got[p.k];
  useEffect(() => {
    if (got[p.k] !== undefined) return;
    let live = true;
    loadCities(p.k).then((L) => live && setGot((g) => ({ ...g, [p.k]: L })), () => live && setGot((g) => ({ ...g, [p.k]: null })));
    return () => { live = false; };
  }, [p.k, got]);
  const me = cs && (cs[sel[p.k] ?? p.d] || cs[0]);
  return (
    <section className='st-card' id='no1'>
      <h2 className='st-h2'>市区町村を押すと、全国上位の項目がわかる</h2>
      <div className='tp-no1'>
        <div className='tp-map' role='group' aria-label='都道府県を選ぶ'>
          {prefs.map((q, i) => {
            const [c, r, w = 1] = TILE[q.k];
            return <button key={q.k} type='button' aria-pressed={i === pref} aria-label={q.n} style={{ gridColumn: `${c} / span ${w}`, gridRow: r }} onClick={() => setPref(i)}>{q.s}</button>;
          })}
        </div>
        <div>
          <p className='tp-cs-h'>{p.n}の市区町村{cs ? `（${cs.length}）` : ''}</p>
          {cs ? (
            <div className='tp-cs tp-cs-city' role='group' aria-label={`${p.n}の市区町村を選ぶ`}>
              {cs.map((c, i) => <button key={c[0]} type='button' aria-pressed={c === me} onClick={() => setSel((s) => ({ ...s, [p.k]: i }))}>{c[1]}</button>)}
            </div>
          ) : (
            <p className='sp-wait tp-cs-city'>{cs === null ? 'データを読み込めませんでした。時間をおいて開き直してください。' : '読み込み中…'}</p>
          )}
          {me && (
            <>
              <h3 className='tp-pref'><Go h={`/city/cinfo/${me[0]}`}>{p.n} {me[1]}</Go></h3>
              <ul className='tp-best'>
                {me[2].filter(([n]) => pool[n]).map(([n, r, t]) => (
                  <li key={n}><span className={r === 1 ? 'on' : undefined}>{r}位</span><Go h={pool[n].h}>{pool[n].n}</Go><small>{t}</small></li>
                ))}
              </ul>
              <p className='st-note'><Go h={`/city/cinfo/${me[0]}`}>{me[1]}の順位をすべて見る →</Go></p>
            </>
          )}
        </div>
      </div>
      <p className='st-note'>順位は、すべての市区町村（政令指定都市は市と区の両方）の中で、値の大きいほうから数えています。</p>
    </section>
  );
}

export function CityStories({ data }) {
  return (
    <>
      <Jump items={[['no1', '市区町村の全国上位'], ...data.themes.map((t) => [t.id, t.tab]), ['cats', 'カテゴリー']]} />
      <CityBest data={data} />
      {data.themes.map((t) => (
        <Theme key={t.id} t={t}>
          <div className='tp-rows'>
            {t.bars.map((b) => (
              <div key={b.h} className='tp-row'>
                <p className='tp-row-h'><Go h={b.h}>{b.n}</Go><small>{b.y}年</small></p>
                <ol className='tp-bars'>
                  {b.rows.map((r) => (
                    <li key={r.h}><Go h={r.h}>{r.n}</Go><span>{r.t}</span><i style={{ width: `${(r.v / b.rows[0].v) * 100}%` }} /></li>
                  ))}
                </ol>
                <p className='tp-me'>まん中の市区町村は <b>{b.mid.t}</b></p>
              </div>
            ))}
          </div>
        </Theme>
      ))}
      <p className='st-note'>テーマごとの読みものは、人口1万人以上の市区町村（政令指定都市は市と区の両方）どうしで比べています。すべての市区町村の順位は、リンク先のランキングで見られます。</p>
    </>
  );
}

// ------------------------------------------------------------ 世界
const KANA = ['ア', 'カ', 'サ', 'タ', 'ナ', 'ハ', 'マ', 'ヤ', 'ラ'];

// 世界地図（国の形）。欄を出すときにブラウザで読む。読めなかったら地図は出さない（名前からは選べる）
let worldMap;
function WorldMap({ cs, sel, pick }) {
  const [m, setM] = useState(null);
  useEffect(() => {
    let live = true;
    worldMap ||= fetch('/top/world_map.json').then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))));
    worldMap.then((d) => live && d && Array.isArray(d.c) && setM(d), () => { worldMap = undefined; });
    return () => { live = false; };
  }, []);
  const idx = useMemo(() => Object.fromEntries(cs.map((c, i) => [c.k, i])), [cs]);
  if (!m) return <div className='tp-wmap wait' aria-hidden='true' />;
  const me = cs[sel].k;
  // 選んだ国は最後に描く（となりの国の線に隠れないように）
  const shapes = [...m.c.filter(([k]) => k !== me), ...m.c.filter(([k]) => k === me)];
  return (
    <svg className='tp-wmap' viewBox={`0 0 ${m.w} ${m.h}`} role='group' aria-label='世界地図から国を選ぶ'>
      {shapes.map(([k, d], i) =>
        k && idx[k] != null ? (
          <path key={k} d={d} className={k === me ? 'on' : undefined} role='button' tabIndex={0} aria-pressed={k === me} aria-label={cs[idx[k]].n}
            onClick={() => pick(idx[k])} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(idx[k]); } }}>
            <title>{cs[idx[k]].n}</title>
          </path>
        ) : (
          <path key={'x' + i} d={d} className='off' />
        ),
      )}
    </svg>
  );
}

// 選んだ国の説明文。日本（はじめの表示）はデータに入っている文、ほかの国は図と同じ数字から組み立てる
const worldTheme = (t, c, sel) => {
  if (c.k === 'JP') return t;
  const have = t.rows.filter((r) => r.r[sel]);
  const none = t.rows.filter((r) => !r.r[sel]);
  const p = [];
  if (!have.length) p.push({ t: `${c.n}は、このテーマのデータがありません。` });
  else {
    const [a, ...rest] = have;
    p.push({ t: `${c.n}の` }, { t: a.n, h: a.h }, { t: `は${a.t[sel]}で、${a.all}の国・地域のうち${a.r[sel]}位。` });
    if (a.r[sel] !== 1) p.push({ t: '1位は' }, { t: a.top[0], h: a.top[1] }, { t: `（${a.top[2]}）です。` });
    rest.forEach((r, i) => p.push({ t: r.n, h: r.h }, { t: `は${r.r[sel]}位（${r.t[sel]}）${i < rest.length - 1 ? '、' : 'です。'}` }));
    if (none.length) p.push({ t: `${none.map((r) => r.n).join('・')}はデータがありません。` });
  }
  return { ...t, q: t.id === 'earth' ? `${c.n}は広い？ 森は多い？` : `${c.n}の${t.tab}は世界で何位？`, p };
};

export function WorldStories({ data }) {
  const { cs, pool, show, themes } = data;
  const [sel, setSel] = useState(Math.max(0, cs.findIndex((c) => c.k === 'JP')));
  const [tab, setTab] = useState(''); // '' は主な国、ほかは五十音の行
  const list = tab ? cs.map((c, i) => [c, i]).filter(([c]) => c.a === tab) : show.map((i) => [cs[i], i]);
  const me = cs[sel];
  return (
    <>
      <Jump items={[['no1', '国の世界上位'], ...themes.map((t) => [t.id, t.tab])]} />
      <section className='st-card' id='no1'>
        <h2 className='st-h2'>国を押すと、世界上位の項目がわかる</h2>
        <div className='tp-no1'>
          <div>
            <WorldMap cs={cs} sel={sel} pick={setSel} />
            <div className='st-chips tp-kana' role='group' aria-label='国の名前の行'>
              <button type='button' className={tab === '' ? 'on' : undefined} aria-pressed={tab === ''} onClick={() => setTab('')}>主な国</button>
              {KANA.filter((a) => cs.some((c) => c.a === a)).map((a) => (
                <button key={a} type='button' className={tab === a ? 'on' : undefined} aria-pressed={tab === a} onClick={() => setTab(a)}>{a}行</button>
              ))}
            </div>
            <div className='tp-cs' role='group' aria-label='国を選ぶ'>
              {list.map(([c, i]) => <button key={c.k} type='button' aria-pressed={i === sel} onClick={() => setSel(i)}>{c.n}</button>)}
            </div>
          </div>
          <div>
            <h3 className='tp-pref'><Go h={`/country/${me.k}`}>{me.n}</Go></h3>
            <ul className='tp-best'>
              {me.b.map(([n, r, t]) => (
                <li key={n}><span className={r === 1 ? 'on' : undefined}>{r}位</span><Go h={pool[n].h}>{pool[n].n}</Go><small>{t}</small></li>
              ))}
            </ul>
            <p className='st-note'><Go h={`/country/${me.k}`}>{me.n}の順位をすべて見る →</Go></p>
          </div>
        </div>
        <p className='st-note'>順位は、値の大きいほうから数えています。選んだ国は、下の説明と図にも出ます。地図で押しにくい小さな国や地域は、名前から選べます。</p>
      </section>
      {themes.map((t) => (
        <Theme key={t.id} t={worldTheme(t, me, sel)}>
          <div className='tp-rows'>
            {t.rows.map((r) => (
              <div key={r.h} className='tp-row'>
                <p className='tp-row-h'><Go h={r.h}>{r.n}</Go><small>{r.y}年</small></p>
                <div className='tp-strip rank'>
                  <svg viewBox='0 0 100 20' preserveAspectRatio='none' aria-hidden='true'>
                    <path d='M0 10H100' className='axis' />
                    <path d={show.map((i) => r.r[i]).filter((a) => a).map((a) => `M${(98 - ((a - 1) / (r.all - 1)) * 96).toFixed(1)} 10h.01`).join('')} className='dots' />
                  </svg>
                  {r.r[sel] && <i style={{ left: `${98 - ((r.r[sel] - 1) / (r.all - 1)) * 96}%` }} />}
                </div>
                <div className='tp-ends'><span>{r.all}位</span><span>1位 <Go h={r.top[1]}>{r.top[0]}</Go> {r.top[2]}</span></div>
                <p className='tp-me'><Go h={`/country/${me.k}`}>{me.n}</Go> {r.r[sel] ? <><b>{r.r[sel]}位</b>（{r.t[sel]}）</> : 'データなし'}</p>
              </div>
            ))}
          </div>
        </Theme>
      ))}
      <p className='st-note'>順位は、値の大きいほうから数えています。薄い点は、{show.map((i) => cs[i].n).join('・')}の8か国です。</p>
    </>
  );
}

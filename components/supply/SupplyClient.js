'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import CsvButtons from '@/components/CsvButtons';
import { KpiRow, LeadBox } from '@/components/ui';
import Trend, { Spark } from './Trend';
import Treemap from './Treemap';
import { STATUS, jaDate, jaMonth, useSupply } from './data';
import { ago, jaShort, span } from './status';
import { VIEWS } from './views';

const FORM = { nai: '内服', gai: '外用', tyu: '注射' };
const nf = (n) => n.toLocaleString('ja-JP');
const vol = (q, u) => (q >= 1e8 ? `${(q / 1e8).toFixed(1)}億` : q >= 1e4 ? `${nf(Math.round(q / 1e4))}万` : nf(q)) + (q ? u : '');
const Name = ({ r, pick }) => (
  <>
    {r.id ? <Link prefetch={false} href={`/ndb/prescription/sum_${r.id}#supply`}>{r.n}</Link> : r.n}
    {r.c && (
      <small>
        {pick ? <button type='button' className='sp-cls' title='この分類で絞り込む' onClick={() => pick(r.c)}>{r.c}</button> : r.c}（{FORM[r.f]}）
      </small>
    )}
  </>
);
const SRC = ['出典：厚生労働省「医療用医薬品供給状況」「NDBオープンデータ」を加工して作成（統計リアル https://statja.com）'];
const To = ({ view, children }) => <p className='sp-link'><Link prefetch={false} href={`/supply/${view}`}>{children} →</Link></p>;
const Wait = ({ data }) => <div className='sp-wait'>{data === null ? 'データを読み込めませんでした。' : '読み込み中…'}</div>;

/** 更新した時刻。例：2026年12月17日 20:02 */
export const UpdatedAt = ({ d }) => (
  <p className='sp-at'>
    {d.at && <>更新：<b><time dateTime={`${d.at}+09:00`}>{jaDate(d.at.slice(0, 10))} {d.at.slice(11)}</time></b>　</>}
    厚生労働省の{jaDate(d.date)}の記録まで
  </p>
);

/** 今日の日付（日本時間）。ページは作り置きなので、開いたブラウザで決める */
function useToday() {
  const [t, setT] = useState(null);
  useEffect(() => setT(new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10)), []);
  return t;
}
const dayName = (s, today) => {
  const n = today ? Math.round((Date.parse(today) - Date.parse(s)) / 864e5) : -1;
  return n === 0 ? '今日' : n === 1 ? '昨日' : null;
};

const KIND = {
  stop: ['供給停止', STATUS[2].color],
  limit: ['出荷調整', '#a86400'],
  ease: ['停止→出荷調整', '#a86400'],
  back: ['出荷改善', '#2f7d52'],
};
const Tag = ({ k }) => <span className='sp-tag' style={{ background: KIND[k][1] }}>{KIND[k][0]}</span>;
const DayHead = ({ x, today }) => (
  <h3 className='sp-dayhead'>
    {dayName(x.d, today) && <span>{dayName(x.d, today)}</span>}
    {jaDate(x.d)}
    <small>{x.items.length ? `${x.items.length}品目が変化（${jaShort(x.from)}の記録と比較）` : '変化なし'}</small>
  </h3>
);
/** 同じ薬で同じ変わり方の品目を1つにまとめる */
function byDrug(items) {
  const m = new Map();
  items.forEach((o) => {
    const k = `${o.k}|${o.id || o.i}`;
    if (!m.has(k)) m.set(k, { ...o, count: 0 });
    m.get(k).count += 1;
  });
  return [...m.values()];
}

/** ページの先頭：記録の新しい順に、状況が変わった薬 */
function Latest({ log }) {
  const today = useToday();
  return (
    <section className='st-card' id='change'>
      <h2 className='st-h2'>最近変わった薬</h2>
      {log.map((x) => {
        const g = byDrug(x.items);
        return (
          <div key={x.d}>
            <DayHead x={x} today={today} />
            <ul className='sp-change'>
              {g.slice(0, 6).map((o) => (
                <li key={o.k + (o.id || o.i)}>
                  <Tag k={o.k} />
                  {o.id ? <Link prefetch={false} href={`/ndb/prescription/sum_${o.id}#supply`}>{o.i}</Link> : o.i}（{o.count}品目）
                </li>
              ))}
            </ul>
            {g.length > 6 && <p className='sp-note'><Link prefetch={false} href={`/supply/changes#d${x.d}`}>ほか{g.length - 6}件を見る</Link></p>}
          </div>
        );
      })}
      <To view='changes'>品名・会社・理由と、これより前の変化を見る</To>
    </section>
  );
}

const signed = (n) => (n > 0 ? `+${nf(n)}` : n < 0 ? `−${nf(-n)}` : '±0');
const KINDS = [
  ['出荷調整（限定出荷）', (v) => v[0]],
  ['供給停止（出荷停止）', (v) => v[1]],
  ['供給不足の合計', (v) => v[0] + v[1]],
  ['別枠：薬価削除', (v) => v[2]],
];
/** 比べる記録（新しい順、最後は最初の記録） */
const marksOf = (d) => [...(d.marks || []).filter((x) => x.from !== d.first), { from: d.first, v: d.was }];

/** いまの品目数と、1週間前・1か月前…・最初の記録との比較 */
function Compare({ d }) {
  const marks = marksOf(d);
  const rows = KINDS;
  return (
    <>
      <section className='st-card' id='compare'>
        <h2 className='st-h2'>出荷調整・供給停止の品目数の比較</h2>
        <div className='sp-scroll'>
          <table className='sp-table'>
            <thead>
              <tr>
                <th>比べる時期</th>
                {rows.map(([label]) => <th className='n' key={label}>{label}</th>)}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>いま</strong><small>{jaDate(d.date)}</small></td>
                {rows.map(([label, f]) => <td className='n' key={label}><strong>{nf(f(d.now))}</strong></td>)}
              </tr>
              {marks.map((x) => (
                <tr key={x.from}>
                  <td>{ago(x.from, d.date)}<small>{jaDate(x.from)}</small></td>
                  {rows.map(([label, f]) => {
                    const p = (f(d.now) / f(x.v) - 1) * 100;
                    return <td className='n' key={label}>{nf(f(x.v))}<small>いまは{Math.round(p) === 0 ? '±0' : `${p > 0 ? '+' : '−'}${Math.abs(p).toFixed(0)}`}%</small></td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className='sp-note'>記録の無い日があるため、残っている記録のうち近い日と比べています。薬価削除は販売終了に向かう品目で、合計（供給不足）に数えません。</p>
        <To view='trend'>品目数の推移と、すべての記録を見る</To>
      </section>
    </>
  );
}

/** 期間の切り替え（1週間・1か月・…・最大）。list: [{ from }]、first はいちばん古い記録の日 */
const Periods = ({ list, d, from, onPick }) => (
  <div className='sp-periods' role='group' aria-label='期間'>
    {list.map((x) => (
      <button type='button' key={x.from} aria-pressed={from === x.from} onClick={() => onPick(x.from)}>{x.from === d.first ? '最大' : span(x.from, d.date)}</button>
    ))}
  </div>
);

/** 合計の品目数と増減、選んだ期間のグラフ */
function Chart({ d, from, onPick, height }) {
  const t = useSupply('trend');
  const marks = marksOf(d);
  const m = marks.find((x) => x.from === from) || marks[marks.length - 1];
  const b = d.now[0] + d.now[1];
  const a = m.v[0] + m.v[1];
  const p = (b / a - 1) * 100;
  const all = m.from === d.first;
  return (
    <>
      <p className='sp-big'>
        供給不足<b>{nf(b)}</b>品目
        <span style={{ color: b > a ? '#b42318' : b < a ? '#2f7d52' : '#5b6474' }}>{signed(b - a)}（{p > 0 ? '+' : p < 0 ? '−' : ''}{Math.abs(p).toFixed(1)}%）{b > a ? '▲' : b < a ? '▼' : ''}</span>
        <small>{ago(m.from, d.date)}（{jaDate(m.from)}）から</small>
      </p>
      <Periods list={marks} d={d} from={m.from} onPick={onPick} />
      {t ? <Trend rows={t.all.filter((x) => x[0] >= m.from)} zero={all} height={height} /> : <Wait data={t} />}
      <KpiRow items={KINDS.map(([label, f]) => ({ label, value: nf(f(d.now)), unit: '品目', note: `${ago(m.from, d.date)}より${signed(f(d.now) - f(m.v))}` }))} />
      {!all && <p className='sp-note'>変化が見えるように、グラフの縦軸は0から始めていません。</p>}
    </>
  );
}

function TrendCard({ d, from, onPick }) {
  const { panel, first } = d;
  return (
    <section className='st-card' id='trend'>
      <h2 className='st-h2'>出荷調整・供給停止の品目数の推移</h2>
      <Chart d={d} from={from} onPick={onPick} />
      <p className='sp-note'>
        点は記録のある日です。2026年9月より前は記録が少なく、間は線でつないでいます。薬価削除（販売終了に向かう品目）は含みません。
        すべての記録にそろっている{nf(panel[0])}品目だけで比べても、{jaMonth(first)}の{nf(panel[1])}品目から{nf(panel[2])}品目に変わっています。
      </p>
      <To view='trend'>すべての記録の数字を見る</To>
    </section>
  );
}

const VolNote = () => (
  <p className='sp-note'>
    処方量は、供給不足の品目が2024年度の1年間に処方された量（錠・カプセル・g・mLなど）の合計です。1年続いた場合の目安（年換算）で、実際に足りない量ではありません。品目ごとの処方数が十分に分からない薬は「—」です。
  </p>
);
/** 供給不足の品目の処方量。v: [前, いま] */
const Vol = ({ r, i }) => (r.v && r.v[i] != null ? vol(r.v[i], r.u) : '—');

/** 並べ替えの値。無い値（null）は、どちら向きでも最後に並べる */
const SORT = {
  name: (x) => x.n,
  hit: (x) => (x.q * x.s) / 100,
  q: (x) => x.q,
  s: (x) => x.s,
  short: (x) => x.b[0],
  rate: (x) => x.b[0] / x.b[1],
  was: (x) => (x.a[1] ? x.a[0] / x.a[1] : null),
  diff: (x) => x.b[0] / x.b[1] - x.a[0] / x.a[1],
};
function sortRows(rows, { key, up }) {
  if (!SORT[key]) return rows;
  const f = SORT[key];
  return [...rows].sort((x, y) => {
    const a = f(x);
    const b = f(y);
    if (a == null || b == null) return (a == null) - (b == null);
    const c = typeof a === 'string' ? a.localeCompare(b, 'ja') : a - b;
    return (up ? c : -c) || y.q - x.q;
  });
}
/** 押すと並べ替わる見出し。sort が無ければただの文字 */
const SortBy = ({ k, sort, children }) =>
  sort ? (
    <button type='button' className='sp-sort' aria-pressed={sort.key === k} title='押すと並べ替え' onClick={() => sort.set({ key: k, up: sort.key === k ? !sort.up : k === 'name' })}>
      {children}<i aria-hidden='true'>{sort.key === k ? (sort.up ? '▲' : '▼') : '↕'}</i>
      {sort.key === k && <span className='sp-sr'>（{sort.up ? '小さい順' : '大きい順'}）</span>}
    </button>
  ) : children;

function MovedTable({ rows, from, spark, sort }) {
  const t = useSupply(spark ? 'trend' : null);
  if (!rows.length) return <p>当てはまる薬はありません。</p>;
  // 線は、比べている期間だけを描く
  const k = t ? t.all.findIndex((x) => x[0] >= from) : 0;
  return (
    <div className='sp-scroll'>
      <table className='sp-table'>
        <thead>
          <tr>
            <th><SortBy k='name' sort={sort}>薬（一般名）</SortBy></th>
            <th className='n'><SortBy k='was' sort={sort}>{jaShort(from)}</SortBy></th>
            {spark && <th>割合の推移</th>}
            <th className='n'><SortBy k='rate' sort={sort}>いま</SortBy></th>
            {!spark && <th className='n'><SortBy k='diff' sort={sort}>差</SortBy></th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.n + r.f + r.c}>
              <td><Name r={r} pick={sort?.pick} /></td>
              <td className='n'>{r.a.join('/')}<small><Vol r={r} i={0} /></small></td>
              {spark && <td>{t && t.ing[r.id] && <Spark days={t.all.slice(k).map((x) => x[0])} ser={t.ing[r.id].slice(k)} />}</td>}
              <td className='n'><strong>{r.b.join('/')}</strong><small><Vol r={r} i={1} /></small></td>
              {!spark && <td className='n'>{signed(Math.round((r.b[0] / r.b[1] - r.a[0] / r.a[1]) * 100))}<small>ポイント</small></td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** 出荷改善・悪化した薬の上位。期間はグラフと共通 */
function Moved({ periods, d, from, onPick }) {
  const p = periods.find((x) => x.from === from) || periods[0];
  return (
    <>
      <div style={{ marginTop: 18 }}>
        <Periods list={periods} d={d} from={p.from} onPick={onPick} />
        <p className='sp-note'>いまを、{jaDate(p.from)}の記録と比べています。</p>
      </div>
      <div className='st-two' style={{ marginTop: 8 }}>
        {['better', 'worse'].map((k) => (
          <section className='st-card' id={k} key={k}>
            <h2 className='st-h2'>{VIEWS[k].name}</h2>
            <p className='sp-note'>上段：供給不足の品目数／全品目数、下段：その品目の処方量（年換算）</p>
            <MovedTable rows={p[k]} from={p.from} spark />
            <To view={k}>{VIEWS[k].name}をすべて見る</To>
          </section>
        ))}
      </div>
      <VolNote />
    </>
  );
}

function ImpactTable({ rows, sort }) {
  return (
    <div className='sp-scroll'>
      <table className='sp-table sp-impact'>
        <thead>
          <tr>
            <th><SortBy k='name' sort={sort}>薬（一般名）</SortBy></th>
            <th className='n'><SortBy k='hit' sort={sort}>影響する量</SortBy><SortBy k='q' sort={sort}>全体の処方数</SortBy></th>
            <th className='n'><SortBy k='s' sort={sort}>影響する割合</SortBy></th>
            <th className='n'><SortBy k='short' sort={sort}>不足／全品目</SortBy></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.n + r.f + r.c}>
              <td><Name r={r} pick={sort?.pick} /></td>
              <td className='n'><strong>{vol(Math.round(SORT.hit(r)), r.u)}/年</strong><small>全体 {vol(r.q, r.u)}/年</small></td>
              <td className='n sp-share-cell'>{r.s.toFixed(0)}%<div className='sp-bar'><i style={{ width: `${r.s}%` }} /></div></td>
              <td className='n'>{r.b.join('/')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
const ImpactNote = () => (
  <p className='sp-note'>
    「影響する量」は、いま供給不足の品目（出荷調整と供給停止の合計）が、2024年度の1年間に処方されていた量です。いまの状況が1年続いた場合の目安（年換算）で、実際に足りない量ではありません。出荷調整の品目は、出荷が続いている分も含みます。錠剤・カプセルで、処方数の9割以上を品目に割り当てられた薬だけを比べています。
  </p>
);

const More = ({ shown, total, onClick }) =>
  shown < total ? (
    <button type='button' className='sp-more' onClick={onClick}>
      残り{nf(total - shown)}件を表示
    </button>
  ) : null;

const plain = (x) => x.normalize('NFKC').replace(/[\s・,、，]/g, '').toLowerCase();
/** 分類は「高脂血症薬」「高脂血症の薬」と入れても「高脂血症用剤」に当たるように、末尾の言い方をそろえる */
const stem = (x) => plain(x).replace(/(の薬|用薬|用剤|薬|剤)$/, '');
// よく使われる言い方 → 薬効分類の言葉
const ALSO = { コレステロール: '高脂血症', 脂質異常症: '高脂血症', 高血圧: '血圧降下', 降圧: '血圧降下', 胃薬: '消化性潰瘍', 痛み止め: '解熱鎮痛', 鎮痛: '解熱鎮痛', 睡眠: '催眠鎮静', 抗がん: '腫瘍', がん: '腫瘍', 花粉症: 'アレルギー', 水虫: '寄生性皮ふ', 抗うつ: '精神神経', 咳止め: '鎮咳', 抗生物質: 'グラム陽性', 抗菌: 'グラム陽性' };
const hitClass = (c, key) => {
  const k = stem(key);
  const a = ALSO[k] || ALSO[plain(key)];
  return (k && plain(c).includes(k)) || (!!a && plain(c).includes(a));
};

/** 薬の名前・分類の絞り込み欄。入力中に候補を出す */
function FilterBar({ rows, q, setQ, cls, setCls }) {
  const [open, setOpen] = useState(false);
  const count = new Map();
  rows.forEach((r) => r.c && count.set(r.c, (count.get(r.c) || 0) + 1));
  const classes = [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ja'));
  const key = plain(q);
  const c = key ? classes.filter(([x]) => hitClass(x, q)).slice(0, 6) : [];
  const n = key ? rows.filter((r) => plain(r.n).includes(key) && plain(r.n) !== key).slice(0, 6) : [];
  return (
    <div className='st-filterbar sp-filter'>
      <div className='grow' onBlur={() => setOpen(false)}>
        <input
          type='search'
          autoComplete='off'
          aria-label='薬の名前・分類で絞り込む'
          placeholder='薬の名前・分類（例：高脂血症）'
          value={q}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => ['Escape', 'Enter'].includes(e.key) && setOpen(false)}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
        />
        {open && c.length + n.length > 0 && (
          // 候補を押したときに入力欄の選択が外れて、先に閉じてしまわないようにする
          <ul className='sp-suggest' onMouseDown={(e) => e.preventDefault()}>
            {c.map(([x, k]) => <li key={`c${x}`}><button type='button' onClick={() => { setCls(x); setQ(''); setOpen(false); }}><small>分類</small>{x}<i>{k}種類</i></button></li>)}
            {n.map((r) => <li key={`n${r.n}${r.f}${r.c}`}><button type='button' onClick={() => { setQ(r.n); setOpen(false); }}><small>薬</small>{r.n}<i>{FORM[r.f]}</i></button></li>)}
          </ul>
        )}
      </div>
      <select aria-label='薬の分類' value={cls} onChange={(e) => setCls(e.target.value)}>
        <option value=''>すべての分類</option>
        {cls && !count.has(cls) && <option value={cls}>{cls}（0）</option>}
        {classes.map(([x, k]) => <option key={x} value={x}>{x}（{k}）</option>)}
      </select>
    </div>
  );
}

/** 絞り込み・並べ替え・「残りを表示」の付いた一覧。children は表示する行と、見出し・分類に渡す操作を受け取る。first は最初の並び */
function Filtered({ rows, step, first, children }) {
  const [q, setQ] = useState('');
  const [cls, setCls] = useState('');
  const [all, setAll] = useState(false);
  const [by, set] = useState({ key: first, up: false });
  const key = plain(q);
  const hit = sortRows(rows.filter((r) => (!cls || r.c === cls) && (!key || plain(r.n).includes(key) || hitClass(r.c, q))), by);
  const shown = all || key || cls ? hit : hit.slice(0, step);
  return (
    <>
      <FilterBar rows={rows} q={q} setQ={setQ} cls={cls} setCls={setCls} />
      {(cls || key) && (
        <p className='sp-hit' role='status'>
          {cls && <button type='button' onClick={() => setCls('')} aria-label={`分類「${cls}」の絞り込みをやめる`}>{cls} ×</button>}
          {nf(hit.length)}種類
        </p>
      )}
      {hit.length ? children(shown, { ...by, set, pick: setCls }) : <p>当てはまる薬はありません。</p>}
      <More shown={shown.length} total={hit.length} onClick={() => setAll(true)} />
    </>
  );
}

function FullList({ d, step }) {
  return (
    <>
      <p className='sp-note'>薬の名前を開くと、品目ごとの移り変わりと、通常出荷の品目が分かります。供給不足の品目が無い薬は、この一覧に出ません。</p>
      <Filtered rows={d.list} step={step}>
        {(shown, sort) => (
          <div className='sp-scroll'>
            <table className='sp-table'>
              <thead>
                <tr>
                  <th><SortBy k='name' sort={sort}>薬（一般名）</SortBy></th>
                  <th className='n'><SortBy k='was' sort={sort}>{jaMonth(d.first)}</SortBy></th>
                  <th className='n'><SortBy k='short' sort={sort}>いま</SortBy></th>
                  <th className='n'><SortBy k='rate' sort={sort}>いまの割合</SortBy></th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.n + r.f + r.c}>
                    <td><Name r={r} pick={sort?.pick} /></td>
                    <td className='n'>{r.a[1] ? r.a.join('/') : '—'}</td>
                    <td className='n'><strong>{r.b.join('/')}</strong></td>
                    <td className='n'>{Math.round((r.b[0] / r.b[1]) * 100)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Filtered>
      <CsvButtons
        items={[
          {
            label: '供給不足の薬の一覧',
            filename: `供給不足の薬_${d.date}.csv`,
            rows: () => [
              ['薬（一般名）', '薬効分類', '区分', `供給不足の品目数_${d.first}`, `全品目数_${d.first}`, `供給不足の品目数_${d.date}`, `全品目数_${d.date}`],
              ...d.list.map((r) => [r.n, r.c, FORM[r.f], ...r.a, ...r.b]),
              [],
              SRC,
            ],
          },
        ]}
      />
    </>
  );
}

/** /supply の本体。数字はすべてブラウザで最新のものを読む */
export function SupplyMain() {
  const live = useSupply('now');
  if (!live) return <div style={{ minHeight: '100vh' }}><Wait data={live} /></div>;
  return <SupplyBody live={live} />;
}

function SupplyBody({ live }) {
  const d = live;
  // moved の無い古いデータなら、最初の記録との比較を出す
  const periods = d.moved?.length ? d.moved : [{ from: d.first, better: d.better, worse: d.worse }];
  const [from, setFrom] = useState(null);
  // 最初は1か月前と比べる
  const m = periods.find((x) => Date.parse(d.date) - Date.parse(x.from) > 20 * 864e5) || periods[0];
  const since = ago(m.from, d.date);
  const b = d.now[0] + d.now[1];
  const past = marksOf(d).filter((x) => x.from === m.from || x.from === d.first).map((x) => {
    const n = x.v[0] + x.v[1];
    return `${x.from === d.first ? jaMonth(x.from) : ago(x.from, d.date)}の${nf(n)}品目から${Math.abs((b / n - 1) * 100).toFixed(0)}%${b <= n ? '減' : '増'}`;
  });
  const names = (L) =>
    L.slice(0, 3)
      .map((r) => `<<${r.n}|/ndb/prescription/sum_${r.id}>>（${r.a[1]}品目中${r.a[0]}→${r.b[1]}品目中${r.b[0]}${r.v && r.v[0] != null && r.v[1] != null ? `、年間処方量で${vol(r.v[0], r.u)}→${vol(r.v[1], r.u)}` : ''}）`)
      .join('、');
  return (
    <>
      <UpdatedAt d={d} />
      {d.log && <Latest log={d.log} />}
      <section className='st-card' id='map'>
        <h2 className='st-h2'>影響の大きい薬の図</h2>
        {live ? <Treemap rows={impactRows(live.list)} /> : <div style={{ minHeight: 640 }}><Wait data={live} /></div>}
        <To view='impact'>影響の大きい薬を表で見る</To>
      </section>
      <LeadBox
        title={`${jaDate(d.date)}時点の要点`}
        lines={[
          `供給不足の薬は、合わせて**${nf(b)}品目**です。内訳は、出荷調整（限定出荷）が${nf(d.now[0])}品目、供給停止（出荷停止）が${nf(d.now[1])}品目です。合計は${past.join('、')}です。全体は${nf(d.now[3])}品目です。`,
          m.better.length > 0 && `${since}と比べて出荷改善が大きい薬は、${names(m.better)}です。`,
          m.worse.length > 0 && `${since}と比べて出荷の悪化が大きい薬は、${names(m.worse)}です。`,
        ].filter(Boolean)}
      />
      <TrendCard d={d} from={from || m.from} onPick={setFrom} />
      <Compare d={d} />
      <Moved periods={periods} d={d} from={from || m.from} onPick={setFrom} />
      <section className='st-card' id='impact'>
        <h2 className='st-h2'>影響する量の多い薬（年換算）</h2>
        <ImpactNote />
        <ImpactTable rows={d.impact} />
        <To view='impact'>影響の大きい薬をすべて見る</To>
      </section>
      <section className='st-card' id='list'>
        <h2 className='st-h2'>供給不足の薬の一覧{live && `（${live.list.length}種類）`}</h2>
        {live ? <FullList d={live} step={20} /> : <Wait data={live} />}
        <To view='list'>一覧だけのページで見る</To>
      </section>
    </>
  );
}

function ChangesView() {
  const log = useSupply('log');
  const today = useToday();
  // 中身が後から出るので、#d日付 で開かれたときはここで位置を合わせる
  useEffect(() => {
    if (log && window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
  }, [log]);
  if (!log) return <Wait data={log} />;
  return (
    <>
      <CsvButtons
        items={[
          {
            label: '出荷状況の変化',
            filename: `薬の出荷状況の変化_${log[0].d}.csv`,
            rows: () => [['記録日', '比べた記録日', '変化', '薬（一般名）', '品名', '会社', '前の状況', '新しい状況', '理由'], ...log.flatMap((x) => x.items.map((o) => [x.d, x.from, KIND[o.k][0], o.i, o.n, o.m, o.p, o.s, o.r])), [], SRC],
          },
        ]}
      />
      {log.map((x) => (
        <section key={x.d} id={`d${x.d}`} style={{ scrollMarginTop: 80 }}>
          <DayHead x={x} today={today} />
          <ul className='sp-change'>
            {x.items.map((o) => (
              <li key={o.n + o.m + o.k}>
                <Tag k={o.k} />
                {o.id ? <Link prefetch={false} href={`/ndb/prescription/sum_${o.id}#supply`}>{o.n}</Link> : o.n}
                <small>{o.i}／{o.m}／{o.p} → {o.s}{o.r && `／理由：${o.r}`}</small>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

function MovedView({ view, now }) {
  const periods = useSupply('moved');
  const [from, setFrom] = useState(null);
  if (!periods) return <Wait data={periods} />;
  const p = periods.find((x) => (from ? x.from === from : Date.parse(now.date) - Date.parse(x.from) > 20 * 864e5)) || periods[0];
  return (
    <>
      <Periods list={periods} d={now} from={p.from} onPick={setFrom} />
      <p className='sp-note'>いまを、{jaDate(p.from)}の記録と比べています。</p>
      <h2 className='st-h2' style={{ marginTop: 14 }}>{ago(p.from, now.date)}より{VIEWS[view].name}（{p[view].length}種類）</h2>
      <p className='sp-note'>上段：供給不足の品目数／全品目数、下段：その品目の処方量（年換算）</p>
      <Filtered key={p.from} rows={p[view]} step={50}>{(shown, sort) => <MovedTable rows={shown} from={p.from} sort={sort} />}</Filtered>
      <VolNote />
      <CsvButtons
        items={[
          {
            label: `${VIEWS[view].name}（${ago(p.from, now.date)}と比較）`,
            filename: `${VIEWS[view].name}_${p.from}から${now.date}.csv`,
            rows: () => [
              ['薬（一般名）', '薬効分類', '区分', `供給不足の品目数_${p.from}`, `全品目数_${p.from}`, `供給不足の品目数_${now.date}`, `全品目数_${now.date}`, `供給不足の品目の2024年度処方量_${p.from}`, `供給不足の品目の2024年度処方量_${now.date}`, '単位'],
              ...p[view].map((r) => [r.n, r.c, FORM[r.f], ...r.a, ...r.b, r.v[0] ?? '', r.v[1] ?? '', r.u]),
              [],
              SRC,
            ],
          },
        ]}
      />
    </>
  );
}

function TrendView({ now }) {
  const t = useSupply('trend');
  const [from, setFrom] = useState(now.first);
  if (!t) return <Wait data={t} />;
  return (
    <>
      <Chart d={now} from={from} onPick={setFrom} height={340} />
      <p className='sp-note'>点は記録のある日です。2026年9月より前は記録が少なく、間は線でつないでいます。薬価削除は販売終了に向かう品目で、合計（供給不足）に数えません。</p>
      <div className='sp-scroll'>
        <table className='sp-table'>
          <thead>
            <tr>{['記録日', '出荷調整（限定出荷）', '供給停止', '供給不足の合計', '薬価削除', '全品目'].map((h, i) => <th key={h} className={i ? 'n' : undefined}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {[...t.all].reverse().map(([d, a, b, c, n]) => (
              <tr key={d}>
                <td>{jaDate(d)}</td>
                <td className='n'>{nf(a)}</td>
                <td className='n'>{nf(b)}</td>
                <td className='n'><strong>{nf(a + b)}</strong></td>
                <td className='n'>{nf(c)}</td>
                <td className='n'>{nf(n)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <CsvButtons items={[{ label: '品目数の推移', filename: '薬の供給不足の推移.csv', rows: () => [['記録日', '出荷調整（限定出荷）', '供給停止', '薬価削除による出荷調整・停止', '全品目'], ...t.all, [], SRC] }]} />
    </>
  );
}

/** 影響する量を計算できる薬（多い順） */
const impactRows = (list) => list.filter((r) => ['錠', 'カプセル'].includes(r.u) && r.s > 0).sort((a, b) => b.q * b.s - a.q * a.s);

function ImpactView({ now }) {
  const rows = impactRows(now.list);
  return (
    <>
      <Treemap rows={rows} />
      <ImpactNote />
      <Filtered rows={rows} step={50} first='hit'>{(shown, sort) => <ImpactTable rows={shown} sort={sort} />}</Filtered>
      <CsvButtons
        items={[
          {
            label: '影響の大きい薬',
            filename: `供給不足の影響が大きい薬_${now.date}.csv`,
            rows: () => [['薬（一般名）', '薬効分類', '区分', '影響する量_年換算', '全体の処方数_2024年度', '単位', '影響する割合（%）', '供給不足の品目数', '全品目数'], ...rows.map((r) => [r.n, r.c, FORM[r.f], Math.round(SORT.hit(r)), r.q, r.u, r.s, ...r.b]), [], SRC],
          },
        ]}
      />
    </>
  );
}

/** /supply/[view] の本体。中身はすべてブラウザで読む */
export function SupplyView({ view }) {
  const now = useSupply('now');
  return (
    <>
      {now ? <UpdatedAt d={now} /> : <p className='sp-at'>　</p>}
      <section className='st-card'>
        {view === 'changes' && <ChangesView />}
        {view !== 'changes' && !now && <Wait data={now} />}
        {now && ['better', 'worse'].includes(view) && <MovedView view={view} now={now} />}
        {now && view === 'trend' && <TrendView now={now} />}
        {now && view === 'impact' && <ImpactView now={now} />}
        {now && view === 'list' && <FullList d={now} step={50} />}
      </section>
    </>
  );
}

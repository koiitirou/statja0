'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import CsvButtons from '@/components/CsvButtons';
import { KpiRow, LeadBox } from '@/components/ui';
import Trend, { Spark } from './Trend';
import { STATUS, jaDate, jaMonth, useSupply } from './data';
import { ago, jaShort } from './status';
import { VIEWS } from './views';

const FORM = { nai: '内服', gai: '外用', tyu: '注射' };
const nf = (n) => n.toLocaleString('ja-JP');
const vol = (q, u) => (q >= 1e8 ? `${(q / 1e8).toFixed(1)}億` : q >= 1e4 ? `${nf(Math.round(q / 1e4))}万` : nf(q)) + (q ? u : '');
const Name = ({ r }) => (
  <>
    {r.id ? <Link prefetch={false} href={`/ndb/prescription/sum_${r.id}#supply`}>{r.n}</Link> : r.n}
    {r.c && <small>{r.c}（{FORM[r.f]}）</small>}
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
  stop: ['供給停止に', STATUS[2].color],
  limit: ['限定出荷に', '#a86400'],
  ease: ['停止から限定出荷に', '#a86400'],
  back: ['通常出荷に改善', '#2f7d52'],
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
/** いまの品目数と、1か月前・半年前・1年前（に近い記録）・最初の記録との比較 */
function Compare({ d }) {
  const marks = [...(d.marks || []), { from: d.first, v: d.was }];
  const rows = [
    ['限定出荷', (v) => v[0]],
    ['供給停止', (v) => v[1]],
    ['合計', (v) => v[0] + v[1]],
    ['別枠：薬価削除', (v) => v[2]],
  ];
  const m = marks[0];
  const note = (f) => `${ago(m.from, d.date)}より${signed(f(d.now) - f(m.v))}`;
  return (
    <>
      <KpiRow items={rows.map(([label, f]) => ({ label, value: nf(f(d.now)), unit: '品目', note: note(f) }))} />
      <section className='st-card' id='compare'>
        <h2 className='st-h2'>これまでの品目数との比較</h2>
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
        <p className='sp-note'>半年前・1年前は、残っている記録のうち一番近い日と比べています。薬価削除は販売終了に向かう品目で、合計（供給不足）に数えません。</p>
        <To view='trend'>品目数の推移と、すべての記録を見る</To>
      </section>
    </>
  );
}

function TrendCard({ panel, first }) {
  const t = useSupply('trend');
  return (
    <section className='st-card' id='trend'>
      <h2 className='st-h2'>限定出荷と供給停止の推移</h2>
      {t ? <Trend rows={t.all} /> : <Wait data={t} />}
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
    処方量は、供給不足の品目が2024年度に1年間で処方された量（錠・カプセル・g・mLなど）の合計です。不足した量そのものではありません。品目ごとの処方数が十分に分からない薬は「—」です。
  </p>
);
/** 供給不足の品目の処方量。v: [前, いま] */
const Vol = ({ r, i }) => (r.v && r.v[i] != null ? vol(r.v[i], r.u) : '—');

function MovedTable({ rows, from, spark }) {
  const t = useSupply(spark ? 'trend' : null);
  if (!rows.length) return <p>当てはまる薬はありません。</p>;
  // 線は、比べている期間だけを描く
  const k = t ? t.all.findIndex((x) => x[0] >= from) : 0;
  return (
    <div className='sp-scroll'>
      <table className='sp-table'>
        <thead>
          <tr>
            <th>薬（一般名）</th>
            <th className='n'>{jaShort(from)}</th>
            {spark && <th>割合の推移</th>}
            <th className='n'>いま</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.n + r.f + r.c}>
              <td><Name r={r} /></td>
              <td className='n'>{r.a.join('/')}<small><Vol r={r} i={0} /></small></td>
              {spark && <td>{t && t.ing[r.id] && <Spark days={t.all.slice(k).map((x) => x[0])} ser={t.ing[r.id].slice(k)} />}</td>}
              <td className='n'><strong>{r.b.join('/')}</strong><small><Vol r={r} i={1} /></small></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const Periods = ({ periods, date, i, setI }) => (
  <div className='sp-tools' style={{ marginTop: 16 }}>
    <div className='sp-seg' role='group' aria-label='比べる時期'>
      {periods.map((x, k) => (
        <button type='button' key={x.from} aria-pressed={i === k} onClick={() => setI(k)}>{ago(x.from, date)}</button>
      ))}
    </div>
    <span className='sp-note'>いまを、{jaDate(periods[i].from)}の記録と比較</span>
  </div>
);

/** 改善・悪化した薬の上位。比べる時期を切り替えられる */
function Moved({ periods, date }) {
  const [n, setI] = useState(0);
  const i = Math.min(n, periods.length - 1);
  return (
    <>
      <Periods periods={periods} date={date} i={i} setI={setI} />
      <div className='st-two' style={{ marginTop: 8 }}>
        {['better', 'worse'].map((k) => (
          <section className='st-card' id={k} key={k}>
            <h2 className='st-h2'>{VIEWS[k].name}</h2>
            <p className='sp-note'>上段：供給不足の品目数／全品目数、下段：その品目の年間の処方量</p>
            <MovedTable rows={periods[i][k]} from={periods[i].from} spark />
            <To view={k}>{VIEWS[k].name}をすべて見る</To>
          </section>
        ))}
      </div>
      <VolNote />
    </>
  );
}

function ImpactTable({ rows }) {
  return (
    <div className='sp-scroll'>
      <table className='sp-table'>
        <thead>
          <tr>
            <th>薬（一般名）</th>
            <th className='n'>処方数（2024年度）</th>
            <th colSpan={2}>影響を受ける割合</th>
            <th className='n'>供給不足／品目</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.n + r.f + r.c}>
              <td><Name r={r} /></td>
              <td className='n'>{vol(r.q, r.u)}</td>
              <td><div className='sp-bar'><i style={{ width: `${r.s}%` }} /></div></td>
              <td className='n'><strong>{r.s.toFixed(0)}%</strong></td>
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
    「影響を受ける割合」は、2024年度の処方数のうち、いま供給不足の品目が占めていた割合です。錠剤・カプセルで、処方数の9割以上を品目に割り当てられた薬だけを比べています。
  </p>
);

const More = ({ shown, total, onClick }) =>
  shown < total ? (
    <button type='button' className='sp-more' onClick={onClick}>
      残り{nf(total - shown)}件を表示
    </button>
  ) : null;

/** 絞り込みと「残りを表示」の付いた一覧。children は表示する行を受け取る */
function Filtered({ rows, step, children }) {
  const [q, setQ] = useState('');
  const [all, setAll] = useState(false);
  const key = q.normalize('NFKC').trim();
  const hit = key ? rows.filter((r) => (r.n + r.c).normalize('NFKC').includes(key)) : rows;
  const shown = all || key ? hit : hit.slice(0, step);
  return (
    <>
      <div className='st-filterbar'>
        <div className='grow'><input type='search' aria-label='薬の名前・薬効で絞り込む' placeholder='薬の名前・薬効で絞り込む（例：アモキシシリン、血圧）' value={q} onChange={(e) => setQ(e.target.value)} /></div>
      </div>
      {hit.length ? children(shown) : <p>当てはまる薬はありません。</p>}
      <More shown={shown.length} total={hit.length} onClick={() => setAll(true)} />
    </>
  );
}

function FullList({ d, step }) {
  return (
    <>
      <p className='sp-note'>薬の名前を開くと、品目ごとの移り変わりと、通常出荷の品目が分かります。供給不足の品目が無い薬は、この一覧に出ません。</p>
      <Filtered rows={d.list} step={step}>
        {(shown) => (
          <div className='sp-scroll'>
            <table className='sp-table'>
              <thead>
                <tr>
                  <th>薬（一般名）</th>
                  <th className='n'>{jaMonth(d.first)}</th>
                  <th className='n'>いま</th>
                  <th className='n'>いまの割合</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.n + r.f + r.c}>
                    <td><Name r={r} /></td>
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

/** /supply の本体。ページ作成時の数字で出し、ブラウザで最新のものに差し替える */
export function SupplyMain({ initial }) {
  const live = useSupply('now');
  const d = live && live.log && live.date >= initial.date ? live : initial;
  // moved の無い古いデータなら、最初の記録との比較を出す
  const periods = d.moved?.length ? d.moved : [{ from: d.first, better: d.better, worse: d.worse }];
  const m = periods[0];
  const since = ago(m.from, d.date);
  const b = d.now[0] + d.now[1];
  const past = [...(d.marks || []).slice(0, 1), { from: d.first, v: d.was }].map((x) => {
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
      <LeadBox
        title={`${jaDate(d.date)}時点の要点`}
        lines={[
          `供給不足（限定出荷と供給停止）の薬は**${nf(b)}品目**で、${past.join('、')}です。全体は${nf(d.now[3])}品目です。`,
          m.better.length > 0 && `${since}と比べて改善が大きい薬は、${names(m.better)}です。`,
          m.worse.length > 0 && `${since}と比べて悪化が大きい薬は、${names(m.worse)}です。`,
        ].filter(Boolean)}
      />
      <Compare d={d} />
      <TrendCard panel={d.panel} first={d.first} />
      <Moved periods={periods} date={d.date} />
      <section className='st-card' id='impact'>
        <h2 className='st-h2'>処方数でみた影響の大きい薬</h2>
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
  const [i, setI] = useState(0);
  if (!periods) return <Wait data={periods} />;
  const p = periods[i];
  return (
    <>
      <Periods periods={periods} date={now.date} i={i} setI={setI} />
      <h2 className='st-h2' style={{ marginTop: 14 }}>{ago(p.from, now.date)}より{view === 'better' ? '改善' : '悪化'}した薬（{p[view].length}種類）</h2>
      <p className='sp-note'>上段：供給不足の品目数／全品目数、下段：その品目の年間の処方量</p>
      <Filtered key={p.from} rows={p[view]} step={50}>{(shown) => <MovedTable rows={shown} from={p.from} />}</Filtered>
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

function TrendView() {
  const t = useSupply('trend');
  if (!t) return <Wait data={t} />;
  return (
    <>
      <Trend rows={t.all} height={340} />
      <p className='sp-note'>点は記録のある日です。2026年9月より前は記録が少なく、間は線でつないでいます。薬価削除は販売終了に向かう品目で、合計（供給不足）に数えません。</p>
      <div className='sp-scroll'>
        <table className='sp-table'>
          <thead>
            <tr>{['記録日', '限定出荷', '供給停止', '合計', '薬価削除', '全品目'].map((h, i) => <th key={h} className={i ? 'n' : undefined}>{h}</th>)}</tr>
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
      <CsvButtons items={[{ label: '品目数の推移', filename: '薬の供給不足の推移.csv', rows: () => [['記録日', '限定出荷', '供給停止', '薬価削除による限定・停止', '全品目'], ...t.all, [], SRC] }]} />
    </>
  );
}

function ImpactView({ now }) {
  const rows = now.list.filter((r) => ['錠', 'カプセル'].includes(r.u) && r.s > 0).sort((a, b) => b.q * b.s - a.q * a.s);
  return (
    <>
      <ImpactNote />
      <Filtered rows={rows} step={50}>{(shown) => <ImpactTable rows={shown} />}</Filtered>
      <CsvButtons
        items={[
          {
            label: '影響の大きい薬',
            filename: `供給不足の影響が大きい薬_${now.date}.csv`,
            rows: () => [['薬（一般名）', '薬効分類', '区分', '処方数_2024年度', '単位', '影響を受ける割合（%）', '供給不足の品目数', '全品目数'], ...rows.map((r) => [r.n, r.c, FORM[r.f], r.q, r.u, r.s, ...r.b]), [], SRC],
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
        {view === 'trend' && <TrendView />}
        {!['changes', 'trend'].includes(view) && !now && <Wait data={now} />}
        {now && ['better', 'worse'].includes(view) && <MovedView view={view} now={now} />}
        {now && view === 'impact' && <ImpactView now={now} />}
        {now && view === 'list' && <FullList d={now} step={50} />}
      </section>
    </>
  );
}

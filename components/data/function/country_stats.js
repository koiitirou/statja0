'use client';
// 国別ページ（/country/…）の推移グラフと統計の一覧表。
// initial はページ作成時の主な統計100件。全部の統計と推移はブラウザで GCS から読む。
// 表の「推移」は国ごとのファイル（rn5_100 ＝ 先頭100件、rn5 ＝ 全部）。全部のほうは、絞り込みや「さらに表示」をしたときに読む。
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Box } from '@mui/material';
import TrendChart from '@/components/data/function/trend_chart';
import TrendSpark from '@/components/data/function/trend_spark';
import { big } from '@/components/data/function/world_insight';
import { useGcs } from '@/components/data/gcs';

const STEP = 100;
// 最初からボタンで選べる統計（その国にデータがあるものだけ出す）
const KEYS = [
  ['SP_POP_TOTL', '総人口'],
  ['NY_GDP_MKTP_CD', 'GDP'],
  ['NY_GDP_PCAP_CD', '1人当たりGDP'],
  ['SP_DYN_LE00_IN', '平均寿命'],
  ['SP_DYN_TFRT_IN', '合計特殊出生率'],
  ['EN_POP_DNST', '人口密度'],
];
const GRAPHS = [
  ['v', '値'],
  ['r', '順位'],
  ['d', '前年比'],
];
const ok = (v) => v !== '' && v != null && Number.isFinite(Number(v));
const nfkc = (s) => s.normalize('NFKC').toLowerCase();

/** CSV（全部の統計）。rows: rn3/<国>_ja.json の data */
export function countryStatRows(rows) {
  return [['分類', '統計', '統計コード', '値', '世界での順位', '年'], ...rows.map((r) => [r.c, r.t, r.r[1], r.v, r.r[0], r.y])];
}

function Trend({ country, name, code, title, setCode, keys }) {
  const [graph, setGraph] = useState('v');
  const [jp, setJp] = useState(country !== 'JP');
  const got = useGcs(`wo2/${code}_int.json`); // undefined 読み込み中 / null 失敗
  const full = got && got.tab && got.def.tlg === code ? got : null;
  const ids = country !== 'JP' && jp ? [country, 'JP'] : [country];
  const chart = useMemo(() => {
    if (!full) return [];
    const ys = (Array.isArray(full.def.tml) ? full.def.tml : [full.def.tml]).filter((y) => full.tab[y]);
    return ys.map((y, k) => {
      const row = { year: y };
      full.tab[y].data.forEach((r) => {
        if (!ids.includes(r.i)) return;
        const raw = graph === 'v' ? r.v[0] : r[graph];
        if (ok(raw) && !(graph === 'd' && k === 0)) row[r.i] = Number(raw);
      });
      return row;
    });
  }, [full, graph, ids.join()]);
  const unit = graph === 'v' ? (full && full.def.utm) || '' : graph === 'r' ? '位' : '%';
  const series = ids.map((i) => ({ key: i, name: i === country ? name : '日本' }));
  const empty = full && !chart.some((r) => r[country] != null);

  return (
    <Box className='st-card' id='chart'>
      <h2 className='st-h2'>
        {name}の{title}の推移グラフ{full && full.def.tmn != full.def.tmx ? `【${full.def.tmn}〜${full.def.tmx}年】` : ''}
      </h2>
      <div className='st-filterbar'>
        <span>統計</span>
        <span className='st-chips'>
          {keys.map(([c, t]) => (
            <button key={c} type='button' className={code === c ? 'on' : undefined} aria-pressed={code === c} onClick={() => setCode(c)}>
              {t}
            </button>
          ))}
        </span>
      </div>
      <div className='st-filterbar'>
        <span className='st-chips' role='group' aria-label='グラフに出す値'>
          {GRAPHS.map(([k, t]) => (
            <button key={k} type='button' className={graph === k ? 'on' : undefined} aria-pressed={graph === k} onClick={() => setGraph(k)}>
              {k === 'r' ? '世界での順位' : t}
            </button>
          ))}
        </span>
        {country !== 'JP' && (
          <label>
            <input type='checkbox' checked={jp} onChange={(e) => setJp(e.target.checked)} /> 日本と比べる
          </label>
        )}
      </div>
      {full ? (
        empty ? (
          <p className='st-note dr-wait'>この統計は、{name}の年ごとのデータがありません。</p>
        ) : (
          <TrendChart data={chart} series={series} unit={unit} reversed={graph === 'r'} />
        )
      ) : (
        <p className='st-note dr-wait'>{got === null ? '推移のデータを読み込めませんでした。時間をおいて開き直してください。' : 'グラフのデータを読み込んでいます…'}</p>
      )}
      <p className='st-note'>
        下の表の「グラフ」を押すと、ほかの統計のグラフに切り替わります。全部の国の順位は
        <Link prefetch={false} href={`/world/${code}`}>
          {title}の世界ランキング
        </Link>
        で見られます。
      </p>
    </Box>
  );
}

export default function CountryStats({ country, name, initial }) {
  const got = useGcs(`rn3/${country}_ja.json`);
  const rows = got && Array.isArray(got.data) ? got.data : initial;
  const [topic, setTopic] = useState('');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState(null); // null は元の並び
  const [shown, setShown] = useState(STEP);
  const [all, setAll] = useState(false); // 全部の統計の推移を読むか
  const head = useGcs(`rn5_100/${country}.json`);
  const whole = useGcs(all ? `rn5/${country}.json` : null);
  // 国ごとの推移：{ 指標: [{ y, v, r }] }
  const trend = useMemo(() => {
    const src = (whole && whole.s) || (head && head.s) || {};
    const o = {};
    Object.keys(src).forEach((k) => {
      const [ys, vs, rs, unit] = src[k];
      o[k] = { unit, points: ys.map((y, i) => ({ y, v: vs[i], r: rs[i] })) };
    });
    return o;
  }, [head, whole]);
  const firstKey = KEYS.find(([c]) => initial.some((r) => r.r[1] === c));
  const [code, setCode] = useState(firstKey ? firstKey[0] : initial[0] && initial[0].r[1]);
  const reset = (f) => (v) => {
    f(v);
    setShown(STEP);
    setAll(true);
  };
  const topics = useMemo(() => [...new Set(rows.map((r) => r.c))], [rows]);
  const cur = rows.find((r) => r.r[1] === code) || initial.find((r) => r.r[1] === code);
  const keys = useMemo(() => {
    const k = KEYS.filter(([c]) => rows.some((r) => r.r[1] === c));
    return cur && !k.some(([c]) => c === code) ? [...k, [code, cur.t]] : k;
  }, [rows, code, cur]);

  const view = useMemo(() => {
    const w = nfkc(q.trim());
    const L = rows.filter((r) => (!topic || r.c === topic) && (!w || nfkc(r.t).includes(w)));
    if (!sort) return L;
    const val = (r) => (sort.key === 't' ? r.t : Number(sort.key === 'r' ? r.r[0] : r[sort.key]));
    return [...L].sort((a, b) => (sort.key === 't' ? val(a).localeCompare(val(b), 'ja') : (ok(val(a)) ? val(a) : -Infinity) - (ok(val(b)) ? val(b) : -Infinity)) * sort.dir);
  }, [rows, topic, q, sort]);
  const by = (key) => {
    setSort((s) => (s && s.key === key ? { key, dir: -s.dir } : { key, dir: key === 'r' || key === 't' ? 1 : -1 }));
    setShown(STEP);
    setAll(true);
  };
  const Th = ({ k, children }) => (
    <th className={k} aria-sort={sort && sort.key === k ? (sort.dir > 0 ? 'ascending' : 'descending') : undefined}>
      <button type='button' className={sort && sort.key === k ? 'on' : undefined} onClick={() => by(k)}>
        {children}
        <span className='st-sort'>{sort && sort.key === k ? (sort.dir > 0 ? '▲' : '▼') : '↕'}</span>
      </button>
    </th>
  );
  const pick = (c) => {
    setCode(c);
    const el = document.getElementById('chart');
    if (el) el.scrollIntoView({ block: 'start' });
  };

  return (
    <Box>
      {code && cur && <Trend country={country} name={name} code={code} title={cur.t} setCode={setCode} keys={keys} />}
      <Box className='st-card' id='ranking'>
        <h2 className='st-h2'>{name}の統計データランキング</h2>
        <div className='st-chips hp-nics' role='group' aria-label='分類'>
          <button type='button' className={topic === '' ? 'on' : undefined} aria-pressed={topic === ''} onClick={() => reset(setTopic)('')}>
            すべて
          </button>
          {topics.map((n) => (
            <button key={n} type='button' className={topic === n ? 'on' : undefined} aria-pressed={topic === n} onClick={() => reset(setTopic)(n)}>
              {n}
            </button>
          ))}
        </div>
        <div className='st-filterbar'>
          <label className='grow'>
            統計名 <input type='search' value={q} placeholder='例：人口、GDP、寿命' onChange={(e) => reset(setQ)(e.target.value)} />
          </label>
          <span>
            {view.length.toLocaleString('ja-JP')}件{got === undefined ? '（残りを読み込んでいます…）' : got === null ? '（主な統計だけ表示しています）' : ''}
          </span>
        </div>
        <div className='dr-scroll'>
          <table className='st-full ct-table'>
            <thead>
              <tr>
                <th className='c'>分類</th>
                <Th k='t'>統計</Th>
                <Th k='v'>値</Th>
                <Th k='r'>世界での順位</Th>
                <th className='trend'>推移</th>
                <Th k='y'>年</Th>
                <th className='g'>グラフ</th>
              </tr>
            </thead>
            <tbody>
              {view.slice(0, shown).map((r) => {
                const n = Number(r.v);
                return (
                  <tr key={r.r[1]} className={r.r[1] === code ? 'on' : undefined}>
                    <td className='c'>
                      <small>{r.c}</small>
                    </td>
                    <td className='t'>
                      <Link prefetch={false} href={`/world/${r.r[1]}`}>
                        {r.t}
                      </Link>
                    </td>
                    <td className='v'>
                      <b>{ok(r.v) ? n.toLocaleString('ja-JP') : r.v}</b>
                      {ok(r.v) && Math.abs(n) >= 1e5 && <small>{big(n)}</small>}
                    </td>
                    <td className='r'>
                      <span className={`st-rank r${Number(r.r[0]) <= 3 ? Number(r.r[0]) : ''}`}>{r.r[0]}</span>
                      <i>位</i>
                    </td>
                    <td className='trend'>{trend[r.r[1]] && <TrendSpark points={trend[r.r[1]].points} year={Number(r.y)} name={r.t} unit={trend[r.r[1]].unit} />}</td>
                    <td className='y'>{r.y}</td>
                    <td className='g'>
                      <button type='button' className='ct-go' aria-label={`${r.t}の推移をグラフで見る`} onClick={() => pick(r.r[1])}>
                        グラフ
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!view.length && <p className='st-note'>当てはまる統計がありません。</p>}
        {view.length > shown && (
          <button type='button' className='st-more' onClick={() => {
              setShown(shown + STEP);
              setAll(true);
            }}>
            さらに{Math.min(STEP, view.length - shown)}件を表示（残り{(view.length - shown).toLocaleString('ja-JP')}件）
          </button>
        )}
        <p className='st-note'>
          統計ごとに、いちばん新しい年の値と世界での順位を並べています。「推移」は年ごとの動きで、触ると年ごとの数と順位が出ます（線の高さは統計ごとに合わせています）。統計名を押すと全部の国の順位、「グラフ」を押すと上のグラフがその統計に切り替わります。見出しを押すと並べ替わります。出典は世界銀行のデータです。
        </p>
      </Box>
    </Box>
  );
}

'use client';
// 病院ページ：基本情報（病床、入院、救急、退院時の状況など）。左に推移のグラフ、右に表（各行に推移の小さなグラフ）。
// 表の項目を押すと、その項目がグラフに出る。ページに入っているのは最新年度だけで、ほかの年度（full）はブラウザで GCS から読む。
import Link from 'next/link';
import { useMemo, useState } from 'react';
import TrendChart from '@/components/data/function/trend_chart';
import { Spark } from '@/components/kaigo/charts';
import { GcsWait } from '@/components/data/gcs';
import { trendTone, ToneMark, TONE_NOTE } from '@/components/data/function/trend_tone';

const num = (v) => {
  const s = String(v ?? '').replace(/,/g, '').trim();
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

// [データの置き場所, 見出し, リンク先, グラフでの名前の頭, [[キー, 名前, 単位, 字下げ]]]
const GROUPS = [
  ['bed', '病床分類', '/bed/bed/', '', [['bll', '総病床', '床'], ['dpb', 'DPC病床', '床'], ['bre', '回復期リハビリテーション病床', '床'], ['bti', '地域包括ケア病床', '床'], ['bps', '精神病床', '床'], ['bry', '療養病床', '床'], ['bke', '結核病床', '床']]],
  ['ambulance', '入院患者数', '/hospital/', '', [['apn', '入院患者数　1ヶ月あたりの数', '件']]],
  ['ambulance', '救急搬送による入院', '/bed/ambulance/', '', [['amn', '救急車による搬送　1ヶ月あたりの数', '件'], ['amr', '救急車による搬送の割合', '%']]],
  ['emergent', '予定外入院・救急医療入院', '/bed/emergent/', '', [['e1n', '予定外入院　1ヶ月あたりの数', '件'], ['e1r', '予定外入院の割合', '%'], ['e2n', '救急医療入院　1ヶ月あたりの数', '件'], ['e2r', '救急医療入院の割合', '%']]],
  ['referrel', '他院よりの紹介入院', '/bed/referrel/', '', [['rfn', '他院よりの紹介入院　1ヶ月あたりの数', '件'], ['rfr', '他院よりの紹介入院の割合', '%']]],
  ['outcome', '退院時転帰', '/bed/outcome/', '退院時転帰: ', [['o01', '治癒・軽快', '%'], ['o02', '寛解', '%'], ['o03', '不変', '%'], ['o04', '増悪', '%'], ['o05', '医療資源を最も投入した傷病による死亡', '%'], ['o06', '医療資源を最も投入した傷病以外による死亡', '%'], ['o07', 'その他', '%']]],
  ['route', '入院経路', '/bed/route/', '入院経路: ', [['h01', '家庭からの入院', '%'], ['h02', '他の病院・診療所からの転院', '%'], ['h03', '介護施設・福祉施設', '%'], ['h04', '院内で出生', '%'], ['h05', 'その他', '%']]],
  ['discharge', '退院先', '/bed/discharge/', '退院先: ', [['d01', '家庭への退院（当院へ通院）', '%'], ['d02', '家庭への退院（他院へ通院）', '%'], ['d03', '家庭への退院（その他）', '%'], ['d04', '他の病院・診療所への転院', '%'], ['d05', '介護老人保健施設', '%'], ['d06', '介護老人福祉施設', '%'], ['d07', '社会福祉施設、有料老人ホーム等', '%'], ['d08', '終了（死亡等）', '%'], ['d09', 'その他', '%']]],
  ['readmission', '再入院の状況', '/bed/readmission/', '再入院の状況: ', [['r01', '再入院', '%'], ['r02', '同一疾患での4週間以内の再入院', '%', 1], ['r03', '同一疾患での4週間を超えての再入院', '%', 1], ['r04', '異なる疾患での4週間以内の再入院', '%', 1], ['r05', '異なる疾患での4週間を超えての再入院', '%', 1]]],
];
const ITEMS = GROUPS.flatMap(([g, , , head, L]) => L.map(([k, n, u]) => ({ g, k, u, label: head + n.replace('　', ' ') })));

function Trend({ values, years, name, unit }) {
  const tone = trendTone(values);
  if (!tone) return null;
  return (
    <>
      <Spark values={values} years={years} name={name} unit={unit} color={tone.color} />
      <ToneMark tone={tone} />
    </>
  );
}

export default function HospitalKihon({ ssg2, hospital1, full }) {
  const latest = ssg2.def.time_basic[ssg2.def.time_basic.length - 1];
  const byYear = useMemo(() => (full && full.basic) || { [latest]: ssg2.basic[latest] }, [full, ssg2, latest]);
  const years = useMemo(() => Object.keys(byYear).sort(), [byYear]);
  const [yr, setYr] = useState(latest);
  const data = byYear[yr] || ssg2.basic[latest];
  const [pick, setPick] = useState('apn');
  const it = ITEMS.find((x) => x.k === pick);
  const at = (y, g, k) => (byYear[y] && byYear[y][g] ? num(byYear[y][g][k]) : null);
  const chartData = useMemo(() => years.map((y) => ({ year: y, v: at(y, it.g, it.k) })), [years, byYear, it]);

  return (
    <div className='st-duo hp-kihon'>
      <div className='st-duo-chart' id='basic-chart'>
        <h2 className='st-h2'>{ssg2.def.hospital}の基本情報と病床数の推移</h2>
        <div className='st-filterbar'>
          <label>
            表示する項目{' '}
            <select value={pick} onChange={(e) => setPick(e.target.value)}>
              {GROUPS.map(([g, t, , head, L]) => (
                <optgroup key={t} label={t}>
                  {L.map(([k, n]) => (
                    <option key={k} value={k}>
                      {n.replace('　', ' ')}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
        </div>
        {full ? <TrendChart data={chartData} series={[{ key: 'v', name: it.label, color: '#3451d1' }]} unit={it.u} /> : <GcsWait data={full} height={340} />}
        <p className='st-note'>右の表の項目を押すと、その項目の推移に変わります。</p>
      </div>

      <div className='st-duo-table' id='basic-table'>
        <h2 className='st-h2'>
          {ssg2.def.hospital}の基本情報と病床数 {yr}
        </h2>
        <div className='st-filterbar'>
          <label>
            年度{' '}
            <select value={yr} onChange={(e) => setYr(e.target.value)}>
              {[...years].reverse().map((y) => (
                <option key={y} value={y}>
                  {y}年度
                </option>
              ))}
            </select>
          </label>
        </div>
        <dl className='hp-type'>
          <div>
            <dt>病院類型</dt>
            <dd>{data.bed.dpi}</dd>
          </div>
          <div>
            <dt>DPC算定病床の入院基本料</dt>
            <dd>{data.bed.dpk}</dd>
          </div>
        </dl>
        <table className='st-full hp-basic'>
          <thead>
            <tr>
              <th className='name'>項目</th>
              <th>{yr}年度</th>
              <th className='spark'>推移</th>
            </tr>
          </thead>
          {GROUPS.map(([g, t, href, head, L]) => (
            <tbody key={t}>
              <tr className='hd'>
                <th colSpan={3} scope='rowgroup'>
                  <Link prefetch={false} href={`${href}#${hospital1}`}>
                    {t}
                  </Link>
                </th>
              </tr>
              {L.map(([k, n, u, sub]) => {
                const v = data[g] ? num(data[g][k]) : null;
                return (
                  <tr key={k} className={pick === k ? 'on' : undefined}>
                    <td className={'name' + (sub ? ' sub' : '')}>
                      <button type='button' aria-pressed={pick === k} title={`${n}の推移をグラフに出す`} onClick={() => setPick(k)}>
                        {n}
                      </button>
                    </td>
                    <td>
                      {v == null ? (
                        '－'
                      ) : u === '%' ? (
                        <span className='st-bar'>
                          {v.toLocaleString('ja-JP')}％<i style={{ width: `${Math.min(100, Math.max(0, v))}%` }} />
                        </span>
                      ) : (
                        <b className={k === 'dpb' || k === 'apn' ? 'key' : undefined}>
                          {v.toLocaleString('ja-JP')}
                          {u}
                        </b>
                      )}
                    </td>
                    <td className='spark'>{full && <Trend values={years.map((y) => at(y, g, k))} years={years} name={head + n.replace('　', ' ')} unit={u} />}</td>
                  </tr>
                );
              })}
            </tbody>
          ))}
        </table>
        <p className='st-note'>
          見出しを押すと、その項目の病院ランキングが開きます。「推移」の線の高さは行ごとの最小〜最大です。
          {TONE_NOTE}
          {full === null && '年度ごとのデータを読み込めなかったため、最新年度だけを出しています。'}
        </p>
      </div>
    </div>
  );
}

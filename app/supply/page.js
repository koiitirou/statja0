import { notFound } from 'next/navigation';
import { Layout } from '@/components/layout';
import Breadcrumb from '@/components/Breadcrumb';
import { KpiRow, LeadBox } from '@/components/ui';
import { server } from '@/components/config';
import { ImpactTable, LatestLists, MovedTable, TrendCard } from '@/components/supply/SupplyClient';

// 最新の数字だけをページ作成時に出す。推移と一覧はブラウザで読む。費用を抑えるため、作り直しは1日に1回まで
export const revalidate = 86400;

const getNow = async () => {
  const res = await fetch(`${server}/supply/now.json`, { next: { revalidate: 86400 } });
  if (res.status === 404) return null;
  // 一時的な失敗は例外にする（前に作ったページがそのまま使われる）
  if (!res.ok) throw new Error(`supply/now.json: HTTP ${res.status}`);
  return res.json();
};
const nf = (n) => n.toLocaleString('ja-JP');
const ymd = (s) => s.split('-').map(Number);
const ja = (s) => `${ymd(s)[0]}年${ymd(s)[1]}月${ymd(s)[2]}日`;
const jaM = (s) => `${ymd(s)[0]}年${ymd(s)[1]}月`;

export async function generateMetadata() {
  const title = '薬の供給不足の推移【限定出荷・供給停止】';
  const d = await getNow();
  const description = d
    ? `${ja(d.date)}時点の限定出荷は${nf(d.now[0])}品目、供給停止は${nf(d.now[1])}品目。${jaM(d.first)}からの推移と、改善・悪化した成分、薬ごとの出荷状況の移り変わりが分かります。`
    : '医療用医薬品の限定出荷・供給停止の推移です。';
  return { title, description, openGraph: { title, description }, alternates: { canonical: 'https://statja.com/supply' } };
}

export default async function SupplyPage() {
  const d = await getNow();
  if (!d) notFound();
  const a = d.was[0] + d.was[1];
  const b = d.now[0] + d.now[1];
  const p = (b / a - 1) * 100;
  const names = (L) => L.slice(0, 3).map((r) => `<<${r.n}|/ndb/prescription/sum_${r.id}>>（${r.a[1]}品目中${r.a[0]}→${r.b[1]}品目中${r.b[0]}）`).join('、');
  return (
    <Layout bare>
      <div className='st-page'>
        <Breadcrumb items={[{ name: 'トップ', href: '/' }, { name: '薬の供給不足の推移' }]} />
        <h1 className='st-h1'>薬の供給不足の推移【限定出荷・供給停止】</h1>
        <LeadBox
          title={`${ja(d.date)}時点の要点`}
          lines={[
            `供給不足（限定出荷と供給停止）の薬は**${nf(b)}品目**で、${jaM(d.first)}の${nf(a)}品目から${Math.abs(p).toFixed(0)}%${p < 0 ? '減りました' : '増えました'}。全体は${nf(d.now[3])}品目です。`,
            d.better.length > 0 && `改善が大きい成分は、${names(d.better)}です。`,
            d.worse.length > 0 && `悪化が大きい成分は、${names(d.worse)}です。`,
          ].filter(Boolean)}
        />
        <KpiRow
          items={[
            { label: '限定出荷', value: nf(d.now[0]), unit: '品目', note: `${jaM(d.first)}は${nf(d.was[0])}` },
            { label: '供給停止', value: nf(d.now[1]), unit: '品目', note: `${jaM(d.first)}は${nf(d.was[1])}` },
            { label: '合計の増減', value: `${p > 0 ? '+' : ''}${p.toFixed(0)}`, unit: '%', note: `${jaM(d.first)}と比較` },
            { label: '別枠：薬価削除', value: nf(d.now[2]), unit: '品目', note: '販売終了へ。供給不足に数えない' },
          ]}
        />
        <TrendCard panel={d.panel} first={d.first} />
        <div className='st-two' style={{ marginTop: 16 }}>
          <section className='st-card' id='better'>
            <h2 className='st-h2'>改善した成分</h2>
            <p className='sp-note'>供給不足の品目数／全品目数</p>
            <MovedTable rows={d.better} first={d.first} />
          </section>
          <section className='st-card' id='worse'>
            <h2 className='st-h2'>悪化した成分</h2>
            <p className='sp-note'>供給不足の品目数／全品目数</p>
            <MovedTable rows={d.worse} first={d.first} />
          </section>
        </div>
        <section className='st-card' id='impact'>
          <h2 className='st-h2'>処方数でみた影響の大きい成分</h2>
          <p className='sp-note'>
            「影響を受ける割合」は、2024年度の処方数のうち、いま供給不足の品目が占めていた割合です。錠剤・カプセルで、処方数の9割以上を品目に割り当てられた成分だけを比べています。
          </p>
          <ImpactTable rows={d.impact} />
        </section>
        <LatestLists />
        <p className='st-source'>
          出典：厚生労働省「医療用医薬品供給状況」「NDBオープンデータ」を加工して作成。過去の供給状況の一部は、ウェブアーカイブに残っていた同じ資料を使っています。受診や薬の変更の判断は、医師・薬剤師に相談してください。
          <a href='https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/kenkou_iryou/iryou/kouhatu-iyaku/04_00003.html'>元のデータ</a>
        </p>
      </div>
    </Layout>
  );
}

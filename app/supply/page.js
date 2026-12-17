import { notFound } from 'next/navigation';
import { Layout } from '@/components/layout';
import Breadcrumb from '@/components/Breadcrumb';
import { server } from '@/components/config';
import SupplyFoot from '@/components/supply/SupplyFoot';
import { SupplyMain } from '@/components/supply/SupplyClient';
import { jaDate, jaMonth } from '@/components/supply/status';

// ページ作成時の数字で出し、推移・一覧と最新の数字はブラウザで読む。費用を抑えるため、作り直しは1日に1回まで
export const revalidate = 86400;

const getNow = async () => {
  const res = await fetch(`${server}/supply/now.json`, { next: { revalidate: 86400 } });
  if (res.status === 404) return null;
  // 一時的な失敗は例外にする（前に作ったページがそのまま使われる）
  if (!res.ok) throw new Error(`supply/now.json: HTTP ${res.status}`);
  return res.json();
};
const nf = (n) => n.toLocaleString('ja-JP');

export async function generateMetadata() {
  const title = '薬の供給不足の推移【限定出荷・供給停止】';
  const d = await getNow();
  const description = d
    ? `${jaDate(d.date)}時点の限定出荷は${nf(d.now[0])}品目、供給停止は${nf(d.now[1])}品目。${jaMonth(d.first)}からの推移と、改善・悪化した薬、薬ごとの出荷状況の移り変わりが分かります。`
    : '医療用医薬品の限定出荷・供給停止の推移です。';
  return { title, description, openGraph: { title, description }, alternates: { canonical: 'https://statja.com/supply' } };
}

export default async function SupplyPage() {
  const d = await getNow();
  if (!d) notFound();
  const { list, change, ...initial } = d; // 大きい一覧は、ページに埋め込まずブラウザで読む
  return (
    <Layout bare>
      <div className='st-page'>
        <Breadcrumb items={[{ name: 'トップ', href: '/' }, { name: '薬の供給不足の推移' }]} />
        <h1 className='st-h1'>薬の供給不足の推移【限定出荷・供給停止】</h1>
        <SupplyMain initial={initial} />
        <SupplyFoot />
      </div>
    </Layout>
  );
}

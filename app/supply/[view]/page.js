import { Layout } from '@/components/layout';
import Breadcrumb from '@/components/Breadcrumb';
import SupplyFoot from '@/components/supply/SupplyFoot';
import { SupplyView } from '@/components/supply/SupplyClient';
import { VIEWS } from '@/components/supply/views';

// 中身はブラウザで読むので、ページは作り置きのまま（作り直しの費用がかからない）
export const dynamicParams = false;
export const revalidate = false;
export const generateStaticParams = () => Object.keys(VIEWS).map((view) => ({ view }));

export async function generateMetadata({ params }) {
  const { view } = await params;
  const { title, lead: description } = VIEWS[view];
  return { title, description, openGraph: { title, description }, alternates: { canonical: `https://statja.com/supply/${view}` } };
}

export default async function SupplyViewPage({ params }) {
  const { view } = await params;
  const v = VIEWS[view];
  return (
    <Layout bare>
      <div className='st-page'>
        <Breadcrumb items={[{ name: 'トップ', href: '/' }, { name: '薬の出荷調整・供給停止', href: '/supply' }, { name: v.name }]} />
        <h1 className='st-h1'>{v.title}</h1>
        <p className='sp-note'>{v.lead}</p>
        <SupplyView view={view} />
        <SupplyFoot view={view} />
      </div>
    </Layout>
  );
}

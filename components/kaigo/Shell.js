import { Layout } from '@/components/layout';
import Breadcrumb from '@/components/Breadcrumb';
import { SOURCE } from './data';

export default function Shell({ crumbs = [], title, children }) {
  return (
    <Layout bare>
      <div className='st-page'>
        <Breadcrumb items={[{ name: 'トップ', href: '/' }, crumbs.length ? { name: '介護の統計', href: '/kaigo' } : { name: '介護の統計' }, ...crumbs]} />
        <h1 className='st-h1'>{title}</h1>
        {children}
        <p className='st-source'>
          {SOURCE}
          <a href='https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/hukushi_kaigo/kaigo_koureisha/nintei/index_00009.html'>元のデータ</a>
        </p>
      </div>
    </Layout>
  );
}

export const meta = (title, description, path) => ({
  title,
  description,
  openGraph: { title, description },
  alternates: { canonical: `https://statja.com${path}` },
});

import { Layout } from '@/components/layout';
import Breadcrumb from '@/components/Breadcrumb';

export default function Shell({ crumbs = [], title, children }) {
  const top = '家計の支出ランキング';
  return (
    <Layout bare>
      <div className='st-page'>
        <Breadcrumb items={[{ name: 'トップ', href: '/' }, crumbs.length ? { name: top, href: '/kakei' } : { name: top }, ...crumbs]} />
        <h1 className='st-h1'>{title}</h1>
        {children}
        <section className='st-card'>
          <h2 className='st-h2'>数字の見方</h2>
          <ul className='kg-note' style={{ paddingLeft: 18, margin: 0 }}>
            <li>2人以上の世帯が、1年間に使った金額の平均です。1人暮らしは入っていません。</li>
            <li>市の数字は県全体ではなく、都道府県庁のある市（東京は23区）と、川崎・相模原・浜松・堺・北九州の5市のものです。浜松市と堺市は2008年から、相模原市は2013年からです。</li>
            <li>調べる世帯の数が限られるため、市の金額は年によって大きく動くことがあります。3年平均もあわせてご覧ください。</li>
            <li>金額は、その年の値段のままです。値上がりで増えた分も含みます。量が増えたとは限りません。</li>
            <li>1985〜1999年の全国の数字は、農林漁業の世帯を除いた集計です。2000年からの数字とは対象が少し違います。</li>
            <li>2018年に調査の家計簿の形が変わったため、その前後の差には、調べ方の違いも含まれます。</li>
          </ul>
        </section>
        <p className='st-source'>
          出典：総務省「家計調査」（家計収支編・二人以上の世帯・品目分類）を加工して作成。
          <a href='https://www.stat.go.jp/data/kakei/'>元の調査</a>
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

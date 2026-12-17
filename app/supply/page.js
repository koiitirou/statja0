import { Layout } from '@/components/layout';
import Breadcrumb from '@/components/Breadcrumb';
import SupplyFoot from '@/components/supply/SupplyFoot';
import { SupplyMain } from '@/components/supply/SupplyClient';

// 出荷状況の数字はすべてブラウザで最新のものを読む。ページは作り直さない（時間での作り直しも無し）
export const dynamic = 'force-static';

const title = '薬の出荷調整・供給停止の一覧と推移【限定出荷・出荷停止】';
const description =
  '医療用医薬品の出荷調整（限定出荷）・供給停止（出荷停止）の品目数を毎日更新。推移と、出荷改善・悪化した薬、薬ごとの出荷状況の移り変わりが分かります。';
export const metadata = { title, description, openGraph: { title, description }, alternates: { canonical: 'https://statja.com/supply' } };

export default function SupplyPage() {
  return (
    <Layout bare>
      <div className='st-page'>
        <Breadcrumb items={[{ name: 'トップ', href: '/' }, { name: '薬の出荷調整・供給停止' }]} />
        <h1 className='st-h1'>薬の出荷調整・供給停止の一覧と推移【限定出荷・出荷停止】</h1>
        <SupplyMain />
        <section className='st-card' id='words'>
          <h2 className='st-h2'>出荷調整・限定出荷・供給停止・出荷停止の違い</h2>
          <dl className='sp-words'>
            <dt>出荷調整（限定出荷）</dt>
            <dd>出荷は続いていますが、すべての注文には応じられない状態です。「出荷調整」は広く使われている呼び名で、厚生労働省の資料の区分名は「限定出荷」です。理由は、自社の事情、他社品の影響、その他に分かれます。</dd>
            <dt>供給停止（出荷停止）</dt>
            <dd>供給が止まっている状態です。「出荷停止」と呼ばれることもあります。販売をやめる「販売中止」とは別です。このページでは、出荷調整と供給停止を合わせて「供給不足」と呼びます。</dd>
            <dt>出荷改善</dt>
            <dd>出荷調整や供給停止だった品目が、通常出荷に戻ることです。薬ごとの比較では、供給不足の品目の割合が下がったことを指します。</dd>
          </dl>
        </section>
        <SupplyFoot />
      </div>
    </Layout>
  );
}

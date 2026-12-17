import Link from 'next/link';
import { SOURCE_URL } from './status';
import { VIEWS } from './views';

/** /supply とその下のページで共通の、ほかのページへのリンクと出典 */
export default function SupplyFoot({ view }) {
  return (
    <>
      <ul className='sp-links'>
        {view && <li><Link prefetch={false} href='/supply'>薬の出荷調整・供給停止</Link></li>}
        {Object.entries(VIEWS).filter(([k]) => k !== view).map(([k, v]) => <li key={k}><Link prefetch={false} href={`/supply/${k}`}>{v.name}</Link></li>)}
      </ul>
      <p className='st-source'>
        出典：厚生労働省「医療用医薬品供給状況」「NDBオープンデータ」を加工して作成。過去の供給状況の一部は、ウェブアーカイブに残っていた同じ資料を使っています。受診や薬の変更の判断は、医師・薬剤師に相談してください。
        <a href={SOURCE_URL}>元のデータ</a>
      </p>
    </>
  );
}

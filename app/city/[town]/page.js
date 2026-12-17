import { notFound } from 'next/navigation';
import CityTownClient from './CityTownClient';
import { server } from '@/components/config';
import cit_path from '@/components/cit_path/cit_path.json';

var array4 = [];
Object.keys(cit_path.refs).forEach((v, i) => {
  array4.push(cit_path.refs[v]);
});

export async function generateStaticParams() {
  return array4.map((item) => ({
    town: item.params.town,
  }));
}

export async function generateMetadata({ params }) {
  const { town } = await params;
  const ref1 = array4.find((v) => v.params.town === town);
  const name1 = ref1 ? ref1.params.nam : town;
  return {
    title: name1 + '統計の市区町村ランキング一覧',
    description:
      name1 +
      '統計に関する市区町村ランキング・データを1ページに総まとめ。推移や前年比が一目で分かる表とグラフがあります。',
    openGraph: {
      title: name1 + '統計の市区町村ランキング一覧',
      description:
        name1 +
        '統計に関する市区町村ランキング・データを1ページに総まとめ。推移や前年比が一目で分かる表とグラフがあります。',
    },
    alternates: { canonical: `https://statja.com/city/${town}` },
  };
}

export const revalidate = false; // 作り直さない（データ更新時はデプロイで反映）
export const dynamicParams = true;

export default async function CityTownPage({ params }) {
  const { town } = await params;

  // 一覧に無い名前（市区町村コードなど）は 404 にする（前はデータが無くて 500 になっていた）
  if (!array4.some((v) => v.params.town === town)) notFound();
  const res1 = await fetch(`${server}/citcur/${town}.json`, { next: { revalidate: false } });
  if (res1.status === 404) notFound();
  if (!res1.ok) throw new Error(`citcur/${town}.json: HTTP ${res1.status}`);
  // ref（全市区町村の名簿）はページでは使っていないので入れない
  const json1 = { cur: (await res1.json()).cur };

  return <CityTownClient json1={json1} town={town} array4={array4} />;
}

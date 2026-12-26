import { server } from '@/components/config';
import pop_path0 from '@/components/pop/pop_path.json';
import pop_path11 from '@/components/pop/jpop_path1.json';
import pop_path12 from '@/components/pop/jpop_path2.json';
import wor_path from '@/components/wor/wor_path.json';
import { notFound } from 'next/navigation';
import PyramidClient from './PyramidClient';
import { pyramidInsight } from '@/components/data/function/world_insight';

const pop_path = pop_path0.concat(pop_path11).concat(pop_path12);

export const dynamic = 'force-static';
export const dynamicParams = true;

export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }) {
  const { iso2 } = await params;
  const res3 = pop_path.find((v) => v.params.iso2 == iso2);
  if (!res3) {
    return { title: '人口ピラミッド' };
  }
  var con_name = '';
  if (res3.params.cl == 'sh') {
    con_name = res3.params.jpni + '　' + res3.params.kata;
  } else {
    con_name = res3.params.jpni;
  }

  try {
    const res1 = await fetch(`${server}/yr5out/${iso2}.json`);
    const res2 = await res1.json();
    const e0 = res2;
    const d0 = e0[0];
    const l0 = e0[e0.length - 1];
    return {
      title: con_name + 'の人口ピラミッド【' + d0.yrs + '~' + l0.yrs + '年】',
      description:
        con_name +
        'の人口ピラミッド(5歳階級)、総人口推移、区分人口推移(年少人口、生産年齢人口、高齢者人口)の、' +
        d0.yrs +
        '~' +
        l0.yrs +
        '年の推移データをまとめました。',
      openGraph: {
        title: con_name + 'の人口ピラミッド【' + d0.yrs + '~' + l0.yrs + '年】',
        description:
          con_name +
          'の人口ピラミッド(5歳階級)、総人口推移、区分人口推移のデータをまとめました。',
      },
      alternates: { canonical: `https://statja.com/pyramid/${iso2}` },
    };
  } catch (e) {
    return {
      title: con_name + 'の人口ピラミッド',
    };
  }
}

export default async function PyramidPage({ params }) {
  const { iso2 } = await params;
  const res3 = pop_path.find((v) => v.params.iso2 == iso2);
  if (!res3) notFound();
  const con_name = res3.params.cl == 'sh' ? res3.params.jpni + '　' + res3.params.kata : res3.params.jpni;

  const res1 = await fetch(`${server}/yr5out/${iso2}.json`);
  // データが無いものは 404。一時的な失敗は例外にして、404 のページを保存させない
  if (res1.status === 404) notFound();
  if (!res1.ok) throw new Error(`yr5out/${iso2}.json ${res1.status}`);
  const res2 = await res1.json();
  if (!Array.isArray(res2) || !res2.length) notFound();

  // パンくず：世界は国のページ、都道府県は全国、市区町村は都道府県（区は市も）をたどれるようにする
  const p = res3.params;
  const pyr = (x, label) => ({ name: `${label}の人口ピラミッド`, href: `/pyramid/${x.params.iso2}` });
  const breadcrumbItems = [{ name: 'トップ', href: '/' }];
  if (p.cl == 'wo') {
    breadcrumbItems.push({ name: '世界ランキング', href: '/world' });
    if (wor_path.country[iso2]) breadcrumbItems.push({ name: p.jpni, href: `/country/${iso2}` });
  } else if (p.cl == 'jp') {
    breadcrumbItems.push({ name: '都道府県ランキング', href: '/prefecture' });
    if (iso2 != '0') breadcrumbItems.push(pyr(pop_path11[0], '全国'));
  } else {
    breadcrumbItems.push({ name: '市区町村ランキング', href: '/city' });
    const pref = pop_path11.find((v) => v.params.jpni == p.jpni);
    if (pref) breadcrumbItems.push(pyr(pref, p.jpni));
    const city = p.kata.includes(' ') && pop_path12.find((v) => v.params.jpni == p.jpni && v.params.kata == p.kata.split(' ')[0]);
    if (city) breadcrumbItems.push(pyr(city, city.params.kata));
  }
  breadcrumbItems.push({ name: `${p.cl == 'sh' ? p.kata : con_name}の人口ピラミッド` });

  // 要点の文章と年の範囲だけページに入れる。各年の人口（推移）はブラウザで GCS から読む
  return (
    <PyramidClient
      iso2={iso2}
      span={[res2[0].yrs, res2[res2.length - 1].yrs]}
      insight={pyramidInsight(res2, con_name)}
      res3={res3}
      con_name={con_name}
      breadcrumbItems={breadcrumbItems}
      country={res3.params.cl == 'wo' && !!wor_path.country[iso2]}
    />
  );
}

import { notFound } from 'next/navigation';
import { server } from '@/components/config';
import HospitalDetailClient from './HospitalDetailClient';
import array4 from '@/public/comp/data/link/hospital_ssg_list.json';
import JsonLd from '@/components/JsonLd';
import { hospitalInsight } from '@/components/data/function/hospital_insight';

export const dynamic = 'force-static';
export const dynamicParams = true;

export async function generateStaticParams() {
  return array4.map((s) => ({
    hospital: s.params.hospital,
  }));
}

export async function generateMetadata({ params }) {
  const { hospital } = await params;
  const res = await fetch(`${server}/hospital3/${hospital}_ssg.json`, { next: { revalidate: false } });
  if (!res.ok) return { title: '病院' };
  const ssg2 = await res.json();
  const hName = ssg2.def.hospital;
  const title1 = `${hName}の手術件数・入院数・治療実績ランキング${ssg2.def.time_list2[0]}〜${ssg2.def.time_list2[ssg2.def.time_list2.length - 1]}`;
  const ins = hospitalInsight(ssg2);
  const desc0 = `${hName}の入院数(月平均)・手術件数・治療実績・在院日数・その他基本情報をDPCオープンデータをもとにまとめています。ランキング順位は全国、都道府県別に集計しています。`;
  // 数字入りの説明（作れないときは定型文）
  const desc1 = ins.plain ? `${hName}：${ins.plain}`.slice(0, 300) : desc0;
  return {
    title: title1,
    description: desc1,
    openGraph: { title: title1, description: desc1 },
    alternates: { canonical: `https://statja.com/hospital/${hospital}` },
  };
}

export default async function HospitalDetailPage({ params }) {
  const { hospital } = await params;
  const res = await fetch(`${server}/hospital3/${hospital}_ssg.json`, { next: { revalidate: false } });
  if (!res.ok) notFound();
  const ssg2 = await res.json();
  // 同じ都道府県で入院の多い病院（一覧全体をブラウザに送らないよう、ここで6件に絞る）
  const near = array4
    .filter((s) => s.params.td_sq == ssg2.def.td_sq && s.params.hospital != hospital)
    .sort((a, b) => Number(b.params.apn) - Number(a.params.apn))
    .slice(0, 6)
    .map(({ params: p }) => ({ id: p.hospital, name: p.hsn, apn: p.apn }));

  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'MedicalOrganization',
          name: ssg2.def.hospital,
          url: `https://statja.com/hospital/${hospital}`,
          description: `${ssg2.def.hospital}の手術件数・入院数・治療実績ランキング`,
        }}
      />
      <HospitalDetailClient ssg2={ssg2} hospital1={hospital} near={near} />
    </>
  );
}

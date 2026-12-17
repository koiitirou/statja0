'use client';
import { Layout } from '@/components/layout';
import { Box, Typography } from '@mui/material';
import { useMemo } from 'react';
import dynamic from 'next/dynamic';
import Breadcrumb from '@/components/Breadcrumb';
import { KpiRow, LeadBox, Tag } from '@/components/ui';
import { GcsWait, loadGcs, useGcs } from '@/components/data/gcs';
import CsvButtons from '@/components/CsvButtons';
import DrugSupply, { SupplyLine } from '@/components/supply/DrugSupply';
import { useSupply } from '@/components/supply/data';
import Guard from '@/components/supply/Guard';
import { isDrugFile, summarize, withDays } from '@/components/supply/status';
import { drugAgeRows, drugPrefRows, drugYearRows } from '@/components/data/function/ndb_csv';

const Windowed = dynamic(
  () => import('@/components/data/function/prescription_windowed'),
  { ssr: false }
);
const Pyramid2 = dynamic(
  () => import('@/components/data/function/Prescription_pyramid'),
  { ssr: false }
);

export default function PrescriptionClient({ id2, def = {}, insight, con_name, breadcrumbItems }) {
  // 見出しと要点はページ作成時に出す。推移のデータ（グラフ・CSV）はブラウザで GCS から読む
  const path = `prescription/${id2}.json`;
  const res2 = useGcs(path);
  const full = () => loadGcs(path);
  // 出荷状況はページに入れず、いつもブラウザで最新のものを読む
  const got = useSupply(def.dc2 ? `drug/${def.dc2}` : null);
  const days = useSupply(def.dc2 ? 'days' : null);
  const live = useMemo(() => {
    if (got === undefined || days === undefined) return undefined;
    return isDrugFile(got) ? withDays(got, days) : null;
  }, [got, days]);
  const cur = live ? summarize(live) : null;
  const own = cur && def.ei2 === 'ind' ? cur.items.find((x) => x.id === def.i_1) : undefined;
  return (
    <Layout bare>
      <Box className='st-page'>
        {breadcrumbItems && <Breadcrumb items={breadcrumbItems} />}
        <Windowed />
        <Typography variant='h1'>{con_name}の処方数・売上・薬価の推移</Typography>
        <Box>
          <Tag>処方薬</Tag>
          {def.kbd && <Tag tone='grey'>{def.kbd}</Tag>}
          {def.cls && <Tag tone='grey'>{def.cls}</Tag>}
          {def.enm && <Tag tone='grey'>{def.enm}</Tag>}
        </Box>
        <Guard>
          <SupplyLine cur={cur} own={own} name={con_name} />
        </Guard>
        <LeadBox title={`${insight.year}年度の要点`} lines={insight.lead} id='lead' />
        <KpiRow items={insight.kpi} />
        <CsvButtons
          items={[
            { label: '年度の推移', filename: `${con_name}_${def.kbd || ''}_年度推移.csv`, rows: () => full().then(drugYearRows) },
            { label: '年齢・男女別', filename: `${con_name}_${def.kbd || ''}_年齢男女別.csv`, rows: () => full().then(drugAgeRows) },
            { label: '都道府県別', filename: `${con_name}_${def.kbd || ''}_都道府県別.csv`, rows: () => full().then(drugPrefRows) },
          ]}
        />
        <LeadBox title='推移の要点' lines={insight.trend} id='lead-trend' />
        <Box className='st-card'>
          {res2 ? <Pyramid2 res2={res2} con_name={con_name} /> : <GcsWait data={res2} height={4800} />}
        </Box>
        <Guard>
          <DrugSupply cur={cur} gid={def.dc2} own={own} name={con_name} d={live} />
        </Guard>
      </Box>
    </Layout>
  );
}

'use client';
import { Layout } from '@/components/layout';
import Pr2_link from '@/components/data/function/pr2_link';
import Pr2_windowed from '@/components/data/function/pr2_windowed';
import { Box, Typography } from '@mui/material';
import theme from '@/theme';
import ref2 from '@/components/prefecture_list2.json';
import Breadcrumb from '@/components/Breadcrumb';

export default function PrefectureLnkClient({ json1, lnk, array4 }) {
  const ref1_raw = array4.find((v) => v.params.lnk == lnk)?.params;
  if (!ref1_raw) return null;
  const ref1 = { ...ref1_raw, ln2: ref1_raw.lnk };
  
  return (
    <Layout bare>
      <Box className='st-page'>
        <Breadcrumb items={[{ name: 'トップ', href: '/' }, { name: '都道府県ランキング', href: '/prefecture' }, { name: ref1.nam }]} />
        <Box className='st-card st-searchtop'>
          <Pr2_windowed />
        </Box>
        <Pr2_link ref1={ref1} json1={json1} array4={array4} ref2={ref2} />
          <p className='st-source'>出典：「政府統計の総合窓口(e-Stat)」</p>
      </Box>
    </Layout>
  );
}

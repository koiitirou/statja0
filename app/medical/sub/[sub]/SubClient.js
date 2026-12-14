'use client';
import { useEffect, useMemo, useState } from 'react';
import { server } from '@/components/config';
import { Layout } from '@/components/layout';
import { Box, Typography } from '@mui/material';
import dynamic from 'next/dynamic';
import theme from '@/theme';
import Breadcrumb from '@/components/Breadcrumb';

const Windowed = dynamic(() => import('@/components/data/function/medical_windowed'), { ssr: false });
const CategoryView = dynamic(() => import('@/components/data/function/medical_category'), { ssr: false });

export default function SubClient({ res, bnm, sub, breadcrumbItems }) {
  // ページには最新2年分だけが入っている。全年度の値は、開いた人のブラウザが GCS から読む。
  const [full, setFull] = useState(null);
  useEffect(() => {
    let on = true;
    fetch(`${server}/medical_sub/${res.def.sub}.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => on && j && setFull(j))
      .catch(() => {});
    return () => { on = false; };
  }, [res.def.sub]);
  const light = useMemo(() => {
    const n = res.def.years.length;
    const pad = (a) => (a && a.length < n ? Array(n - a.length).fill(null).concat(a) : a);
    return { ...res, rows: res.rows.map((r) => ({ ...r, v: pad(r.v), t: pad(r.t) })) };
  }, [res]);
  const data = full || light;
  return (
    <Layout>
      <Box sx={{ p: 1, maxWidth: '1300px', width: 'auto', margin: 'auto' }}>
        <Box sx={{ [theme.breakpoints.up('md')]: { width: '67%', margin: 'auto' } }}>
          {breadcrumbItems && <Breadcrumb items={breadcrumbItems} />}
          <Windowed />
          <Typography variant='h1' sx={{ background: '#eef1fd', padding: '8px 12px', borderRadius: '10px' }}>
            {bnm}（{sub}）の算定回数ランキング・推移
          </Typography>
          <CategoryView res={data} sec={bnm} />
        </Box>
      </Box>
    </Layout>
  );
}

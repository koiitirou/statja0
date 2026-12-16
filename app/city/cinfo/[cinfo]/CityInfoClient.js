'use client';
import { Layout } from '@/components/layout';
import { Box, Typography } from '@mui/material';
import theme from '@/theme';
import Cit_windowed from '@/components/data/function/cit_windowed';
import Retable from '@/components/data/function/city_retable_cinfo';
import Breadcrumb from '@/components/Breadcrumb';

export default function CityInfoClient({ res2, th_prefec }) {
  const ssg1 = res2;
  const columns = ssg1.columns;
  const data = ssg1.data;
  const category1 = ssg1.category;
  const title1 = th_prefec ? th_prefec.jln + 'の統計ランキング' : '統計ランキング';
  const description1 = th_prefec
    ? th_prefec.jln +
      'の統計データランキング・年次推移をまとめました。データの詳細・順位・前年比がわかるページへリンクしています。'
    : '';

  function NumberSort1(rowA, rowB, id, desc) {
    let a = Number(rowA.values[id]);
    let b = Number(rowB.values[id]);

    if (a > b) return 1;
    if (a < b) return -1;
    return 0;
  }
  function NumberSort2(rowA, rowB, id, desc) {
    let a = Number(rowA.values[id][0]);
    let b = Number(rowB.values[id][0]);

    if (a > b) return 1;
    if (a < b) return -1;
    return 0;
  }
  columns[1].sortType = NumberSort1;
  columns[2].sortType = NumberSort2;
  return (
    <Layout bare>
      <Box className='st-page'>
        <Breadcrumb items={[{ name: 'トップ', href: '/' }, { name: '市区町村ランキング', href: '/city' }, { name: th_prefec ? th_prefec.jln : '統計ランキング' }]} />
        <Box className='st-card st-searchtop'>
          <Cit_windowed />
        </Box>
        <h1 className='st-h1'>{title1}</h1>
        <div className='st-lead'>
          <p>{description1}</p>
        </div>
        <Box className='st-card st-legacy'>
          <Retable data={data} columns={columns} category1={category1} th_prefec={th_prefec} />
        </Box>
      </Box>
    </Layout>
  );
}

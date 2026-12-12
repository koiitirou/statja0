'use client';
import { Box } from '@mui/material';
import { Layout } from '@/components/layout';
import Retable from '@/components/data/function/retable';
import Breadcrumb from '@/components/Breadcrumb';
import Search_dpc from '@/components/data/function/search_dpc';

export default function DpcDidClient({ breadcrumbItems, ...props }) {
  return (
    <Layout bare>
      <Box className='st-page'>
        {breadcrumbItems && <Breadcrumb items={breadcrumbItems} />}
        <Search_dpc />
        <Retable {...props} />
      </Box>
    </Layout>
  );
}

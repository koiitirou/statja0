'use client';
import { Box } from '@mui/material';
import { Layout } from '@/components/layout';
import Retable from '@/components/data/function/retable';
import Breadcrumb from '@/components/Breadcrumb';

export default function DpcAltDetailClient({ breadcrumbItems, ...props }) {
  return (
    <Layout bare>
      <Box className='st-page'>
        {breadcrumbItems && <Breadcrumb items={breadcrumbItems} />}
        <Retable {...props} />
      </Box>
    </Layout>
  );
}

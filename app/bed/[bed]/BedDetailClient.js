'use client';
import { Box } from '@mui/material';
import { Layout } from '@/components/layout';
import Mdc from '@/components/data/function/mdc';
import Breadcrumb from '@/components/Breadcrumb';

export default function BedDetailClient({ ssg2, columns1, category1, category2, mdc1, path2, breadcrumbItems }) {
  var path1 = [];
  var this_path1 = [{ params: { mdc: path2.params.mdc, mdn: '病院' } }];

  return (
    <Layout bare>
      <Box className='st-page'>
        {breadcrumbItems && <Breadcrumb items={breadcrumbItems} />}
        <Mdc
          ssg2={ssg2}
          columns1={columns1}
          category1={category1}
          category2={category2}
          mdc1={mdc1}
          path1={path1}
          this_path1={this_path1}
        />
      </Box>
    </Layout>
  );
}

'use client';
// CSV ダウンロードのボタン列。押したときに初めて中身を作る（必要ならデータもそのとき読む）。
import { useState } from 'react';
import { Box } from '@mui/material';
import FileDownloadOutlinedIcon from '@mui/icons-material/FileDownloadOutlined';
import { tokens } from '@/theme';
import { downloadCsv } from '@/lib/csv';

/** items: [{ label, filename, rows: () => 二次元配列 | Promise }] */
export default function CsvButtons({ items }) {
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(false);
  const run = async (it) => {
    setBusy(it.label);
    setError(false);
    try {
      downloadCsv(it.filename, await it.rows());
    } catch (e) {
      setError(true);
    } finally {
      setBusy(null);
    }
  };
  return (
    <Box id='csv' sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, mt: 1.5 }}>
      <Box component='span' sx={{ fontSize: 13, color: tokens.sub }}>
        CSVダウンロード（無料）
      </Box>
      {items.map((it) => (
        <Box
          component='button'
          type='button'
          key={it.label}
          disabled={busy !== null}
          onClick={() => run(it)}
          sx={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 0.5,
            minHeight: 36,
            px: 1.5,
            font: 'inherit',
            fontSize: 13,
            fontWeight: 600,
            color: tokens.primary,
            bgcolor: '#fff',
            border: `1px solid ${tokens.border}`,
            borderRadius: '8px',
            cursor: 'pointer',
            '&:hover': { bgcolor: tokens.primarySoft },
            '&:disabled': { opacity: 0.6, cursor: 'default' },
          }}
        >
          <FileDownloadOutlinedIcon sx={{ fontSize: 17 }} />
          {busy === it.label ? '準備中…' : it.label}
        </Box>
      ))}
      {error && (
        <Box component='span' role='alert' sx={{ fontSize: 13, color: '#b42318' }}>
          データを読み込めませんでした。時間をおいてもう一度お試しください。
        </Box>
      )}
    </Box>
  );
}

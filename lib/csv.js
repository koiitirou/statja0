// CSV の作成とダウンロード（ブラウザで動く。サーバーには何も送らない）。

/** rows: 二次元配列。null / undefined は空欄にする */
export const toCsv = (rows) =>
  rows
    .map((r) =>
      r
        .map((c) => {
          const s = String(c == null ? '' : c);
          return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(','),
    )
    .join('\r\n');

/** Excel で文字化けしないよう BOM を付けて保存する */
export const downloadCsv = (filename, rows) => {
  const blob = new Blob(['﻿' + toCsv(rows)], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.replace(/[\\/:*?"<>|]/g, '_');
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

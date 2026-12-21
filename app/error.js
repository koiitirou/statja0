'use client';
// ページの中でエラーが起きたときの画面。
// 本番を更新した直後は、開いたままのタブが古い部品（チャンク）を読みに行って失敗することがある。
// その場合は1回だけ自動で読み込み直す。それ以外は、読み込み直すボタンとエラーの内容を出す。
import { useEffect } from 'react';

const KEY = 'st-reloaded-at';
const isChunk = (e) => /ChunkLoadError|Loading chunk|Loading CSS chunk|Failed to fetch dynamically imported module|Importing a module script failed/i.test(`${e?.name || ''} ${e?.message || ''}`);

export default function Error({ error, reset }) {
  useEffect(() => {
    if (!isChunk(error)) return;
    try {
      const last = Number(sessionStorage.getItem(KEY) || 0);
      if (Date.now() - last < 60000) return; // 読み込み直しても直らないときは繰り返さない
      sessionStorage.setItem(KEY, String(Date.now()));
    } catch (e) {
      return;
    }
    window.location.reload();
  }, [error]);

  return (
    <div className='st-page' style={{ padding: '48px 16px', maxWidth: 640, margin: '0 auto' }}>
      <h1 className='st-h1'>ページを表示できませんでした</h1>
      <p>通信の状態やサイトの更新のタイミングで、一時的に起きることがあります。読み込み直すと直ることが多いです。</p>
      <p style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <button type='button' className='st-btn' onClick={() => window.location.reload()}>ページを読み込み直す</button>
        <button type='button' className='st-btn' onClick={() => reset()}>もう一度表示する</button>
      </p>
      <p className='st-note' style={{ wordBreak: 'break-all' }}>
        エラーの内容：{error?.name || 'Error'}: {String(error?.message || '').slice(0, 300)}
        {error?.digest ? `（${error.digest}）` : ''}
      </p>
    </div>
  );
}

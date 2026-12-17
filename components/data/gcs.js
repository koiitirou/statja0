'use client';
// 推移（何年分も）のデータは、ページに埋め込まず GCS からブラウザで読む（当年の分だけページに入れる）。
import { useEffect, useState } from 'react';
import { server } from '@/components/config';

const cache = new Map();

/** path（例：prescription/sum_xxx.json）を読む。同じものは1回だけ取りにいく */
export function loadGcs(path) {
  if (!cache.has(path)) {
    const job = fetch(`${server}/${path}`).then((r) => {
      if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
      return r.json();
    });
    job.catch(() => cache.delete(path)); // 失敗したら次に取り直す
    cache.set(path, job);
  }
  return cache.get(path);
}

/** 戻り値：undefined 読み込み中 / null 無い・失敗 / データ。path が無ければ読まない */
export function useGcs(path) {
  const [state, setState] = useState({ path: null, data: undefined });
  useEffect(() => {
    if (!path) return undefined;
    let alive = true;
    loadGcs(path)
      .catch(() => null)
      .then((data) => alive && setState({ path, data }));
    return () => {
      alive = false;
    };
  }, [path]);
  return state.path === path ? state.data : undefined;
}

/** 読み込み中・失敗の表示。読み込み中は中身と同じくらいの高さを取っておき、あとから中身が出ても画面が大きく動かないようにする */
export function GcsWait({ data, height = 400 }) {
  return (
    <div className='sp-wait' style={{ minHeight: data === null ? undefined : height }}>
      {data === null ? 'データを読み込めませんでした。時間をおいて開き直してください。' : '読み込み中…'}
    </div>
  );
}

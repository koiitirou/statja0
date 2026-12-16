'use client';
import { useEffect, useState } from 'react';

/**
 * 検索欄の一覧（数十〜数百KB）を、触れたときに初めて読むための部品。
 * load: 一覧を読む関数、empty: 読む前の値
 */
export function lazyList(load, empty) {
  let job = null;
  const get = () => {
    job ||= load().catch(() => {
      job = null; // 次に触れたときに取り直す
      return empty;
    });
    return job;
  };
  return { get, empty };
}

/** now が true なら画面を出したときに、そうでなければ need() を呼んだときに読む */
export function useList(src, now = false) {
  const [v, setV] = useState(src.empty);
  useEffect(() => {
    if (now) src.get().then(setV);
  }, [src, now]);
  return [v, () => src.get().then(setV)];
}

/** 一覧が空のあいだは「読み込み中」と出す */
export const emptyText = (list) => () => (list.length ? '見つかりません' : '読み込み中…');

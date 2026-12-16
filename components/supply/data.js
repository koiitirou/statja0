'use client';
import { useEffect, useState } from 'react';
import { server } from '@/components/config';

export { STATUS, SOURCE_URL, jaDate, jaMonth } from './status';
export const time = (s) => Date.parse(`${s}T00:00:00Z`);

/** 時系列は必ずこれでブラウザから読む（path が無ければ読まない）。戻り値：undefined 読み込み中 / null 無い・失敗 / データ */
export function useSupply(path) {
  const [state, setState] = useState({ path: null, data: undefined });
  useEffect(() => {
    if (!path) return undefined;
    let alive = true;
    fetch(`${server}/supply/${path}.json`)
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((data) => alive && setState({ path, data }));
    return () => {
      alive = false;
    };
  }, [path]);
  return state.path === path ? state.data : undefined;
}

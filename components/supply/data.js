'use client';
import { useEffect, useState } from 'react';
import { server } from '@/components/config';

// 状況の1文字（data-pipeline/supply/build.py と同じ）
export const STATUS = {
  0: { name: '通常出荷', color: '#dfe5ee' },
  1: { name: '限定出荷', color: '#d98200' },
  2: { name: '供給停止', color: '#c22f3d' },
  3: { name: '薬価削除（販売終了へ）', color: '#8a93a3' },
  '-': { name: '記録なし', color: 'transparent' },
};
export const SOURCE_URL = 'https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/kenkou_iryou/iryou/kouhatu-iyaku/04_00003.html';
export const jaDate = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return `${y}年${m}月${d}日`;
};
export const jaMonth = (s) => {
  const [y, m] = s.split('-').map(Number);
  return `${y}年${m}月`;
};
export const time = (s) => Date.parse(`${s}T00:00:00Z`);

/** 時系列は必ずこれでブラウザから読む。戻り値：undefined 読み込み中 / null 無い・失敗 / データ */
export function useSupply(path) {
  const [state, setState] = useState({ path: null, data: undefined });
  useEffect(() => {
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

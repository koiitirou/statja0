'use client';
import { useEffect, useRef, useState } from 'react';

/** 画面に近づいたら true。重いものはそれまで読まない・描かない */
export function useNear() {
  const ref = useRef(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (near || !ref.current) return undefined;
    const ob = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && setNear(true), { rootMargin: '500px' });
    ob.observe(ref.current);
    return () => ob.disconnect();
  }, [near]);
  return [ref, near];
}

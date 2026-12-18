'use client';
import { useEffect } from 'react';

const CLIENT = 'ca-pub-7235402962103532';
const SLOT = '4587709045';
const GAP = 900; // 広告どうしの最小の間隔（px）
const MAX = 5; // 1ページに置く数の上限

/** 本文の並び（カードや段落が縦に並ぶ要素）を見つける。目次つきの2列などは、一番高い列の中へ降りる */
function column(el) {
  for (let i = 0; i < 8; i++) {
    const kids = [...el.children].filter((x) => x.offsetHeight > 0);
    const tall = kids.sort((a, b) => b.offsetHeight - a.offsetHeight)[0];
    if (!tall || !/^(DIV|ARTICLE)$/.test(tall.tagName) || tall.matches('.st-card')) break;
    const row = /grid|flex/.test(getComputedStyle(el).display);
    if (!row && tall.offsetHeight < el.offsetHeight * 0.7) break;
    el = tall;
  }
  return el;
}

/** 広告を置ける切れ目：[y, その後ろの要素（最後なら null）] */
function gaps(col) {
  if (/grid|flex/.test(getComputedStyle(col).display) && getComputedStyle(col).flexDirection !== 'column') return [];
  const top = (x) => x.getBoundingClientRect().top + window.scrollY;
  const kids = [...col.children].filter((x) => x.offsetHeight > 0 && getComputedStyle(x).position !== 'fixed');
  const all = kids
    .slice(1)
    // 見出しと中身の間には入れない
    .filter((x, i) => !/^H[1-6]$/.test(kids[i].tagName) && (x.matches('.st-card, section, h2') || x.querySelector('h2, .st-card')))
    .map((x) => [top(x), x]);
  const last = kids[kids.length - 1];
  return last ? [...all, [top(last) + last.offsetHeight, null]] : [];
}

/** 最大 MAX か所：最初の1画面より下、本文の最後、その間をほぼ同じ間隔で */
function pick(list, screen) {
  const ok = list.filter(([y]) => y >= Math.max(700, screen));
  if (!ok.length) return [];
  const end = ok[ok.length - 1];
  const first = ok[0];
  if (end[0] - first[0] < GAP) return [end];
  const step = Math.max(GAP, (end[0] - first[0]) / (MAX - 1));
  const out = [first];
  for (const c of ok.slice(1, -1)) {
    if (out.length < MAX - 1 && c[0] - out[out.length - 1][0] >= step && end[0] - c[0] >= GAP) out.push(c);
  }
  return [...out, end];
}

/** 本文の広告。画面に重なる広告は使わず、読み込みは近づいてから行う */
export default function AdSlots() {
  useEffect(() => {
    const live = window.location.hostname === 'statja.com';
    let io;
    const hosts = [];
    const place = () => {
      const main = document.querySelector('main');
      if (!main) return;
      const col = column(main);
      io = new IntersectionObserver(
        (es) =>
          es.forEach((e) => {
            if (!e.isIntersecting) return;
            io.unobserve(e.target);
            if (!live) return;
            try {
              (window.adsbygoogle = window.adsbygoogle || []).push({});
            } catch {
              // 広告が止められているときは何もしない
            }
          }),
        { rootMargin: '800px 0px' }
      );
      pick(gaps(col), window.innerHeight).forEach(([, before]) => {
        const host = document.createElement('div');
        host.className = 'st-ad';
        const ins = document.createElement('ins');
        ins.className = 'adsbygoogle';
        ins.style.display = 'block';
        ins.dataset.adClient = CLIENT;
        ins.dataset.adSlot = SLOT;
        ins.dataset.adFormat = 'auto';
        ins.dataset.fullWidthResponsive = 'false';
        if (!live) ins.textContent = '（本番ではここに広告が出ます）';
        host.append(ins);
        col.insertBefore(host, before);
        hosts.push(host);
        io.observe(host);
      });
    };
    // 最初の表示とグラフの読み込みを優先し、高さが落ち着いてから場所を決める
    let t;
    const start = () => (t = setTimeout(place, 1500));
    if (document.readyState === 'complete') start();
    else window.addEventListener('load', start, { once: true });
    return () => {
      window.removeEventListener('load', start);
      clearTimeout(t);
      io?.disconnect();
      hosts.forEach((h) => h.remove());
    };
  }, []);
  return null;
}

'use client';
import Link from 'next/link';
import React, { memo, useState } from 'react';
import { Box } from '@mui/material';

// 分野ごとの一覧（小分類ごとに、項目と1位・2位・3位・最下位・年度）
const Link2 = ({ ref1, ref2, json1, array4 }) => {
  const [q, setQ] = useState('');
  const keys = Object.keys(ref1.c2s);
  const groups = keys.map((k, i) => {
    const c = ref1.c2s[k];
    const urls = Array.isArray(c.url) ? c.url : [c.url];
    return { i, name: c.nm2, urls, rows: urls.map((u) => ({ u, cur: json1.cur.find((s) => s.u == u) })) };
  });
  const all0 = groups.reduce((s, g) => s + g.urls.length, 0);
  const word = q.trim();
  const hrefItem = (u) => (ref1.ln2 != 'vegetable' ? `/prefecture/category/${u}` : `/prefecture/vegetable/${u}`);
  const Pref = ({ sq }) =>
    sq && ref2[sq] ? (
      <>
        <img src={'/img/logo/' + sq + '.png'} width={14} height={14} alt='' className='st-flag' />
        <Link prefetch={false} href={'/prefecture/info/' + sq + '/' + ref1.ln2}>
          {ref2[sq].tsh}
        </Link>
      </>
    ) : null;

  return (
    <>
      <Box className='st-chips st-tabs'>
        {array4.map((v, i) => (
          <a key={'a' + i} className={ref1.lnk == v.params.lnk ? 'on' : ''} href={'/prefecture/' + v.params.lnk}>
            {v.params.nam}
          </a>
        ))}
      </Box>
      <h1 className='st-h1'>{ref1.nam}統計の都道府県ランキング</h1>
      <div className='st-lead'>
        <p>
          {ref1.nam}
          統計に関する都道府県ランキング・データを1ページにまとめました。各リンク先では順位ランキング、経年推移、前年比が一目で分かる表とグラフでまとめています。
        </p>
        <p>
          {groups.map((g) => (
            <React.Fragment key={'c' + g.i}>
              「<a href={'#grid' + g.i}>{g.name}</a> ({g.urls.length})」
            </React.Fragment>
          ))}
          に分類された合計<strong>{all0}</strong>
          のランキング・年次推移データがあります。
        </p>
      </div>

      <Box className='st-filterbar st-sticky'>
        <input className='st-input' value={q} onChange={(e) => setQ(e.target.value)} placeholder={`このページの${all0}項目から絞り込む`} aria-label='項目名で絞り込む' />
        <span className='st-chips st-jump'>
          {groups.map((g) => (
            <a key={g.i} href={'#grid' + g.i}>
              {g.name}
            </a>
          ))}
        </span>
      </Box>

      {groups.map((g) => {
        const rows = g.rows.filter((r) => !word || (r.cur && String(r.cur.d).includes(word)));
        if (word && rows.length === 0) return null;
        return (
          <Box className='st-card st-anchor' key={'d' + g.i} id={'grid' + g.i}>
            <h2 className='st-h2'>
              {g.name}
              <span className='st-count'>{g.urls.length}項目</span>
            </h2>
            <Box sx={{ overflowX: 'auto' }}>
              <table className='st-mini st-cur'>
                <thead>
                  <tr>
                    <th>ランキング分類</th>
                    <th>1位</th>
                    <th>2位</th>
                    <th>3位</th>
                    <th>最下位</th>
                    <th>年度</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.u}>
                      <td className='name'>
                        <Link href={hrefItem(r.u)} prefetch={false}>
                          {r.cur ? r.cur.d : r.u}
                        </Link>
                      </td>
                      {[0, 1, 2, 3].map((k) => (
                        <td key={k}>{r.cur && <Pref sq={r.cur.i[k]} />}</td>
                      ))}
                      <td>{r.cur ? r.cur.y : ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Box>
          </Box>
        );
      })}
    </>
  );
};

export default memo(Link2);

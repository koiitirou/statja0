'use client';
import { Layout } from '@/components/layout';
import React from 'react';
import Link from 'next/link';
import { Box } from '@mui/material';
import Pr2_windowed from '@/components/data/function/pr2_windowed';
import Breadcrumb from '@/components/Breadcrumb';
import { KpiRow, LeadBox } from '@/components/ui';

const TOTAL = 47;

export default function PrefecInfoClient({ prefec, res2, ref3, pref1, neighbors = [], allPrefs = [], region = '' }) {
  const th_prefec = pref1[prefec[0]];
  if (!th_prefec) {
    return (
      <Layout>
        <Box sx={{ p: 2 }}>
          <h1 className='st-h1'>都道府県が見つかりません</h1>
        </Box>
      </Layout>
    );
  }

  const lnk = prefec[1];
  const refKey = Object.keys(ref3).find((k) => ref3[k].params.lnk === lnk);
  const th_res = refKey ? ref3[refKey].params : null;
  const isYasai = lnk == 'vegetable' || lnk == 'fruit';
  const href = (u) => (isYasai ? `/prefecture/vegetable/${u}` : `/prefecture/category/${u}`);

  const title1 = th_prefec.tln + 'の統計ランキング' + (th_res ? '【' + th_res.nam + '】' : '');
  const description1 =
    th_prefec.tln +
    'の統計データランキング・年次推移をまとめました。' +
    (th_res ? th_res.nam + '統計の詳細・順位・前年比がわかるページへリンクしています。' : '');

  // 小分類ごとの項目（元の並びのまま）
  const groups = th_res
    ? Object.keys(th_res.c2s).map((v0) => {
        const urls = Array.isArray(th_res.c2s[v0].url) ? th_res.c2s[v0].url : [th_res.c2s[v0].url];
        const items = [];
        urls.forEach((vv) => {
          const it = res2.find((zz) => zz.u == vv);
          if (it != undefined) items.push(it);
        });
        return { name: th_res.c2s[v0].nm2, items };
      })
    : [];

  // 要点：順位の高い項目・低い項目（同じ項目が複数の小分類にあっても1回だけ数える）
  const seen = {};
  const all = [];
  groups.forEach((g) =>
    g.items.forEach((it) => {
      const r = Number(it.r);
      if (!seen[it.u] && Number.isFinite(r) && r >= 1) {
        seen[it.u] = 1;
        all.push({ ...it, rank: r });
      }
    }),
  );
  const first = all.filter((x) => x.rank === 1);
  const top5 = all.filter((x) => x.rank <= 5);
  const low5 = all.filter((x) => x.rank >= TOTAL - 4);
  const item = (x) => `<<${x.n}|${href(x.u)}>>（${x.rank}位）`;
  const hi = [...all].sort((a, c) => a.rank - c.rank).slice(0, 5);
  const lo = [...all].sort((a, c) => c.rank - a.rank).slice(0, 5);
  const lines = [];
  if (all.length) {
    lines.push(
      `${th_prefec.tln}の「${th_res.nam}」の統計**${all.length}項目**のうち、全国1位は**${first.length}項目**、上位5位以内は**${top5.length}項目**、下位5位（${TOTAL - 4}位以下）は**${low5.length}項目**です。`,
    );
    if (hi.length) lines.push(`順位が高い項目は、${hi.map(item).join('、')}です。`);
    if (lo.length && lo[0].rank > hi[hi.length - 1].rank) lines.push(`順位が低い項目は、${lo.map(item).join('、')}です。`);
  }
  const kpiItems = all.length
    ? [
        { label: '掲載項目', value: String(all.length), unit: '項目', note: th_res.nam },
        { label: '全国1位', value: String(first.length), unit: '項目' },
        { label: '上位5位以内', value: String(top5.length), unit: '項目' },
        { label: `下位5位（${TOTAL - 4}位以下）`, value: String(low5.length), unit: '項目' },
      ]
    : [];

  return (
    <Layout bare>
      <Box className='st-page'>
        <Breadcrumb items={[{ name: 'トップ', href: '/' }, { name: '都道府県ランキング', href: '/prefecture' }, { name: th_prefec.tln }]} />
        <Box className='st-card st-searchtop'>
          <Pr2_windowed />
        </Box>
        <h1 className='st-h1'>{title1}</h1>
        <Box className='st-chips st-tabs'>
          {Object.keys(ref3).map((v, i) => (
            <a key={'a' + i} className={lnk == ref3[v].params.lnk ? 'on' : ''} href={'/prefecture/info/' + prefec[0] + '/' + ref3[v].params.lnk}>
              {ref3[v].params.nam.split('・')[0]}
            </a>
          ))}
        </Box>

        {lines.length > 0 ? (
          <LeadBox id='point' title={`${th_prefec.tln}の要点【${th_res.nam}】`} lines={lines} />
        ) : (
          <div className='st-lead'>
            <p>{description1}</p>
          </div>
        )}
        {kpiItems.length > 0 && <KpiRow items={kpiItems} />}
        {lines.length > 0 && <p className='st-note st-pagenote'>{description1} 項目名から、47都道府県のランキングと年次推移のページへ進めます。</p>}

        <div className='st-grid2'>
          {groups.map((g, i0) => (
            <Box className='st-card' key={'b' + i0}>
              <h2 className='st-h2'>
                {th_prefec.tln}の{g.name}ランキング
              </h2>
              <Box sx={{ overflowX: 'auto' }}>
                <table className='st-mini st-info'>
                  <thead>
                    <tr>
                      <th>統計分類</th>
                      <th>値</th>
                      <th>順位</th>
                      <th className='pos'>1位 ← 位置 → {TOTAL}位</th>
                      <th>年度</th>
                    </tr>
                  </thead>
                  <tbody>
                    {g.items.map((v1, i1) => {
                      const r = Number(v1.r);
                      const ok = Number.isFinite(r) && r >= 1;
                      return (
                        <tr key={'c' + i1}>
                          <td className='name'>
                            <Link prefetch={false} href={href(v1.u)}>
                              {v1.n}
                            </Link>
                          </td>
                          <td>
                            {Number(v1.v).toLocaleString()} {v1.t}
                          </td>
                          <td>
                            <Link prefetch={false} href={href(v1.u)} className={`st-rank r${ok && r <= 3 ? r : ''}`}>
                              {v1.r}
                            </Link>
                          </td>
                          <td className='pos'>
                            {ok && (
                              <span className='st-pos' title={`${TOTAL}都道府県のうち${r}位`}>
                                <i style={{ left: `${((Math.min(r, TOTAL) - 1) / (TOTAL - 1)) * 100}%` }} />
                              </span>
                            )}
                          </td>
                          <td>{v1.i}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </Box>
            </Box>
          ))}
        </div>

        <Box className='st-card' id='others'>
          {neighbors.length > 1 && (
            <>
              <h2 className='st-h2'>{region}の都道府県</h2>
              <Box className='st-chips'>
                {neighbors.map((p) => (
                  <Link key={p.sq} prefetch={false} href={`/prefecture/info/${p.sq}/${lnk}`} className={p.sq == prefec[0] ? 'on' : ''}>
                    {p.name}
                  </Link>
                ))}
              </Box>
            </>
          )}
          <h2 className='st-h2'>ほかの都道府県</h2>
          <Box className='st-chips'>
            {allPrefs.map((p) => (
              <Link key={p.sq} prefetch={false} href={`/prefecture/info/${p.sq}/${lnk}`} className={p.sq == prefec[0] ? 'on' : ''}>
                {p.name}
              </Link>
            ))}
          </Box>
          <p className='st-source'>出典：「政府統計の総合窓口(e-Stat)」</p>
        </Box>
      </Box>
    </Layout>
  );
}

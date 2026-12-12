'use client';
// ページをまたいで使う小さな表示部品（要点の数字タイル、タグ、「次に見る」のリンク集）。
import * as React from 'react';
import Box from '@mui/material/Box';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { tokens } from '@/theme';

/** 数値を桁区切りにする。数値にできない値（'-' や空）はそのまま返す。 */
export const fmtNum = (v) => {
  if (v === null || v === undefined) return '';
  const s = String(v).trim();
  if (s === '' || isNaN(Number(s))) return s;
  const [int, dec] = s.split('.');
  return Number(int).toLocaleString('ja-JP') + (dec !== undefined ? '.' + dec : '');
};

export function Tag({ children, tone = 'primary' }) {
  const c = tone === 'primary' ? [tokens.primarySoft, tokens.primary] : ['#e9ecf2', '#4b5563'];
  return (
    <Box
      component='span'
      sx={{
        display: 'inline-block',
        fontSize: 11.5,
        fontWeight: 600,
        color: c[1],
        bgcolor: c[0],
        borderRadius: '6px',
        px: '9px',
        py: '2px',
        mr: 0.75,
        mb: 0.5,
      }}
    >
      {children}
    </Box>
  );
}

/** items: [{ label, value, unit, note }] */
export function KpiRow({ items }) {
  const list = items.filter(Boolean);
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr 1fr', md: `repeat(${list.length}, 1fr)` },
        gap: { xs: 1.25, md: 1.75 },
        mt: 1.5,
      }}
    >
      {list.map((k) => (
        <Box
          key={k.label}
          sx={{
            bgcolor: '#fff',
            border: `1px solid ${tokens.border}`,
            borderRadius: `${tokens.radius}px`,
            px: { xs: 1.75, md: 2.25 },
            py: { xs: 1.4, md: 1.9 },
            minWidth: 0,
          }}
        >
          <Box sx={{ fontSize: 12, color: tokens.sub }}>{k.label}</Box>
          <Box
            sx={{
              fontSize: { xs: 22, md: 27 },
              fontWeight: 700,
              lineHeight: 1.35,
              fontVariantNumeric: 'tabular-nums',
              letterSpacing: '-.01em',
            }}
          >
            {k.value}
            {k.unit && (
              <Box component='span' sx={{ fontSize: 13, fontWeight: 500, color: tokens.sub, ml: '3px' }}>
                {k.unit}
              </Box>
            )}
          </Box>
          {k.note && (
            <Box sx={{ fontSize: 12, color: tokens.sub, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {k.note}
            </Box>
          )}
        </Box>
      ))}
    </Box>
  );
}

/**
 * 「次に見る」。groups: [{ title, note, links: [{ href, label, meta }], more: { href, label }, children }]
 * children を渡すとリンク一覧の代わりにそれを出す（都道府県チップなど）。
 */
export function NextLinks({ title = '次に見る', groups }) {
  const list = groups.filter((g) => g && (g.children || (g.links && g.links.length)));
  if (!list.length) return null;
  return (
    <Box component='section' id='next' sx={{ mt: 3.5 }}>
      <Box component='h2' sx={{ fontSize: 17, fontWeight: 700, m: 0, mb: 1.5 }}>
        {title}
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: `repeat(${Math.min(list.length, 3)}, 1fr)` }, gap: 1.75 }}>
        {list.map((g) => (
          <Box
            key={g.title}
            sx={{ bgcolor: '#fff', border: `1px solid ${tokens.border}`, borderRadius: `${tokens.radius}px`, px: 2.25, pt: 2.25, pb: 1.5 }}
          >
            <Box component='h3' sx={{ fontSize: 14, fontWeight: 700, m: 0 }}>
              {g.title}
            </Box>
            {g.note && <Box sx={{ fontSize: 12.3, color: tokens.muted, mb: 1 }}>{g.note}</Box>}
            {g.children}
            {(g.links || []).map((l) => (
              <Box
                component='a'
                key={l.href}
                href={l.href}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1,
                  py: 1,
                  borderTop: `1px solid ${tokens.hairline}`,
                  fontSize: 13.5,
                  fontWeight: 500,
                  color: tokens.primaryDark,
                  textDecoration: 'none',
                  '&:hover': { color: tokens.primary },
                }}
              >
                <Box component='span' sx={{ minWidth: 0 }}>
                  {l.label}
                </Box>
                {l.meta && (
                  <Box
                    component='span'
                    sx={{ ml: 'auto', fontSize: 12.3, color: tokens.sub, fontWeight: 400, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}
                  >
                    {l.meta}
                  </Box>
                )}
                <ChevronRightIcon sx={{ fontSize: 17, color: '#b3bac6', flex: 'none', ml: l.meta ? 0 : 'auto' }} />
              </Box>
            ))}
            {g.more && (
              <Box
                component='a'
                href={g.more.href}
                sx={{
                  display: 'block',
                  pt: 1.1,
                  pb: 0.5,
                  borderTop: `1px solid ${tokens.hairline}`,
                  fontSize: 12.8,
                  fontWeight: 600,
                  color: tokens.primary,
                  textDecoration: 'none',
                }}
              >
                {g.more.label} →
              </Box>
            )}
          </Box>
        ))}
      </Box>
    </Box>
  );
}

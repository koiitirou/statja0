'use client';
import * as React from 'react';
import Box from '@mui/material/Box';
import AppBar from '@mui/material/AppBar';
import Toolbar from '@mui/material/Toolbar';
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Drawer from '@mui/material/Drawer';
import Button from '@mui/material/Button';
import Slide from '@mui/material/Slide';
import useScrollTrigger from '@mui/material/useScrollTrigger';
import MenuIcon from '@mui/icons-material/Menu';
import CloseIcon from '@mui/icons-material/Close';
import SearchIcon from '@mui/icons-material/Search';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import AnalyticsRoundedIcon from '@mui/icons-material/AnalyticsRounded';
import GlobalSearch from '@/components/GlobalSearch';
import AdSlots from '@/components/AdSlots';
import { tokens } from '@/theme';

// ナビは4グループ。並びはトップページと同じ（地域・病院＝DPC・医療＝NDB・介護）。
export const navGroups = [
  {
    key: 'region',
    label: '地域の統計',
    links: [
      { href: '/prefecture/', label: '都道府県ランキング' },
      { href: '/city/', label: '市区町村ランキング' },
      { href: '/world/', label: '世界ランキング' },
      { href: '/pyramid/JP', label: '人口ピラミッド' },
      { href: '/kakei', label: '家計の支出ランキング' },
    ],
  },
  {
    key: 'hospital',
    label: '病院の統計',
    links: [
      { href: '/hospital', label: '病院一覧' },
      { href: '/dpc', label: 'DPC病名一覧' },
      { href: '/dpc/alternative', label: '病気名一覧' },
      { href: '/patient/m05', label: '【診療科別】患者数ランキング' },
      { href: '/zaiin/m05', label: '【診療科別】在院日数ランキング' },
      { href: '/bed', label: '病床数ランキング' },
      { href: '/bed/ambulance', label: '救急車搬送ランキング' },
      { href: '/bed/emergent', label: '予定外・救急医療ランキング' },
      { href: '/bed/referrel', label: '他院紹介入院ランキング' },
      { href: '/bed/outcome', label: '退院時転帰の割合' },
      { href: '/bed/route', label: '入院経路の割合' },
      { href: '/bed/discharge', label: '退院先の割合' },
      { href: '/bed/readmission', label: '再入院の状況' },
    ],
  },
  {
    key: 'medical',
    label: '医療の統計',
    links: [
      { href: '/ndb/', label: '処方薬ランキング' },
      { href: '/supply', label: '薬の出荷調整・供給停止' },
      { href: '/medical/', label: '医科診療行為データ' },
      { href: '/ndb/checkup/', label: '特定健診データ' },
    ],
  },
  {
    key: 'kaigo',
    label: '介護の統計',
    links: [
      { href: '/kaigo', label: '介護の統計（全項目）' },
      { href: '/kaigo/flow', label: '要介護度のその後' },
      { href: '/kaigo/facility', label: '介護施設の利用者数' },
    ],
  },
];

// 今いるページがどのグループか（ナビの強調に使う）
function groupOf(pathname) {
  if (!pathname) return null;
  if (/^\/(pyramid|world|country|prefecture|city|kakei)(\/|$)/.test(pathname)) return 'region';
  if (/^\/(ndb|medical|supply)(\/|$)/.test(pathname)) return 'medical';
  if (/^\/kaigo(\/|$)/.test(pathname)) return 'kaigo';
  if (/^\/(hospital|dpc|patient|zaiin|bed)(\/|$)/.test(pathname)) return 'hospital';
  return null;
}

function HideOnScroll({ children }) {
  const trigger = useScrollTrigger();
  return (
    <Slide appear={false} direction='down' in={!trigger}>
      {children}
    </Slide>
  );
}

const Logo = () => (
  <Box
    component='a'
    href='/'
    sx={{
      display: 'flex',
      alignItems: 'center',
      gap: '8px',
      color: tokens.text,
      textDecoration: 'none',
      fontWeight: 700,
      fontSize: { xs: 19, md: 20 },
      whiteSpace: 'nowrap',
    }}
  >
    <Box
      sx={{
        width: 30,
        height: 30,
        borderRadius: '8px',
        bgcolor: tokens.primary,
        color: '#fff',
        display: 'grid',
        placeItems: 'center',
      }}
    >
      <AnalyticsRoundedIcon sx={{ fontSize: 22 }} />
    </Box>
    統計リアル
  </Box>
);

function NavGroup({ group, active }) {
  const [anchorEl, setAnchorEl] = React.useState(null);
  const open = Boolean(anchorEl);
  const id = `nav-${group.key}`;
  return (
    <>
      <Button
        id={`${id}-button`}
        aria-controls={open ? `${id}-menu` : undefined}
        aria-haspopup='true'
        aria-expanded={open ? 'true' : undefined}
        onClick={(e) => setAnchorEl(e.currentTarget)}
        endIcon={<KeyboardArrowDownIcon sx={{ ml: '-6px', color: active ? tokens.primary : tokens.muted }} />}
        sx={{
          color: active ? tokens.primary : tokens.body,
          bgcolor: active ? tokens.primarySoft : 'transparent',
          fontWeight: 500,
          fontSize: 14,
          px: 1.4,
          borderRadius: '8px',
          whiteSpace: 'nowrap',
          '&:hover': { bgcolor: active ? tokens.primarySoft : tokens.bg },
        }}
      >
        {group.label}
      </Button>
      {/* keepMounted: 閉じていてもリンクを HTML に残す（クローラが辿れるように） */}
      <Menu
        id={`${id}-menu`}
        anchorEl={anchorEl}
        open={open}
        onClose={() => setAnchorEl(null)}
        keepMounted
        MenuListProps={{ 'aria-labelledby': `${id}-button`, sx: { py: 0.75 } }}
        slotProps={{
          paper: {
            elevation: 0,
            sx: {
              mt: 0.75,
              border: `1px solid ${tokens.borderStrong}`,
              borderRadius: '12px',
              boxShadow: '0 18px 40px -18px rgba(20,30,80,.45)',
              minWidth: 220,
            },
          },
        }}
      >
        {group.links.map((item) => (
          <MenuItem
            key={item.href}
            component='a'
            href={item.href}
            sx={{ fontSize: 14, color: tokens.text, py: 0.9, mx: 0.75, borderRadius: '8px' }}
          >
            {item.label}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}

function MobileDrawer({ open, onClose, activeKey }) {
  return (
    <Drawer anchor='right' open={open} onClose={onClose} keepMounted PaperProps={{ sx: { width: 'min(86vw, 340px)' } }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 2, height: 56 }}>
        <Box sx={{ fontWeight: 700 }}>メニュー</Box>
        <IconButton aria-label='メニューを閉じる' onClick={onClose}>
          <CloseIcon />
        </IconButton>
      </Box>
      <Box component='nav' aria-label='サイトメニュー' sx={{ px: 2, pb: 4 }}>
        {navGroups.map((g) => (
          <Box key={g.key} sx={{ mb: 2 }}>
            <Box
              sx={{
                fontSize: 12,
                fontWeight: 700,
                letterSpacing: '.08em',
                color: g.key === activeKey ? tokens.primary : tokens.muted,
                borderBottom: `1px solid ${tokens.border}`,
                pb: 0.75,
                mb: 0.5,
              }}
            >
              {g.label}
            </Box>
            {g.links.map((item) => (
              <Box
                component='a'
                key={item.href}
                href={item.href}
                sx={{ display: 'block', py: 1.1, fontSize: 15, color: tokens.text, textDecoration: 'none' }}
              >
                {item.label}
              </Box>
            ))}
          </Box>
        ))}
        <Box component='a' href='/post/privacypolicy' sx={{ fontSize: 13, color: tokens.sub, textDecoration: 'none' }}>
          プライバシーポリシー
        </Box>
      </Box>
    </Drawer>
  );
}

const SiteHeader = ({ hideSearch }) => {
  const [drawer, setDrawer] = React.useState(false);
  const [mobileSearch, setMobileSearch] = React.useState(false);
  const [activeKey, setActiveKey] = React.useState(null);
  React.useEffect(() => {
    setActiveKey(groupOf(window.location.pathname));
  }, []);

  return (
    <HideOnScroll>
      <AppBar
        elevation={0}
        sx={{
          bgcolor: '#fff',
          color: tokens.text,
          borderBottom: `1px solid ${tokens.border}`,
          zIndex: (theme) => theme.zIndex.drawer + 1,
        }}
      >
        <Toolbar
          disableGutters
          sx={{ maxWidth: 1348, width: '100%', mx: 'auto', px: { xs: 1.5, md: 3 }, gap: { xs: 1, md: 2.5 }, minHeight: { xs: 56, md: 62 } }}
        >
          <Logo />
          <Box component='nav' aria-label='サイトメニュー' sx={{ display: { xs: 'none', md: 'flex' }, gap: 0.25 }}>
            {navGroups.map((g) => (
              <NavGroup key={g.key} group={g} active={g.key === activeKey} />
            ))}
          </Box>
          <Box sx={{ flex: 1 }} />
          {!hideSearch && (
            <Box sx={{ display: { xs: 'none', md: 'block' }, width: '100%', maxWidth: 420 }}>
              <GlobalSearch />
            </Box>
          )}
          <Box sx={{ display: { xs: 'flex', md: 'none' } }}>
            {!hideSearch && (
              <IconButton aria-label='検索' onClick={() => setMobileSearch((v) => !v)} sx={{ color: tokens.body }}>
                {mobileSearch ? <CloseIcon /> : <SearchIcon />}
              </IconButton>
            )}
            <IconButton aria-label='メニュー' onClick={() => setDrawer(true)} sx={{ color: tokens.body }}>
              <MenuIcon />
            </IconButton>
          </Box>
        </Toolbar>
        {mobileSearch && !hideSearch && (
          <Box sx={{ display: { xs: 'block', md: 'none' }, px: 1.5, pb: 1.25 }}>
            <GlobalSearch autoFocus />
          </Box>
        )}
        <MobileDrawer open={drawer} onClose={() => setDrawer(false)} activeKey={activeKey} />
      </AppBar>
    </HideOnScroll>
  );
};

const SiteFooter = () => (
  <Box component='footer' sx={{ bgcolor: '#fff', borderTop: `1px solid ${tokens.border}`, color: tokens.sub, fontSize: 13 }}>
    <Box sx={{ maxWidth: 1348, mx: 'auto', px: { xs: 2, md: 3 }, pt: 3.5, pb: 4 }}>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', md: '1fr 2fr 1fr 1fr' }, gap: 3 }}>
        {navGroups.map((g) => (
          <Box key={g.key} sx={{ gridColumn: g.key === 'hospital' ? { xs: '1 / -1', md: 'auto' } : 'auto' }}>
            <Box sx={{ fontSize: 12.5, fontWeight: 700, color: tokens.text, mb: 0.75 }}>{g.label}</Box>
            <Box sx={{ columnCount: g.key === 'hospital' ? 2 : 1, columnGap: 3 }}>
              {g.links.map((item) => (
                <Box
                  component='a'
                  key={item.href}
                  href={item.href}
                  sx={{
                    display: 'block',
                    py: '3px',
                    color: tokens.sub,
                    textDecoration: 'none',
                    breakInside: 'avoid',
                    '&:hover': { color: tokens.primary },
                  }}
                >
                  {item.label}
                </Box>
              ))}
            </Box>
          </Box>
        ))}
      </Box>
      <Box
        sx={{
          mt: 3,
          pt: 2,
          borderTop: `1px solid ${tokens.hairline}`,
          display: 'flex',
          flexWrap: 'wrap',
          gap: 2,
          justifyContent: 'space-between',
        }}
      >
        <Box component='a' href='/post/privacypolicy' sx={{ color: tokens.sub, textDecoration: 'none' }}>
          プライバシーポリシー
        </Box>
        <Box>© 2026 統計リアル</Box>
      </Box>
    </Box>
  </Box>
);

/**
 * 全ページ共通の枠。
 * - 通常: 本文を白い面（シート）1枚に載せる。
 * - bare: シートなし。ページ側でカードを並べる（ホーム、DPC詳細、病院詳細）。
 * - hideSearch: ヘッダーの検索を出さない（ホームは本文に大きな検索があるため）。
 */
export function Layout({ children, bare = false, hideSearch = false, ...props }) {
  return (
    <div {...props}>
      <Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', bgcolor: tokens.bg }}>
        <SiteHeader hideSearch={hideSearch} />
        <Toolbar sx={{ minHeight: { xs: 56, md: 62 } }} />
        <Box component='main' sx={{ flex: 1, width: '100%', minHeight: '100vh', px: { xs: 0, md: 3 }, py: { xs: 0, md: 3 } }}>
          {bare ? (
            children
          ) : (
            <Box
              className='st-sheet'
              sx={{
                maxWidth: 1300,
                mx: 'auto',
                bgcolor: '#fff',
                border: { xs: 0, md: `1px solid ${tokens.border}` },
                borderRadius: { xs: 0, md: `${tokens.radius}px` },
                px: { xs: 0.5, md: 2 },
                py: { xs: 0.5, md: 1.5 },
              }}
            >
              {children}
            </Box>
          )}
        </Box>
        <SiteFooter />
        <AdSlots />
      </Box>
    </div>
  );
}

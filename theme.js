'use client';
import { createTheme } from '@mui/material/styles';
import { red } from '@mui/material/colors';

// サイト共通の色。MUI のテーマに入らない場所（sx や素の要素）からも使う。
export const tokens = {
  bg: '#f3f5f9',
  surface: '#ffffff',
  border: '#e4e8ef',
  borderStrong: '#d5dae3',
  hairline: '#eef0f5',
  text: '#111827',
  body: '#374151',
  sub: '#6b7280',
  muted: '#8791a1',
  primary: '#3451d1',
  primaryDark: '#23389c',
  primarySoft: '#eef1fd',
  radius: 14,
  tints: {
    region: ['#eef1fd', '#3451d1'],
    medical: ['#e6f6f4', '#0d8577'],
    hospital: ['#fdecec', '#c53030'],
    kaigo: ['#fdf1e2', '#a9560a'],
  },
};

const fontFamily =
  'var(--font-inter), var(--font-noto-sans-jp), "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Yu Gothic UI", "Meiryo", "Noto Sans", sans-serif';

const theme = createTheme({
  typography: {
    fontFamily,
    h1: {
      fontSize: '1.55rem',
      fontWeight: 700,
      lineHeight: 1.45,
      margin: '8px 0 12px',
      '@media (max-width:899.95px)': { fontSize: '1.25rem' },
    },
    // 見出し2は「区切り線つきのセクション見出し」。カードの中では線を消す（own.css の .st-card）
    h2: {
      fontSize: '1.15rem',
      fontWeight: 700,
      lineHeight: 1.5,
      margin: '28px 0 12px',
      paddingTop: '20px',
      borderTop: `1px solid ${tokens.border}`,
    },
    h3: {
      fontSize: '1rem',
      fontWeight: 700,
      lineHeight: 1.5,
      margin: '16px 0 10px',
      backgroundColor: tokens.primarySoft,
      borderRadius: '8px',
      display: 'block !important',
      padding: '7px 12px',
    },
    body1: { lineHeight: 1.75 },
  },
  palette: {
    primary: { main: tokens.primary, dark: tokens.primaryDark },
    secondary: { main: tokens.primary },
    error: { main: red.A400 },
    background: { default: tokens.bg, paper: tokens.surface },
    text: { primary: tokens.text, secondary: tokens.sub },
    divider: tokens.border,
  },
  shape: { borderRadius: 8 },
  components: {
    MuiCard: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: { border: `1px solid ${tokens.border}`, borderRadius: tokens.radius },
      },
    },
    MuiAccordion: {
      defaultProps: { elevation: 0, disableGutters: true },
      styleOverrides: {
        root: {
          border: `1px solid ${tokens.border}`,
          borderRadius: '10px !important',
          '&:before': { display: 'none' },
        },
      },
    },
    MuiButton: { styleOverrides: { root: { textTransform: 'none' } } },
  },
});

export default theme;

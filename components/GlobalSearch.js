'use client';
import * as React from 'react';
import Box from '@mui/material/Box';
import ClickAwayListener from '@mui/material/ClickAwayListener';
import SearchIcon from '@mui/icons-material/Search';
import LocalHospitalIcon from '@mui/icons-material/LocalHospital';
import DomainIcon from '@mui/icons-material/Domain';
import VaccinesIcon from '@mui/icons-material/Vaccines';
import MedicalServicesIcon from '@mui/icons-material/MedicalServices';
import FavoriteIcon from '@mui/icons-material/Favorite';
import PlaceIcon from '@mui/icons-material/Place';
import PinDropIcon from '@mui/icons-material/PinDrop';
import PublicIcon from '@mui/icons-material/Public';
import EqualizerIcon from '@mui/icons-material/Equalizer';
import ShoppingBasketIcon from '@mui/icons-material/ShoppingBasket';
import ElderlyIcon from '@mui/icons-material/Elderly';
import { tokens } from '@/theme';

// 索引は scripts/build-search-index.mjs が public/search/*.json に書き出す。
const FILES = ['hospital', 'region', 'medical', 'drug', 'kakei', 'kaigo'];
const GROUPS = [
  { key: 'dpc', label: '病気（病院ランキング）', Icon: LocalHospitalIcon, tint: 'hospital' },
  { key: 'hospital', label: '病院', Icon: DomainIcon, tint: 'hospital' },
  { key: 'drug', label: '処方薬', Icon: VaccinesIcon, tint: 'medical' },
  { key: 'medical', label: '医科診療行為', Icon: MedicalServicesIcon, tint: 'medical' },
  { key: 'checkup', label: '特定健診', Icon: FavoriteIcon, tint: 'medical' },
  { key: 'prefecture', label: '都道府県ランキング', Icon: PlaceIcon, tint: 'region' },
  { key: 'city', label: '市区町村', Icon: PinDropIcon, tint: 'region' },
  { key: 'world', label: '世界', Icon: PublicIcon, tint: 'region' },
  { key: 'pyramid', label: '人口ピラミッド', Icon: EqualizerIcon, tint: 'region' },
  { key: 'kakei', label: '家計の支出', Icon: ShoppingBasketIcon, tint: 'region' },
  { key: 'kaigo', label: '介護', Icon: ElderlyIcon, tint: 'kaigo' },
];
const PER_GROUP = 5;
const PER_GROUP_MORE = 50;

// 全角英数→半角、カタカナ→ひらがな、小文字化。「ｱｲｽ」「アイス」「あいす」を同じに扱う。
const norm = (s) =>
  String(s)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

// ページをまたいで使い回す（ヘッダーとホームの検索箱で共有）
const store = { items: {}, loaded: 0, promise: null, listeners: new Set() };
function loadIndex() {
  if (store.promise) return store.promise;
  store.promise = Promise.all(
    FILES.map((f) =>
      fetch(`/search/${f}.json`)
        .then((r) => (r.ok ? r.json() : []))
        .catch(() => [])
        .then((groups) => {
          groups.forEach(({ g, items }) => {
            const arr = (store.items[g] = store.items[g] || []);
            items.forEach((it) => arr.push({ label: it[0], href: it[1], sub: it[2], n: norm(it[0]) }));
          });
          store.loaded += 1;
          store.listeners.forEach((fn) => fn());
        }),
    ),
  );
  return store.promise;
}

function search(q, expanded) {
  const nq = norm(q).trim();
  if (!nq) return [];
  const words = nq.split(/\s+/);
  const res = [];
  GROUPS.forEach((g) => {
    const arr = store.items[g.key];
    if (!arr) return;
    const hit = [];
    for (let i = 0; i < arr.length; i++) {
      const it = arr[i];
      let ok = true;
      for (let w = 0; w < words.length; w++) {
        if (!it.n.includes(words[w])) {
          ok = false;
          break;
        }
      }
      if (ok) hit.push(it);
    }
    if (!hit.length) return;
    // 前方一致を先に、同じなら短い名前（＝より完全一致に近い）を先に
    hit.sort((a, b) => {
      const sa = a.n.startsWith(words[0]) ? 0 : 1;
      const sb = b.n.startsWith(words[0]) ? 0 : 1;
      return sa - sb || a.n.length - b.n.length;
    });
    const limit = expanded === g.key ? PER_GROUP_MORE : PER_GROUP;
    res.push({ ...g, total: hit.length, items: hit.slice(0, limit) });
  });
  return res;
}

function Highlight({ text, q }) {
  const word = q.trim().split(/\s+/)[0];
  if (!word) return text;
  const i = norm(text).indexOf(norm(word));
  // NFKC で文字数が変わる表記（㈱ など）は位置がずれるので強調しない
  if (i < 0 || norm(text).length !== text.length) return text;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + word.length)}</mark>
      {text.slice(i + word.length)}
    </>
  );
}

export default function GlobalSearch({ variant = 'header', autoFocus = false, placeholder }) {
  const hero = variant === 'hero';
  const [q, setQ] = React.useState('');
  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState(0);
  const [expanded, setExpanded] = React.useState(null);
  const [, tick] = React.useReducer((x) => x + 1, 0);
  const inputRef = React.useRef(null);

  React.useEffect(() => {
    store.listeners.add(tick);
    return () => store.listeners.delete(tick);
  }, []);

  // 「/」キーでヘッダーの検索へ（入力中は除く）
  React.useEffect(() => {
    if (hero) return;
    const onKey = (e) => {
      const t = e.target;
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      if (!inputRef.current || inputRef.current.offsetParent === null) return;
      e.preventDefault();
      inputRef.current.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hero]);

  const results = React.useMemo(() => search(q, expanded), [q, expanded, store.loaded]);
  const flat = React.useMemo(() => results.flatMap((g) => g.items), [results]);
  const loading = store.loaded < FILES.length;
  const showPanel = open && q.trim() !== '';

  const go = (href) => {
    window.location.assign(href);
  };
  const onKeyDown = (e) => {
    if (e.nativeEvent.isComposing) return; // 日本語変換の確定 Enter は無視
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, flat.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter') {
      if (flat[active]) go(flat[active].href);
    } else if (e.key === 'Escape') {
      setOpen(false);
      inputRef.current && inputRef.current.blur();
    }
  };

  let idx = -1;
  return (
    <ClickAwayListener onClickAway={() => setOpen(false)}>
      <Box sx={{ position: 'relative', width: '100%' }} role='search'>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            bgcolor: hero ? '#fff' : tokens.bg,
            border: `1px solid ${hero ? tokens.borderStrong : tokens.border}`,
            borderRadius: hero ? '13px' : '10px',
            px: hero ? 2 : 1.5,
            height: hero ? 54 : 40,
            boxShadow: hero ? '0 8px 24px -14px rgba(30,50,120,.4)' : 'none',
            '&:focus-within': {
              borderColor: tokens.primary,
              boxShadow: `0 0 0 3px ${tokens.primarySoft}`,
              bgcolor: '#fff',
            },
          }}
        >
          <SearchIcon sx={{ color: tokens.muted, fontSize: hero ? 22 : 19 }} />
          <Box
            component='input'
            ref={inputRef}
            type='search'
            value={q}
            autoFocus={autoFocus}
            aria-label='サイト内検索'
            autoComplete='off'
            placeholder={placeholder || '病気・病院・地域・薬の名前で検索'}
            onChange={(e) => {
              setQ(e.target.value);
              setActive(0);
              setExpanded(null);
              setOpen(true);
            }}
            onFocus={() => {
              loadIndex();
              setOpen(true);
            }}
            onKeyDown={onKeyDown}
            sx={{
              flex: 1,
              minWidth: 0,
              border: 0,
              outline: 0,
              bgcolor: 'transparent',
              fontFamily: 'inherit',
              fontSize: hero ? 16 : 16,
              '@media (min-width:900px)': { fontSize: hero ? 16 : 14 },
              color: tokens.text,
              '&::placeholder': { color: tokens.muted },
              '&::-webkit-search-cancel-button': { cursor: 'pointer' },
            }}
          />
          {!hero && !q && (
            <Box
              component='kbd'
              sx={{
                display: { xs: 'none', md: 'block' },
                fontFamily: 'inherit',
                fontSize: 11,
                color: tokens.muted,
                border: `1px solid ${tokens.borderStrong}`,
                borderRadius: '5px',
                px: '6px',
                bgcolor: '#fff',
              }}
            >
              /
            </Box>
          )}
        </Box>

        {showPanel && (
          <Box
            sx={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: 'calc(100% + 8px)',
              zIndex: 1400,
              bgcolor: '#fff',
              border: `1px solid ${tokens.borderStrong}`,
              borderRadius: '13px',
              boxShadow: '0 18px 40px -18px rgba(20,30,80,.45)',
              maxHeight: 'min(70vh, 560px)',
              overflowY: 'auto',
              textAlign: 'left',
              pb: 0.5,
              '& mark': { background: '#fff1b8', color: 'inherit', borderRadius: '2px' },
            }}
          >
            {results.map((g) => (
              <Box key={g.key}>
                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    px: 2,
                    pt: 1.25,
                    pb: 0.5,
                    fontSize: 11.5,
                    letterSpacing: '.06em',
                    color: tokens.muted,
                    fontWeight: 600,
                  }}
                >
                  {g.label}
                  <Box component='span' sx={{ ml: 1, fontWeight: 400 }}>
                    {g.total.toLocaleString()}件
                  </Box>
                </Box>
                {g.items.map((it) => {
                  idx += 1;
                  const me = idx;
                  const tint = tokens.tints[g.tint];
                  return (
                    <Box
                      component='a'
                      key={it.href}
                      href={it.href}
                      onMouseEnter={() => setActive(me)}
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1.25,
                        px: 2,
                        py: 0.9,
                        fontSize: 14,
                        color: tokens.text,
                        textDecoration: 'none',
                        bgcolor: me === active ? '#f3f5fd' : 'transparent',
                      }}
                    >
                      <Box
                        sx={{
                          width: 28,
                          height: 28,
                          borderRadius: '8px',
                          display: 'grid',
                          placeItems: 'center',
                          flex: 'none',
                          bgcolor: tint[0],
                          color: tint[1],
                        }}
                      >
                        <g.Icon sx={{ fontSize: 17 }} />
                      </Box>
                      <Box component='span' sx={{ minWidth: 0, lineHeight: 1.45 }}>
                        <Highlight text={it.label} q={q} />
                      </Box>
                      {it.sub && (
                        <Box
                          component='span'
                          sx={{
                            ml: 'auto',
                            pl: 1,
                            color: tokens.sub,
                            fontSize: 12.3,
                            whiteSpace: 'nowrap',
                            display: { xs: 'none', sm: 'block' },
                          }}
                        >
                          {it.sub}
                        </Box>
                      )}
                    </Box>
                  );
                })}
                {g.total > g.items.length && expanded !== g.key && (
                  <Box
                    component='button'
                    type='button'
                    onClick={() => setExpanded(g.key)}
                    sx={{
                      border: 0,
                      bgcolor: 'transparent',
                      cursor: 'pointer',
                      px: 2,
                      py: 0.75,
                      fontFamily: 'inherit',
                      fontSize: 12.8,
                      fontWeight: 600,
                      color: tokens.primary,
                    }}
                  >
                    {g.label}をもっと見る（{Math.min(g.total, PER_GROUP_MORE).toLocaleString()}件まで）
                  </Box>
                )}
              </Box>
            ))}
            {!results.length && (
              <Box sx={{ px: 2, py: 2, fontSize: 13.5, color: tokens.sub }}>
                {loading ? '検索データを読み込んでいます…' : `「${q}」に一致するページは見つかりませんでした`}
              </Box>
            )}
            {!!results.length && loading && (
              <Box sx={{ px: 2, py: 1, fontSize: 12.3, color: tokens.muted }}>ほかの分野を読み込んでいます…</Box>
            )}
          </Box>
        )}
      </Box>
    </ClickAwayListener>
  );
}

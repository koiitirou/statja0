'use client';
import { Layout } from '@/components/layout';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import PinDropIcon from '@mui/icons-material/PinDrop';
import PublicIcon from '@mui/icons-material/Public';
import EqualizerIcon from '@mui/icons-material/Equalizer';
import PlaceIcon from '@mui/icons-material/Place';
import LocalHospitalIcon from '@mui/icons-material/LocalHospital';
import DomainIcon from '@mui/icons-material/Domain';
import VaccinesIcon from '@mui/icons-material/Vaccines';
import FavoriteIcon from '@mui/icons-material/Favorite';
import MedicalServicesIcon from '@mui/icons-material/MedicalServices';
import GlobalSearch from '@/components/GlobalSearch';
import { tokens } from '@/theme';
import popDpc from '@/components/ga_popular/dpc.json';
import popHospital from '@/components/ga_popular/hospital.json';
import popPrefecture from '@/components/ga_popular/prefecture.json';
import popNdb from '@/components/ga_popular/ndb.json';

// 入口カード。リンク先・説明文は改修前の8枚と同じ（病院だけ「病気から」「病院から」の2枚に分けた）。
const groups = [
  {
    key: 'hospital',
    title: '病院の統計（DPC）',
    note: 'DPCオープンデータ',
    cards: [
      { href: '/dpc/', title: '病院実績ランキング', sub: '日本のDPC病院一覧、診断病名一覧から治療実績ランキングを比較', Icon: LocalHospitalIcon },
      { href: '/hospital/', title: '病院一覧', sub: '病院名・都道府県から、入院数・手術件数・基本情報を調べる', Icon: DomainIcon },
    ],
  },
  {
    key: 'medical',
    title: '薬・診療の統計（NDB）',
    note: 'NDBオープンデータ',
    cards: [
      { href: '/ndb/', title: '処方薬ランキング', sub: '処方数・薬価の性別・都道府県別・区分別データランキング推移', Icon: VaccinesIcon },
      { href: '/medical/', title: '医科診療行為データ', sub: '医科診療行為の算定回数を性別・年齢別・都道府県別に比較（推移）', Icon: MedicalServicesIcon },
      { href: '/ndb/checkup/', title: '特定健診データ', sub: 'BMI、血圧、血液検査などのデータを比較', Icon: FavoriteIcon },
    ],
  },
  {
    key: 'region',
    title: '地域の統計',
    cards: [
      { href: '/pyramid/JP/', title: '人口ピラミッド', sub: '世界各国、日本、都道府県、市区町村の人口ピラミッド', Icon: EqualizerIcon },
      { href: '/world/', title: '世界ランキング', sub: '世界各国の統計データランキング', Icon: PublicIcon },
      { href: '/prefecture/', title: '都道府県ランキング', sub: '都道府県の統計データランキング', Icon: PlaceIcon },
      { href: '/city/', title: '市区町村ランキング', sub: '市区町村の統計データランキング', Icon: PinDropIcon },
    ],
  },
];

const popular = [
  { title: '病気別の病院ランキング', list: popDpc },
  { title: '病院', list: popHospital },
  { title: '処方薬', list: popNdb },
  { title: '都道府県ランキング', list: popPrefecture },
];

const EntryCard = ({ card, tint }) => (
  <Box
    component='a'
    href={card.href}
    sx={{
      display: 'flex',
      gap: 1.75,
      alignItems: { xs: 'center', md: 'flex-start' },
      bgcolor: '#fff',
      border: `1px solid ${tokens.border}`,
      borderRadius: `${tokens.radius}px`,
      px: { xs: 1.75, md: 2.25 },
      py: { xs: 1.5, md: 2 },
      color: tokens.text,
      textDecoration: 'none',
      transition: 'border-color .15s, box-shadow .15s',
      '&:hover': { borderColor: tokens.primary, boxShadow: '0 6px 18px -12px rgba(30,50,120,.5)' },
    }}
  >
    <Box sx={{ width: 40, height: 40, borderRadius: '11px', display: 'grid', placeItems: 'center', flex: 'none', bgcolor: tint[0], color: tint[1] }}>
      <card.Icon sx={{ fontSize: 23 }} />
    </Box>
    <Box sx={{ minWidth: 0 }}>
      <Box sx={{ fontSize: { xs: 15, md: 15.5 }, fontWeight: 700, lineHeight: 1.5 }}>{card.title}</Box>
      <Box sx={{ fontSize: 12.5, color: tokens.sub, lineHeight: 1.55, mt: '2px' }}>{card.sub}</Box>
    </Box>
  </Box>
);

export default function HomeClient() {
  const title1 = '世界・都道府県・市区町村・医療のデータランキング';
  return (
    <Layout bare hideSearch>
      <Box className='st-page'>
        <Box sx={{ textAlign: 'center', pt: { xs: 2.5, md: 5 }, pb: { xs: 1, md: 2 } }}>
          <Typography variant='h1' sx={{ fontSize: { xs: '1.35rem', md: '2.05rem' }, m: 0 }}>
            {title1}
          </Typography>
          <Box sx={{ color: tokens.sub, fontSize: { xs: 13.5, md: 15 }, mt: 1, mb: { xs: 2, md: 3 } }}>
            公的統計を、検索して、並べて、推移で比べる。
          </Box>
          <Box sx={{ maxWidth: 660, mx: 'auto' }}>
            <GlobalSearch variant='hero' placeholder='病気名、病院名、市区町村、薬の名前…' />
          </Box>
        </Box>

        {groups.map((g) => (
          <Box component='section' key={g.key} sx={{ mt: 3 }}>
            <Box component='h2' sx={{ fontSize: 15, fontWeight: 700, m: 0, mb: 1.25, display: 'flex', alignItems: 'baseline', gap: 1.25 }}>
              {g.title}
              {g.note && (
                <Box component='span' sx={{ fontSize: 12.3, color: tokens.muted, fontWeight: 400 }}>
                  {g.note}
                </Box>
              )}
            </Box>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: `repeat(${g.cards.length}, 1fr)` },
                gap: { xs: 1, md: 1.75 },
              }}
            >
              {g.cards.map((c) => (
                <EntryCard key={c.href} card={c} tint={tokens.tints[g.key]} />
              ))}
            </Box>
          </Box>
        ))}

        <Box component='section' sx={{ mt: 3.5 }}>
          <Box component='h2' sx={{ fontSize: 15, fontWeight: 700, m: 0, mb: 1.25 }}>
            よく見られているページ
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 1.75 }}>
            {popular.map((p) => (
              <Box
                key={p.title}
                sx={{ bgcolor: '#fff', border: `1px solid ${tokens.border}`, borderRadius: `${tokens.radius}px`, px: 2.25, pt: 2, pb: 1 }}
              >
                <Box component='h3' sx={{ fontSize: 14, fontWeight: 700, m: 0, mb: 0.75 }}>
                  {p.title}
                </Box>
                <Box component='ol' sx={{ m: 0, p: 0, listStyle: 'none', columnCount: { xs: 1, sm: 2 }, columnGap: 3 }}>
                  {p.list.slice(0, 8).map((x, i) => (
                    <Box
                      component='li'
                      key={x.p}
                      sx={{ display: 'flex', gap: 1.25, alignItems: 'baseline', py: 0.9, borderTop: `1px solid ${tokens.hairline}`, breakInside: 'avoid', fontSize: 13.3 }}
                    >
                      <Box component='span' sx={{ fontSize: 11.5, color: tokens.muted, width: 14, textAlign: 'right', fontWeight: 600, flex: 'none' }}>
                        {i + 1}
                      </Box>
                      <Box component='a' href={x.p} sx={{ color: tokens.primaryDark, fontWeight: 500, textDecoration: 'none', '&:hover': { color: tokens.primary } }}>
                        {x.t}
                      </Box>
                    </Box>
                  ))}
                </Box>
              </Box>
            ))}
          </Box>
        </Box>

        <Box sx={{ mt: 3, fontSize: 12, color: tokens.muted }}>
          出典：厚生労働省「DPC導入の影響評価に係る調査（退院患者調査）」、NDBオープンデータ ほか
        </Box>
      </Box>
    </Layout>
  );
}

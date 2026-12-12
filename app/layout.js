import { Inter, Noto_Sans_JP } from 'next/font/google';
import ThemeRegistry from '@/components/ThemeRegistry';
import GoogleAnalytics from '@/components/googleanalytics';
import GoogleAdsense from '@/components/googleadsense';
import './own.css';

// 欧文・数字は Inter、和文は Noto Sans JP。CSS 変数にして theme.js の fontFamily から参照する。
const inter = Inter({ subsets: ['latin'], display: 'swap', variable: '--font-inter' });
const notoSansJp = Noto_Sans_JP({
  weight: ['400', '500', '700'],
  display: 'swap',
  preload: false,
  variable: '--font-noto-sans-jp',
});

export const metadata = {
  metadataBase: new URL('https://statja.com'),
  description: '統計リアル - 日本と世界の統計データをランキング形式で紹介',
  title: {
    template: '%s | 統計リアル',
    default: '統計リアル',
  },
  openGraph: {
    images: [
      {
        url: '/img/twt/fav1.png',
        width: 300,
        height: 300,
      },
    ],
    type: 'website',
    locale: 'ja_JP',
    siteName: '統計リアル',
  },
  twitter: {
    card: 'summary',
    site: '@youtubetoday1',
    creator: '@youtubetoday1',
  },
  icons: {
    icon: '/fa1.png',
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang='ja' className={`${inter.variable} ${notoSansJp.variable}`}>
      <body>
        <ThemeRegistry>
          {children}
        </ThemeRegistry>
        <GoogleAnalytics />
        <GoogleAdsense />
      </body>
    </html>
  );
}

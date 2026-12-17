'use client';
import { useEffect, useState } from 'react';
import Script from 'next/script';
import { GA_ID, existsGaId } from '@/lib/gtag';

const enabled = existsGaId && process.env.NODE_ENV === 'production';

// サイトの小さなファイルを読めたときだけ計測を始める。
// ファイアウォールで拒否しているロボットが、保存済みのページを開いて人数に数えられるのを防ぐ
const GoogleAnalytics = () => {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    fetch('/ok.txt', { cache: 'no-store' })
      .then(async (r) => setOk(r.ok && (await r.text()).trim() === 'ok'))
      .catch(() => {});
  }, []);

  return (
    <>
      {ok && (
        <>
          <Script
            defer
            src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`}
            strategy='afterInteractive'
          />
          <Script id='ga' defer strategy='afterInteractive'>
            {`
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());    
              gtag('config', '${GA_ID}');
          `}
          </Script>
        </>
      )}
    </>
  );
};

export default GoogleAnalytics;

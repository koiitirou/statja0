export default function robots() {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
      },
      // Applebot（Safari・Spotlight・Siri の検索用）は通し、Apple の AI 学習には使わせない
      {
        userAgent: 'Applebot-Extended',
        disallow: '/',
      },
    ],
    sitemap: 'https://statja.com/sitemap_index.xml',
    host: 'https://statja.com',
  };
}

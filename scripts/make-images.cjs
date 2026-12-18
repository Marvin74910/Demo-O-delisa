// Génère public/og-image.png et public/apple-touch-icon.png (node scripts/make-images.cjs)
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  await p.goto('file://' + path.join(__dirname, 'og-image.html'));
  await p.screenshot({ path: path.join(__dirname, '../public/og-image.png') });
  await p.setViewportSize({ width: 180, height: 180 });
  await p.goto('about:blank');
  await p.setContent(`<body style="margin:0;background:#16110d"><img src="file://${path.join(__dirname, '../public/favicon.svg')}" style="width:180px;height:180px">`);
  await p.screenshot({ path: path.join(__dirname, '../public/apple-touch-icon.png') });
  await b.close();
})();

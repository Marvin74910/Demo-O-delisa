// Régénère public/og-image.jpg (node scripts/make-images.cjs).
// Le logo, le favicon et la photo du hero sont dans public/ et public/images/.
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  await p.goto('file://' + path.join(__dirname, 'og-image.html'));
  await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(__dirname, '../public/og-image.jpg'), type: 'jpeg', quality: 85 });
  await b.close();
})();

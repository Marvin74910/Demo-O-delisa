// Test de non-régression : l'espace pro doit rester entièrement utilisable après
// un rechargement de page (actualisation, « Version pour ordinateur » sur mobile…).
//
//   npm run build && npm run test:e2e
//
// Sert le dossier dist/ sur un port local (ou utilise BASE_URL si défini).
// Nécessite Playwright (Chromium) : npm i -D playwright && npx playwright install chromium
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const PORT = 4329;
const BASE = process.env.BASE_URL || `http://localhost:${PORT}`;
const PIN = process.env.PRO_PIN || '1234';
let server;
let browser;

test.before(async () => {
  if (!process.env.BASE_URL) {
    const root = new URL('../dist/', import.meta.url).pathname;
    const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.svg': 'image/svg+xml' };
    server = createServer(async (req, res) => {
      let file = join(root, normalize(decodeURIComponent(new URL(req.url, BASE).pathname)).replace(/^([.][.][/\\])+/, ''));
      try {
        if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
        res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' });
        res.end(await readFile(file));
      } catch {
        res.writeHead(404).end('not found');
      }
    });
    await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
  }
  browser = await chromium.launch();
});
test.after(async () => {
  await browser?.close();
  server?.close();
});

async function newPage(viewport = { width: 390, height: 844 }) {
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return { page, errors };
}

async function login(page) {
  await page.goto(BASE + '/espace-pro/');
  await page.fill('#pin', PIN);
  await page.keyboard.press('Enter');
  await page.waitForSelector('.pro-resa');
}

/** Vérifie que chaque carte est visible et que ses boutons répondent à un vrai clic. */
async function assertCardsUsable(page, label) {
  await page.waitForSelector('.pro-resa', { timeout: 5000 });
  const cards = page.locator('.pro-resa');
  const n = await cards.count();
  assert.ok(n > 0, `${label} : aucune carte de réservation`);
  assert.equal(await page.locator('.pro-day').count() > 0, true, `${label} : aucune journée`);
  for (let i = 0; i < n; i++) {
    const card = cards.nth(i);
    await card.scrollIntoViewIfNeeded();
    for (const sel of ['.pro-resa__name', '.pro-resa__covers', '.pro-call', '.pro-del', '.pro-status__btn--confirmed']) {
      const el = card.locator(sel).first();
      assert.ok(await el.isVisible(), `${label} : carte ${i} « ${sel} » invisible`);
      const box = await el.boundingBox();
      assert.ok(box && box.width > 0 && box.height > 0, `${label} : carte ${i} « ${sel} » sans taille`);
    }
    // Vrai clic (échoue si l'élément est masqué ou recouvert) puis vérification de l'effet.
    const name = (await card.locator('.pro-resa__name').textContent()).trim();
    const target = page.locator('.pro-resa', { hasText: name }).first().locator('.pro-status__btn--confirmed');
    await target.click({ timeout: 3000 });
    await page.waitForFunction(
      (nm) => [...document.querySelectorAll('.pro-resa')].some((c) => c.textContent.includes(nm) && c.querySelector('.pro-status__btn--confirmed[aria-pressed="true"]')),
      name
    );
  }
  return n;
}

test('connexion → 2 rechargements : toutes les cartes restent visibles et cliquables', async () => {
  for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 900 }]) {
    const { page, errors } = await newPage(viewport);
    await login(page);
    const count = await assertCardsUsable(page, `${viewport.width}px après connexion`);
    for (let i = 1; i <= 2; i++) {
      await page.reload();
      assert.equal(await page.locator('[data-app]').isHidden(), false, 'session perdue au rechargement');
      const after = await assertCardsUsable(page, `${viewport.width}px rechargement ${i}`);
      assert.equal(after, count, `rechargement ${i} : nombre de cartes différent`);
    }
    assert.deepEqual(errors, [], 'erreurs JavaScript');
    await page.close();
  }
});

test('données localStorage anciennes / corrompues : migrées sans casser le rendu', async () => {
  const { page, errors } = await newPage();
  await login(page);
  await page.evaluate(() => {
    const d = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
    localStorage.setItem(
      'odelisa.reservations.v1',
      JSON.stringify([
        { id: 'old1', date: d, people: '3', name: 'Ancien format', time: '20:00' }, // ancien champ, sans service/statut
        { id: 'ok1', date: d, service: 'midi', guests: 2, name: 'Valide', phone: '0600000000', status: 'confirmed', source: 'phone', createdAt: new Date().toISOString() },
        null,
        'texte',
        { name: 'Sans date' },
      ])
    );
    localStorage.setItem('odelisa.reservations.settings.v1', JSON.stringify({ capacity: { midi: 'abc' }, closed: ['x'] }));
  });
  await page.reload();
  const n = await assertCardsUsable(page, 'données migrées');
  assert.equal(n, 2);
  assert.ok(await page.locator('.pro-resa', { hasText: 'Ancien format' }).isVisible());
  assert.deepEqual(errors, []);
  await page.close();
});

import { chromium } from 'playwright';
import { createServer } from 'http';
import { readFileSync, existsSync, statSync } from 'fs';
import { extname, join, normalize } from 'path';
import { fileURLToPath } from 'url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const dist = join(__dirname, '..', 'dist');
const outDir = '/opt/cursor/artifacts';
const base = '/apex-trials';

const mime = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.map': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};

function serve() {
  return new Promise((resolve) => {
    const server = createServer((req, res) => {
      let url = decodeURIComponent(req.url || '/');
      if (url.startsWith(base)) url = url.slice(base.length) || '/';
      if (url === '/') url = '/index.html';
      const path = normalize(join(dist, url));
      if (!path.startsWith(dist) || !existsSync(path) || statSync(path).isDirectory()) {
        res.writeHead(404);
        res.end('not found');
        return;
      }
      res.writeHead(200, { 'Content-Type': mime[extname(path)] || 'application/octet-stream' });
      res.end(readFileSync(path));
    });
    server.listen(4173, '127.0.0.1', () => resolve(server));
  });
}

async function waitForGame(page) {
  await page.waitForFunction(() => window.__apexGame, null, { timeout: 10000 });
}

async function main() {
  const server = await serve();
  const browser = await chromium.launch({ headless: true });
  const errors = [];

  async function shot(name, size, action) {
    const page = await browser.newPage({
      viewport: size,
      deviceScaleFactor: 2,
      hasTouch: size.width < 800,
      isMobile: size.width < 800,
    });
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`${name}: ${msg.text()}`);
    });
    page.on('pageerror', (err) => errors.push(`${name}: ${err.message}`));
    await page.goto(`http://127.0.0.1:4173${base}/`, { waitUntil: 'networkidle' });
    await waitForGame(page);
    await action(page);
    await page.waitForTimeout(400);
    await page.screenshot({ path: join(outDir, name), fullPage: false });
    await page.close();
    console.log('wrote', name);
  }

  try {
    await shot('apex-mobile-title.png', { width: 390, height: 844 }, async () => {
      // title / track select already showing
      await pageWait();
    });

    await shot('apex-mobile-play.png', { width: 390, height: 844 }, async (page) => {
      await page.evaluate(() => window.__apexGame.debugStartTrack('dust-bowl'));
      await page.waitForTimeout(500);
      await page.evaluate(() => {
        const g = window.__apexGame;
        g.debugBoostForward();
      });
      await page.waitForTimeout(700);
    });

    await shot('apex-desktop-play.png', { width: 1280, height: 720 }, async (page) => {
      await page.evaluate(() => window.__apexGame.debugStartTrack('canyon-spine'));
      await page.waitForTimeout(400);
      await page.evaluate(() => {
        window.__apexGame.debugBoostForward();
        window.__apexGame.world?.bike && (window.__apexGame.debugBoostForward());
      });
      // Hold gas via keyboard simulation
      await page.keyboard.down('w');
      await page.waitForTimeout(900);
      await page.keyboard.up('w');
    });

    await shot('apex-finish-modal.png', { width: 1280, height: 720 }, async (page) => {
      await page.evaluate(() => {
        window.__apexGame.debugStartTrack('dust-bowl');
        window.__apexGame.debugShowFinish(41.25);
      });
      await page.waitForTimeout(500);
      await page.waitForSelector('.overlay:not(.hidden)', { timeout: 5000 });
    });
  } finally {
    await browser.close();
    server.close();
  }

  if (errors.length) {
    console.error('Console errors:');
    for (const e of errors) console.error(' -', e);
    process.exitCode = 1;
  } else {
    console.log('No console errors');
  }
}

function pageWait() {
  return new Promise((r) => setTimeout(r, 500));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

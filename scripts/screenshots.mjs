// Captures README screenshots from a running instance.
// Usage: APP_URL=http://localhost:4000 CHROME_PATH=/usr/bin/google-chrome npm run screenshots
import { chromium } from 'playwright-core';

const APP = process.env.APP_URL ?? 'http://localhost:4000';
const OUT = new URL('../docs/screenshots/', import.meta.url).pathname;
const PASSWORD = 'Jalsetu@2026';

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] });

async function session(email, viewport = { width: 1440, height: 900 }) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(`${APP}/login`);
  if (email) {
    const res = await page.request.post(`${APP}/api/auth/login`, { data: { email, password: PASSWORD } });
    const { token } = await res.json();
    await page.evaluate((t) => localStorage.setItem('jalsetu.token', t), token);
  }
  return { ctx, page };
}

// Scroll through the page so scroll-reveal sections appear, then let count-ups and charts finish.
async function settle(page) {
  await page.evaluate(async () => {
    for (let y = 0; y <= document.body.scrollHeight; y += 300) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 60));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(2200);
}

async function shot(page, name, path, waitFor) {
  await page.goto(`${APP}${path}`);
  if (waitFor) await page.waitForSelector(waitFor);
  await settle(page);
  await page.screenshot({ path: `${OUT}${name}.png`, fullPage: true });
  console.log('saved', name);
}

{
  const { ctx, page } = await session(null);
  await shot(page, '01-login', '/login', '.demo-grid');
  await ctx.close();
}
{
  const { ctx, page } = await session('manager@varthurgreens.in');
  await shot(page, '02-manager-dashboard', '/', '.chart');
  await page.goto(`${APP}/book`);
  await page.waitForSelector('.quote');
  await page.locator('.quote').first().click();
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}03-book-tanker-quotes.png`, fullPage: true });
  console.log('saved 03-book-tanker-quotes');
  await shot(page, '04-manager-bookings-otp', '/bookings', 'table');
  await shot(page, '05-manager-complaints', '/complaints', '.complaint');
  await ctx.close();
}
{
  const { ctx, page } = await session('dispatch@sancharicauvery.in');
  await shot(page, '06-vendor-jobs', '/jobs', '.job');
  await ctx.close();
}
{
  const { ctx, page } = await session('resident@varthurgreens.in', { width: 390, height: 844 });
  await shot(page, '07-resident-mobile', '/', '.chart');
  await ctx.close();
}
await browser.close();

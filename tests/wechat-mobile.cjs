// Exercise the production entry with all subresource images unavailable.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { join } = require('node:path');
const http = require('node:http'),
  fs = require('node:fs');
const key = 'seaside_merge_holiday_v5';
async function test(browser, url) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 MicroMessenger/8.0.55',
  });
  const errors = [],
    external = [];
  page.on('pageerror', (e) => {
    errors.push(e.message.slice(0, 165));
    console.error(errors.at(-1));
  });
  page.setDefaultTimeout(9000);
  await page.addInitScript(() => {
    delete Array.prototype.at;
    delete String.prototype.replaceAll;
    delete CanvasRenderingContext2D.prototype.roundRect;
    delete Element.prototype.replaceChildren;
    delete window.ResizeObserver;
  });
  await page.route('**/*', (r) => {
    const req = r.request();
    if (
      req.resourceType() === 'image' ||
      req.url().includes('/assets/') ||
      req.url().includes('manifest.json')
    ) {
      external.push(req.url().slice(0, 110));
      return r.abort();
    }
    return r.continue();
  });
  const read = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
  const tap = async (s) => page.locator(s).first().tap();
  const shot = async (label) => {
    if (process.env.SNAP_DIR)
      await page.screenshot({ path: join(process.env.SNAP_DIR, 'wechat-' + label + '.png') });
  };
  try {
    await page.goto(url, { waitUntil: 'commit', timeout: 60000 });
    await page.waitForURL('**/wechat.html*', { timeout: 60000 });
    await page.locator('#route-enter').waitFor();
    await page.locator('#mobile-loading').waitFor({ state: 'detached' });
    const embedded = await page.evaluate(() => Object.values(SPRITES).filter(v => v.startsWith('data:')).length);
    assert(embedded >= 60 && embedded < 90);
    const decodeAll = () => page.evaluate(async () => {
      const assets = Object.entries(window.SPRITES);
      for (let i = 0; i < assets.length; i += 10)
        await Promise.all(
          assets.slice(i, i + 10).map(async ([k, v]) => {
            if (!/^data:image\/(jpeg|png);base64,/.test(v)) throw new Error(k);
            const img = new Image();
            img.src = v;
            await img.decode();
            if (!img.naturalWidth) throw new Error(k);
          }),
        );
      return assets.length;
    });

    assert(
      await page
        .locator('.route-chart')
        .evaluate((e) => getComputedStyle(e).backgroundImage.includes('data:image/')),
    );
    await shot('map');
    await tap('#route-enter');
    await tap('#skip-coach');
    assert.equal(await page.locator('.cell').count(), 63);
    await shot('shop');
    const pos = await page.locator('[data-idx="8"]').boundingBox();
    for (let i = 0; i < 2; i++) await page.touchscreen.tap(pos.x + pos.width / 2, pos.y + pos.height / 2);
    assert.equal((await read()).merges, 1);
    await page.reload({ timeout: 60000 });
    await page.locator('#mobile-loading').waitFor({ state: 'detached' });
    assert.equal((await read()).merges, 1);
    assert.deepEqual(external, []);
    await tap('#nav button:nth-child(4)');
    await page.locator('#wx-image-help a').waitFor();
    assert(external.length > 0);
    await tap('#wx-image-help a');
    await page.waitForURL('**/wechat-full.html', { timeout: 60000 });
    await page.locator('#mobile-loading').waitFor({ state: 'detached' });
    assert.equal((await read()).merges, 1);
    assert(external.every(url => url.includes('/assets/')));
    external.length = 0;
    const count = await decodeAll();
    assert(count >= 606);
    await tap('#nav button:nth-child(4)');
    assert.equal(await page.locator('.booths .stall').count(), 10);
    await page.waitForFunction(
      () => Array.from(document.querySelectorAll('.stall img')).filter((i) => i.naturalWidth > 0).length >= 10,
    );
    await shot('arcade');
    assert.deepEqual(errors, []);
    assert.deepEqual(external, []);
    console.log('OK', page.url(), count, 'images decoded, 63 cells, save, 10 games, 0 network images');
    await page.goto(new URL('?standard=1', url).href, { timeout: 60000 });
    assert.equal((await read()).merges, 1);
    assert(!page.url().includes('wechat.html'));
  } catch (e) {
    await shot('error').catch(() => {});
    console.error(page.url(), errors, external.slice(0, 5));
    throw e;
  } finally {
    await page.close();
  }
}
(async () => {
  const server = http.createServer((req, res) => {
    const name = new URL(req.url, 'http://localhost').pathname;
    if (!['/', '/index.html', '/wechat.html', '/wechat-full.html'].includes(name)) return res.writeHead(404).end();
    res.writeHead(200, { 'Content-Type': 'text/html;charset=UTF-8' });
    fs.createReadStream(join(__dirname, '..', name === '/' ? 'index.html' : name)).pipe(res);
  });
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    if (!process.env.LIVE_URL) await new Promise((done) => server.listen(0, '127.0.0.1', done));
    await test(browser, process.env.LIVE_URL || 'http://127.0.0.1:' + server.address().port + '/');
  } finally {
    if (server.listening) server.close();
    await browser.close();
  }
})().catch((e) => {
  console.error(String(e).slice(0, 470));
  process.exitCode = 1;
});

const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { resolve, join } = require('node:path');
const { pathToFileURL } = require('node:url');
const key = 'seaside_merge_holiday_v5';
async function test(browser, w, h, file) {
  const p = await browser.newPage({
    viewport: { width: w, height: h },
    hasTouch: true,
    isMobile: w < 1000,
    deviceScaleFactor: 1,
  });
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e)));
  p.setDefaultTimeout(4400);
  const read = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
  const seed = async (s) => {
    await p.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [key, s]);
    await p.reload();
  };
  const tap = (x) => p.locator(x).first().tap();
  const text = (q, x) => p.locator(q).filter({ hasText: x }).first().tap();
  const shot = async (id) => {
    if (process.env.SNAP_DIR) {
      await p.waitForTimeout(240);
      await p.screenshot({ path: join(process.env.SNAP_DIR, w + '-' + id + '.png') });
    }
  };
  const fromMap = async () => {
    await tap('#route-album');
    await p.locator('.album-cover').waitFor();
    assert.equal(await p.locator('.album-grid button').count(), 12);
  };
  try {
    await p.goto(pathToFileURL(resolve(file)).href);
    await fromMap();
    assert.equal(await p.locator('.album-grid .found').count(), 0);
    await tap('.album-grid button');
    assert.match(await p.locator('.keepsake-detail').innerText(), /合成/);
    await text('.keepsake-detail button', '回小店');
    const cell = await p.locator('[data-idx="8"]').boundingBox();
    for (let i = 0; i < 2; i++) await p.touchscreen.tap(cell.x + cell.width / 2, cell.y + cell.height / 2);
    assert((await read()).album.found.includes(0));
    await tap('#nav button:nth-child(2)');
    const s = await read();
    delete s.album;
    s.harbor.introduced = false;
    s.playerLv = s.paidLv = 15;
    s.unlockedChains.push('drink');
    s.harbor.sold = ['shell', 'drink'];
    s.harbor.combined = 3;
    s.harbor.supplied = 3;
    s.records.bubble = 16;
    s.records.pets = 8;
    s.garden.stock[0] = 2;
    s.garden.decor = [{ i: 0 }, { i: 1 }, { i: 2 }];
    s.garden.oysters = [1, 0, 0];
    s.garden.opened = [7];
    s.garden.tab = 7;
    await seed(s);
    await fromMap();
    await shot('album');
    assert.equal(await p.locator('.found').count(), 8);
    assert(
      await p
        .locator('.album-grid img')
        .evaluateAll((imgs) => imgs.every((i) => i.complete && i.naturalWidth > 0)),
    );
    assert(await p.locator('#shop-modal-body').evaluate((b) => b.scrollWidth <= b.clientWidth + 1));
    await tap('.album-group footer button');
    await p.locator('.keepsake-detail').waitFor();
    const a = await read();
    assert.equal(a.coins, s.coins + 500);
    assert.equal(a.diamonds, s.diamonds + 6);
    assert.equal(a.warehouseSlots, s.warehouseSlots + 1);
    await tap('.keepsake-detail button');
    await text('.album-grid button', '月光珍珠');
    await text('.keepsake-detail button', '珍珠湾');
    await tap('.oyster-row button');
    const almost = await read();
    assert(almost.album.found.includes(6));
    Object.assign(almost, { lights: 8, shopView: undefined });
    almost.harbor.introduced = false;
    almost.records.catch = 22;
    almost.shift.rush = [2, 2];
    await seed(almost);
    await fromMap();
    assert.equal(await p.locator('.found').count(), 12);
    await shot('album-full');
    await tap('.album-final button');
    const after = await read();
    assert.equal(after.album.claimed.length, 4);
    assert.equal(after.coins, almost.coins + 14500);
    assert.equal(after.blue, almost.blue + 30);
    assert.equal(after.diamonds, almost.diamonds + 42);
    assert.equal(after.warehouseSlots, almost.warehouseSlots + 4);
    await shot('prize');
    await text('.keepsake-detail button', '换上庆典店景');
    await p.reload();
    assert.equal((await read()).coins, after.coins);
    assert.equal(await p.locator('#cafe-header-scene').getAttribute('data-vista'), 'cafe-festival');
    await shot('festival');
    await tap('#nav button:nth-child(5)');
    await text('.market-tabs button', '我的');
    await text('.market-switch button', '成就');
    await tap('.album-link button');
    assert.equal(await p.locator('.album-group footer button').count(), 0);
    assert.deepEqual(errors, []);
    console.log({ file, w, earned: after.album.found.length, claims: after.album.claimed.length });
  } catch (e) {
    console.log(errors, (await p.locator('body').innerText()).slice(0, 430));
    await shot('album-failure');
    throw e;
  } finally {
    await p.close();
  }
}
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  try {
    for (const [w, h] of [
      [390, 844],
      [320, 568],
      [844, 390],
      [1280, 820],
    ])
      await test(b, w, h, w === 320 ? '海滨假日集市.html' : 'index.html');
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

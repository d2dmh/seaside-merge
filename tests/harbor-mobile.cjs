// Phone & landscape tests of the actual map, inventory and household actions.
// Fixtures only skip the wait for the end of a shift and distance between ports.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { resolve, join } = require('node:path');
const { pathToFileURL } = require('node:url');
const key = 'seaside_merge_holiday_v5';
async function check(browser, file, width, height) {
  const p = await browser.newPage({
    viewport: { width, height },
    isMobile: width < 1000,
    hasTouch: true,
    deviceScaleFactor: 1,
  });
  p.setDefaultTimeout(4500);
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e)));
  const tap = (sel) => p.locator(sel).first().tap();
  const text = (sel, str) => p.locator(sel).filter({ hasText: str }).first().tap();
  const read = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
  const visible = (sel) => p.locator(sel).first().waitFor();
  const nav = (i) => tap('#nav button:nth-child(' + i + ')');
  const shot = async (name) => {
    if (process.env.SNAP_DIR) {
      await p.waitForTimeout(300);
      await p.screenshot({ path: join(process.env.SNAP_DIR, width + '-' + name + '.png') });
    }
  };
  const seed = async (s) => {
    await p.evaluate(([k, x]) => localStorage.setItem(k, JSON.stringify(x)), [key, s]);
    await p.reload();
    await visible('.order-card');
  };
  try {
    await p.goto(pathToFileURL(resolve(file)).href);
    await visible('#route-enter');
    await shot('map');
    for (let i = 0; i < 5; i++) {
      await tap('[data-port="' + i + '"]');
      assert.equal(await p.locator('[data-port="' + i + '"]').getAttribute('aria-pressed'), 'true');
      assert(await p.locator('#route-enter').isVisible());
      const cut = await p
        .locator('#route-enter')
        .evaluate((b) => b.getBoundingClientRect().bottom > innerHeight + 1);
      assert(!cut, 'map action clipped ' + width + ' ' + i);
    }
    await tap('#route-enter');
    await shot('shop');
    await tap('#skip-coach');
    const base = await read();
    assert(base.harbor.introduced);
    await tap('.order-card .order-tray');
    assert.deepEqual((await read()).board, base.board);
    assert.equal(await p.locator('.cell.reserved').count(), 0);
    assert.match(await p.locator('#toast-box').innerText(), /经验/);
    await shot('material');
    await tap('.order-card .order-tray');
    assert.equal((await read()).harbor.pin, undefined);
    await p.reload();
    await tap('#manifest-open');
    await visible('.ship-now');
    await shot('dispatch');
    await tap('.ship-now button');
    const both = await read();
    assert.equal(both.ordersDone, 2);
    assert.equal(both.harbor.combined, 1);
    assert.equal(both.board.filter(Boolean).length, 3);
    assert.equal(both.harbor.pin, undefined);
    assert.equal(both.xp, 19);
    // Two orders compete for one piece, then replenish from the existing v5 warehouse format.
    const single = structuredClone(base);
    single.board[9] = null;
    single.orders[0].reqs = [{ chainId: 'shell', level: 1 }];
    single.orders[1].reqs = [{ chainId: 'shell', level: 1 }];
    single.warehouse = [{ chainId: 'shell', level: 1, shiny: true }];
    await seed(single);
    await tap('.order-card .order-tray');
    assert.equal(await p.locator('[data-serve-idx]').count(), 2);
    await tap('#manifest-open');
    assert.equal(await p.locator('.ship-now').count(), 0);
    await tap('#modal-shop .close-x');
    const missing = structuredClone(single);
    missing.board[8] = null;
    await seed(missing);
    await tap('#manifest-open');
    await text('.dispatch button', '从仓库取');
    const pulled = await read();
    assert.equal(pulled.warehouse.length, 0);
    assert.equal(pulled.board.filter((x) => x?.kind === 'item' && x.shiny).length, 1);
    await tap('#modal-shop .close-x');
    await tap('[data-serve-idx="0"]');
    assert.equal((await read()).ordersDone, 1);
    const q = structuredClone(base);
    Object.assign(q, {
      coins: 8000,
      xp: 1600,
      playerLv: 4,
      paidLv: 4,
      awaitOpening: false,
      openSeconds: 119,
      seconds: 361,
    });
    await seed(q);
    await tap('#route-open');
    assert.equal(await p.locator('#route-upgrade').count(), 0);
    await tap('[data-task="goods"]');
    await visible('.order-card');
    await tap('[data-serve-idx="0"]');
    await tap('#route-open');
    await tap('[data-task="goods"]');
    await visible('.merch-grid');
    await shot('workshop');
    await text('.merch', '复古咖啡机');
    await text('.detail button', '金币');
    assert((await read()).unlockedChains.includes('drink'));
    await nav(2);
    await visible('.baymap');
    const garden = (await read()).garden;
    const end = {
      ...q,
      seconds: 1,
      openSeconds: 479,
      garden,
      shift: {
        ...q.shift,
        manual: 8,
        total: 8,
        good: 8,
        handGood: 8,
        handRevenue: 240,
        revenue: 240,
        tomorrow: 1,
      },
    };
    await seed(end);
    await visible('.baymap.dusk');
    await shot('home');
    await text('.map-inner button', '农场');
    await text('.farm-tools button', '一键播种');
    await text('.gd-grid button', '胡萝卜');
    await text('.sheet button', '购买并播种');
    const fields = (await read()).garden.plots;
    assert.equal(fields.filter(Boolean).length, 4);
    await tap('.map-back button');
    await text('.map-inner button', '小屋');
    await shot('nightroom');
    await text('.house-bar button', '睡到明天');
    await p.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).day === 2, key);
    await p.waitForTimeout(1900);
    await shot('dawn');
    await text('.dawn-brief button', '农场收获');
    await text('.farm-tools button', '全部收获');
    const crops = (await read()).garden.stock[0];
    assert(crops >= 4);
    await tap('.map-back button');
    await text('.map-inner button', '小屋');
    await tap('.pack-link button');
    await visible('.pantry');
    await shot('pantry');
    await text('.pantry-options button', '迎客果茶');
    assert.equal((await read()).garden.stock[0], crops - 1);
    await tap('.pack-link button');
    await text('.pantry-options button', '码头餐篮');
    assert.equal((await read()).garden.stock[0], crops - 1);
    await nav(1);
    await p.reload();
    assert.equal((await read()).seconds, 480);
    await tap('[data-idx="0"]');
    const active = await read();
    assert.equal(active.harbor.supplied, 1);
    assert.equal(active.shift.breakfast, 'basket');
    assert.equal(active.harbor.box, undefined);
    const next = {
      ...active,
      unlockedChains: ['shell', 'drink'],
      harbor: { ...active.harbor, sold: ['shell', 'drink'] },
    };
    next.board[6] = { uid: 'g2', kind: 'generator', chainId: 'drink', level: 1 };
    await seed(next);
    await tap('#lv-crest-btn');
    await tap('#route-upgrade');
    assert.equal((await read()).playerLv, 5);
    await shot('port');
    assert.equal(await p.locator('#route-upgrade').count(), 0);
    await tap('#route-enter');
    assert.equal(await p.locator('#cafe-header-scene').getAttribute('data-vista'), 'cafe-terrace');
    const upgraded = (await read()).playerLv;
    for (const [lv, scene] of [
      [10, 'cafe-bakery'],
      [20, 'cafe-beacon'],
    ]) {
      const event = structuredClone(next);
      Object.assign(event, { playerLv: lv, paidLv: lv, openSeconds: 132, seconds: 348, awaitOpening: false });
      Object.assign(event.shift, { level: lv, rushGoal: 12, rush: [1, 0] });
      await seed(event);
      assert.equal(await p.locator('#cafe-header-scene').getAttribute('data-vista'), scene);
      await shot(scene);
      await tap('#shift-toggle');
      assert.match(await p.locator('.daily-ledger').innerText(), /接力/);
      await tap('#modal-shop .close-x');
    }
    assert.deepEqual(errors, []);
    console.log({
      width,
      height,
      file,
      paired: both.ordersDone,
      packed: active.shift.breakfast,
      port: upgraded,
    });
  } catch (e) {
    console.error(errors, (await p.locator('body').innerText()).slice(0, 400));
    await shot('map-error');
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
      await check(b, w === 320 ? '海滨假日集市.html' : 'index.html', w, h);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

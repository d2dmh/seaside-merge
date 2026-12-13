// Real touch interactions in isolated storage. Shorten idle periods using v5 fixtures.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { resolve, join } = require('node:path');
const key = 'seaside_merge_holiday_v5';
async function check(browser, file, width, height) {
  const p = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 1,
    viewport: { width, height },
  });
  const errors = [];
  p.setDefaultTimeout(4400);
  p.on('pageerror', (e) => errors.push(String(e)));
  const shot = async (name) => {
    if (process.env.SNAP_DIR) {
      await p.waitForTimeout(270);
      await p.screenshot({ path: join(process.env.SNAP_DIR, width + '-' + name + '.png') });
    }
  };
  const read = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
  const seed = async (s) => {
    await p.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [key, s]);
    await p.reload();
    await p.locator('.order-card').first().waitFor();
  };
  const tap = (sel) => p.locator(sel).first().tap();
  const text = (sel, str) => p.locator(sel).filter({ hasText: str }).first().tap();
  const nav = (i) => tap('#nav button:nth-child(' + i + ')');
  const title = () => p.locator('#shift-title').innerText();
  const close = () => tap('#modal-shop .close-x');
  const visible = (selector) => p.locator(selector).first().waitFor();
  async function inside(sel) {
    const ok = await p.locator(sel).evaluateAll(
      (list) =>
        list.length &&
        list.every((el) => {
          const b = el.getBoundingClientRect(),
            x = b.left + b.width / 2,
            y = b.top + b.height / 2;
          return (
            b.left >= -1 &&
            b.right <= innerWidth + 1 &&
            b.top >= -1 &&
            b.bottom <= innerHeight + 1 &&
            el.contains(document.elementFromPoint(x, y))
          );
        }),
    );
    assert(ok, 'touch target is obscured: ' + sel);
  }
  try {
    await p.goto(pathToFileURL(resolve(file)).href);
    await p.locator('#route-enter').tap();
    const base = await read();
    assert.match(await title(), /珊瑚/);
    await tap('#skip-coach');
    await p.reload();
    assert.equal((await read()).coach, null);
    await seed(base);
    await tap('[data-idx="0"]');
    await p.waitForTimeout(350);
    assert.match(await title(), /双击/);
    const target = await p.locator('.cell.coach-mark').first().boundingBox();
    for (let i = 0; i < 2; i++)
      await p.touchscreen.tap(target.x + target.width / 2, target.y + target.height / 2);
    assert.match(await title(), /交付/);
    await tap('.serve-btn.coach-mark');
    assert.equal((await read()).coach, null);
    const open = { ...base, awaitOpening: false, coach: null, openSeconds: 120, seconds: 360, coins: 850 };
    await seed(open);
    await tap('#shift-toggle');
    const left = await p.locator('#shift-progress').innerText();
    await p.waitForTimeout(1200);
    assert.equal(await p.locator('#shift-progress').innerText(), left);
    await close();
    await tap('.rush-seat [data-serve-idx="0"]');
    await tap('.rush-seat [data-serve-idx="1"]');
    const peak = await read();
    assert.deepEqual(peak.shift.rush, [2, 0]);
    assert.equal(peak.shift.tips, 22);
    for (const [id, n, name] of [
      ['swift', 13, '阿梭'],
      ['coral', 0, '绯钳'],
      ['maestro', 2, '白浪'],
    ]) {
      const s = structuredClone(open);
      Object.assign(s, { openSeconds: 175, seconds: 305, playerLv: 6, paidLv: 6 });
      Object.assign(s.orders[1], {
        customerId: id,
        requestLeft: n,
        reqs: [{ chainId: 'shell', level: 1 }],
        left: 28,
        patience: 60,
      });
      Object.assign(s.orders[2], { left: 20, patience: 60 });
      await seed(s);
      await visible('.particular .cust-avatar');
      assert.match(await title(), new RegExp(name));
      await visible('.wait.soon');
      await visible('.wait.urgent');
      const avatar = p.locator('.particular img.cust-sp-img');
      assert(await avatar.evaluate((img) => img.complete && img.naturalWidth > 0));
      await shot('customer-' + id);
      const b = await avatar.boundingBox();
      await p.touchscreen.tap(b.x + b.width * 0.4, b.y + b.height * 0.55);
      assert.match(await p.locator('.request-note').innerText(), new RegExp(name));
      assert.doesNotMatch(await p.locator('.request-note').innerText(), /undefined/);
      assert.match(await p.locator('.request-note p').innerText(), /金/);
      await shot('request-' + id);
      await close();
      await tap('[data-serve-idx="1"]');
      assert.equal((await read()).shift.fulfilled || 0, id === 'maestro' ? 0 : 1);
    }
    await nav(2);
    const garden = (await read()).garden;
    const crops = {
      ...garden,
      tab: 4,
      opened: [3, 4, 7],
      plots: [null, null, null, null, { i: 0, planted: Date.now() - 200000, end: Date.now() - 5000 }],
      plotPages: { 4: 2 },
      fieldPage: 0,
      cooking: { end: 1, quality: '家常' },
      meal: 0,
      oysters: [1, 0, 0],
    };
    const ready = { ...open, playerLv: 15, paidLv: 15, stamina: 0, garden: crops };
    await seed(ready);
    await nav(3);
    assert.equal(await p.locator('[data-supply]').count(), 3);
    await shot('supplies');
    await inside('[data-supply]');
    await tap('[data-supply="1"]');
    assert.match(await p.locator('.field-pages').innerText(), /晚霞田/);
    assert.equal((await read()).stamina, 0);
    await text('.farm-tools button', '全部收获');
    assert((await read()).stamina > 0);
    await nav(3);
    await tap('[data-supply="4"]');
    await text('.kitchen button', '享用料理');
    assert.equal((await read()).garden.cooking, null);
    await nav(3);
    await tap('[data-supply="7"]');
    await tap('.oyster-row button');
    assert.equal((await read()).garden.oysters[0], 0);
    await seed(ready);
    await tap('[data-idx="0"]');
    await tap('#toast-box button');
    assert.equal((await read()).garden.fieldPage, 2);
    const late = {
      ...open,
      openSeconds: 250,
      seconds: 230,
      garden: crops,
      shift: {
        ...open.shift,
        manual: 6,
        total: 6,
        good: 6,
        handGood: 6,
        handRevenue: 200,
        revenue: 200,
        rush: [2, 0],
        tips: 22,
        tomorrow: 1,
      },
    };
    await seed(late);
    await tap('#shift-toggle');
    await text('.ledger-acts button', '提前打烊');
    await text('.early-close button', '取消');
    assert.equal((await read()).night, false);
    await text('.ledger-acts button', '提前打烊');
    await text('.early-close button', '确定打烊');
    await visible('.baymap.dusk');
    assert.equal((await read()).garden.tab, 0);
    await tap('.night-receipt button');
    assert.equal(await p.locator('.journal button').filter({ hasText: '睡到明天' }).count(), 0);
    await tap('.ledger-help summary');
    await text('.ledger-help button', '延时沙漏');
    const extended = await read();
    assert.equal(extended.night, false);
    assert.equal(extended.coins, 690);
    assert(extended.seconds > 405 && extended.seconds <= 410);
    assert.equal(extended.reports.length, 0);
    assert.deepEqual(extended.shift.rush, [2, 0]);
    const final = { ...extended, seconds: 1, openSeconds: 659, lights: 7 };
    await seed(final);
    await visible('.baymap.dusk');
    await p.reload();
    await visible('.baymap.dusk');
    assert.equal((await read()).day, 1);
    await shot('home');
    await inside('.map-inner button');
    await tap('.night-receipt button');
    await text('.ledger-nav button', '海岛故事');
    assert.equal(await p.locator('button:visible').filter({ hasText: '睡到明天' }).count(), 0);
    await text('.ledger-nav button', '打烊结算');
    await tap('.ledger-help summary');
    assert.match(await p.locator('.ledger-help').innerText(), /今日已购/);
    assert.equal((await read()).coins, 690);
    await close();
    await text('.map-inner button', '小屋');
    await shot('cottage');
    await inside('.house-bar button');
    await text('.house-bar button', '睡到明天');
    await p.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).day === 2, key);
    const next = await read();
    assert.equal(next.coins, 716);
    assert.equal(next.garden.tab, 0);
    assert.equal(next.lights, 8);
    assert.equal(next.reports.length, 1);
    assert.equal(next.reports[0].reward, 20);
    assert.match(next.special, /邮船/);
    assert.deepEqual(
      next.orders.map((o) => o.id),
      final.orders.map((o) => o.id),
    );
    await p.reload();
    assert.equal((await read()).coins, 716);
    await tap('#shift-toggle');
    await text('.ledger-nav button', '往日账单');
    await visible('.ledger-history article');
    await close();
    await nav(4);
    await text('.market-tabs button', '海岛收藏');
    await text('.market-switch button', '店景');
    await p.locator('.vista-card').filter({ hasText: '灯塔群岛' }).locator('button').tap();
    assert.equal((await read()).shopView, 'lighthouse-sea');
    await seed({ ...open, playerLv: 15, paidLv: 15 });
    assert.equal(await p.locator('#cafe-header-scene').getAttribute('data-vista'), 'cafe-marina');
    assert.deepEqual(errors, []);
    console.log({
      file,
      width,
      coach: true,
      peak: peak.shift.tips,
      guestTypes: 3,
      home: true,
      lights: next.lights,
      bonus: next.reports[0].reward,
    });
  } catch (e) {
    console.error(errors, (await p.locator('body').innerText()).slice(0, 460));
    await shot('shift-error');
    throw e;
  } finally {
    await p.close();
  }
}
(async () => {
  const b = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    await check(b, 'index.html', 390, 844);
    await check(b, '海滨假日集市.html', 320, 568);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

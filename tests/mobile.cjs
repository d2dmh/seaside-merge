// Optional Chrome integration check. Requires playwright and a local Chrome.
// Uses throwaway browser contexts, never a player's browser profile.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const { resolve, join } = require('node:path');
const key = 'seaside_merge_holiday_v5';
const rest = 'arcadeRestPerGameV1';
const pages = ['index.html', '海滨假日集市.html'];
const errors = [];
async function check(browser, file, width, height) {
  const p = await browser.newPage({
    viewport: { width, height },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 1,
  });
  p.setDefaultTimeout(4000);
  p.on('pageerror', (e) => errors.push(String(e)));
  const shot = async (name) => {
    if (process.env.SNAP_DIR) {
      await p.waitForTimeout(180);
      await p.screenshot({ path: join(process.env.SNAP_DIR, width + '-' + name + '.png') });
    }
  };
  const read = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
  const seed = async (values, rests = {}) => {
    await p.evaluate(
      ([key, values, rest, rests]) => {
        localStorage.setItem(key, JSON.stringify(values));
        localStorage.setItem(rest, JSON.stringify(rests));
      },
      [key, values, rest, rests],
    );
    await p.reload();
    await p.locator('.order-card').first().waitFor();
  };
  const tap = async (selector) => p.locator(selector).first().tap();
  const byText = async (selector, txt) => p.locator(selector).filter({ hasText: txt }).first().tap();
  const nav = (n) => tap('#nav button:nth-child(' + n + ')');
  const bounds = async () => {
    const w = await p.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    assert(w[0] <= w[1] + 1, 'horizontal overflow ' + w);
  };
  try {
    await p.goto(pathToFileURL(resolve(file)).href);
    await p.locator('#route-enter').tap();
    await p.waitForTimeout(1150);
    const base = await read();
    assert.equal(base.stamina, 24);
    assert.equal(base.seconds, 480);
    assert.equal(await p.locator('#time-label').textContent(), '待开店');
    await shot('new');
    const same = await p.locator('[data-idx="8"]').boundingBox();
    for (let i = 0; i < 2; i++) await p.touchscreen.tap(same.x + same.width / 2, same.y + same.height / 2);
    assert.equal((await read()).merges, 1);
    await seed(base);
    await bounds();
    // Two gestures on the same button must consume just one order.
    const center = await p.locator('[data-serve-idx="0"]').boundingBox();
    const before = Date.now();
    for (let i = 0; i < 2; i++)
      await p.touchscreen.tap(center.x + center.width / 2, center.y + center.height / 2);
    await p.waitForFunction(
      (old) => document.querySelector('.order-card').dataset.ordId !== old,
      base.orders[0].id,
    );
    const seatTime = Date.now() - before;
    assert.equal((await read()).ordersDone, 1);
    assert(seatTime < 1250, 'slow replacement ' + seatTime);
    // A delivery can randomly start four free productions. Remove this event
    // from the fixed 24-paid-taps check so a valid extra item is not a failure.
    const afterFirst = await read();
    if (afterFirst.event === '免费体力') await seed({ ...afterFirst, event: null, freeUses: 0 });
    const cell = await p.locator('.cell[data-idx="0"]').boundingBox();
    const t0 = Date.now();
    for (let i = 0; i < 24; i++) {
      await p.waitForTimeout(Math.max(0, i * 125 - (Date.now() - t0)));
      await p.touchscreen.tap(cell.x + cell.width / 2, cell.y + cell.height / 2);
    }
    const elapsed = Date.now() - t0;
    await p.waitForTimeout(350);
    const drained = await read();
    assert.equal(drained.stamina, 0);
    assert.equal(drained.board.filter(Boolean).length, 28);
    await tap('.cell[data-idx="0"]');
    await tap('#toast-box button');
    await tap('[data-game="bubble"]');
    await tap('#mg-lobby');
    assert.equal(await p.locator('.stall:disabled').count(), 0);
    assert.equal((await read()).stamina, 0);
    await tap('[data-game="bubble"]');
    const canvas = await p.locator('#arcade-canvas').boundingBox();
    for (const row of [4, 5]) {
      await p.touchscreen.tap(
        canvas.x + (canvas.width * (40 + 2.5 * 62)) / 390,
        canvas.y + (canvas.height * (136 + (row + 0.5) * 62)) / 620,
      );
    }
    await tap('#tide-return');
    await p.locator('[data-again]').waitFor();
    await shot('reward');
    assert((await read()).stamina > 0);
    await tap('[data-again]');
    assert.equal(await p.locator('.stall:disabled').count(), 1);
    assert(await p.locator('[data-game="bubble"]').isDisabled());
    await shot('rest');
    await p.reload();
    await nav(4);
    assert(await p.locator('[data-game="bubble"]').isDisabled());
    await tap('[data-game="pets"]');
    await p.locator('#pet-settle').waitFor();
    await nav(1);
    const all = {};
    const playable = await p.evaluate(() => Object.keys(GAME_DATA.arcadeFeats).filter(k=>!['memory','catch','water'].includes(k)));
    for (const [i, k] of ['water', ...playable].entries())
      all[k] = Date.now() + 30000 + i * 10000;
    await seed(drained, all);
    await nav(4);
    assert.equal(await p.locator('.stall:disabled').count(), playable.length);
    assert.match(await p.locator('[data-game="water"] small').innerText(), /应急/);
    assert.equal((await read()).stamina, 0);
    await shot('relief');
    await tap('[data-game="water"]');
    await p.locator('#minigame-stage[data-score="water"]').waitFor();
    await nav(1);
    await seed({
      ...base,
      coins: 3500,
      diamonds: 100,
      propsBag: { time_hourglass: 1, chain_wand: 1, upgrade_star: 1 },
      marketVersion: undefined,
      awaitOpening: undefined,
      talents: { tips: 2, order_gold: 3, comfort: 1 },
    });
    const fresh = await read();
    assert.equal(fresh.marketReceipt.refund, 5);
    assert.equal(fresh.diamonds, 105);
    assert.equal(fresh.propsBag.upgrade_star, 2);
    assert.equal(fresh.propsBag.freeze, 2);
    assert.equal(
      await p.evaluate((k) => JSON.parse(localStorage.getItem(k + '.preMarket')).propsBag.chain_wand, key),
      1,
    );
    await p.reload();
    assert.equal((await read()).diamonds, fresh.diamonds);
    await nav(5);
    assert.equal(await p.locator('.market-tabs button').count(), 4);
    await byText('.merch', '海神能量圣杯');
    await byText('.detail button', '购买并使用');
    const bought = await read();
    assert.equal(bought.stamina, 84);
    assert.equal(bought.diamonds, 102);
    assert.equal(bought.propsBag.stamina_feast, 0);
    await byText('.merch', '海神能量圣杯');
    assert.match(await p.locator('.detail').innerText(), /今日已购/);
    await tap('.veil header button');
    await byText('.market-tabs button', '升级');
    await byText('.market-switch button', '天赋');
    assert.equal(await p.locator('[data-skill]').count(), 14);
    await tap('[data-skill="crit_boost"] button');
    assert.equal((await read()).talents.crit_boost, 1);
    await byText('.market-tabs button', '收藏');
    await byText('.market-switch button', '蓝钻');
    await byText('.groups button', '伙伴');
    await byText('.bag-links button', '伙伴天赋');
    assert.equal(await p.locator('[data-skill]').count(), 2);
    await nav(5);
    await byText('.market-tabs button', '我的');
    await byText('.merch', '升级星');
    await byText('.detail button', '批量');
    await tap('[data-idx="8"]');
    const batch = await read();
    assert.equal(batch.propsBag.upgrade_star, 1);
    assert.equal(batch.board[8].level, 2);
    assert.equal(batch.board[9].level, 2);
    await nav(2);
    await byText('button', '农场');
    await byText('.farm-tools button', '一键播种');
    await byText('.gd-grid button', '胡萝卜');
    await byText('.sheet button', '购买并播种');
    await byText('.farm-tools button', '一键照料');
    assert((await read()).garden.plots.every((x) => x.water && x.weed && x.feed));
    await shot('crops');
    await bounds();
    await nav(1);
    const peak = await read();
    peak.playerLv = peak.paidLv = 35;
    peak.stamina = 2080;
    peak.multiplier = 8;
    peak.coins = 37259;
    Object.assign(peak.orders[2], {
      coins: 8275,
      diamonds: 5,
      vip: true,
      reqs: [12, 5, 4, 4, 5].map((level) => ({ chainId: 'shell', level })),
    });
    await seed(peak);
    await shot('late');
    await bounds();
    assert.equal(await p.locator('#customer-bar .order-card').count(), 3);
    await tap('[data-idx="0"]');
    assert.equal((await read()).stamina, 2072);
    const end = { ...base, seconds: 1, openSeconds: 479, awaitOpening: false };
    await seed(end);
    await p.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).night, key);
    assert.deepEqual((await read()).orders, end.orders);
    await p.locator('.baymap.dusk').waitFor();
    assert.equal(await p.locator('#nav button[aria-current=page]').textContent(), '家园');
    await byText('.map-inner button', '小屋');
    await tap('.house-piece[data-piece="0"]');
    const day2 = await read();
    assert.equal(day2.day, 2);
    assert(day2.stamina >= 74);
    assert.deepEqual(
      day2.orders.map((o) => o.id),
      end.orders.map((o) => o.id),
    );
    await seed({ ...base, gamesOpen: ['memory', 'catch'] }, { bubble: Date.now() + 1750 });
    await nav(4);
    await p.waitForFunction(() => !document.querySelector('[data-game="bubble"]').disabled);
    assert.match(await p.locator('[data-game="bubble"] small').innerText(), /第 1 关/);
    for (const game of ['memory', 'catch', 'flight']) {
      await tap('[data-game="' + game + '"]');
      await p.locator('#minigame-stage[data-score="' + game + '"]').waitFor();
      await nav(4);
      assert.equal(await p.locator('.stall:disabled').count(), 0);
    }
    console.log({ file, width, seatTime, elapsed, energy: drained.stamina });
  } catch (e) {
    console.error((await p.locator('body').innerText()).slice(0, 520), errors);
    await shot('error');
    throw e;
  } finally {
    await p.close();
  }
}
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    for (const [i, file] of pages.entries()) await check(browser, file, i ? 320 : 390, i ? 568 : 844);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

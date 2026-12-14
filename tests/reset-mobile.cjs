// Disposable Playwright profiles only. Never open the player's browser profile.
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const { resolve, join } = require('node:path');
const assert = require('node:assert/strict');
const key = 'seaside_merge_holiday_v5',
  rest = 'arcadeRestPerGameV1',
  beforeReset = key + '.beforeReset';
async function verify(browser, width, height, file) {
  const p = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 135)));
  p.setDefaultTimeout(5000);
  p.setDefaultNavigationTimeout(60000);
  const read = (k) => p.evaluate((k) => localStorage.getItem(k), k);
  const state = async () => JSON.parse(await read(key));
  const tap = (sel) => p.locator(sel).first().tap();
  const button = (name) => p.getByRole('button', { name, exact: true });
  const shot = async (n) => {
    if (process.env.SNAP_DIR) await p.waitForTimeout(320);
    if (process.env.SNAP_DIR)
      await p.screenshot({ path: join(process.env.SNAP_DIR, 'reset-' + width + '-' + n + '.png') });
  };
  const prefs = {
    volume: [32, 55, 12],
    musicOn: true,
    soundOff: true,
    showFPS: true,
    eco: true,
    noHaptics: true,
  };
  const timers = JSON.stringify({ pets: Date.now() + 88000, flight: Date.now() + 55000 });
  try {
    await p.goto(process.env.RESET_URL || pathToFileURL(resolve(file)).href);
    const base = await state();
    base.harbor.introduced = true;
    Object.assign(base, {
      ...prefs,
      playerLv: 6,
      paidLv: 6,
      day: 4,
      coins: 452,
      stamina: 831,
      tickets: 5,
      lights: 3,
      ordersDone: 51,
      merges: 72,
      coach: null,
      gamesOpen: ['memory', 'catch'],
      miniLevels: { bubble: 5, pets: 4, flight: 8, water: 4 },
      records: { flight: 121 },
      talents: { arcade_stam: 2 },
      garden: {
        pets: [],
        plots: [],
        stock: [7],
        decor: [],
        builds: [],
        last: Date.now(),
        opened: [],
        tab: 0,
      },
    });
    delete base.shift;
    await p.evaluate(
      ([k, obj, c, t]) => {
        localStorage.setItem(k, JSON.stringify(obj));
        localStorage.setItem(c, t);
        localStorage.setItem('other-game', 'unchanged');
      },
      [key, base, rest, timers],
    );
    await p.reload();
    await tap('#settings');
    const old = await state();
    assert.equal(old.coins, 452);
    assert.equal(old.day, 4);
    const reset = button('重置进度'),
      confirm = button('确认重置');
    assert.equal(await reset.count(), 1, 'missing reset in settings');
    await reset.scrollIntoViewIfNeeded();
    await shot('settings');
    const startButton = await reset.boundingBox();
    const x = startButton.x + startButton.width / 2;
    const y = startButton.y + startButton.height / 2;
    await reset.tap();
    await confirm.waitFor();
    await shot('confirm');
    assert.deepEqual(await state(), old);
    // A second tap at the first button's coordinates must never confirm a reset.
    const target = await confirm.boundingBox();
    assert(x < target.x || x > target.x + target.width, 'destructive buttons share the same tap column');
    await p.touchscreen.tap(x, y);
    if (await confirm.isVisible()) await button('取消').tap();
    if (!(await reset.isVisible())) await tap('#settings');
    assert.deepEqual(await state(), old);
    assert.equal(await read(beforeReset), null);
    assert.equal(await read(rest), timers);
    await reset.tap();
    await Promise.all([p.waitForEvent('load', { timeout: 60000 }), confirm.tap()]);
    await p.locator('#route-enter').waitFor();
    const fresh = await state();
    assert.deepEqual(
      [fresh.day, fresh.playerLv, fresh.coins, fresh.diamonds, fresh.stamina, fresh.seconds],
      [1, 1, 20, 1, 24, 480],
    );
    assert(fresh.awaitOpening && fresh.coach && !fresh.harbor.introduced && !fresh.night);
    assert.equal(fresh.lights + fresh.tickets + fresh.merges + fresh.ordersDone, 0);
    assert.equal(fresh.board.filter(Boolean).length, 5);
    assert.equal(fresh.garden, undefined);
    assert.deepEqual(fresh.album, { found: [], claimed: [] });
    assert.deepEqual(fresh.talents, {});
    assert.deepEqual(fresh.records, {});
    assert.equal(fresh.miniLevels.flight, 1);
    assert.equal((fresh.gamesOpen || []).length, 0);
    for (const [k, val] of Object.entries(prefs)) assert.deepEqual(fresh[k], val);
    assert.equal(await read(rest), null);
    assert.equal(await read('other-game'), 'unchanged');
    assert(await read(beforeReset));
    await tap('#route-enter');
    await tap('#skip-coach');
    await p.reload();
    assert.equal((await state()).day, 1);
    assert.equal(await p.evaluate(() => MINIGAMES.rest('flight')), 0);
    await tap('#settings');
    await button('导入与备份').tap();
    const restore = p.getByRole('button', { name: /^恢复重置前进度/ });
    await restore.scrollIntoViewIfNeeded();
    await shot('backup');
    p.once('dialog', (d) => d.accept());
    await Promise.all([p.waitForEvent('load', { timeout: 60000 }), restore.tap()]);
    const back = await state();
    for (const k of [
      'coins',
      'stamina',
      'day',
      'playerLv',
      'ordersDone',
      'talents',
      'miniLevels',
      'records',
      'lights',
      'tickets',
      'album',
    ])
      assert.deepEqual(back[k], old[k], k);
    assert.equal(back.garden.stock[0], 7);
    assert.equal(await read(rest), timers);
    const saved = await read(beforeReset);
    if (width === 390) {
      await tap('#settings');
      await reset.tap();
      // Interrupt the final write after the backup. Existing data and timers must survive.
      await p.evaluate((k) => {
        const original = Storage.prototype.setItem;
        Storage.prototype.setItem = function (name, value) {
          if (name === k) throw new DOMException('full', 'QuotaExceededError');
          return original.call(this, name, value);
        };
      }, key);
      await confirm.tap();
      assert.equal((await state()).day, 4);
      assert.equal(await read(beforeReset), saved);
      assert.equal(await read(rest), timers);
      await p.reload();
      await tap('#settings');
      await reset.tap();
      await p.evaluate((k) => {
        const s = JSON.parse(localStorage[k]);
        s.coins = 555;
        localStorage.setItem(k, JSON.stringify(s));
      }, key);
      await confirm.tap();
      assert.equal((await state()).coins, 555, 'do not reset a newer save from another tab');
      assert.equal(await read(beforeReset), saved);
      assert.equal(await read(rest), timers);
    }
    assert.deepEqual(errors, []);
    console.log('Reset and restore passed', width, file);
  } catch (e) {
    await shot('error').catch(() => {});
    console.error(errors);
    throw e;
  } finally {
    await p.close();
  }
}
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  try {
    await verify(b, 390, 844, 'wechat.html');
    if (!process.env.RESET_URL) {
      await verify(b, 320, 568, '海滨假日集市.html');
      await verify(b, 844, 390, 'index.html');
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e.stack.slice(0, 630));
  process.exitCode = 1;
});

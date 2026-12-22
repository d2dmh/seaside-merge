// Check actual game canvases and the nav/clock boundary in a throwaway browser.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { resolve, join } = require('node:path');
const { pathToFileURL } = require('node:url');
const key = 'seaside_merge_holiday_v5';
async function test(b, width, height, file) {
  const p = await b.newPage({
    viewport: { width, height },
    isMobile: width <= 844,
    hasTouch: true,
    deviceScaleFactor: 1,
  });
  p.setDefaultTimeout(4500);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  const tap = (sel) => p.locator(sel).first().tap();
  const read = () => p.evaluate((k) => JSON.parse(localStorage[k]), key);
  const shot = async (name) => {
    if (process.env.SNAP_DIR) {
      await p.waitForTimeout(155);
      await p.screenshot({ path: join(process.env.SNAP_DIR, 'play-' + width + '-' + name + '.png') });
    }
  };
  const nav = () => tap('#nav button:nth-child(4)');
  const game = (id) => tap('[data-game="' + id + '"]');
  const visible = async (sel) => {
    const rect = await p.locator(sel).first().boundingBox();
    assert(
      rect &&
        rect.width > 0 &&
        rect.height > 0 &&
        rect.x >= -1 &&
        rect.y >= -1 &&
        rect.x + rect.width < width + 2 &&
        rect.y + rect.height < height + 2,
      sel + ' ' + JSON.stringify(rect) + ' at ' + width,
    );
  };
  const pos = async (x, y) => {
    const r = await p.locator('#arcade-canvas').boundingBox();
    return [r.x + (x * r.width) / 390, r.y + (y * r.height) / 620];
  };
  const touch = async (x, y) => p.touchscreen.tap(...(await pos(x, y)));
  const cell = async (r, c) => touch(71 + c * 62, 167 + r * 62);
  const elapsed = () => p.locator('#mg-stat').innerText();
  try {
    await p.goto(pathToFileURL(resolve(file)).href);
    const base = await read();
    base.harbor.introduced = true;
    base.coach = null;
    base.playerLv = base.paidLv = 5;
    base.gamesOpen = ['memory', 'catch'];
    base.records.tideDeep = 1;
    await p.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [key, base]);
    await p.reload();
    await nav();
    await shot('hall');
    assert.equal(await p.locator('.booths .stall').count(), 10);
    for (const k of ['water', 'flight', 'memory', 'catch', 'pets', 'bubble']) {
      const name = '[data-game="' + k + '"]';
      await visible(name);
      await game(k);
      const active = ['bubble', 'pets'].includes(k);
      if (!active) {
        await visible('#mg-begin');
        assert.equal(await p.locator('.round-rules p').isVisible(), false);
        if (k === 'water') await shot('ready');
        await tap('.round-rules summary');
        assert(await p.locator('.round-rules p').isVisible());
        await visible('#mg-begin');
        await tap('#mg-begin');
      }
      assert.equal(await p.locator('#minigame-stage .arcade-hint:visible').count(), 0);
      await p.waitForTimeout(230);
      await visible('#arcade-canvas');
      const canvas = await p.locator('#arcade-canvas').boundingBox();
      assert(Math.abs(canvas.width / canvas.height - 390 / 620) < 0.01, 'wrong aspect');
      const overflow = await p.locator('#minigame-stage').evaluate((el) => el.scrollWidth - el.clientWidth);
      assert(overflow <= 3, 'clipped ' + k + ': ' + overflow);
      await visible('#mg-lobby');
      await visible('#mg-pause');
      if (active) {
        assert(await p.locator('#mg-pause').isDisabled());
        if (k === 'pets') await touch(58, 188);
        else await cell(4, 2);
      }
      await p.waitForTimeout(95);
      if (k === 'flight') {
        await p.mouse.move(...(await pos(180, 480)));
        await p.mouse.down();
        await p.mouse.move(...(await pos(275, 510)), { steps: 5 });
        await p.mouse.up();
        await p.waitForTimeout(780);
      }
      await shot(k);
      if (k === 'memory') await p.evaluate(() => window.dispatchEvent(new Event('blur')));
      else await tap('#mg-pause');
      await visible('#mg-resume');
      assert.equal(await p.locator('.round-rules p').isVisible(), false);
      if (active) {
        await tap('.round-rules summary');
        assert(await p.locator('.round-rules p').isVisible());
      }
      const text = await elapsed();
      const at = await p.locator('#arcade-modal-title').innerText();
      await p.waitForTimeout(270);
      assert.equal(await elapsed(), text);
      assert.equal(await p.locator('#arcade-modal-title').innerText(), at);
      await tap('#mg-resume');
      if (k !== 'bubble') {
        await tap('#mg-lobby');
        await visible('#mg-drop');
        if (k === 'pets') {
          await tap('#mg-resume');
          await tap('#mg-lobby');
        }
        await tap('#mg-drop');
        assert.equal((await read()).stamina, base.stamina);
        assert.equal(await p.locator('.stall:disabled').count(), 0);
        continue;
      }
      // The browser delivers a single long move. It must traverse intermediate tiles.
      await p.mouse.move(...(await pos(195, 415)));
      await p.mouse.down();
      await p.mouse.move(...(await pos(133, 415)));
      await p.mouse.move(...(await pos(257, 415)));
      await p.mouse.up();
      for (const [r, c] of [
        [4, 2],
        [3, 2],
        [2, 2],
        [2, 3],
        [1, 3],
        [1, 2],
        [1, 1],
        [2, 1],
        [2, 0],
        [3, 0],
        [4, 0],
      ])
        await cell(r, c);
      await shot('tide-route');
      assert(await p.locator('#tide-return').isEnabled());
      const value = Number((await p.locator('#mg-reward').innerText()).match(/\d+/)[0]);
      await tap('#tide-return');
      await p.locator('.postcard').waitFor();
      const end = await read();
      assert(
        end.records.bubble >= 30 && end.records.master_bubble === 1,
        'route not completed ' + JSON.stringify(end.records),
      );
      assert.equal(end.stamina - base.stamina, value);
      assert.equal(end.miniLevels.bubble, 2);
      await p.waitForTimeout(480);
      await shot('prize');
      await visible('.arcade-feat');
      await tap('.arcade-feat');
      const row = p.getByText('赶海分别完成深海和浅滩委托并过关', { exact: true });
      await row.waitFor();
      await row.locator('..').locator('..').getByRole('button', { name: '领取', exact: true }).first().tap();
      const after = await read();
      assert.equal(after.diamonds, end.diamonds + 3);
      await p.reload();
      assert.equal((await read()).diamonds, after.diamonds);
      await nav();
      assert(await p.locator('[data-game="bubble"]').isDisabled());
    }
    // Legacy badges retain their IDs and a full collection pays the blue gems once.
    if (width === 390) {
      const state = await read();
      for (const k of ['pets', 'water', 'memory', 'catch', 'flight', 'fishing', 'fruit', 'target', 'surf']) state.records['master_' + k] = 1;
      state.badges.push(8);
      await p.evaluate(([key, s]) => localStorage.setItem(key, JSON.stringify(s)), [key, state]);
      await p.reload();
      await nav();
      assert.match(await p.locator('#arcade-goals').innerText(), /10\/10/);
      await tap('#arcade-goals');
      const trophy = p.locator('.is-row').filter({ hasText: '游乐场全能奖' });
      await trophy.getByRole('button', { name: '领取' }).tap();
      assert.equal((await read()).blue, state.blue + 6);
      assert.deepEqual((await read()).badges, [...state.badges, 15]);
      await p.reload();
      await nav();
      await tap('#arcade-goals');
      assert.match(await trophy.innerText(), /已领取/);
      assert.equal((await read()).blue, state.blue + 6);
      await shot('challenges');
    }
    assert.deepEqual(errors, []);
    console.log(width, height, file, 'six games, pause, exit, tide, reward and badge passed');
  } catch (e) {
    console.log(width, errors, (await p.locator('body').innerText()).slice(-630));
    await shot('error');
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

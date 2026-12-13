// Run the real UI and the real 60 Hz simulation in an isolated Chrome profile.
// Only the round clock and inputs are scripted. The shop storage is disposable.
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const { resolve, join } = require('node:path');
const assert = require('node:assert/strict');
const key = 'seaside_merge_holiday_v5';
async function check(b, width, height, file, level) {
  const page = await b.newPage({
    viewport: { width, height },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 1,
  });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', (e) => {
    errors.push(e.message.slice(0, 120));
    console.error(errors.at(-1));
  });
  const tap = (sel) => page.locator(sel).first().tap();
  const read = () => page.evaluate((k) => JSON.parse(localStorage[k]), key);
  const shot = async (label) => {
    if (process.env.SNAP_DIR)
      await page.screenshot({ path: join(process.env.SNAP_DIR, 'sky-' + width + '-' + label + '.png') });
  };
  try {
    page.setDefaultNavigationTimeout(60000);
    if (process.env.LIVE_FLIGHT_URL) {
      await page.route('**/*', (r) => (r.request().resourceType() === 'image' ? r.abort() : r.continue()));
    }
    await page.goto(process.env.LIVE_FLIGHT_URL || pathToFileURL(resolve(file)).href);
    const base = await read();
    base.harbor.introduced = true;
    base.coach = null;
    base.miniLevels.flight = level;
    await page.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [key, base]);
    await page.reload();
    await page.addScriptTag({ content: 'window.steer=' + require('./flight-pilot.cjs').toString() });
    await page.evaluate(() => {
      const draw = window.drawFlight,
        start = window.startFlight;
      const sim = (window.sim = { t: 0, press: true, x: 195, y: 510 });
      let seed = 3 * 16807;
      Math.random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32;
      window.drawFlight = (...args) => {
        sim.view = args[1];
        sim.repaint = () => draw(...args);
        sim.repaint();
      };
      window.startFlight = (a, ...rest) => {
        sim.pad = a.wrap;
        a.now = () => sim.t;
        a.frame = (fn) => {
          sim.frame = fn;
        };
        a.later = (fn) => {
          sim.later = fn;
        };
        return start(a, ...rest);
      };
      sim.run = (to, untilDraft) => {
        const query = (sel) => document.querySelector(sel);
        const pointer = (name, x) =>
          sim.pad.dispatchEvent(
            new PointerEvent(name, { pointerId: 7, isPrimary: true, clientX: x, clientY: sim.y }),
          );
        for (let i = 0; i < 2400 && sim.view.t < to && !query('.postcard'); i++) {
          const draft = [...document.querySelectorAll('[data-perk]')];
          if (draft.length) {
            if (untilDraft) break;
            const preferred = [
              'arc',
              'frost',
              'solar',
              'orbit',
              'vortex',
              'prism',
              'spread',
              'pierce',
              'wing',
              'missile',
            ];
            const pick =
              preferred
                .map((k) => draft.find((d) => d.dataset.perk === k && !sim.view.mods[k]))
                .find(Boolean) || draft[0];
            pick.click();
            sim.later();
            sim.press = true;
          }
          if (sim.press) {
            pointer('pointerdown', sim.x);
            sim.press = false;
          }
          sim.t += 100;
          const [x, y] = steer(sim.view, FLIGHT_TACTICS);
          const rect = document.querySelector('#arcade-canvas').getBoundingClientRect();
          const step = (delta) => Math.max(-36, Math.min(36, delta));
          sim.x += (step(x - sim.view.player.x) * rect.width) / 420;
          sim.y += (step(y - sim.view.player.y) * rect.height) / 660;
          pointer('pointermove', sim.x);
          const surge = query('#flight-surge');
          if (!surge.disabled) surge.click();
          const frame = sim.frame;
          sim.frame = null;
          frame(sim.t);
        }
        return {
          t: sim.view.t,
          level: sim.view.level,
          mods: Object.keys(sim.view.mods).filter((k) => sim.view.mods[k]),
          hp: sim.view.player.hp,
        };
      };
    });
    await tap('#nav button:nth-child(3)');
    await tap('[data-game="flight"]');
    await page.locator('#mg-cover img').evaluate((img) => img.decode());
    await shot('cover');
    await tap('#mg-begin');
    const fly = async (to, untilDraft = false) =>
      page.evaluate(([n, d]) => window.sim.run(n, d), [to, untilDraft]);
    const first = await fly(14, true);
    assert(first.t <= 12);
    await page.waitForTimeout(350);
    await shot('choice');
    assert.equal(await page.locator('[data-perk]').count(), 3);
    await tap('#mg-pause');
    await page.locator('#mg-resume').waitFor();
    await tap('#mg-resume');
    assert.equal(await page.evaluate(() => sim.view.t), first.t);
    async function inspect(label) {
      await page.waitForTimeout(175);
      await page.evaluate(() => window.sim.repaint());
      const issues = await page.evaluate(() =>
        ['#arcade-modal-title', '.flight-instruments', '#minigame-stage', '.flight-draft'].filter((sel) => {
          const el = document.querySelector(sel);
          return el && el.scrollWidth > el.clientWidth + 3;
        }),
      );
      assert.deepEqual(issues, []);
      await shot(label);
    }
    const mid = await fly(19);
    assert(mid.mods.length >= 2);
    await inspect('mob');
    let run = await fly(32.56);
    if (run.hp > 0) await inspect('tell');
    if (run.hp > 0) run = await fly(33.43);
    if (run.hp > 0) {
      assert(await page.evaluate(() => !!sim.view.foes.find((e) => e.kind === 'boss')));
      await inspect('boss');
      run = await fly(36.1);
      if (run.hp > 0) await inspect('battle');
    }
    if (level === 1) run = await fly(74);
    if (run.hp > 0) {
      await inspect('late');
      await tap('#flight-cashout');
    }
    await page.locator('.postcard').waitFor();
    await page.waitForTimeout(970);
    await shot('settled');
    const after = await read();
    const paid = await page.evaluate(() =>
      [...document.querySelectorAll('.payout b,.payout strong')].map((el) => Number(el.textContent)),
    );
    assert.deepEqual(paid, [after.stamina - base.stamina, after.coins - base.coins]);
    assert.equal(after.miniLevels.flight, run.level);
    if (level === 1) assert(run.level >= 2);
    await page.reload();
    const stored = await read();
    assert.equal(stored.coins, after.coins);
    assert.equal(stored.miniLevels.flight, run.level);
    assert.deepEqual(errors, []);
    console.log('Mobile', width, file, level, JSON.stringify(run), 'paid', paid);
  } catch (e) {
    await shot('error').catch(() => {});
    throw e;
  } finally {
    await page.close();
  }
}
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  try {
    await check(b, 390, 844, 'wechat.html', 1);
    if (process.env.LIVE_FLIGHT_URL) return;
    await check(b, 320, 568, 'index.html', 4);
    await check(b, 844, 390, '海滨假日集市.html', 7);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(String(e.stack).slice(0, 540));
  process.exitCode = 1;
});

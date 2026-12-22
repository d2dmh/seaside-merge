// Canvas and Web Audio regression for the real packed flight modules.
// Supply SNAP_DIR to see each boss at the warning, the strike and the recovery.
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const { resolve, join } = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({
    channel: 'chrome',
    // file:// images otherwise taint the canvas and block toDataURL.
    args: ['--allow-file-access-from-files'],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 620 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(pathToFileURL(resolve('wechat.html')).href);
    const recordings = await page.evaluate(async () => {
      const sr = 24000;
      const out = [];
      // Each track goes through a real offline audio graph, including panning.
      for (const [name, side, type] of [
        ['pulse', 195],
        ['burst', 195],
        ['warning', 40, 'wisp'],
        ['dive', 350],
        ['boss', 195, 'crab'],
        ['prepare', 195, 'sun'],
        ['unleash', 195, 'dragon'],
        ['victory', 195],
        ['graze', 195],
        ['ward', 195],
        ['surge', 195],
        ['magic', 195, 'arc'],
        ['critical', 195],
        ['hurt', 195],
        ['expose', 195],
        ['land', 195],
        ['end', 195],
        ['ready', 195],
      ]) {
        const ac = new OfflineAudioContext(2, 1.5 * sr, sr);
        const mix = flightFoley(ac, ac.destination);
        mix.play(name, side, type);
        const rendered = await ac.startRendering();
        const left = rendered.getChannelData(0),
          right = rendered.getChannelData(1);
        let l = 0,
          r = 0,
          peak = 0;
        for (let i = 0; i < left.length; i++) {
          l += left[i] * left[i];
          r += right[i] * right[i];
          peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
        }
        out.push({ name, l, r, peak });
        mix.stop();
      }
      return out;
    });
    for (const a of recordings)
      assert(a.peak > 0.01 && a.peak < 0.99 && a.l + a.r > 0.1, a.name + ' ' + a.peak);
    assert(recordings[2].l > recordings[2].r * 2);
    assert(recordings[3].r > recordings[3].l * 2);
    console.log(
      'Web Audio',
      recordings.length,
      'rendered cues, stereo direction and peak',
      Math.max(...recordings.map((r) => r.peak)).toFixed(3),
    );
    await page.evaluate(async () => {
      const sprites = {};
      await Promise.all(
        [
          'falcon_hero',
          'falcon_sea',
          'falcon_manta',
          ...Object.keys(SPRITES).filter((k) => k.startsWith('sky-')),
        ].map(async (k) => {
          const a = (sprites[k] = new Image());
          a.src = SPRITES[k];
          await a.decode();
        }),
      );
      const canvas = document.createElement('canvas');
      canvas.width = 390;
      canvas.height = 620;
      const ctx = canvas.getContext('2d');
      const draw = (c, key, ...args) => {
        c.drawImage(sprites[key], ...args);
        return true;
      };
      window.review = (level, calm) => {
        const type = FLIGHT_SEA.bossAt(level),
          character = {
            kind: 'boss',
            r: 39,
            type,
            id: 5,
            hp: 180,
            maxHp: 200,
            x: 195,
            y: 127,
            age: 2,
            open: 0,
            sprite: type.sprite,
            ratio: type.ratio,
          };
        const player = { x: 167, y: 495, hp: 3 };
        const v = {
          t: 17,
          calm,
          foes: [character],
          magic: { draw() {} },
          mods: {},
          player,
          bullets: [],
          shake: 0,
          sparks: [],
          bursts: [],
          loot: [],
          buffs: {},
          wake: [],
        };
        const tactic = FLIGHT_TACTICS.create(v, { hit: () => true, burst() {}, sound() {} });
        const zone = tactic.cast(character, type.id);
        const total = zone.wind + zone.duration;
        let ticks = 0;
        function advance(t) {
          while (ticks / 60 < t) {
            v.t += 1 / 60;
            ticks++;
            tactic.step(1 / 60);
          }
          drawFlight(ctx, v, draw);
          return canvas.toDataURL().split(',')[1];
        }
        const warning = advance(zone.wind * 0.72),
          hit = advance(zone.wind + zone.duration * 0.49),
          open = advance(total + 0.08);
        const broken = v.zones.length || !character.open;
        if (broken) throw Error('stuck ' + type.id);
        v.foes = [];
        v.bursts.push({ x: 195, y: 127, seed: 5, r: 98, age: 0.27, style: 'boss', xp: 10, chain: 3 });
        const burst = advance(total + 0.15);
        return { id: type.id, warning, hit, open, burst };
      };
    });
    for (let level = 1; level <= 7; level++) {
      const shots = await page.evaluate((level) => window.review(level, false), level);
      assert.equal(new Set([shots.warning, shots.hit, shots.open, shots.burst]).size, 4);
      if (process.env.SNAP_DIR) {
        for (const phase of ['warning', 'hit', 'open', 'burst'])
          fs.writeFileSync(
            join(process.env.SNAP_DIR, shots.id + '-' + phase + '.png'),
            Buffer.from(shots[phase], 'base64'),
          );
      }
      await page.evaluate((level) => {
        window.review(level, true);
      }, level);
    }
    assert.deepEqual(errors, []);
    console.log('All seven attack cycles draw in normal and reduced motion');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.stack.slice(0, 600));
  process.exitCode = 1;
});

// Test the packaged game in a throwaway mobile Chrome or WebKit profile. A second
// output of the game's own compressor measures audio without a microphone.
const assert = require('node:assert/strict');
const { chromium, webkit } = require('playwright');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
const url = process.env.AUDIO_URL || pathToFileURL(resolve(process.argv[2] || 'wechat.html')).href;
const key = 'seaside_merge_holiday_v5';
async function run(browser) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 MicroMessenger/8.0.55',
  });
  page.setDefaultNavigationTimeout(65000);
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message.slice(0, 160)));
  await page.addInitScript(() => {
    const native = window.AudioContext;
    const contexts = (window.contexts = []);
    window.AudioContext = class extends native {
      constructor(...opts) {
        super(...opts);
        contexts.push(this);
        window.ac = this;
        this.meter = this.createAnalyser();
        this.meter.fftSize = 4096;
      }
      createDynamicsCompressor() {
        const comp = super.createDynamicsCompressor();
        comp.connect(this.meter);
        return comp;
      }
    };
    window.peak = () => {
      const a = new Float32Array(ac.meter.fftSize);
      ac.meter.getFloatTimeDomainData(a);
      let max = 0;
      for (const n of a) max = Math.max(max, Math.abs(n));
      return max;
    };
    window.hideAudio = (hidden) => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
      document.dispatchEvent(new Event('visibilitychange'));
    };
  });
  try {
    await page.goto(url);
    await page.evaluate((key) => {
      const state = JSON.parse(localStorage.getItem(key));
      state.musicOn = true;
      state.soundOff = false;
      state.volume = [65, 78, 0];
      localStorage.setItem(key, JSON.stringify(state));
    }, key);
    await page.reload();
    const tap = () => page.touchscreen.tap(194, 16);
    const advancing = async (label, limit = 2500) => {
      const baseline = await page.evaluate(() => ac.currentTime);
      try {
        await page.waitForFunction(
          (t) => ac.state === 'running' && ac.currentTime > t + 0.08 && peak() > 0.0002,
          baseline,
          { timeout: limit },
        );
        console.log(
          'OK',
          label,
          await page.evaluate(() => ({ state: ac.state, peak: +peak().toFixed(4), clocks: contexts.length })),
        );
      } catch (e) {
        const log = await page.evaluate(() => ({
          state: ac.state,
          time: ac.currentTime,
          peak: peak(),
          clocks: contexts.length,
        }));
        throw new Error(label + ' missing audio, t0=' + baseline + ' ' + JSON.stringify(log));
      }
    };
    await tap();
    await advancing('music after first touch', 9000);
    const failures = [];
    // Isolate each failure so one interrupted clock does not mask any other break.
    async function scenario(label, interrupt, after = () => {}) {
      try {
        await interrupt();
        await advancing(label);
      } catch (e) {
        failures.push(e.message.slice(0, 240));
      } finally {
        await after();
      }
    }
    await scenario(
      'foreground suspension without a visibility event',
      () => page.evaluate(() => ac.suspend()),
      () => page.evaluate(() => ac.resume()),
    );
    await scenario(
      'interruption with a rejected automatic resume, then a tap',
      async () => {
        await page.evaluate(async () => {
          const c = ac;
          await c.suspend();
          // Chrome lacks the interrupted state. Keep its actual audio rendering
          // suspended until a successful resume, as with a host interruption.
          Object.defineProperty(c, 'state', { value: 'interrupted', configurable: true });
          window.permitted = false;
          c.resume = () => {
            if (!window.permitted)
              return Promise.reject(new DOMException('gesture required', 'NotAllowedError'));
            delete c.resume;
            delete c.state;
            return c.resume();
          };
          c.dispatchEvent(new Event('statechange'));
        });
        await page.waitForTimeout(175);
        await page.evaluate(() => {
          window.permitted = true;
        });
        await tap();
      },
      () =>
        page.evaluate(() => {
          delete ac.state;
          delete ac.resume;
          return ac.resume();
        }),
    );
    await scenario(
      'stalled clock reporting running',
      () =>
        page.evaluate(async () => {
          const c = ac;
          await c.suspend();
          Object.defineProperty(c, 'state', { value: 'running', configurable: true });
          c.suspend = () => {
            delete c.state;
            delete c.suspend;
            return c.suspend();
          };
        }),
      () =>
        page.evaluate(() => {
          delete ac.state;
          delete ac.suspend;
          return ac.resume();
        }),
    );
    // A hidden game must stay silent even if game timers request a sound.
    await page.evaluate(() => hideAudio(true));
    await page.waitForFunction(() => ac.state === 'suspended');
    await page.evaluate(() => {
      SFX.playTap();
      SFX.flight('pulse', 100);
    });
    await page.waitForTimeout(200);
    if (await page.evaluate(() => ac.state !== 'suspended'))
      failures.push('background sound restarted the audio clock');
    await page.evaluate(() => hideAudio(false));
    await advancing('visible again');
    await page.evaluate(() => {
      for (let i = 0; i < 6; i++) {
        hideAudio(true);
        hideAudio(false);
      }
    });
    await advancing('rapid background/foreground transitions');
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    await page.waitForFunction(() => ac.state === 'suspended', null, { timeout: 2500 });
    await page.evaluate(() => window.dispatchEvent(new Event('pageshow')));
    await advancing('page restored from cache');
    assert.equal(await page.evaluate(() => contexts.length), 1, 'replaced a usable context');
    await scenario(
      'clock remains frozen after the normal restart, then a tap',
      async () => {
        await page.evaluate(async () => {
          const c = ac;
          await c.suspend();
          const nativeState = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'state').get;
          Object.defineProperty(c, 'state', {
            configurable: true,
            get: () => (nativeState.call(c) === 'closed' ? 'closed' : 'running'),
          });
          c.suspend = () => Promise.reject(new Error('audio driver unavailable'));
        });
        await page.waitForTimeout(2850);
        await tap();
      },
      () =>
        page.evaluate(() => {
          delete ac.state;
          delete ac.suspend;
        }),
    );
    if (failures.length) throw new Error(failures.join('\n'));
    await scenario('closed context replaced on next interaction', async () => {
      await page.evaluate(() => ac.close());
      await tap();
    });
    if (failures.length) throw new Error(failures.join('\n'));
    assert.equal(await page.evaluate(() => contexts.filter((c) => c.state !== 'closed').length), 1);
    assert.deepEqual(await page.evaluate(() => [SFX.isBgmMuted(), SFX.isSfxMuted()]), [false, false]);
    await page.evaluate(() => {
      SFX.toggleBgm();
      SFX.toggleMute();
      hideAudio(true);
      hideAudio(false);
    });
    await tap();
    await page.waitForTimeout(1000);
    assert.deepEqual(await page.evaluate(() => [SFX.isBgmMuted(), SFX.isSfxMuted(), peak() < 0.0001]), [
      true,
      true,
      true,
    ]);
    await page.evaluate(() => {
      SFX.toggleMute();
      SFX.playMerge(3);
    });
    await page.waitForFunction(() => peak() > 0.001, null, { timeout: 1000 });
    assert.deepEqual(errors, []);
    console.log('OK mute settings, isolated sound effects, no uncaught errors');
  } finally {
    await page.close();
  }
}
(async () => {
  const browser =
    process.env.AUDIO_ENGINE === 'webkit'
      ? await webkit.launch()
      : await chromium.launch({ channel: 'chrome' });
  try {
    await run(browser);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.stack.slice(0, 1000));
  process.exitCode = 1;
});

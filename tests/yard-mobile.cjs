// Uses a fresh browser profile. The fixture models an existing garden with no new fields.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    p.setDefaultTimeout(4800);
    const errors = [];
    p.on('pageerror', error => errors.push(error.message));
    const tap = selector => p.locator(selector).first().tap();
    const press = name => p.getByRole('button', { name, exact: true }).first().tap();
    const read = () => p.evaluate(() => JSON.parse(localStorage.seaside_merge_holiday_v5).garden);
    async function yard() {
      await tap('#nav button:nth-child(2)');
      if (await p.locator('.map-inner').count()) await tap('.map-inner button:nth-child(5)');
      await press('布置庭院');
    }
    await p.goto(pathToFileURL(resolve(process.argv[2] || 'index.html')).href);
    await tap('#route-enter');
    await tap('#skip-coach');
    await yard();
    await press('方案');
    await press('保存');
    await press('继续布置');
    await press('旋转');
    await press('方案');
    await press('套用');
    await press('完成 ›');
    assert.equal((await read()).decor[1].facing, undefined);
    await p.evaluate(() => {
      const s = JSON.parse(localStorage.seaside_merge_holiday_v5);
      s.garden.ducks = { eggs: 2, rounds: 0 };
      s.garden.stock[0] = 2;
      s.garden.workshop = { count: 0, job: { kind: 1, amount: 8, end: 1 } };
      s.garden.soil = { 0: 3 };
      s.garden.decor[0] = { i: 0, x: 30, y: 40 };
      delete s.garden.yardVersion;
      localStorage.seaside_merge_holiday_v5 = JSON.stringify(s);
    });
    await p.reload();
    await p.locator('#route-enter').click({timeout: 800}).catch(() => {});
    await yard();
    await press('取消');
    assert.equal((await read()).decor[0].x, 75);
    await press('委托与建设');
    await press('挑选作物');
    await press('交 1 份');
    await press('交 1 枚');
    await press('去工坊');
    await press('收获');
    await press('关闭');
    await press('委托与建设');
    await press('领奖');
    const jobs = await read();
    assert.equal(jobs.plans, 3);
    assert.equal(jobs.ducks.eggs, 1);
    assert.equal(jobs.stock[0], 1);
    await press('建设图纸');
    await press('建造 1 张');
    await press('制作 2 张');
    const built = await read();
    assert.equal(built.plans, 0);
    assert.equal(built.facilities.water, 1);
    assert.equal(built.decor.at(-1).i, 7);
    await press('田地成长');
    await press('去田里');
    assert.equal(await p.locator('.soil-level').first().textContent(), 'Lv.1');
    assert.deepEqual(errors, []);
    console.log('PASS yard plans, starter migration, commissions, facilities, decoration and soil level');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });

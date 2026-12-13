const { g } = require('./engine.cjs');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const api = g.testHooks(),
  copy = (s) => JSON.parse(JSON.stringify(s));
for (let i = 0; i < 12; i++) assert(fs.statSync('assets/souvenir' + i + '.webp').size > 4000);
assert(fs.existsSync('assets/cafe-festival.webp'));
const s = g.begin(680);
assert.equal(s.album.found.length, 0);
assert.equal(api.claimSet(s, 0), null);
s.merges = 1;
s.playerLv = s.paidLv = 5;
s.harbor.combined = 2;
s.unlockedChains.push('drink');
s.harbor.sold = ['shell', 'drink'];
api.syncAlbum(s);
assert.equal(s.album.found.length, 3);
assert(!api.hasAlbumPrize(s));
s.harbor.combined = 3;
api.syncAlbum(s);
assert(api.hasAlbumPrize(s));
assert.deepEqual(copy(s.album.found).sort(), [0, 1, 2, 3]);
const money = (x) => [x.coins, x.diamonds, x.blue, x.warehouseSlots];
const start = money(s);
assert(api.claimSet(s, 0));
assert.deepEqual(
  money(s),
  start.map((x, i) => x + [500, 6, 0, 1][i]),
);
assert.equal(api.claimSet(s, 0), null);
api.inCottage();
s.garden.stock[0] = 1;
s.garden.decor = [{ i: 0 }, { i: 1 }, { i: 2, stored: true }];
s.garden.pearlPicked = true;
s.harbor.supplied = 3;
api.syncAlbum(s);
assert(!s.album.found.includes(4));
s.garden.decor[2].stored = false;
api.syncAlbum(s);
s.garden.decor[2].stored = true;
s.garden.stock[0] = 0;
api.syncAlbum(s);
assert(s.album.found.includes(5) && s.album.found.includes(4));
assert(api.claimSet(s, 1));
s.shift.rush = [2, 2];
s.records = { bubble: 15, streak: 8, cascade: 7, pets: 3 };
s.lights = 8;
api.syncAlbum(s);
assert.equal(s.album.found.length, 11);
assert(!s.album.found.includes(9));
assert(!api.claimSet(s, 3));
s.records.flight = 1;
api.syncAlbum(s);
assert.equal(s.album.found.length, 12);
assert(api.claimSet(s, 3));
assert.deepEqual(
  money(s),
  start.map((x, i) => x + [15000, 48, 30, 5][i]),
);
const final = g.restoreTest(copy(s));
for (let i = 0; i < 4; i++) assert.equal(api.claimSet(final, i), null);
assert.deepEqual(money(final), money(s));
final.shopView = 'cafe-festival';
assert.equal(api.currentView().id, 'cafe-festival');
const legacy = copy(s);
delete legacy.album;
legacy.garden.decor[2].stored = false;
legacy.garden.stock[0] = 1;
const back = g.restoreTest(legacy);
assert.equal(back.album.found.length, 12);
const before = money(back);
const milestones = [back.playerLv, back.xp, back.lights, back.harbor.supplied, back.stamina];
assert(api.claimSet(back, 3));
assert.deepEqual([back.playerLv, back.xp, back.lights, back.harbor.supplied, back.stamina], milestones);
assert.deepEqual(
  money(back),
  before.map((x, i) => x + [15000, 48, 30, 5][i]),
);
assert.equal(api.claimSet(back, 3), null);
for (const invalid of [
  { found: [0, 0], claimed: [] },
  { found: [12], claimed: [] },
  { found: [1], claimed: [3] },
  { found: [], claimed: [0] },
  { found: [0, 1, 2, 3], claimed: [0, 0] },
]) {
  assert.throws(() => api.validate({ ...copy(s), album: invalid }));
}
console.log(
  'album: 12 collectible triggers, persisted inventory, all four chests, full claim and legacy import passed',
);

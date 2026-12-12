const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../src/tickets.js'), 'utf8');
let seed = 612;
const rng = Object.create(Math);
rng.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const context = {
  window: { GAME_DATA: { LOTTERY_BOOSTERS: [{ id: 'ticket_boost', ticketAdd: 99, luckAdd: 0 }] } },
  Date,
  Math: rng,
};
vm.runInNewContext(source, context);
const TicketModule = context.window.TicketModule;
function game(overrides = {}) {
  const state = {
    tickets: 1,
    coins: 1000,
    diamonds: 0,
    luck: 0,
    playerLv: 1,
    propsBag: {},
    ticketProgress: 7,
    ...overrides,
  };
  const api = TicketModule.create({ state, pickLine: (a) => a[Math.floor(Math.random() * a.length)] });
  return { state, api };
}
assert.equal(game().api.read().progress, 7, 'uses 10-customer progress field');
for (const type of ['scratch', 'gold', 'diamond', 'royal', 'slot']) {
  let wins = 0,
    jackpots = 0;
  const N = 20000;
  for (let i = 0; i < N; i++) {
    const { state, api } = game({ tickets: 1, playerLv: 4 });
    assert(api.buy(type));
    if (type === 'gold') api.act('pick:0');
    else if (type === 'diamond') {
      api.act('pick:0');
      api.act('pick:1');
    } else if (type === 'royal') {
      for (let j = 0; j < 3; j++) api.act('pick:0');
    } else api.reveal();
    assert(state.ticketRound.done);
    const r = state.ticketRound;
    if (r.coins || r.gems) wins++;
    if (r.gems || r.coins >= 300) jackpots++;
    const wallet = state.coins,
      gems = state.diamonds;
    assert.equal(api.reveal(), false);
    assert.equal(state.coins, wallet);
    assert.equal(state.diamonds, gems);
  }
  const rate = wins / N,
    jackpotRate = jackpots / N;
  console.log(type, rate, jackpotRate);
  assert(rate >= 0.08 && rate <= 0.3, `${type} win rate ${rate}`);
  assert(jackpotRate < 0.02, `${type} jackpot rate ${jackpotRate}`);
}
{
  const { state, api } = game({ tickets: 0, propsBag: { ticket_boost: 1 } });
  const before = state.tickets;
  api.useBooster('ticket_boost');
  assert.equal(state.tickets, before);
}
{
  const { state, api } = game({
    tickets: 0,
    ticketRound: {
      id: 4,
      type: 'scratch',
      symbols: ['金贝', '金贝', '金贝'],
      stage: 0,
      done: false,
      paid: false,
    },
  });
  api.reveal();
  const coins = state.coins,
    gems = state.diamonds;
  assert(coins > 1000 && gems > 0);
  assert.equal(api.reveal(), false);
  assert.equal(state.coins, coins);
  assert.equal(state.diamonds, gems);
}
console.log('ticket probability and settlement checks passed');

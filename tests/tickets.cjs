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

function reload(state) {
  return TicketModule.create({state:JSON.parse(JSON.stringify(state))});
}
for (const [bet, hits] of [['small',5],['big',5],['18',1]]){
  let wins=0;
  for(let n=1;n<=18;n++){
    const {state,api}=game();
    assert(api.buy('wheel',bet));
    state.ticketRound.number=n;
    const fresh=reload(state);
    assert(fresh.reveal());
    const {round,coins}=fresh.read();
    if(round.coins)wins++;
    assert.equal(coins,990+round.coins);
    assert.equal(fresh.reveal(),false);
  }
  assert.equal(wins,hits);
}
{
  const {state,api}=game({playerLv:4,luck:40,tickets:2});
  assert(api.buy('gold'));
  const quote=api.quote('gold').prizes[0];
  state.playerLv=30;
  const resumed=reload(state);
  assert(resumed.act('pick:'+state.ticketRound.puzzle.indexOf(1)));
  assert.equal(resumed.read().coins,980+quote);
  assert.equal(resumed.read().luck,35);
  assert(!resumed.act('pick:1'));
}
{
  const {api,state}=game({playerLv:2,luck:30,propsBag:{xray_lens:2}});
  assert(api.buy('map'));
  assert(!api.useXray());
  Object.assign(state.ticketRound,{stage:1,coins:16});
  assert(api.useXray());
  assert(!api.useXray());
  assert.equal(state.propsBag.xray_lens,1);
  const safe=reload(state);
  assert(safe.act('advance'));
  assert.equal(safe.read().round.stage,2);
  assert(!safe.read().round.xrayArmed);
  assert(safe.useXray());
  assert(safe.act('claim'));
  assert.equal(safe.read().propsBag.xray_lens,1);
  assert.equal(safe.read().coins,990+Math.round(39*1.07));
  assert(!safe.act('claim'));
  assert.equal(safe.read().luck,25);
  const last=reload(state);
  assert(last.act('advance'));
  assert(last.useXray());
  assert(last.act('advance'));
  assert.equal(last.read().round.coins,Math.round(98*1.07));
  assert.equal(last.read().gems,2);
  assert(!last.act('advance'));
}
{
  const {api,state}=game({tickets:1});
  assert(api.buy('scratch'));
  assert(api.scratch(0.32,[[[0,10],[480,10]]]));
  const copy=reload(state);
  assert.equal(copy.read().round.progress,.32);
  assert.equal(copy.read().round.scratchPaths[0][1][0],480);
  assert(copy.reveal());
  assert(!copy.reveal());
  assert(copy.act('close'));
  assert(!copy.buy('scratch'));
}
for(const useSonar of [false,true]) {
  let trials=0,wins=0,prizes=0,gems=0;
  for(let i=0;i<30000;i++) {
    const {api,state}=game({playerLv:3});
    assert(api.buy('diamond'));
    assert(api.act('pick:'+state.ticketRound.puzzle.indexOf(1)));
    const r=state.ticketRound;
    if(useSonar) {
      assert(api.act('sonar'));
      assert(!api.act('sonar'));
      assert(!api.act('pick:'+r.excluded));
      assert.equal(r.puzzle[r.excluded],0);
    }
    const moves=r.puzzle.map((_,j)=>j).filter(j=>j!==r.excluded&&!r.picks.includes(j));
    const id=moves[Math.floor(rng.random()*moves.length)];
    assert(api.act('pick:'+id));
    assert(!api.act('pick:'+id));
    trials++;wins+=Number(r.coins>0);prizes+=r.coins;gems+=r.gems;
  }
  assert(Math.abs(wins/trials-(useSonar?.5:.4))<.015);
  assert(Math.abs(prizes/trials-43.6)<1.6);
  assert(Math.abs(gems/trials-.01032)<.0025);
  console.log('second dive',useSonar?'sonar':'direct','wins',wins/trials,'average',prizes/trials,'gems',gems/trials);
}

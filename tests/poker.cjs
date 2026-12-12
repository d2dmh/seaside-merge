const assert = require('node:assert/strict');
const Poker = require('../src/poker.js');

const rank = (cards) => Poker.evaluate(cards).rank;
assert.equal(rank(['As', 'Ks', 'Qs', 'Js', 'Ts']), 8);
assert.equal(rank(['Ah', 'Ad', 'Ac', 'As', '2d']), 7);
assert.equal(rank(['Kh', 'Kd', 'Kc', '2s', '2h']), 6);
assert.equal(rank(['Ah', 'Jh', '8h', '4h', '2h']), 5);
assert.equal(rank(['9s', '8h', '7d', '6c', '5s']), 4);
assert.equal(rank(['Qs', 'Qh', 'Qc', '8d', '2c']), 3);
assert.equal(rank(['Js', 'Jh', '8c', '8d', '2c']), 2);
assert.equal(rank(['As', 'Ah', 'Kd', '8c', '2c']), 1);
assert.equal(rank(['As', 'Kh', 'Qd', '8c', '2c']), 0);
assert.deepEqual([...Poker.evaluate(['As', 'Ks', 'Qs', 'Js', 'Ts', '2d', '3c']).score], [14]);

let s = Poker.create();
assert.equal(s.hand, 1);
assert.equal(s.seats.length, 6);
assert.equal(s.dealer, 0);
assert.equal(s.seats[0].chips, 300);
assert.equal(s.seats[1].chips, 295);
assert.equal(s.seats[2].chips, 290);
assert.equal(s.pot, 15);
const initial = JSON.parse(JSON.stringify(s));
assert.equal(initial.seats[0].cards.length, 2);
let guard = 0;
while (!s.done && guard++ < 500) s = Poker.act(s, Poker.ai(s));
assert(s.done);
assert.equal(s.pot, 0);
assert(s.winners.length > 0);
assert.equal(
  s.seats.reduce((n, x) => n + x.chips, 0),
  1800,
);
const d = s.dealer;
s = Poker.next(s);
assert.equal(s.hand, 2);
assert.equal(s.dealer, (d + 1) % 6);
assert.equal(
  s.seats.reduce((n, x) => n + x.chips, 0),
  1785,
);
console.log('poker engine checks passed');
for(const stake of [300,1000,3000]){
 let r=Poker.create(stake);
 for(let j=1;j<=3;j++){
  assert.equal(r.hand,j);
  for(let n=0;!r.done&&n<500;n++)Poker.act(r,Poker.ai(r));
  assert(r.done);
  assert.equal(r.seats.reduce((sum,x)=>sum+x.chips,0),6*stake);
  r=Poker.next(r);
 }
}

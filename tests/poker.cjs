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

// All positions can start the hand. Only legal, whole-coin actions may change it.
for(let dealer=0;dealer<6;dealer++){
  const r=Poker.create(300,dealer);
  assert.equal(r.turn,(dealer+3)%6);
  assert.equal(r.seats[(dealer+1)%6].chips,295);
  assert.equal(r.seats[(dealer+2)%6].chips,290);
  const before=JSON.stringify(r);
  assert.throws(()=>Poker.act(r,{type:'raise',amount:21.5}));
  assert.equal(JSON.stringify(r),before);
}
// A short all-in cannot be used to reopen raising for someone who already called.
{
  const r=Poker.create();
  Poker.act(r,'call');
  r.seats[4].chips=15;
  Poker.act(r,'allin');
  while(r.turn!==3)Poker.act(r,'call');
  assert.deepEqual(Poker.actions(r).map(x=>x.type),['fold','call']);
  Poker.act(r,'call');
  assert.equal(r.street,'flop');
}
function showdown(amounts, folded = []) {
  const r=Poker.create();
  r.street='river';
  r.board=['Ts','Js','Qs','Ks','As'];
  r.pot=amounts.reduce((a,b)=>a+b,0);
  r.currentBet=0;
  r.turn=0;
  r.seats.forEach((p,i)=>{
    p.cards=['2d','3d'];
    p.totalBet=amounts[i]||0;
    p.chips=300-p.totalBet;
    p.bet=0;
    p.folded=!p.totalBet||folded.includes(i);
    p.acted=i!==0;
  });
  Poker.act(r,'check');
  assert.equal(r.done,true);
  assert.equal(r.seats.reduce((n,p)=>n+p.chips,0),1800);
  return r;
}
{
  const r=showdown([25,50,100]);
  assert.deepEqual(r.uncalled,{seat:2,amount:50});
  assert.deepEqual(r.sidePots.map(p=>p.amount),[75,50]);
  assert.deepEqual(r.seats.map(p=>p.chips),Array(6).fill(300));
}
{
  const r=showdown([15,15,15],[2]);
  assert.deepEqual(r.seats.map(p=>p.chips),[307,308,285,300,300,300]);
}
// Guard against automatic minimum raises farming opponents' entire stacks.
{
  const random = Math.random;
  let seed=137;
  Math.random=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  try {
    for (const policy of ['raise','call','allin']) {
      let total=0, turns=0;
      const N=1200;
      for(let i=0;i<N;i++){
        const r=Poker.create(300,i%6);
        let guard=0;
        while(!r.done && guard++<140) {
          const actions=Poker.actions(r), pick=t=>actions.find(a=>a.type===t);
          const choice=r.turn?Poker.ai(r):pick(policy)||pick('call')||pick('check');
          Poker.act(r,choice);
          turns++;
        }
        assert(r.done);
        assert.equal(r.seats.reduce((a,p)=>a+p.chips,0),1800);
        total+=r.seats[0].chips-300;
      }
      assert(total/N<25 && turns/N<48,policy+' too profitable or slow');
      console.log('table', policy, N, 'mean coins', (total/N).toFixed(2),'actions',(turns/N).toFixed(1));
    }
  } finally { Math.random=random; }
}

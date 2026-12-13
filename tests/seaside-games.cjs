// Run both games through their real stage, pause clock, pointer handlers and reward
// interface. Fake only the browser, audio output and final write to the save file.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const read = file => fs.readFileSync('src/'+file+'.js','utf8');
const source = read('minigames').replace('/* SEASIDE_GAMES */',()=>read('seaside-games')+`
  window.testSea = {memoryGame,catchGame,memoryRules,catchRules,fruitWaves,GAMES,
    get clock(){ return playing; }};`);
let now=0, raf, seed, payout, touching, notes=[], sequences=[];
const nodes={}, listeners={}, records={};
const ctx=new Proxy({}, {get:()=>()=>ctx});
const el=id=>nodes[id]??={
  getContext:()=>ctx,
  getBoundingClientRect:()=>({left:0, top:0, width:390, height:620}),
  classList:{contains:()=>false,add(){},remove(){}},
  setPointerCapture(){},setAttribute(){},querySelector:()=>el('result'),
  addEventListener(type,fn){listeners[type]=fn},
  removeEventListener(type,fn){assert.equal(listeners[type],fn);delete listeners[type]},
};
const w={
  random:()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296,
  performance:{now:()=>now},Date:{now:()=>now},
  requestAnimationFrame(fn){raf=fn;return 1},cancelAnimationFrame(){raf=null},
  setTimeout:()=>1,clearTimeout(){},localStorage:{getItem:()=>null,setItem(){}},
  document:{getElementById:el,body:el('body')},
  ART:{getSrc:()=>''},
  SFX:{
    cue(kind,id){if (!touching && kind==='star') notes.push(id-1)},
    playTubeDone(){sequences.push(notes);notes=[]},
  },
  GAME:{
    energy:()=>0,bestScore:()=>0,restSeconds:()=>120,arcadePayout:(_,value)=>value,
    grantStaminaFromMinigame(key,base,win,record,stats){
      assert(!payout,'settled twice');
      payout={key,base,win,record,ms:now};
      if(win)w.GAME_DATA.recordArcadeFeat(records,key,stats);
      return base;
    },
  },
};
w.window=w;
vm.runInNewContext('Math.random=()=>random();\n'+read('data')+'\n'+source,w);
const sea=w.testSea;
function start(key,level=1,randomSeed=3222){
  w.MINIGAMES.stopActive();
  assert.deepEqual(listeners,{});
  now=0;seed=randomSeed;payout=null;notes=[];sequences=[];
  const game=sea.GAMES.find(g=>g.key===key);
  sea[key+'Game'](level,game);
  assert(game.goal(level).includes(String(sea[key+'Rules'](level).goal)));
  assert.equal(game.duration(level),'38 秒');
}
function jump(ms){
  assert(ms>=0);
  now+=ms;
  const fn=raf;raf=null;fn?.(now);
}
function advance(ms){
  while(ms>0 && !payout){const step=Math.min(ms,16);jump(step);ms-=step}
}
function touch(x,y=530,type='pointerdown'){
  touching=true;
  listeners[type]?.({clientX:x,clientY:y,pointerId:1});
  touching=false;
}
function tap(x,y){touch(x,y);touch(x,y,'pointerup')}
function readSequence(){
  while(!sequences.length && !payout && now<150000)jump(16);
  return sequences.shift();
}
function pad(i,count=4){
  assert(i>=0 && i<count);
  const cols=count===4?2:3, row=Math.floor(i/cols), size=Math.min(cols,count-row*cols);
  tap(195+(i%cols-(size-1)/2)*(cols===2?151:119),220+151*row);
}
function solve(level,interval,reverse=false,stopAtGoal=false){
  start('memory',level);
  const {goal,count}=sea.memoryRules(level);
  let rounds=0,extra=0;
  while(!payout){
    const seq=readSequence();
    if(!seq)break;
    const challenge=reverse && rounds>=2 && !(rounds%2);
    if(challenge){
      assert.notEqual(seq[0],seq.at(-1));
      tap(195,570);
      seq.reverse();
    }
    for(const [i,value] of seq.entries()){
      advance(i?interval:350);
      if(payout)break;
      pad(value,count);
    }
    if(payout)break;
    rounds++;
    if(challenge)extra++;
    assert(el('mg-stat').textContent.startsWith(rounds+'/'));
    if(stopAtGoal && rounds===goal)el('memory-cash').onclick();
  }
  assert.equal(payout.record,rounds);
  assert.equal(payout.base,w.GAME_DATA.progressReward(rounds+extra,goal));
  return payout;
}
for(const key of ['catch','memory']){
  start(key);
  el(key+'-cash').onclick();
  assert(!payout,'empty exit must not trigger a reward');
  jump(38000);
  assert.deepEqual(payout,{key,base:0,win:false,record:0,ms:38000});
}

start('memory');
jump(400);
const session=sea.clock;
session.pause();
jump(90000);
assert.equal(notes.length,1);
pad(0);
assert.equal(sequences.length,0);
session.resume();
const first=readSequence();
el('memory-replay').onclick();
assert.deepEqual(readSequence(),first);
el('memory-replay').onclick();
pad(first[0]);pad((first[1]+1)%4);advance(550);pad(first[1]);
assert(el('mg-stat').textContent.startsWith('1/'),'first error must retain the prefix');
const second=readSequence();
pad((second[0]+1)%4);
assert.deepEqual(readSequence(),second,'next error must replay the same pattern');
jump(90000+37000-now);
assert.equal(payout.ms,127000,'second mistake deducts one active second');
assert.equal(payout.record,1);

// A rescued reverse answer still advances the round, but earns no perfect bonus.
start('memory');
for(let i=0;i<2;i++)for(const value of readSequence())pad(value);
const reverse=readSequence().reverse();
tap(195,570);
pad((reverse[0]+1)%4);
advance(530);
for(const value of reverse)pad(value);
const closeMemory=el('memory-cash').onclick;
closeMemory();closeMemory();
assert.equal(payout.record,3);
assert.equal(payout.base,w.GAME_DATA.progressReward(3,5));

for (const level of [1,3,5,7,15,50]){
  delete records.master_memory;
  const regular=solve(level,320,false,true);
  assert(!records.master_memory);
  const bonus=solve(level,320,true,true);
  assert.equal(records.master_memory,1);
  assert(regular.win && bonus.win);
  assert.equal(regular.base,55);
  assert(bonus.base>55 && regular.record===bonus.record);
  const slow=solve(level,610),fast=solve(level,210,true);
  assert(fast.base>slow.base && fast.win);
  console.log('memory',level,'goal at',regular.ms+'ms','slow / goal / reverse / fast base',
    slow.base,regular.base,bonus.base,fast.base);
}

function plan(level,n=3222){
  seed=n;
  return sea.fruitWaves(sea.catchRules(level));
}
for (const level of [1,3,6,10,15,50]) for(let n=0;n<150;n++){
  let prev=195, time=0;
  for(const {at,flight,options} of plan(level,n)){
    assert(at>time+650 && at<38000 && at>flight && flight>=1400);
    assert.equal(options[0].value,1);
    assert(Math.abs(options[0].x-prev)<=148 && options[0].x!==prev);
    for(const {x} of options) assert([47,121,195,269,343].includes(x));
    assert.equal(new Set(options.map(a=>a.x)).size,options.length);
    prev=options[0].x;time=at;
  }
}
function route(level,choose){
  const waves=plan(level);
  start('catch',level);
  for (const [i,{at,options}] of waves.entries()){
    jump(at-380-now);
    const x=choose(options,i);
    if(x!=null)tap(x);
    jump(380);jump(150);
  }
  jump(38000-now);
  assert.equal(payout.base,w.GAME_DATA.progressReward(payout.record,sea.catchRules(level).goal));
  return payout;
}
for (const level of [1,5,10,15,50]){
  const sparse=route(level,(a,i)=>i%3?a[0].x:null);
  const mid=route(level,(a,i)=>i%6?(a.find(v=>v.value===2)||a[0]).x:null);
  const safe=route(level,a=>a[0].x);
  const full=route(level,a=>(a.find(v=>v.value===2)||a[0]).x);
  const n=sea.catchRules(level).count;
  assert(!sparse.win && safe.win && full.win);
  assert.equal(safe.record,n+Math.floor(n/5));
  assert.equal(full.record,n+2*Math.floor(n/5));
  assert(sparse.base<mid.base && mid.base<full.base);
  console.log('catch',level,'2/3 hits / 5/6 hits / safe / gold base',
    sparse.base,mid.base,safe.base,full.base);
}
assert.equal(route(1,(a,i)=>i===0?a[0].x:null).record,1);
assert(!records.master_catch,'a high score alone is insufficient');
route(1,(a,i)=>{
  if(i===5)el('catch-power').onclick();
  return a[0].x;
});
assert.equal(records.master_catch,1);
// Wave 4 and 5 include stars. The first is absorbed, the second costs two.
const star=route(1,(a,i)=>{
  if(i===4)assert(el('mg-stat').textContent.startsWith('3/25 分 · 3 连'));
  return i<3?a[0].x:i<5?a.find(v=>!v.value).x:null;
});
assert.equal(star.record,1);
const protectedWin=route(1,(a,i)=>i<21?a[0].x:a.find(v=>!v.value)?.x);
assert(protectedWin.win);
assert.equal(protectedWin.base,55);
assert.equal(protectedWin.record,25);

const [one,two]=plan(1);
start('catch');
jump(one.at-380);
touch(195);
touch(one.options[0].x,511,'pointermove');
jump(380);
const catchClock=sea.clock, closeBasket=el('catch-cash').onclick;
catchClock.pause();catchClock.onHold();
jump(60000);
closeBasket();
assert(!payout);
catchClock.resume();
jump(two.at-one.at-380);
tap(two.options[0].x);
jump(380);
closeBasket();closeBasket();
assert.equal(payout.record,2);

route(1,(a,i)=>{
  if(i===5){
    assert(!el('catch-power').disabled);
    el('catch-power').onclick();
    assert.equal(el('catch-power').textContent,'磁吸 ×3');
  }
  if(i===8){
    assert(el('mg-stat').textContent.startsWith('9/'),'magnet covers all three waves');
    assert.equal(el('catch-power').textContent,'磁吸 3/5');
  }
  if(i===9)assert(el('mg-stat').textContent.startsWith('9/'),'magnet expired');
  const target=a[0].x;
  return i<5?target:i<=8?target+(target<250?74:-74):null;
});
console.log('Seaside clock, rewards, memory, route and magnet passed.');

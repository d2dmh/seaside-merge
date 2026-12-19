// Exercise the built game in memory. Suppress only browser rendering, sound, timers and disk writes.
const vm = require('node:vm'),
  fs = require('node:fs');
const html = fs.readFileSync(process.argv[2] || 'index.html', 'utf8');
const src = html
  .slice(html.indexOf('// ===== data.js'), html.indexOf("window.addEventListener('DOMContentLoaded'"))
  .replace(
    '    init,\n    recordStat:',
    `
    begin(se){
      seed=se;state=null;selectedIdx=0;ticks=0;servingLocks.fill(false);
      renderWorkshopModal=closeAllModals=showToast=celebrate=renderAll=clocks=dayClock=page=saveState=spawnFloatingText=spawnBurstParticles=spawnShockwave=pulsePill=()=>{};
      animateFlySVG=(a,b,c,d,onLand)=>{if(onLand)onLand()};
      loadState();return state;
    },
    tapGenerator,performMerge,serveOrder,tick,servingLocks,generateOrder,upgradeShop,
    sleepEnergy,computeOrderMatches,
    testHooks:()=>({syncAlbum,validAlbum,claimSet,hasAlbumPrize,shipment,shipTogether,pullForOrder,packFor,openForBusiness,plantCrop,harvestCrop,shopReady,gate,portTasks,recordGoods,homeSupply,upgradeGenerator,unlockNewGenerator,offerRequest,requestTerms,validRequest,orderUrgency,inCottage(){current='家园';(state.garden??={pets:[],plots:[],stock:Array(19).fill(0),crop:0,seeds:0,xp:0,decor:[],builds:[],last:Date.now()}).tab=5},validate,sleepNight,review,patience,closeTradingDay,shiftMessage,currentView,payout,migrateMarket,tendPage,talent,usesLeft,upgradeTalent,products,activatePropTargeting,applyPropOnCell,use,rest:MINIGAMES.rest}),
    restoreTest(old){state=null;saveState=()=>{};blocked=false;localStorage.getItem=k=>k===SAVE_KEY?JSON.stringify(old):null;loadState();localStorage.getItem=()=>null;return state},

    init,
    recordStat:`,
  );
let sink = {
  getBoundingClientRect() { return {width:0,height:0}; },
  animate() {},
  querySelector() {
    return null;
  },
  children: [],
  classList: { add() {}, remove() {}, toggle() {} },
};
sink.children = Array(5).fill(sink);
const v = {
  window: null,
  performance: { now: () => v.simTime || 0 },
  document: {
    querySelector() {
      return null;
    },
    getElementById() {
      return sink;
    },
  },
  addEventListener() {},
  SPRITES: {},
  setTimeout() {},
  localStorage: {
    getItem() {
      return null;
    },
    setItem() {},
    removeItem() {},
  },
  console,
};
v.window = v;
vm.runInNewContext(
  'let seed=0;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);' + src,
  v,
);
v.SFX = new Proxy(
  {
    playMerge() {
      return 1;
    },
  },
  { get: (o, k) => o[k] ?? (() => {}) },
);
v.ART = {
  renderItem() {
    return '';
  },
};
const g = v.GAME,
  d = v.GAME_DATA;

module.exports = { g, d, v, seatMs: d.SEAT_MS ?? 1560 };

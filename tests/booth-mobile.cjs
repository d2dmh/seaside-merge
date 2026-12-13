const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { resolve, join } = require('node:path');
const { pathToFileURL } = require('node:url');
const key = 'seaside_merge_holiday_v5';
async function run(browser, w, h, file, reduced) {
  const p = await browser.newPage({
    viewport: {width:w,height:h}, hasTouch:true, isMobile:true,
    deviceScaleFactor:1, reducedMotion:reduced?'reduce':'no-preference',
  });
  const errors=[];
  p.on('pageerror',e=>errors.push(String(e)));
  p.setDefaultTimeout(4500);
  const read=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  const tap=async sel=>p.locator(sel).first().tap();
  const action=a=>tap('[data-action="'+a+'"]');
  const open=async()=>{
    await tap('#nav button:nth-child(3)');
    await tap('#btn-lottery');
  };
  const restore=async(s)=>{
    if(s)await p.evaluate(([key,s])=>localStorage.setItem(key,JSON.stringify(s)),[key,s]);
    await p.reload();
    await open();
  };
  async function shot(id) {
    assert(await p.locator('#lottery-body').evaluate(x=>x.scrollWidth<=x.clientWidth+1), id+' overflows');
    if(process.env.SNAP_DIR){
      await p.waitForTimeout(110);
      await p.screenshot({path:join(process.env.SNAP_DIR,'booth-'+w+'-'+id+'.png')});
    }
  }
  async function buy(type,price) {
    const before=await read();
    await tap('.lb-buy[data-type="'+type+'"]');
    const s=await read();
    assert.equal(s.ticketRound.type,type);
    assert.equal(s.tickets,before.tickets-1);
    assert.equal(s.coins,before.coins-price+(s.ticketRound.done?s.ticketRound.coins:0));
    return s;
  }
  async function close(type) {
    await p.locator('.lb-result').waitFor();
    const s=await read();
    assert(s.ticketRound.done && s.ticketRound.paid);
    assert((await p.locator('.lb-result').innerText()).includes('净变化'));
    await shot(type+'-done');
    await action('close');
    const after=await read();
    assert(!after.ticketRound);
    assert.equal(after.coins,s.coins);
    assert.equal(after.diamonds,s.diamonds);
  }
  try {
    await p.goto(pathToFileURL(resolve(file)).href);
    const s=await read();
    Object.assign(s,{tickets:12,coins:5200,playerLv:5,paidLv:5,luck:30,propsBag:{xray_lens:2,luck_star:1}});
    s.harbor.introduced=true;
    await restore(s);
    await shot('lobby');
    assert.equal(await p.locator('.lb-buy').count(),7);
    await tap('.desk-drawer summary');
    await tap('[data-tool=luck_star]');
    assert.equal((await read()).luck,60);
    await tap('.desk-drawer summary');
    let t=await buy('scratch',10);
    const rect=await p.locator('.scratch-film').boundingBox();
    const touch=await p.context().newCDPSession(p);
    for(let i=0;i<=11;i++) {
      await touch.send('Input.dispatchTouchEvent',{
        type:!i?'touchStart':i===11?'touchEnd':'touchMove',
        touchPoints:i===11?[]:[{x:rect.x+rect.width*(.04+i*.088),y:rect.y+rect.height*.45}],
      });
    }
    await p.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).ticketRound.progress>0,key);
    const scraped=await read();
    await restore();
    assert.equal((await read()).ticketRound.progress,scraped.ticketRound.progress);
    await shot('scratch');
    for(let j=0;j<16 && !(await read()).ticketRound.done;j++) {
      const choices=p.locator('[data-scrape]:enabled');
      await choices.nth(j%await choices.count()).tap();
    }
    await close('scratch');
    t=await buy('gold',20);
    await action('pick:'+t.ticketRound.puzzle.indexOf(1));
    assert.equal((await read()).coins,t.coins+Math.round(55*t.ticketRound.terms.payout));
    await close('gold');
    t=await buy('diamond',35);
    const a=t.ticketRound.puzzle;
    await action('pick:'+a.indexOf(1));
    await shot('dive');
    await action('sonar');
    const armed=await read();
    assert.equal(a[armed.ticketRound.excluded],0);
    await restore();
    assert.equal((await read()).ticketRound.excluded,armed.ticketRound.excluded);
    await action('pick:'+a.lastIndexOf(1));
    assert.equal((await read()).coins,t.coins+Math.round(84*t.ticketRound.terms.payout));
    await close('diamond');
    t=await buy('royal',60);
    for(const n of t.ticketRound.puzzle) await action('pick:'+n);
    await close('royal');
    await tap('.lb-ticket-wheel [data-bet="18"]');
    await shot('wheel-lobby');
    t=await buy('wheel',10);
    assert.equal(t.ticketRound.bet,'18');
    if(!reduced) {
      await restore();
      assert.equal((await read()).ticketRound.number,t.ticketRound.number);
      await action('reveal');
    }
    await close('wheel');
    await buy('slot',15);
    await close('slot');
    t=await buy('map',10);
    assert.equal(await p.locator('[data-action=xray]').count(),0);
    await action('advance');
    // A saved checkpoint exercises the choice even if this ticket struck a reef.
    const checkpoint=await read();
    assert(checkpoint.ticketRound.done||checkpoint.ticketRound.stage===1);
    t.ticketRound.stage=1;
    t.ticketRound.coins=16;
    await restore(t);
    await action('xray');
    await shot('map');
    assert.equal((await read()).propsBag.xray_lens,1);
    await action('advance');
    await restore();
    assert.equal((await read()).ticketRound.stage,2);
    await action('xray');
    await action('claim');
    const banked=await read();
    assert.equal(banked.coins,t.coins+Math.round(39*t.ticketRound.terms.payout));
    assert.equal(banked.propsBag.xray_lens,1);
    await restore();
    assert.equal((await read()).coins,banked.coins);
    await close('map');
    await tap('[data-poker]');
    const coins=(await read()).coins;
    await tap('[data-stake="300"]');
    await p.locator('[data-move]').first().waitFor();
    await shot('table');
    await tap('[data-help]');
    await shot('help');
    await tap('[data-resume]');
    await tap('[data-kind=allin]');
    await tap('[data-cancel]');
    const hand=(await read()).table.round;
    await tap('[data-leave]');
    await restore();
    await tap('[data-poker]');
    assert.deepEqual((await read()).table.round,hand);
    assert.equal((await read()).coins,coins-300);
    await tap('[data-kind=allin]');
    await tap('[data-confirm]');
    await p.locator('[data-next]').waitFor();
    await shot('table-ended');
    const result=await read();
    assert(result.table.round.returned);
    assert.equal(result.coins,coins-300+result.table.round.seats[0].chips);
    await restore();
    await tap('[data-poker]');
    assert.equal((await read()).coins,result.coins);
    await tap('[data-next]');
    assert.equal((await read()).coins,result.coins-300);
    await p.locator('[data-move]').first().waitFor();
    await tap('[data-kind=allin]');
    await tap('[data-confirm]');
    await p.locator('[data-end]').waitFor();
    await tap('[data-end]');
    assert.equal((await read()).table,null);
    assert.deepEqual(errors,[]);
    console.log('booth passed',w,h,file);
  } catch(e) {
    console.error(errors,(await p.locator('body').innerText()).slice(0,720));
    if(process.env.SNAP_DIR)await p.screenshot({path:join(process.env.SNAP_DIR,'booth-error.png')});
    throw e;
  } finally {await p.close()}
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try {
    await run(browser,320,568,'海滨假日集市.html',true);
    await run(browser,390,844,'index.html',false);
    if(process.env.TEST_LANDSCAPE)await run(browser,844,390,'index.html',true);
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

// Exercise a real pet-room trip. Move the return timestamp only in this test's isolated save.
const { chromium }=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {resolve,join}=require('node:path');
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    const errors=[];
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
    p.setDefaultTimeout(3200);
    const key='seaside_merge_holiday_v5';
    const read=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    const tap=(s,t)=>p.locator(s).filter({hasText:t}).first().tap();
    const shot=async name=>{
      if(!process.env.SNAP_DIR)return;
      await p.waitForTimeout(360);
      await p.screenshot({path:join(process.env.SNAP_DIR,name+'.png')});
    };
    const home=async()=>{
      await tap('#nav button','家园');
      if(await p.locator('.baymap').count())await tap('.map-inner button','宠物间');
    };
    const load=async s=>{
      await p.evaluate(([k,s])=>localStorage.setItem(k,JSON.stringify(s)),[key,s]);
      await p.reload();await home();
    };
    await p.goto(pathToFileURL(resolve(process.argv[2]||'index.html')).href);
    await tap('#route-enter');await tap('#skip-coach');await tap('#nav button','家园');
    const fresh=await read();fresh.garden.opened.push(3);await load(fresh);
    await tap('.garden button','免费领养');await tap('.gd-grid button','金毛');
    const start=await read();
    await shot('伙伴小屋');
    async function dispatch(){
      await tap('.y-play button','探险');await shot('探险航线');
      await tap('.pt-routes button','月牙滩');await shot('探险岔路');
      await tap('.pt-forks button','沿脚印找');await p.locator('.pt-time').waitFor();
      const s=await read();
      assert.equal(s.garden.pets[0].voyage.fork,0);
      assert.equal(s.garden.pets[0].visit.used,1);
      return s;
    }
    const away=await dispatch();
    away.garden.pets[0].end=Date.now()+600000;
    await load(away);await p.locator('.pt-time').waitFor();
    await tap('.pt-mail button','读来信');
    await tap('.pt-routes button','风铃林');
    away.garden.pets[0].voyage=(await read()).garden.pets[0].voyage;
    assert.equal(away.garden.pets[0].voyage.post,4);
    away.garden.pets[0].end=1;
    await load(away);
    const back=await read();
    assert.equal(back.coins,start.coins+18);
    assert.equal(back.blue,start.blue+1);
    assert.equal(back.garden.pets[0].aff,5);
    assert.equal(back.garden.seeds,start.garden.seeds+1);
    assert.equal(back.garden.decor.length,start.garden.decor.length+1);
    assert.deepEqual(back.garden.trailBook,[0,2,4]);
    await tap('.y-play button','手册');await shot('探险手册');
    await load(back);assert.equal((await read()).coins,back.coins);
    delete away.garden.pets[0].voyage;
    await load(away);
    const legacy=await read();
    assert.equal(legacy.coins,back.coins);
    assert.equal(legacy.garden.trailBook,undefined);
    for (const [aff,items] of [[90,3],[270,4]]){
      start.garden.pets[0].aff=aff;
      await load(start);
      const s=await dispatch();
      s.garden.pets[0].end=1;await load(s);
      assert.equal((await read()).garden.trailBook.length,items);
    }
    assert.deepEqual(errors,[]);
    console.log('OK pet trails, old save, rewards, skills and return');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

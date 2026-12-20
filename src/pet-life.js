// Shared with the pet room. A visiting puppy never writes to the save.
function openPetLife() {
  if ($('pet-life')) return;
  const g=state.garden, pets=g?.pets || [];
  const guest={i:0,name:'金毛',aff:0};
  const choices=pets.filter(x=>!x.end);
  if (!choices.length) choices.push(guest);
  let p=choices.includes(pets[g?.pet]) ? pets[g.pet] : choices[0];
  const root=document.createElement('section');
  root.id='pet-life';
  root.className='scene-page open';
  root.setAttribute('role','dialog');
  root.setAttribute('aria-label','萌宠庭院');
  root.setAttribute('aria-modal','true');
  const modes=['摸摸','喂食','玩球','装扮','跟随'];
  const clothes=['本色','珊瑚结','晴海结','珍珠花','小皇冠','星光花环','传奇金冠'];
  const icons=['care0','care1','care2','flora_3','care5'];
  root.innerHTML=`<div class="pl-yard">
    <div class="pl-head"><button data-back>‹ 萌宠庭院</button><span></span></div>
    <button class="pl-bed" hidden></button>
    <div class="pl-field">
      <div class="pl-host">${pic("host-coast")}</div>
      <span class="pl-target" hidden></span>
      <span class="pl-ball-shadow" hidden></span>
      <div class="pl-animal"><div class="pl-idle"><img draggable="false" alt=""><i></i></div></div>
      <div class="pl-ball">${pic('care2')}</div>
    </div>
    <button class="pl-card"></button>
    <div class="pl-note" aria-live="polite"></div>
    <div class="pl-options" hidden></div>
    <button class="pl-go">扔球</button>
    <div class="pl-tools">${modes.map((m,i)=>'<button data-tool="'+i+'">'+pic(icons[i])+m+'</button>').join('')}</div></div>`;
  const q=s=>root.querySelector(s), yard=q('.pl-yard'), field=q('.pl-field'), host=q('.pl-host'),
    animal=q('.pl-animal'), face=q('.pl-idle img'), ball=q('.pl-ball'), shadow=q('.pl-ball-shadow'),
    note=q('.pl-note'), go=q('.pl-go'), card=q('.pl-card'), options=q('.pl-options');
  yard.style.backgroundImage='url("'+(SPRITES['pet-coast'] || SPRITES.meadow)+'")';
  document.body.append(root);
  const back=q('[data-back]');
  back.focus();
  let mode=2, busy=false, x=.68,y=.83, frame=0, reset, pointer=null, catches=0, lastRubSound=0;
  const target=q('.pl-target'), bed=q('.pl-bed');
  function cheerHost(){
    if(!motion||!host)return;
    host.classList.remove('cheering');
    void host.offsetWidth;
    host.classList.add('cheering');
  }
  function pick(o){
    if(busy||pointer)return;
    p=o;if(p!==guest){g.pet=pets.indexOf(o);saveState()}
    catches=0;stats();select(2);
  }
  const motion=motionAllowed();
  root.classList.toggle('pl-still',!motion);
  function close(){
    cancelAnimationFrame(frame);
    clearTimeout(reset);
    root.remove();
    document.removeEventListener('keydown',key,true);
    refreshPage();
  }
  function key(e){ if(e.key==='Escape'){ e.stopPropagation(); if(!options.hidden) dismiss(); else close(); } }
  document.addEventListener('keydown',key,true);
  back.onclick=close;
  function say(s){note.textContent=s}
  function pose(n){
    const k=n<4?petFrame(p,n):'motion'+(p.i*4+n-4);
    if(face.dataset.pose!==k){face.dataset.pose=k;face.src=SPRITES[k]}
  }
  function dress(i){
    const item=q('.pl-idle i');
    item.className='pl-look-'+i;
    item.innerHTML=i===3?pic('flora_3'):i===4?pic('ui_crown_star'):i===5?pic('flora_7'):i===6?pic('ui_crown_star'):'';
  }
  function stats(){
    q('.pl-head span').innerHTML=pic('ui_bolt')+state.stamina+pic('ui_coin')+state.coins+pic('ui_gem')+state.diamonds;
    const v=petDay(p), lv=petLevel(p), limit=petVisitLimit(p), nextTarget=Math.min(PET_MAX_AFF,lv*30);
    const duty=p===guest?'体验 · 不计成长':(p.active?'上岗中 · ':'')+ageName(p)+' '+p.aff+'/'+nextTarget+' · 今日 '+v.used+'/'+limit;
    card.innerHTML=pic('care8')+escapeName(p.name)+'　Lv.'+lv+'/'+PET_MAX_LV+' ▾<b><i style="width:'+(p.aff>=PET_MAX_AFF?100:p.aff%30/30*100)+'%"></i></b><small>'+duty+'</small>';
    const buddy=choices.find(o=>o!==p);
    bed.hidden=!buddy || !SPRITES['pet-coast'];
    if(buddy){
      bed.innerHTML=pic(petFrame(buddy,3));
      bed.setAttribute('aria-label','切换到'+buddy.name);
      bed.onclick=()=>pick(buddy);
    }
    animal.style.width=(43+Math.min(2,petAge(p))*3)+'%';
    animal.classList.toggle('pet-elite',petAge(p)===3);
    animal.classList.toggle('pet-legend',petAge(p)>=4);
    dress(p.look || 0);
  }
  function place(el,a,b){
    el.style.left=a*100+'%';el.style.top=b*100+'%';
  }
  function pulse(el,left,top,k){
    const v=document.createElement('div');
    v.className='pl-pop';v.innerHTML=pic(k);
    place(v,left,top);el.append(v);
    setTimeout(()=>v.remove(),920);
  }
  function burstSparkles(cx,cy){
    if(!motion)return;
    for(let i=0;i<3;i++){
      setTimeout(()=>pulse(field,cx+(i-1)*.08,cy-.07-i*.03,i===1?'care8':'ui_crown_star'),i*70);
    }
  }
  function dismiss(){options.hidden=true; options.replaceChildren()}
  function menu(title){
    dismiss();options.hidden=false;
    const heading=document.createElement('button');
    heading.textContent=title+'　×';heading.onclick=dismiss;options.append(heading);
  }
  function option(html,fn){
    const b=document.createElement('button');
    b.innerHTML=html;b.onclick=fn;options.append(b);
  }
  function finish(action,amount,line){
    clearTimeout(reset);
    busy=false;
    const before=p.aff;
    const age=petAge(p);
    if(p===guest || petDay(p).used>=petVisitLimit(p)){
      SFX.pet(p.i,2);
      line+=p===guest?' · 体验中':' · 今日成长已满';
    } else {
      if(action==='聊天'){talk(p);line=p.say}
      else {p.say=line;react(p,action==='睡觉'?3:2,amount)}
      const wish=petWishes[petDay(p).wish]?.[1]===action;
      spendVisit(p,action);
      saveState();
      line=(wish?'心愿达成！':line)+(p.aff>before?' · 亲密 +'+(p.aff-before):' · 已满级');
    }
    if(age!==petAge(p))line='长大啦！'+ageName(p)+'期 · 蓝钻 +'+petAge(p);
    say(line);stats();pose(action==='睡觉'?3:2);
    cheerHost();
    pulse(field,x,y-.2,'care8');
    reset=setTimeout(()=>pose(0),action==='睡觉'?3000:1250);
  }
  function feed(){
    if(p===guest){pulse(field,x+.1,y,'care1');return finish('喂食',0,'吃饱啦！')}
    if(petDay(p).used>=petVisitLimit(p) || p.aff>=PET_MAX_AFF)return say('已经吃饱啦，陪我玩吧！');
    menu('选一份点心');
    g.stock.forEach((n,i)=>{
      if(n>0) option(pic(produceKey(i))+cropName(i)+' ×'+n,()=>{
        if(g.stock[i]<=0)return;
        g.stock[i]--;eat(produceKey(i));
      });
    });
    option(pic('care1')+'饼干 · 5 金币',()=>{
      if(state.coins<5){dismiss();return say('金币不足，去农场摘点吃的吧')}
      state.coins-=5;eat('care1');
    });
    function eat(k){dismiss();pulse(field,x+.1,y,k);finish('喂食',3,'好香！')}
  }
  function wardrobe(){
    menu('庭院装扮');
    clothes.forEach((label,i)=>{
      const need=[0,0,3,8,15,25,40][i], lvNeed=[0,0,0,0,0,18,25][i];
      const locked=p!==guest && (p.fetches||0)<need && (!lvNeed || petLevel(p)<lvNeed);
      const iconHtml=i===3?pic('flora_3'):i===4||i===6?pic('ui_crown_star'):i===5?pic('flora_7'):i===0?pic(petFrame(p)):'';
      const lockTxt=lvNeed?' · 接球 '+need+' 次或 Lv.'+lvNeed+' 解锁':' · 接球 '+need+' 次解锁';
      option('<i class="pl-look-'+i+'">'+iconHtml+'</i>'+label+(locked?lockTxt:(p.look||0)===i?' ✓':''),()=>{
        if(locked){dismiss();return say('再接 '+(need-(p.fetches||0))+' 次球'+(lvNeed?'或升至 Lv.'+lvNeed:'')+'就能戴上啦')}
        p.look=i;dress(i);if(p!==guest)saveState();dismiss();say('换好啦！');pose(2);cheerHost();
      });
    });
  }
  card.onclick=()=>{
    if(busy||pointer)return;
    const lv=petLevel(p);
    menu(p===guest?(pets.length?'伙伴外出中':'到家园宠物间免费领养'):ageName(p)+' Lv.'+lv+'/'+PET_MAX_LV+' · 效率 ×'+petPower(p));
    if(p!==guest){
      option(pic('ui_crown_star')+petSkills[p.i]+(lv>=15?' / '+petEliteSkills[p.i]:' (Lv.15 进阶)'),()=>{
        close();g.tab=3;page('家园',undefined,'能力');
      });
    }
    choices.forEach(o=>option(pic(petFrame(o))+escapeName(o.name)+' · Lv.'+petLevel(o)+' '+species[o.i]+(o===p?' ✓':''),()=>pick(o)));
    if(p!==guest){
      option(pic('care5')+(p.active?'先让它休息':'派它去小店帮忙 ('+pets.filter(o=>o.active).length+'/'+activePetLimit()+')'),()=>{
        if(!p.active && pets.filter(o=>o.active).length>=activePetLimit()){
          dismiss();return say('已有 '+activePetLimit()+' 位伙伴在帮忙，先让一位休息吧');
        }
        p.active=!p.active;saveState();stats();dismiss();
        say(p.active?p.name+' 已上岗，会在小店帮忙！':p.name+' 回庭院歇息啦');
      });
      const wish=petWishes[petDay(p).wish]?.[1];
      for(const a of ['聊天','睡觉'])option(pic(a==='聊天'?'care8':'care3')+a+(wish===a?' · 今日心愿':''),()=>{
        dismiss();finish(a,1,'呼……梦里也要一起玩。');
      });
      option(pic('care4')+'去宠物间领养 / 探险',()=>{
        close();g.tab=3;page('家园');
      });
    }
  };
  function select(i){
    if(busy||pointer)return;
    clearTimeout(reset);dismiss();mode=i;pose(0);
    root.querySelectorAll('[data-tool]').forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));
    field.classList.toggle('pl-playing',i===2);
    if(i===2){x=.68;y=.83;place(animal,x,y);animal.style.setProperty('--dir',-1)}
    else animal.style.setProperty('--dir',1);
    ball.hidden=i!==2;shadow.hidden=true;place(ball,.42,.86);
    go.textContent=['摸摸头','选点心',catches?'再扔一次':'扔球','换装扮','散步'][i];
    say(['在伙伴身上轻轻滑动，或点下方按钮','今天想吃点什么？','点草地扔球，让伙伴飞奔去接！','接球越多，解锁装扮越多','在草地画条路线，伙伴跟着跑！'][i]);
    if(i===1)feed();if(i===3)wardrobe();
  }
  root.querySelectorAll('[data-tool]').forEach((b,n)=>b.onclick=()=>select(n));
  // Both the companion and the ball travel in field coordinates. Catch at
  // ground contact, then carry the ball with the returning sprite.
  function play(path){
    if(busy||pointer)return;
    clearTimeout(reset);
    if(mode===0)return finish('摸摸头',1,'好舒服，再挠挠耳朵！');
    if(mode===1)return feed();
    if(mode===3)return wardrobe();
    busy=true;
    const fetch=mode===2, [tx,ty]=path[path.length-1], ox=x,oy=y;
    const route=fetch?[[tx,ty],[.63,.84]]:path;
    target.hidden=!fetch;
    shadow.hidden=!fetch;
    place(target,tx,ty);
    if(fetch){cheerHost();SFX.playTap();}
    const speed=motion?1:.16;
    const size=animal.getBoundingClientRect().width, bounds=field.getBoundingClientRect();
    const mouthX=.34*size/bounds.width, mouthY=.48*size/bounds.height;
    let start=performance.now(), seg=0, ax=ox,ay=oy;
    function run(now){
      if(!root.isConnected)return;
      const [bx,by]=route[seg], returning=fetch&&seg===1;
      const dt=(now-start)/speed;
      const duration=fetch?(returning?700:840):Math.max(120,Math.hypot(bx-ax,by-ay)*1120);
      const t=Math.min(1,Math.max(0,dt/duration)), u=fetch&&!returning?Math.max(0,(t-.10)/.90):t;
      x=ax+(bx-ax)*u;y=ay+(by-ay)*u;
      const dir=bx>=ax?1:-1;
      animal.style.setProperty('--dir',dir);
      const hop=motion?Math.abs(Math.sin(dt/68))*.024:0;
      place(animal,x,y-hop);pose(motion?(Math.floor(dt/130)%2?1:7):1);
      if(fetch){
        if(!returning){
          const bxNow=.42+(tx-.42)*t, byGround=.86+(ty-.86)*t, arc=motion?.82*t*(1-t):0;
          place(ball,bxNow,byGround-arc);
          ball.style.transform='translate(-50%,-90%) rotate('+t*560+'deg)';
          place(shadow,bxNow,byGround);
          const sc=Math.max(.38,1-arc*2.1);
          shadow.style.transform='translate(-50%,-50%) scale('+sc.toFixed(2)+')';
          shadow.style.opacity=sc.toFixed(2);
        }else{
          shadow.hidden=true;
          ball.style.transform='translate(-50%,-35%) rotate(30deg) scale(.84)';
          place(ball,x+mouthX*dir,y-mouthY-hop);
        }
      }
      if(t<1)return frame=requestAnimationFrame(run);
      if(fetch&&!returning){
        target.hidden=true;shadow.hidden=true;
        SFX.pet(p.i,1);
        burstSparkles(x,y-.08);
        if(motion)animal.animate([{transform:'translate(-50%,-92%) scaleX('+dir+') scale(1.12,.86)'},{transform:'translate(-50%,-102%) scaleX('+dir+') scale(.94,1.12)'},{transform:'translate(-50%,-92%) scaleX('+dir+') scale(1)'}],{duration:260});
      }
      seg++;ax=x;ay=y;start=now;
      if(seg<route.length)return frame=requestAnimationFrame(run);
      place(animal,x,y);animal.style.setProperty('--dir',fetch?-1:1);
      if(fetch){
        catches++;p.fetches=(p.fetches||0)+1;
        if(p!==guest&&petDay(p).used>=petVisitLimit(p))saveState();
        go.textContent='再扔一次';ball.style.transform='';place(ball,.42,.86);
        const unlock={3:'晴海结',8:'珍珠花',15:'小皇冠',25:'星光花环',40:'传奇金冠'}[p.fetches];
        finish('散步',2,unlock?'解锁新装扮 · '+unlock:'漂亮接住！累计 '+p.fetches+' 次');
      }else finish('散步',2,'一路开心跟上了！');
    }
    frame=requestAnimationFrame(run);
  }
  go.onclick=()=>{dismiss();play([[mode===2?.76+Math.random()*.08:x>.5?.46:.78,.60+Math.random()*.12]])};
  function point(e){
    const r=field.getBoundingClientRect();
    return [Math.max(mode===2?.44:.36,Math.min(.84,(e.clientX-r.left)/r.width)),Math.max(.58,Math.min(.86,(e.clientY-r.top)/r.height))];
  }
  field.onpointerdown=e=>{
    if(busy||pointer||!e.isPrimary)return;
    if(!options.hidden)return dismiss();
    if(!bed.hidden){
      const r=bed.getBoundingClientRect();
      if(e.clientX>r.left&&e.clientX<r.right&&e.clientY>r.top&&e.clientY<r.bottom&&!animal.contains(e.target))return bed.click();
    }
    if(mode===0&&!animal.contains(e.target))return say('在伙伴身上轻轻摸一摸吧');
    field.setPointerCapture(e.pointerId);pointer={id:e.pointerId,path:[point(e)]};
    if(mode===2){target.hidden=false;place(target,...point(e))}
  };
  field.onpointermove=e=>{
    if(!pointer||pointer.id!==e.pointerId)return;
    const path=pointer.path, a=point(e),b=path[path.length-1];
    if(mode===2)place(target,...a);
    if(Math.hypot(a[0]-b[0],a[1]-b[1])>.07 && path.length<14){
      path.push(a);
      if(mode===4)pulse(field,...a,'care0');
      if(mode===0){
        pose(2);
        pulse(field,a[0],a[1]-.06,'care8');
        const now=performance.now();
        if(now-lastRubSound>420){lastRubSound=now;SFX.pet(p.i,2);}
      }
    }
  };
  field.onpointercancel=()=>{pointer=null;target.hidden=true;pose(0)};
  field.onpointerup=e=>{
    if(!pointer||pointer.id!==e.pointerId)return;
    const path=pointer.path;pointer=null;
    play(mode===4?path:[point(e)]);
  };
  place(animal,x,y);stats();select(2);
  if(p===guest)say('金毛陪你试玩 · 点草地扔球');
  else if(petWishes[petDay(p).wish])say('今日心愿 · '+petWishes[p.visit.wish][1]+'　点名牌可换伙伴或派去帮忙');
}

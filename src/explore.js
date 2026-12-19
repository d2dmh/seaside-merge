// Coordinates are in the 941 × 1672 illustration. Each corridor has a
// half-width. Route over the connected walkable grid, never through the fountain.
let stopExploring = null;
function islandPaths(){
  const paths=[
    [36,270,617,385,628,461,604,518,553,434,477,547,377,444,330,468,277,539,253],
    [32,460,307,300,307,224,335],[26,492,299,676,282],
    [45,457,625,579,665,680,704,710,760,655,824,521,853,363,831,280,771,326,709,423,629],
    [40,641,680,760,636,822,618],[35,308,754,209,767],
    [84,451,895,580,895,652,950,500,1020,430,923],
    [47,381,842,462,978,497,1091,564,1138,717,1170,819,1128],
    [31,465,1041,350,1074,195,1090],[59,175,1260,220,1379,410,1475,691,1610],
    [26,312,1081,202,1123,135,1175,173,1261]
  ];
  const grid=new Set(), step=12, width=100;
  for(const [r,...line] of paths)for(let i=2;i<line.length;i+=2){
    const [x,y,a,b]=line.slice(i-2,i+2),dx=a-x,dy=b-y;
    for(let X=Math.min(x,a)-r;X<=Math.max(x,a)+r;X+=step)
      for(let Y=Math.min(y,b)-r;Y<=Math.max(y,b)+r;Y+=step){
        const u=Math.max(0,Math.min(1,((X-x)*dx+(Y-y)*dy)/(dx*dx+dy*dy)));
        if(Math.hypot(X-x-u*dx,Y-y-u*dy)<=r)grid.add(Math.round(Y/step)*width+Math.round(X/step));
      }
  }
  const point=k=>[k%width*step,Math.floor(k/width)*step];
  function snap(x,y){
    let best,d=Infinity;
    for(const k of grid){const [a,b]=point(k),v=(a-x)**2+(b-y)**2;if(v<d){best=k;d=v}}
    return best;
  }
  return (from,to)=>{
    const first=snap(...from),last=snap(...to),queue=[first],prev=new Map([[first,null]]);
    for(let i=0;i<queue.length;i++){
      const k=queue[i];if(k===last)break;
      for(const n of [k+1,k-1,k+width,k-width,k+101,k-101,k+99,k-99])
        if(grid.has(n)&&!prev.has(n)){prev.set(n,k);queue.push(n)}
    }
    if(!prev.has(last))return [];
    const route=[];
    for(let k=last;k!==null;k=prev.get(k)) route.unshift(point(k));
    return route.filter(([x,y],i)=>!i||i===route.length-1||
      x*2!==route[i-1][0]+route[i+1][0]||y*2!==route[i-1][1]+route[i+1][1]);
  };
}
function openExplore(){
  closeAllModals();
  const root=$('modal-explore'),s=state,g=ensureGarden(),motion=motionAllowed();
  root.hidden=false;
  enterScene('explore',2);
  const pet=[g.pets[g.pet],...g.pets].find(p=>p&&!p.end)||{i:0,aff:0};
  const day=s.day,h=s.harbor;
  if(h.walk?.day!==day || !Array.isArray(h.walk.found))h.walk={day,found:[]};
  const journey=h.walk;
  const path=islandPaths(),W=941,H=1672;
  let pos=Array.isArray(journey.pos)&&journey.pos.length===2&&journey.pos.every(Number.isFinite)?journey.pos:[470,975],trail=[],dest=null,frame=0,last=0,feet=0,face=1;
  let zoom=1,z=1,dx=0,dy=0,w=0,height=0,following=true;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const findCoin = () => Math.max(5, Math.round(s.playerLv * 4));
  const fullBonusCoins = () => Math.max(15, Math.round(s.playerLv * 8));
  const captainCoins = () => Math.max(10, Math.round(s.playerLv * 6));

  // Five clean iconic landmark labels matching the illustrated composition;
  // additional buildings & plaza spots remain directly tappable on the map.
  const spots=[
    ['家园',265,562,275,610,()=>menu('海滨家园','回到温馨小院打理田地、布置家具或陪伴萌宠。',[['进入家园',returnHome],['布置庭院',openYardEditor],['去农场',toFarm]])],
    ['游乐场',802,579,779,629,openArcadeModal],
    ['小店',218,1016,230,1090,()=>s.night?returnHome():closeAllModals()],
    ['码头',765,1095,720,1164,()=>menu('月牙码头','乘船前往珊瑚潜湾，或开启海湾水上挑战！',[['前往珊瑚潜湾',()=>openIslandSpot('reef')],['珊瑚湾垂钓',()=>play('fishing')],['逐浪冲浪',()=>play('surf')],['潮汐赶海',()=>play('bubble')]])],
    ['灯塔',675,249,660,282,()=>menu('红白灯塔','登塔俯瞰航线进度，或去灯塔夜市逛逛！',[['逛灯塔夜市',()=>openIslandSpot('market')],['海岛航线',()=>openRoute()],['夜市打靶',()=>play('target')]])],
  ];
  // Direct tap regions on the illustrated facades (beyond the 5 labels).
  const regions=[
    [0,65,402,382,608],
    [1,676,343,934,607],
    [2,42,810,301,1075],
    [3,565,1094,938,1267],
    [4,611,80,739,278],
  ];
  const treasures=[
    ['shell_3','霞光贝',186,1330],
    ['flora_3','桥边花',362,320],
    ['ui_chest','海湾漂流箱',573,1132]
  ];
  root.innerHTML='<div class="is-viewport"><div class="is-world"><img class="is-sea" draggable="false" alt="海风岛" />'+
    '<div class="is-light"></div><div class="is-ripples"></div><svg viewBox="0 0 941 1672"><polyline/><g class="is-paws"></g></svg><i class="is-pin"></i>'+
    spots.map(([n,x,y],i)=>'<button data-stop="'+i+'" style="left:'+x+'px;top:'+y+'px">'+n+'</button>').join('')+
    treasures.map(([id,n,x,y],i)=>journey.found.includes(i)?'':'<button data-find="'+i+'" aria-label="拾取'+n+'" style="left:'+x+'px;top:'+y+'px">'+pic(id)+'</button>').join('')+
    '<button class="is-neighbor" aria-label="船长的委托">'+pic('cust_captain')+'<em>!</em></button>'+
    '<div class="is-walker"><i></i></div><button class="is-pet" aria-label="和伙伴玩">'+pic(petFrame(pet))+'</button></div></div>'+
    '<div class="is-explore-top"><div class="is-hud"><button data-route>海岛航线 ›</button><button data-quest></button><span class="is-res">'+pic('ui_bolt')+'<em>'+s.stamina+'</em> '+pic('ui_coin')+'<b>'+s.coins+'</b></span></div>'+sceneSwitchBar('isle')+'</div>'+
    '<div class="is-tools"><button aria-label="放大">＋</button><button aria-label="缩小">−</button><button aria-label="回到角色">◎</button></div>'+
    '<div class="is-tip" role="status"></div><div class="is-menu" hidden></div>';
  root.style.setProperty("--island-bg", "url("+SPRITES["isle-coast"]+")");
  const q=a=>root.querySelector(a),view=q('.is-viewport'),world=q('.is-world'),hero=q('.is-walker'),dog=q('.is-pet'),pin=q('.is-pin'),line=q('polyline'),paws=q('.is-paws'),panel=q('.is-menu');
  world.classList.toggle('is-evening',s.night||s.openSeconds>=330);
  world.classList.toggle('is-quiet',!motion);
  if(s.night||s.special?.includes('细雨')){
    const weather=document.createElement('div');
    weather.className=s.night?'is-fireflies':'is-rain';
    for(let i=0;i<36;i++){
      const dot=document.createElement('i');
      dot.style.cssText='left:'+((i*31)%100)+'%;top:'+((i*73)%100)+'%;animation-delay:-'+i*.37+'s';
      weather.append(dot);
    }
    world.append(weather);
  }
  const syncHud=()=>{
    q('.is-hud em').textContent=s.stamina;
    q('.is-hud b').textContent=s.coins;
  };
  const captain=q('.is-neighbor');
  captain.querySelector('em').hidden=!!journey.delivered;
  captain.onclick=()=>go([354,817],()=>{
    const need=day%3, name=treasures[need][1];
    const desc=journey.delivered
      ?'今天风平浪静，明天再一起出海寻宝吧！'
      :journey.found.includes(need)
        ?'你找到「'+name+'」啦！让我瞧瞧，送你建设图纸和金币。'
        :'帮我在岛上找一找「'+name+'」，找到后回来领图纸和 '+captainCoins()+' 金币！';
    const actions=[];
    if(!journey.delivered){
      if(!journey.found.includes(need))actions.push(['带我去找',()=>find(need)]);
      else actions.push(['展示 · 领图纸与金币',()=>{
        if(journey.delivered)return;
        const reward=captainCoins();
        journey.delivered=true;g.plans=(g.plans||0)+1;s.coins+=reward;
        captain.querySelector('em').hidden=true;
        SFX.cue('upgrade');saveState();syncHud();renderAll();
        tip('图纸 +1 · 金币 +'+reward+' · 可在家园中心建设施');
      }]);
    }
    menu('海岛船长',desc,[...actions,['家园中心',()=>{g.tab=6;page('家园',undefined,'建设图纸')}],['潮汐赶海',()=>play('bubble')]],'cust_captain');
  });
  q('.is-sea').onerror=()=>tip('海岛图片加载失败，点这里重试',true);
  q('.is-sea').src=SPRITES['isle-coast'];
  hero.firstChild.style.backgroundImage='url("'+SPRITES['walker-coast']+'")';
  let timer,petPos=[pos[0]+65,pos[1]-8];
  function tip(t,retry=false){
    clearTimeout(timer);const el=q('.is-tip');el.textContent=t;
    el.onclick=retry?()=>{el.textContent='';q('.is-sea').src=SPRITES['isle-coast']}:null;
    if(!retry)timer=setTimeout(()=>el.textContent='',2800);
  }
  function menu(title,desc,options,portrait=''){
    panel.replaceChildren();
    const head=document.createElement('div');
    head.className='is-menu-head';
    if(portrait)head.innerHTML=pic(portrait);
    const info=document.createElement('div');
    const label=document.createElement('strong');label.textContent=title;info.append(label);
    if(desc){const p=document.createElement('small');p.textContent=desc;info.append(p);}
    head.append(info);
    panel.append(head);
    const row=document.createElement('div');
    row.className='is-menu-btns';
    for(const [n,fn] of [...options,['收起',()=>{}]]){
      const b=document.createElement('button');b.textContent=n;b.onclick=()=>{panel.hidden=true;fn()};row.append(b);
    }
    panel.append(row);
    panel.hidden=false;
  }
  function play(id){
    openArcadeModal();
    document.querySelector('[data-game="'+id+'"]')?.click();
  }
  function drawPaws(pts){
    paws.replaceChildren();
    if(pts.length<2)return;
    const ns='http://www.w3.org/2000/svg';
    let acc=36;
    for(let i=1;i<pts.length;i++){
      const [x1,y1]=pts[i-1],[x2,y2]=pts[i],seg=Math.hypot(x2-x1,y2-y1);
      if(!seg)continue;
      const ang=Math.atan2(y2-y1,x2-x1)*180/Math.PI+90;
      while(acc<seg){
        const t=acc/seg,px=x1+(x2-x1)*t,py=y1+(y2-y1)*t;
        const gEl=document.createElementNS(ns,'g');
        gEl.setAttribute('transform','translate('+px.toFixed(1)+','+py.toFixed(1)+') rotate('+ang.toFixed(1)+')');
        gEl.innerHTML='<circle cx="0" cy="3" r="6.5"/><circle cx="-7" cy="-5" r="3.2"/><circle cx="0" cy="-8" r="3.4"/><circle cx="7" cy="-5" r="3.2"/>';
        paws.append(gEl);
        acc+=56;
      }
      acc-=seg;
    }
  }
  function camera(){
    dx=clamp(dx,Math.min(0,w-W*z),Math.max(0,(w-W*z)/2));
    dy=clamp(dy,Math.min(0,height-H*z),Math.max(0,(height-H*z)/2));
    if(w>W*z)dx=(w-W*z)/2;
    if(height>H*z)dy=(height-H*z)/2;
    world.style.transform='translate('+dx+'px,'+dy+'px) scale('+z+')';
    world.style.setProperty('--inv',1/z);
  }
  function center(){dx=w/2-pos[0]*z;dy=height*.56-pos[1]*z;camera()}
  function resize(){
    w=view.clientWidth;height=view.clientHeight;
    z=Math.max(.3,Math.min(w/W,height/H)*zoom);center();
  }
  function scale(r,x=w/2,y=height/2){
    const old=z;zoom=clamp(zoom*r,1,2.65);
    z=Math.max(.3,Math.min(w/W,height/H)*zoom);
    dx=x-(x-dx)*z/old;dy=y-(y-dy)*z/old;following=false;camera();
  }
  function actor(walking,back=false){
    const size=.56+.46*Math.min(1,Math.max(0,(pos[1]-180)/900));
    hero.style.transform='translate('+pos[0]+'px,'+pos[1]+'px) scale('+face*size+','+size+')';
    hero.firstChild.style.backgroundPosition=(walking?[0,50,100,50][Math.floor(feet/38)%4]:50)+'% '+(back?100:0)+'%';
    const pSize=.56+.46*Math.min(1,Math.max(0,(petPos[1]-180)/900));
    dog.style.transform='translate('+petPos[0]+'px,'+petPos[1]+'px) scale('+pSize+')';
    const dogFrame=petFrame(pet,walking&&motion?1:0);
    if(dog.dataset.pose!==dogFrame){dog.querySelector('img').src=SPRITES[dogFrame];dog.dataset.pose=dogFrame}
    dog.querySelector('img').style.scale=pos[0]<petPos[0]?'-1 1':'1 1';
    dog.classList.toggle('trotting',walking&&motion);
  }
  function tick(now){
    let move=Math.min(48,now-last)*.56;last=now;let back=false;
    while(trail.length&&move>0){
      const [x,y]=trail[0],a=x-pos[0],b=y-pos[1],d=Math.hypot(a,b);
      if(Math.abs(a)>1)face=Math.sign(a);
      back=b<-1;
      const step=Math.min(move,d);feet+=step;move-=step;
      if(step===d)pos=trail.shift();else pos=[pos[0]+a*step/d,pos[1]+b*step/d];
      const l=Math.hypot(pos[0]-petPos[0],pos[1]-petPos[1]);
      if(l>62)petPos=pos.map((v,i)=>v+(petPos[i]-v)*62/l);
    }
    if(following)center();
    actor(!!trail.length,back);
    if(trail.length){frame=requestAnimationFrame(tick);return}
    line.removeAttribute('points');paws.replaceChildren();pin.hidden=true;journey.pos=pos;saveState();
    const fn=dest;dest=null;fn?.();
  }
  function go(target,fn){
    cancelAnimationFrame(frame);
    panel.hidden=true;
    trail=path(pos,target);if(!trail.length)return tip('沿着石板路走走看吧');
    dest=fn;following=true;SFX.playTap();
    const pts=[pos,...trail];
    line.setAttribute('points',pts.map(p=>p.join(',')).join(' '));
    drawPaws(pts);
    const [x,y]=trail[trail.length-1];pin.hidden=false;pin.style.left=x+'px';pin.style.top=y+'px';
    last=performance.now();frame=requestAnimationFrame(tick);
  }
  const count=()=>q('[data-quest]').textContent=journey.found.length===3?'今日已找齐 ✓':'寻宝 '+journey.found.length+'/3';
  function find(i){
    const [,name,x,y]=treasures[i];
    go([x,y],()=>{
      if(journey.found.includes(i))return;
      journey.found.push(i);q('[data-find="'+i+'"]')?.remove();
      const allFound=journey.found.length===3;
      const reward=findCoin()+(allFound?fullBonusCoins():0);
      const bonusEnergy=allFound?15:0;
      s.coins+=reward;
      if(bonusEnergy)s.stamina+=bonusEnergy;
      saveState();count();syncHud();
      SFX.cue(allFound?'upgrade':'fish');
      tip(name+' · 金币 +'+reward+(allFound?' · 体力 +'+bonusEnergy+' · 今日找齐！':''));
      renderAll();
    });
  }
  const pointers=new Map();
  let start,moved=false,dist=0;
  const distance=()=>{const [a,b]=[...pointers.values()];return Math.hypot(a[0]-b[0],a[1]-b[1])};
  view.onpointerdown=e=>{
    e.preventDefault();
    if(pointers.size>=2)return;
    view.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);
    if(pointers.size===2){moved=true;dist=distance();return}
    moved=false;start=[e.clientX,e.clientY,e.target.closest('button')];
  };
  view.onpointermove=e=>{
    const p=pointers.get(e.pointerId);if(!p)return;
    if(Math.hypot(e.clientX-start[0],e.clientY-start[1])>6)moved=true;
    if(!moved)return;
    following=false;pointers.set(e.pointerId,[e.clientX,e.clientY]);
    if(pointers.size===2){
      const d=distance(),[a,b]=[...pointers.values()],r=view.getBoundingClientRect();
      if(d&&dist)scale(d/dist,(a[0]+b[0])/2-r.left,(a[1]+b[1])/2-r.top);
      dist=d;
    }else{dx+=e.clientX-p[0];dy+=e.clientY-p[1];camera()}
  };
  view.onpointercancel=e=>{moved=true;pointers.delete(e.pointerId)};
  view.onpointerup=e=>{
    if(!pointers.delete(e.pointerId)||moved)return;
    const btn=start[2],r=view.getBoundingClientRect();
    if(btn)btn.click();
    else {
      const x=(e.clientX-r.left-dx)/z,y=(e.clientY-r.top-dy)/z;
      const hit=regions.find(([,a,b,c,d])=>x>=a&&x<=c&&y>=b&&y<=d);
      if(hit)q('[data-stop="'+hit[0]+'"]').click();
      else if(x>=90&&x<=390&&y>=140&&y<=340)go([300,307],()=>openIslandSpot('spring'));
      else if(x>=30&&x<=280&&y>=620&&y<=745)go([213,769],toFarm);
      else if(x>=760&&y>=670&&y<=915)go([687,780],openPetLife);
      else if(y>=1360&&x>460)go([261,1394],()=>menu('金沙滩','阳光正好，去珊瑚潜湾或沙滩挑战玩一局吧！',[['珊瑚潜湾',()=>openIslandSpot('reef')],['潮汐赶海',()=>play('bubble')],['逐浪冲浪',()=>play('surf')]]));
      else if(Math.hypot(x-496,y-722)<92)go([491,842],()=>menu('喷泉广场','岛民们最爱聚在喷泉边聊天、逛夜市和玩游戏。',[['星霞温泉',()=>openIslandSpot('spring')],['灯塔夜市',()=>openIslandSpot('market')],['水果碰碰乐',()=>play('fruit')],['邻里委托',()=>{g.tab=6;page('家园',undefined,'邻里委托')}]]))
      else go([x,y]);
    }
  };
  view.onwheel=e=>{e.preventDefault();const r=view.getBoundingClientRect();scale(Math.exp(-e.deltaY*.002),e.clientX-r.left,e.clientY-r.top)};
  root.querySelectorAll('[data-stop]').forEach(b=>b.onclick=()=>{
    const [,,,x,y,fn]=spots[b.dataset.stop];go([x,y],fn);
  });
  root.querySelectorAll('[data-find]').forEach(b=>b.onclick=()=>find(+b.dataset.find));
  dog.onclick=()=>{cancelAnimationFrame(frame);trail=[];dest=null;actor(false);pin.hidden=true;line.removeAttribute('points');paws.replaceChildren();openPetLife()};
  bindSceneSwitcher(root);
  q('[data-route]').onclick=()=>openRoute();
  q('[data-quest]').onclick=()=>{
    cancelAnimationFrame(frame);dest=null;actor(false);pin.hidden=true;line.removeAttribute('points');paws.replaceChildren();
    const remainCount=3-journey.found.length;
    menu('今日海岛寻宝',remainCount?'还有 '+remainCount+' 处宝物等你发现，找齐额外奖励 15 体力与 '+fullBonusCoins()+' 金币！':'今天的宝物已经全部找齐啦，记得看看船长还有没有委托。',[...treasures.flatMap(([,n],i)=>journey.found.includes(i)?[]:[[n,()=>find(i)]]),['找海岛船长',()=>captain.click()]]);
  };
  const buttons=q('.is-tools').children;
  buttons[0].onclick=()=>scale(1.3);buttons[1].onclick=()=>scale(1/1.3);buttons[2].onclick=()=>{following=true;center()};
  pin.hidden=true;resize();actor(false);count();
  window.addEventListener('resize',resize);
  stopExploring=()=>{
    cancelAnimationFrame(frame);clearTimeout(timer);window.removeEventListener('resize',resize);
    root.replaceChildren();root.hidden=true;stopExploring=null;
  };
  if(!journey.pos)tip('点石板路自由漫步 · 点建筑进场景 · 点伙伴陪玩');
}

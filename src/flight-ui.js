// 海隼突击专用仪表与改装选择界面。
window.flightUI = function flightUI(arena, level, reward, maxHp = 4) {
  const { wrap, stat } = arena;
  const topHud = stat?.closest('.arcade-hud');
  document.getElementById('modal-arcade')?.classList.add('modal-arcade');
  const hud = document.createElement('header');
  hud.className = 'flight-instruments';
  const bars = '<i></i>'.repeat(maxHp);
  hud.innerHTML = `<div class="flight-readout"><span>装甲 <b data-hp></b></span><div class="flight-armor">${bars}</div></div>
    <div class="flight-readout flight-range"><span data-phase></span><b><i data-progress></i></b></div>
    <div class="flight-readout flight-score"><b><img src="${ART.getSrc('ui_bolt')}" alt="体力"><i data-reward></i></b><small data-kills></small></div>`;
  wrap.parentElement.insertBefore(hud,wrap);
  if (topHud) topHud.style.display='none';
  const title=document.getElementById('arcade-modal-title');
  title.innerHTML='<img alt="" src="'+ART.getSrc('falcon_hero')+'">海隼突击 <small>第 '+level+' 关</small> <time>0:00</time>';
  const clock=title.querySelector('time');
  const show=(el,value)=>{ if(el.textContent!==value)el.textContent=value; };
  function update(hp,kills,phase,progress,liveReward=0,seconds=0,boss=false) {
    show(clock,Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'));
    show(hud.querySelector('[data-hp]'),hp+'/'+maxHp);
    hud.querySelectorAll('.flight-armor i').forEach((seg,i)=>seg.classList.toggle('spent',i>=hp));
    show(hud.querySelector('[data-kills]'),'击落 '+kills);
    show(hud.querySelector('[data-reward]'),'+'+liveReward);
    show(hud.querySelector('[data-phase]'),phase);
    hud.classList.toggle('boss-now',boss);
    hud.querySelector('[data-progress]').style.width = Math.max(0,Math.min(100,progress*100))+'%';
  }
  function draft(choices, mods, perks, onPick) {
    const panel = document.createElement('div');
    panel.className = 'flight-draft flight-draft-tactical';
    panel.innerHTML =
      `<div class="flight-draft-head"><small>海隼飞行队　/　${level} 区</small><h3>空中补给</h3><p>选择一项，继续飞行</p></div>` +
      choices
        .slice(0, 3)
        .map((key, i) => {
          const [title, description] = perks[key] || [key, ''];
          const levelNow = (mods[key] || 0) + 1;
          return `<button data-perk="${key}" style="--i:${i}"><img alt="" src="${ART.getSrc('perk_' + key)}"><span class="flight-choice-copy"><b>${title} <small>Lv.${levelNow}</small></b><em>${description}</em></span><strong>›</strong></button>`;
        })
        .join('');
    panel.style.setProperty('--air', 'url("' + ART.getSrc('falcon_sea') + '")');
    wrap.appendChild(panel);
    panel.onclick = (event) => {
      const button = event.target.closest('button[data-perk]');
      if (!button) return;
      const key = button.dataset.perk;
      panel.onclick = null;
      button.classList.add('picked');
      SFX.cue('upgrade');
      setTimeout(() => {
        if (panel.isConnected) {
          panel.remove();
          onPick(key);
        }
      }, 190);
    };
    return panel;
  }
  function close() {
    hud.remove();
    wrap.querySelector('.flight-draft')?.remove();
    document.getElementById('modal-arcade')?.classList.remove('modal-arcade');
    if (topHud) topHud.style.display='';
    title.textContent='海隼突击 · 第 '+level+' 关';
    stat.hidden = false;
  }
  return { update, draft, close };
};

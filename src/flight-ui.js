// 海隼突击专用仪表与改装选择界面。
window.flightUI = function flightUI(arena, level, reward, maxHp = 4) {
  const { wrap, stat } = arena;
  const topHud = stat?.closest('.arcade-hud');
  document.getElementById('modal-arcade')?.classList.add('modal-arcade');
  const hud = document.createElement('header');
  hud.className = 'flight-instruments';
  const bars = '<i></i>'.repeat(maxHp);
  hud.innerHTML = `<div class="flight-readout"><span>装甲</span><div class="flight-armor" aria-label="装甲">${bars}</div><b data-hp>${maxHp}/${maxHp}</b></div><div class="flight-readout flight-range"><span>航程</span><b><i data-progress></i></b><small data-phase>旗舰拦截 · ${level} 区</small></div><div class="flight-readout flight-score"><span>体力</span><b data-reward style="color:#ffe17f">⚡ +0</b><small>击落 <i data-kills style="font-style:normal">0</i></small></div>`;
  wrap.parentElement?.insertBefore(hud, wrap);
  if (topHud) topHud.hidden = true;
  else stat.hidden = true;
  function update(hp, kills, phase, progress, liveReward = 0) {
    hud.querySelector('[data-hp]').textContent = `${hp}/${maxHp}`;
    hud.querySelectorAll('.flight-armor i').forEach((seg, i) => seg.classList.toggle('spent', i >= hp));
    hud.querySelector('[data-kills]').textContent = kills;
    hud.querySelector('[data-reward]').textContent = `⚡ +${liveReward}`;
    hud.querySelector('[data-phase]').textContent = phase;
    hud.querySelector('[data-progress]').style.width = `${Math.max(0, Math.min(100, progress * 100))}%`;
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
    panel.style.setProperty('--air', 'url("' + ART.getSrc('landing') + '")');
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
    if (topHud) topHud.hidden = false;
    stat.hidden = false;
  }
  return { update, draft, close };
};

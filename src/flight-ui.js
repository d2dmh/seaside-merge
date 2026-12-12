// 海隼突击专用仪表与改装选择界面。
window.flightUI = function flightUI(arena, level, reward, maxHp = 4) {
  const { wrap, stat } = arena;
  const topHud = stat?.closest('.arcade-hud');
  document.getElementById('modal-arcade')?.classList.add('modal-arcade');
  const hud = document.createElement('header');
  hud.className = 'flight-instruments';
  const bars = '<i></i>'.repeat(maxHp);
  hud.innerHTML = `<div class="flight-readout"><span>装甲</span><div class="flight-armor" aria-label="装甲">${bars}</div><b data-hp>${maxHp}/${maxHp}</b></div><div class="flight-readout flight-range"><span>坚持越久 · 奖励越高</span><b><i data-progress></i></b><small data-phase>旗舰拦截 · ${level} 区</small></div><div class="flight-readout flight-score"><span>累计奖励</span><b data-reward style="color:#ffe17f">⚡ +0</b><small>击落 <i data-kills style="font-style:normal">0</i></small></div>`;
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
    panel.innerHTML = `<div class="flight-draft-head"><small>战术补给 · ${level} 区</small><h3>选择一项改装</h3><p>选定后立即投入战斗</p></div>` + choices.slice(0, 3).map((key, i) => {
      const [title, description] = perks[key] || [key, ''];
      const levelNow = (mods[key] || 0) + 1;
      return `<button data-perk="${key}"><span class="flight-trajectory trajectory-${i}"><i></i><i></i><i></i></span><span class="flight-choice-copy"><small>挂载 ${String(i + 1).padStart(2, '0')} · 等级 ${levelNow}</small><b>${title}</b><em>${description}</em></span><strong>装配 ›</strong></button>`;
    }).join('');
    wrap.appendChild(panel);
    panel.onclick = (event) => {
      const button = event.target.closest('button[data-perk]');
      if (!button) return;
      const key = button.dataset.perk;
      panel.remove();
      onPick(key);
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

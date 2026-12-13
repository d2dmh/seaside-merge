// 仪表放在飞行区外，选择改装时才覆盖画布。
window.flightUI = function flightUI(arena, level, reward, maxHp = 3) {
  const { wrap, stat } = arena;
  const topHud = stat.closest('.arcade-hud');
  const modal = document.getElementById('modal-arcade');
  const title = document.getElementById('arcade-modal-title');
  const cashout = document.getElementById('flight-cashout');
  const hud = document.createElement('header');
  const show = (el, text) => { if (el.textContent !== String(text)) el.textContent = text; };
  const names = { spread:'扇形光阵', pierce:'极光穿透', missile:'寻星蜂群', wing:'护航僚机' };
  for (const [k, perk] of Object.entries(window.FLIGHT_MAGIC.perks)) names[k]=perk[0];
  const keys = Object.keys(names);
  modal.classList.add('modal-arcade');
  title.classList.add('flight-title');
  title.innerHTML = `<img src="${ART.getSrc('falcon_hero')}" alt="">海隼突击<small data-level>第 ${level} 关</small>
    <span class="flight-loadout"></span><time>0:00</time>`;
  const clock = title.querySelector('time');
  const kit = title.querySelector('.flight-loadout');
  const stage = title.querySelector('[data-level]');
  hud.className = 'flight-instruments';
  hud.innerHTML = `
    <div class="flight-readout flight-health"><span>装甲 <b data-hp></b></span>
      <div class="flight-armor">${'<i></i>'.repeat(maxHp)}</div><small data-kills></small></div>
    <div class="flight-readout flight-range">
      <span class="flight-xp"><b data-rank></b><em data-xp></em></span>
      <b><i data-progress></i></b><small data-phase></small></div>
    <div class="flight-readout flight-score"><b><img src="${ART.getSrc('ui_bolt')}" alt="体力"><i data-reward></i></b>
      <b><img src="${ART.getSrc('ui_coin')}" alt="金币"><i data-coins></i></b></div>
    <button id="flight-surge" type="button" title="连击加快充能。蓄满后点按或按空格，清除红点并加速 3 秒">
      <b>潮汐</b><small></small></button>`;
  wrap.before(hud);
  topHud.hidden = true;
  const standby = document.createElement('div');
  standby.className = 'flight-standby';
  standby.textContent = '滑动继续';
  standby.hidden = true;
  wrap.append(standby);
  const get = selector => hud.querySelector(selector);
  const hpLabel = get('[data-hp]'), armor = hud.querySelectorAll('.flight-armor i');
  const rank = get('[data-rank]'), progress = get('[data-progress]'), xp = get('[data-xp]');
  const phaseText = get('[data-phase]'), killsText = get('[data-kills]'), payout = get('[data-reward]');
  const gold=get('[data-coins]');
  const surge = get('#flight-surge'), meter = get('#flight-surge small');
  let panel = null, lastUpgrade = -1, closed = false, picked = false;
  function update(hp, kills, phase, ratio, liveReward, seconds, boss, state) {
    show(clock, Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0'));
    show(hpLabel, hp + '/' + maxHp);
    armor.forEach((seg, i) => seg.classList.toggle('spent', i >= hp));
    show(killsText, '击落 ' + kills);
    show(gold,'+'+state.coins);
    show(stage,'第 '+state.level+' 关');
    show(payout, '+' + liveReward);
    show(phaseText, phase);
    hud.classList.toggle('boss-now', boss);
    hud.classList.toggle('critical', hp === 1);
    standby.hidden = !state.idle;
    if (cashout) {
      cashout.disabled = !state.hasMoved || seconds < 3;
      show(cashout, state.hasMoved && seconds < 3 ? (3 - seconds) + ' 秒返航' : '返航结算');
    }
    const { charge, chargeGoal, upgrades, mods, goal } = state;
    if (lastUpgrade !== upgrades) {
      lastUpgrade = upgrades;
      show(rank, 'Lv.' + (upgrades + 1));
      kit.innerHTML = keys.map((k) => mods[k]
        ? `<span title="${names[k]} ${mods[k]} 级"><img src="${ART.getSrc('perk_' + k)}" alt="${names[k]}"><b>${mods[k]}</b></span>`
        : '').join('');
    }
    show(xp, !goal ? '改装已满' : state.xp >= goal ? '升级就绪' : '经验 ' + state.xp + '/' + goal);
    progress.style.width = 100 * ratio + '%';
    const ready = charge >= chargeGoal;
    surge.disabled = !ready || !!panel || state.idle;
    surge.classList.toggle('surging', state.surge > 0);
    surge.style.setProperty('--charged', (state.surge ? state.surge / 3 : charge / chargeGoal) * 100 + '%');
    show(meter, state.surge ? '加速 ' + Math.ceil(state.surge) + 's' : ready ? '释放' : charge + '/' + chargeGoal);
  }
  function choose(key) {
    if (closed || !panel || picked || arena.done() || arena.paused()) return;
    const selected = panel.querySelector('[data-perk="' + key + '"]');
    if (!selected) return;
    picked = true;
    selected.classList.add('picked');
    const current = panel;
    arena.later(() => {
      if (closed || panel !== current || arena.done()) return;
      const pick = current.pick;
      current.remove();
      panel = null;
      pick(key);
    }, 140);
  }
  function draft(choices, mods, perks, onPick, nextLevel) {
    if (panel || closed) return;
    picked = false;
    surge.disabled = true;
    panel = document.createElement('div');
    panel.className = 'flight-draft flight-draft-tactical';
    panel.setAttribute('role', 'group');
    panel.setAttribute('aria-label', '选择本局飞行改装');
    panel.pick = onPick;
    panel.innerHTML = `<div class="flight-draft-head"><h3>Lv.${nextLevel}　改装 ${Object.values(mods).filter(Boolean).length}/6</h3></div>` +
      choices.map((key, i) => {
        const [name, describe, partner, pair] = perks[key];
        const n = mods[key];
        const combo = !n && mods[partner] > 0;
        const partnerName = perks[partner][0];
        const note = combo ? '解锁' + pair : mods[partner] ? pair.split(' · ')[0] : '配' + partnerName + ' → ' + pair.split(' · ')[0];
        return `<button type="button" data-perk="${key}" style="--i:${i}">
          <img alt="" src="${ART.getSrc('perk_' + key)}">
          <span class="flight-choice-copy"><b>${name} <small>Lv.${n + 1}</small></b>
          <em>${describe(n)}</em><span class="flight-pair${combo ? ' fresh' : ''}">${note}</span></span>
          <strong>${i + 1}</strong></button>`;
      }).join('');
    panel.style.setProperty('--air', 'url("' + ART.getSrc('falcon_sea') + '")');
    wrap.appendChild(panel);
    panel.onclick = event => {
      const button = event.target.closest('button[data-perk]');
      if (button) choose(button.dataset.perk);
    };
  }
  function shortcut(e) {
    if (e.repeat || !panel || !['1', '2', '3'].includes(e.key)) return;
    const button = panel.querySelectorAll('button')[Number(e.key) - 1];
    if (button) choose(button.dataset.perk);
  }
  window.addEventListener('keydown', shortcut);
  function close() {
    closed = true;
    window.removeEventListener('keydown', shortcut);
    surge.onclick = null;
    hud.remove();
    standby.remove();
    panel?.remove();
    panel = null;
    modal.classList.remove('modal-arcade');
    title.classList.remove('flight-title');
    topHud.hidden = false;
    title.textContent = '海隼突击 · 第 ' + level + ' 关';
  }
  return { update, draft, close, bindSurge(fn) { surge.onclick = fn; } };
};

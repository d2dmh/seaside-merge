// Keep the streak ephemeral. Only the daily prize count belongs to the save.
// The interval matches playMerge, whose musical scale has a finite upper note.
const mergeRuns = new WeakMap();
function showMergeCombo(idx) {
  const tile = state.board[idx];
  if (!tile || tile.kind !== 'item' || state.night || state.awaitOpening) return;
  const now = performance.now(), last = mergeRuns.get(state);
  const count = last && last.day === state.day && now >= last.time && now - last.time < 4200 ? last.count + 1 : 1;
  mergeRuns.set(state, { day: state.day, time: now, count });

  const paid = state.comboTips?.day === state.day ? state.comboTips.paid : 0;
  const maxDaily = 5;
  const reward = count % 3 === 0 && Number.isInteger(paid) && paid >= 0 && paid < maxDaily;
  const coinBonus = state.playerLv <= 1 ? 1 : Math.min(28, Math.round(state.playerLv * 1.2));
  if (reward) {
    state.comboTips = { day: state.day, paid: paid + 1 };
    state.coins += coinBonus;
    pulsePill('pill-coin');
  }
  const rare = tile.level >= 6;
  if (count === 1 && !rare) return;
  // The existing merge sound already plays a fanfare at level ten.
  if (tile.level < 10 && (reward || rare || count >= 5)) {
    SFX.cue('star', Math.min(8, Math.max(rare ? tile.level : 0, count)));
  }

  const layer = $('fx-layer'), cell = getCellEl(idx);
  if (!cell || !layer) return;
  const r = cell.getBoundingClientRect();
  if (!r.width) return;
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  const animate = motionAllowed();
  const tier = count >= 8 ? 'mythic' : count >= 5 ? 'hot' : (count >= 3 || rare) ? 'gold' : '';
  if ((rare || count >= 5) && animate) {
    const halo = document.createElement('div');
    halo.className = 'merge-halo' + (count >= 8 ? ' mythic' : '');
    halo.style.cssText = 'left:'+x+'px;top:'+y+'px;width:'+r.width*(count >= 8 ? 2.1 : 1.75)+'px';
    const rays = count >= 8 ? 8 : 6;
    for (let i = 0; i < rays; i++) {
      const star = document.createElement('i');
      star.style.setProperty('--angle', i*(360/rays)+'deg');
      halo.append(star);
    }
    layer.append(halo);
    setTimeout(()=>halo.remove(), 840);
    if (count >= 5 || tile.level >= 8) {
      const frame = $('board-frame');
      frame?.animate(
        [{ transform: 'scale(1)' }, { transform: 'scale(1.012)' }, { transform: 'scale(1)' }],
        { duration: 190, easing: 'ease-out' }
      );
    }
  }

  const label = document.createElement('div');
  label.className = 'merge-run' + (tier ? ' ' + tier : '') + (rare ? ' rare' : '') + (animate ? ' moving' : '');
  const streakTitle = count >= 8 ? '传说连击' : count >= 5 ? '潮汐连击' : count >= 3 ? '黄金连击' : '连击';
  if (rare) label.innerHTML = pic('ui_crown_star') + 'Lv.' + tile.level;
  if (count > 1) label.innerHTML += '<b>' + streakTitle + ' ×' + count + '</b>';
  if (reward) label.innerHTML += '<strong>' + pic('ui_coin') + '+' + coinBonus + '</strong>';
  else if (paid < maxDaily && count > 1) label.innerHTML += '<small>再合 ' + (3 - count % 3) + ' 次</small>';
  // Put the badge on the other side of a first-discovery popup.
  const below = tile.level >= 4 && !state.discovered[tile.chainId]?.includes(tile.level);
  const top = below && r.bottom + 45 < innerHeight ? r.bottom + 16 : r.top - 16;
  label.style.top = Math.max(25, top) + 'px';
  layer.querySelector('.merge-run')?.remove();
  layer.append(label);
  const half = label.offsetWidth / 2 + 6;
  label.style.left = Math.max(half, Math.min(innerWidth - half, x)) + 'px';
  setTimeout(()=>label.remove(), 1180);
}

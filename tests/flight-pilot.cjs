// Scripted touch inputs. React to the lanes shown on the canvas, without
// access to spawn schedules, future random draws or player invulnerability.
module.exports = function steer(v, geometry) {
  const p = v.player;
  let best = -Infinity,
    result = [p.x, p.y];
  const hazards = [],
    now = [];
  const wind = v.buffs.hour ? 0.54 : 1;
  for (const z of v.zones) {
    if (!z.hot && z.wind - z.age > 0.58) continue;
    if (z.hot && !z.body) now.push(...z.current.filter((s) => s.r > 0));
    if (z.kind === 'crab' || z.kind === 'kraken' || z.kind === 'puffer' || z.kind === 'wisp') {
      hazards.push(...z.forecast);
    } else if (z.body) {
      hazards.push(...z.preview);
    } else {
      for (const d of [0, 0.14, 0.29, 0.46]) {
        const f = (z.age - z.wind + d * wind) / z.duration;
        if (f <= 1) hazards.push(...geometry.shapes(z, Math.max(0, f)));
      }
    }
  }
  const leader = v.foes.find((e) => e.kind === 'boss');
  const desiredX = leader && !leader.casting ? leader.x : 195 + 115 * Math.sin(v.t * 1.75);
  const obstacles = [];
  for (const b of v.bullets) {
    if (b.y < 202) continue;
    for (const d of [0.1, 0.24]) obstacles.push([b.x + b.vx * d * wind, b.y + b.vy * d * wind, 35]);
  }
  for (const e of v.foes) if (e.y > 235) obstacles.push([e.x, e.y + 16, e.r + 38]);
  for (let y of [p.y - 95, p.y - 49, p.y, p.y + 49, p.y + 95]) {
    if (y < 290 || y > 583) continue;
    for (let j = -4; j <= 4; j++) {
      const x = p.x + j * 23;
      if (x < 24 || x > 366) continue;
      let score = -Math.abs(desiredX - x) * 0.008 - Math.abs(500 - y) * 0.006 - Math.abs(y - p.y) * 0.0018;
      for (const [cx, cy, r] of obstacles) {
        const dx = cx - x,
          dy = cy - y;
        if (Math.abs(dx) < r && Math.abs(dy) < r)
          score -= Math.max(0, r - Math.sqrt(dx * dx + dy * dy)) * 0.21;
      }
      for (const s of hazards) {
        const d = geometry.distance(s, x, y);
        if (d < 30) score -= (30 - d) * 0.21;
      }
      for (const s of now) {
        if (geometry.distance(s, (x + p.x) * 0.5, (y + p.y) * 0.5) < 7) score -= 8;
      }
      if (score > best) {
        best = score;
        result = [x, y];
      }
    }
  }
  return result;
};

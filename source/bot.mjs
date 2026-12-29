// A bot that plays a level from start to gate by trying many short futures and taking the best, as a person would by eye.
// node bot.mjs 0 1 2 ...  (levels from 0). Prints whether it got home, how long it took and how often it fell.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
// Koalistic is expected next to this repository; KOALISTIC=/some/where says otherwise.
const KOALISTIC = new URL(`${process.env.KOALISTIC ?? '../../koalistic'}/src/`, import.meta.url);
const [{ open }, { createSim }] = await Promise.all(['agent.js', 'index.js'].map((f) => import(new URL(f, KOALISTIC))));
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const path = JSON.parse(readFileSync('path.json', 'utf8'));
export const game = open(readFileSync('game/koala-roll.koala', 'utf8'), { folder: 'game' });
if (!game.ok) { console.log(game.diagnostics); process.exit(1); }
const { rows } = (() => { const [h, ...r] = readFileSync('game/levels.csv', 'utf8').trim().split('\n').map((l) => l.split(',')); return { rows: r.map((c) => Object.fromEntries(h.map((k, i) => [k, Number(c[i])]))) }; })();
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** Where the middle of the run is at this z. */
function lineOf(level) {
  const L = rows[level];
  const laps = level === 30 ? 12 : 1;
  const pts = [[L.x0, L.y0, L.z0], ...Array.from({ length: laps }, (_, n) => path.filter((p) => p[0] === level).map(([, x, y, z]) => [x + L.x0, y + L.y0, z + L.z0 - n * 816.1139])).flat()].sort((a, b) => b[2] - a[2]);
  return (z) => {
    for (let i = 1; i < pts.length; i++) if (z >= pts[i][2]) { const [a, b] = [pts[i - 1], pts[i]]; const t = clamp((a[2] - z) / Math.max(1e-6, a[2] - b[2]), 0, 1); return a.map((v, k) => v + (b[k] - v) * t); }
    return pts.at(-1);
  };
}
export function playLevel(level, { kept = {}, most = 90, pace = 17, note } = {}) {
  const sim = createSim(game.program, { models: game.models, kept: { level, ...kept } });
  const line = lineOf(level);
  const steer = (s, want) => {
    const p = s.read('Ball.position'), v = s.read('Ball.velocity');
    const sp = Math.hypot(v[0], v[2]);
    const to = line(p[2] - 4 - sp * 0.42);
    const d = [to[0] - p[0], to[2] - p[2]]; const l = Math.hypot(...d) || 1;
    const ax = (d[0] / l) * want - v[0], az = (d[1] / l) * want - v[2];
    // The stick is measured from the camera.
    const h = s.read('heading'); const right = [Math.cos(h), -Math.sin(h)], ahead = [-Math.sin(h), -Math.cos(h)];
    let x = (ax * right[0] + az * right[1]) * 0.3, y = (ax * ahead[0] + az * ahead[1]) * 0.3; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
    return [x, y];
  };
  // Is there anything to roll on under this place?
  const under = (s, x, y, z) => s.state.$Deck.some((d) => {
    if (!d.$active) return false;
    const [dx, dy, dz] = [x - d.$position[0], y - d.$position[1], z - d.$position[2]];
    if (Math.abs(dz) > 40 || Math.abs(dx) > 40) return false;
    const [qx, qy, qz, qw] = d.$facing; // turn it back by the deck's own facing
    const [tx, ty, tz] = [2 * (-qy * dz + qz * dy), 2 * (-qz * dx + qx * dz), 2 * (-qx * dy + qy * dx)];
    const lx = dx + qw * tx + (-qy * tz + qz * ty), ly = dy + qw * ty + (-qz * tx + qx * tz), lz = dz + qw * tz + (-qx * ty + qy * tx);
    const sh = d.$shape;
    if (sh.kind === 'cylinder') return Math.hypot(lx, lz) < sh.r && ly > -1 && ly < 3.4;
    return Math.abs(lx) < sh.w / 2 && Math.abs(lz) < sh.d / 2 && ly > -1 && ly < 3.4;
  });
  const tape = [];
  const go = (s, i) => s.step(i);
  while (sim.read('phase') !== 2 && tape.length < 200) { go(sim, {}); tape.push({}); }
  const HOLD = 9, AFTER = 57;
  const phaseOf = (s) => s.read('phase');
  while (phaseOf(sim) !== 4 && phaseOf(sim) !== 5 && tape.length < most * 60) {
    if (phaseOf(sim) !== 2) { go(sim, {}); tape.push({}); continue; }
    let best = null;
    const falls = sim.read('falls');
    const at = sim.read('Ball.position');
    const tries = [];
    for (const want of [pace, pace * 0.62, pace * 0.3]) for (const jump of [false, true]) tries.push({ want, jump });
    for (const side of [-1, 1]) for (const jump of [false, true]) tries.push({ want: pace, side, jump }, { want: pace * 0.5, side, jump });
    tries.push({ want: 0, slow: true }, { want: pace, slow: true });
    for (const t of tries) {
      const s = sim.fork();
      let score = 0;
      let first = null;
      for (let k = 0; k < HOLD + AFTER; k++) {
        const m = steer(s, t.want);
        if (k < HOLD * 2 && t.side) m[0] = clamp(m[0] + t.side * 0.8, -1, 1);
        let hop = t.jump && k < HOLD;
        if (k >= HOLD && s.read('ground') && k % 2) { const p = s.read('Ball.position'), v = s.read('Ball.velocity'); hop = !under(s, p[0] + v[0] * 0.07, p[1] + v[1] * 0.07, p[2] + v[2] * 0.07); }
        const i = { move: m, jump: hop, slow: Boolean(t.slow) && k < HOLD };
        first ??= [];
        if (k < HOLD) first.push(i);
        go(s, i);
        if (phaseOf(s) === 4) { score += 500 - k; break; }
        if (s.read('falls') > falls) { score -= 400 - k; break; }
      }
      const p = s.read('Ball.position'); const l = line(p[2]);
      const v = s.read('Ball.velocity');
      score += at[2] - p[2] - Math.max(0, Math.abs(p[0] - l[0]) - 0.8) * 2.5 - Math.max(0, l[1] - 1 - p[1]) * 14 + Math.min(0, v[1] + 8) * 1.5 + (s.read('taken') - sim.read('taken')) * 1.2 - (s.read('bongs') + s.read('knocks') - sim.read('bongs') - sim.read('knocks')) * 6;
      if (!s.read('ground') && p[1] < l[1] + 0.5) score -= 25;
      if (!best || score > best.score) best = { score, first, t };
    }
    for (const i of best.first) { go(sim, i); tape.push(i); if (phaseOf(sim) !== 2) break; }
    if (note && tape.length % 60 < HOLD) note(`${(tape.length / 60).toFixed(0)}s z ${(sim.read('Ball.position')[2] - rows[level].z0).toFixed(0)} y ${(sim.read('Ball.position')[1] - rows[level].y0).toFixed(1)} x ${sim.read('Ball.position')[0].toFixed(1)} v ${Math.hypot(...sim.read('Ball.velocity')).toFixed(0)} falls ${sim.read('falls')} ${JSON.stringify(best.t)} ${best.score.toFixed(0)}`);
  }
  return { level, home: phaseOf(sim) === 4, spent: sim.read('spent'), left: sim.read('left'), limit: rows[level].limit, par: rows[level].par, falls: sim.read('falls'), taken: sim.read('taken'), of: rows[level].leafs, knocks: sim.read('knocks'), bongs: sim.read('bongs'), smashed: sim.read('smashed'), tape, sim };
}
if (process.argv[1]?.endsWith('bot.mjs')) {
  const loud = process.argv.includes('-v');
  const most = Number(process.argv.find((a) => a.startsWith('--most='))?.slice(7) ?? 90);
  for (const l of process.argv.slice(2).filter((a) => !a.startsWith('-')).map(Number)) {
    const t0 = Date.now();
    const r = playLevel(l, { note: loud ? console.log : null, most });
    console.log(`level ${l + 1}: ${r.home ? 'HOME' : 'not home'} in ${r.spent.toFixed(1)} s (par ${r.par}, limit ${r.limit}), falls ${r.falls}, leaves ${r.taken}/${r.of}, knocks ${r.knocks}, bells ${r.bongs}, panes ${r.smashed}, far ${r.sim.read('far').toFixed(0)} m  [${((Date.now() - t0) / 1000).toFixed(0)} s]`);
  }
}

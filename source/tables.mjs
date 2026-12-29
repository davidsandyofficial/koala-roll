// Turns the levels into the tables that the game reads. The whole game is one long valley: every level is a stretch of it.
import { writeFileSync } from 'node:fs';
import stages from './levels.mjs';
const f = (v) => Number(v.toFixed(4));
const pieces = [], things = [], levels = [], path = [];
const PIECE = { box: 0, moving: 1, seesaw: 2, turntable: 3 };
const THING = { leaf: 0, bumper: 1, bell: 2, boost: 3, updraft: 4, lotus: 5, gate: 6, check: 7, lantern: 8, pane: 9, orb: 10 };
//             rain snow cloud sun  bearing wind haze
const SKY = [
  [0, 0, 0.35, 42, 115, 3, 1.2], [0, 0, 0.5, 28, 100, 4, 1.4], [0, 0.42, 0.6, 32, 130, 5, 1.6], [0, 0, 0.55, 45, 250, 11, 1.2], [0, 0, 0.3, 17, 80, 3, 2],
  [0, 0, 0.15, 52, 140, 3, 1], [0, 0.35, 0.5, 14, 90, 4, 1.8], [0, 0.85, 0.9, 34, 120, 9, 1.6], [0.45, 0, 0.85, 36, 110, 8, 1.6], [0, 0, 0.4, 8, 48, 3, 1.6],
  [0, 0, 0.3, 50, 245, 6, 1], [0, 0, 0.45, 36, 255, 4, 1.4], [0, 0, 0.6, 28, 100, 8, 1.6], [0, 0, 0.25, 60, 160, 4, 0.9], [0.6, 0, 0.9, 38, 120, 10, 1.6],
  [0, 0, 0.5, 20, 85, 5, 2.2], [0, 0, 0.4, 42, 230, 5, 1.2], [0.25, 0, 0.7, 26, 250, 7, 1.8], [0, 0, 0.35, 13, 280, 4, 2.2], [0, 0, 0.5, 6, 40, 4, 1.7],
  [0, 0, 0.35, 15, 62, 3, 1.7], [0, 0, 0.3, 30, 240, 3, 1.8], [0.4, 0, 0.8, 30, 110, 5, 2], [0, 0, 0.25, 10, 45, 2, 1.8], [0, 0, 0.5, 20, 270, 3, 2.2],
  [0.2, 0, 0.7, 12, 70, 4, 3], [0, 0, 0.35, 36, 130, 3, 1.5], [1, 0, 1, 30, 110, 14, 1.6], [0, 0, 0.3, 3, 42, 3, 1.6], [0, 0.25, 0.45, 8, 40, 4, 1.2],
];
let z0 = 0;
const add = (kind, [x, y, z], more = []) => things.push([THING[kind], f(x), f(y), f(z), ...[0, 1, 2, 3, 4].map((i) => f(more[i] ?? 0))]);
const put = (p) => pieces.push([PIECE[p.type], ...p.pos.map(f), ...(p.type === 'turntable' ? [p.radius * 2, p.height, p.radius * 2] : p.size).map(f), f(p.yaw ?? 0), f(p.pitch ?? 0), f(p.roll ?? 0), f(p.ampX ?? 0), f(p.ampZ ?? 0), f(p.speed ?? p.spinSpeed ?? 0), f(p.maxTilt ?? 0)]);
/** Things that burst when you roll through them stand across the fast stretches. */
const panesOf = (s) => s.pieces.filter((p) => p.type === 'box' && p.pitch < -0.13 && p.size[2] > 17 && !p.yaw).slice(0, 3).map((p) => {
  const along = -p.size[2] * 0.33; // near the bottom of the ramp
  return [[p.pos[0], p.pos[1] + p.size[1] / 2 + along * Math.sin(-p.pitch) * -1 * -1, p.pos[2] + along * Math.cos(p.pitch)], [p.size[0], p.pitch]];
});
export const starts = [];
for (const s of stages) {
  const first = { piece: pieces.length, thing: things.length };
  const y0 = 16 - Math.min(...s.pieces.map((p) => p.pos[1]));
  s.pieces.forEach(put);
  s.leaves.forEach((p) => add('leaf', p));
  s.bumpers.forEach((b) => add('bumper', b.pos, [b.radius]));
  s.pendulums.forEach((b) => add('bell', b.pivot, [b.length, b.radius, b.amp, b.speed, b.phase]));
  s.boosts.forEach((b) => add('boost', b.pos, [b.power, b.pitch ?? 0]));
  s.updrafts.forEach((u) => add('updraft', u.pos, [u.radius, u.lift]));
  s.pads.forEach((p) => add('lotus', p.pos, [p.radius, p.vy, p.vz]));
  s.checkpoints.forEach((c) => add('check', c.pos));
  s.lanterns.forEach((l) => add('lantern', l));
  panesOf(s).forEach(([p, m]) => add('pane', p, m));
  const count = (k) => things.slice(first.thing).filter((t) => t[0] === THING[k]).length;
  const at = (k) => { const i = things.slice(first.thing).findIndex((t) => t[0] === THING[k]); return i < 0 ? 0 : first.thing + i; };
  const kinds = ['leaf', 'bumper', 'bell', 'boost', 'updraft', 'lotus', 'gate', 'check', 'lantern', 'pane', 'orb'];
  const fall = Math.min(...s.pieces.map((p) => p.pos[1])) - 15.2; // just above the water
  levels.push([s.biome, first.piece, s.pieces.length, 0, f(z0), f(y0), ...s.goal.map(f), s.par, s.timeLimit, f(fall), ...kinds.flatMap((k) => [at(k), count(k)]), ...SKY[s.id]]);
  starts.push({ name: s.name, z0, y0 });
  const main = s.pieces.filter((p) => !(p.type === 'box' && Math.abs(Math.abs(p.yaw) - 0.36) < 1e-9)); // not the side roads of a fork
  for (const p of [...main.map((p) => p.pos), s.goal]) path.push([s.id, ...p.map(f)]);
  z0 -= Math.abs(s.goal[2]) + 90;
}
// --- the endless voyage: 27 stretches that repeat, as high at the end as at the start
{
  const first = { piece: pieces.length, thing: things.length };
  let [cx, cy, cz] = [0, 0, -20];
  const groups = [];
  const box = (x, y, z, w, h, d, yaw = 0, pitch = 0, roll = 0, more = {}) => put({ type: 'box', pos: [x, y, z], size: [w, h, d], yaw, pitch, roll, ...more });
  const list = [];
  const thing = (...a) => { list.push([a[0], a[1], a[2] ?? [], groups.length]); };
  const line = (x0, y0, zz0, x1, y1, zz1, n) => { for (let i = 0; i < n; i++) { const t = i / (n - 1); thing('leaf', [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, zz0 + (zz1 - zz0) * t]); } };
  const chunkOf = [];
  box(0, 0, -8, 9.6, 1.2, 24, 0, 0, 0, { speed: -1 }); chunkOf.push(0); // only there at the start, so it never comes round
  for (let n = 0; n < 27; n++) {
    const w = [5.4, 4.4, 3.8][Math.floor(n / 9)];
    const kind = ['chime', 'plunge', 'bankL', 'pad', 'bankR', 'updraft', 'turntable', 'seesaw', 'climb'][n % 9];
    const before = pieces.length;
    if (kind === 'plunge') {
      const len = 28, a = 0.2, drop = len * Math.sin(a), run = len * Math.cos(a);
      box(cx, cy - drop / 2 - 0.08, cz - run / 2, Math.max(4, w), 1.2, len, 0, -a);
      thing('boost', [cx, cy - 5 * Math.sin(a) + 0.52, cz - 5], [14.5, -a]);
      line(cx, cy - 0.4, cz - 7, cx, cy - drop + 1.2, cz - run + 3, 5);
      cy -= drop + 0.08; cz -= run - 0.5;
    } else if (kind === 'chime') {
      box(cx, cy + 0.55, cz - 12, w, 1.2, 24, 0, 0.05); // it climbs a little, to win back height
      line(cx, cy + 1.3, cz - 5, cx, cy + 2, cz - 19, 4);
      thing('gate', [cx, cy + 1.1, cz - 12], [Math.floor(n / 9)]);
      thing('lantern', [cx - w * 0.45, cy + 1.1, cz - 12]); thing('lantern', [cx + w * 0.45, cy + 1.1, cz - 12]);
      cy += 1.15; cz -= 23.5;
    } else if (kind === 'bankL' || kind === 'bankR') {
      const dir = kind === 'bankL' ? -1 : 1, shift = dir * 4.8, drop = Math.sin(0.04) * w * 0.5 + 0.05;
      box(cx + shift / 2, cy - drop, cz - 14, w, 1.2, 28, -dir * 0.17, 0, -dir * 0.04);
      if (n > 8) thing('bumper', [cx + shift * 0.55 + dir * w * 0.22, cy + 0.9, cz - 15], [0.92]);
      line(cx + shift * 0.2, cy + 1, cz - 6, cx + shift * 0.8, cy + 0.9, cz - 22, 3);
      thing('lantern', [cx + shift / 2 - w * 0.44, cy + 0.5, cz - 14]);
      cx += shift; cy -= drop + 0.04; cz -= 27.2;
    } else if (kind === 'pad') {
      box(cx, cy, cz - 6, w, 1.2, 12); thing('lotus', [cx, cy + 0.62, cz - 9.2], [2.35, 13.4, -12.8]); thing('leaf', [cx, cy + 3.4, cz - 15]); thing('leaf', [cx, cy + 3.1, cz - 18]);
      box(cx, cy - 0.15, cz - 27, 8.8, 1.2, 18); cy -= 0.15; cz -= 35.5;
    } else if (kind === 'updraft') {
      box(cx, cy, cz - 5, w, 1.2, 10); thing('updraft', [cx, cy - 1.2, cz - 12.8], [3.9, 19.5]); thing('leaf', [cx, cy + 2.8, cz - 12.8]); thing('leaf', [cx, cy + 4.4, cz - 15]);
      box(cx, cy + 0.15, cz - 26, 8.8, 1.2, 18); cy += 0.15; cz -= 34.5;
    } else if (kind === 'turntable') {
      const r = 8.4;
      put({ type: 'turntable', pos: [cx, cy - 0.15, cz - r - 0.2], radius: r, height: 1.2, spinSpeed: n % 2 ? 1.3 : -1.3 });
      thing('leaf', [cx - 4, cy + 1, cz - r]); thing('leaf', [cx + 4, cy + 1, cz - r]);
      if (n > 8) thing('bumper', [cx, cy + 0.9, cz - r], [1.1]);
      cy -= 0.15; cz -= r * 2 + 0.2; box(cx, cy - 0.05, cz - 7, w, 1.2, 14); cz -= 13.5;
    } else if (kind === 'seesaw') {
      box(cx, cy - 0.1, cz - 13.3, Math.max(4.4, w * 0.9), 0.9, 26, 0, 0, 0, { type: 'seesaw', maxTilt: 0.3 });
      line(cx, cy + 1.1, cz - 6, cx, cy + 1.1, cz - 20, 3);
      cz -= 26.2; box(cx, cy - 0.25, cz - 7, w, 1.2, 14); cy -= 0.25; cz -= 13.5;
    } else {
      const len = 28, a = 0.19, rise = len * Math.sin(a), run = len * Math.cos(a);
      box(cx, cy + rise / 2 - 0.05, cz - run / 2, Math.max(4, w), 1.2, len, 0, a);
      thing('boost', [cx, cy + 4 * Math.sin(a) + 0.5, cz - 4], [17, a]);
      line(cx, cy + 2.2, cz - 8, cx, cy + rise + 0.9, cz - run + 3, 4);
      cy += rise - 0.05; cz -= run - 0.5;
    }
    if (n % 3 === 2) thing('orb', [cx, cy + 1.9, cz + 9], [Math.floor(n / 3) % 4]);
    if (n > 8 && (kind === 'pad' || kind === 'updraft')) thing('bell', [cx, cy + 10.75, cz + 9], [8.6, 1.42, 0.74, 2 + n * 0.02, n]);
    for (let i = before; i < pieces.length; i++) { chunkOf.push(n); path.push([30, ...pieces[i].slice(1, 4)]); }
    groups.push(n);
  }
  const kinds = ['leaf', 'bumper', 'bell', 'boost', 'updraft', 'lotus', 'gate', 'check', 'lantern', 'pane', 'orb'];
  for (const k of kinds) for (const [kind, at, more] of list) if (kind === k) add(k, at, more);
  const at = (k) => { const i = things.slice(first.thing).findIndex((t) => t[0] === THING[k]); return i < 0 ? 0 : first.thing + i; };
  const count = (k) => list.filter((l) => l[0] === k).length;
  levels.push([0, first.piece, pieces.length - first.piece, 9000, -40, 46, f(cx), f(cy), f(cz + 20), 999, 9999, -44, ...kinds.flatMap((k) => [at(k), count(k)]), 0, 0, 0.4, 30, 60, 4, 1.4]);
  console.log('endless: one lap goes', f(cx), f(cy), f(cz + 20), 'pieces', pieces.length - first.piece, Object.fromEntries(kinds.map((k) => [k, count(k)])));
}
const csv = (head, rows) => `${head}\n${rows.map((r) => r.join(',')).join('\n')}\n`;
const kinds = ['leaf', 'bumper', 'bell', 'boost', 'updraft', 'lotus', 'gate', 'check', 'lantern', 'pane', 'orb'];
writeFileSync('game/pieces.csv', csv('kind,x,y,z,w,h,d,yaw,pitch,roll,across,along,pace,tip', pieces));
writeFileSync('game/things.csv', csv('kind,x,y,z,a,b,c,d,e', things));
writeFileSync('game/levels.csv', csv(`chapter,piece,pieces,x0,z0,y0,gx,gy,gz,par,limit,fall,${kinds.flatMap((k) => [`${k}_at`, `${k}s`]).join(',')},rain,snow,cloud,sun_high,sun_way,wind,haze`, levels));
writeFileSync('path.json', JSON.stringify(path));
const most = (i) => Math.max(...levels.map((l) => l[i]));
console.log('pieces', pieces.length, 'things', things.length, 'whole valley', z0.toFixed(0), 'most pieces', most(2), kinds.map((k, i) => `${k} ${most(13 + i * 2)}`).join(', '));
writeFileSync('game/ghost.csv', 't,x,y,z\n-1,0,0,0\n');
writeFileSync('names.json', JSON.stringify(stages.map((s) => ({ name: s.name, par: s.par, timeLimit: s.timeLimit, biome: s.biome, leaves: s.leaves.length, start: [0, f(starts[s.id].y0), f(starts[s.id].z0)] }))));

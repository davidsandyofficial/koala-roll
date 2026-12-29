// Reads the 30 levels out of the first version, exactly as it builds them, and writes them as tables.
import { readFileSync } from 'node:fs';
const js = readFileSync(new URL('first-version.html', import.meta.url), 'utf8').split('\n');
const from = js.findIndex((l) => l.includes('const BIOME_PRESETS = ['));
const to = js.findIndex((l) => l.includes('const STAGES = buildAll30Stages();'));
const THREE = { Vector3: class { constructor(x, y, z) { Object.assign(this, { x, y, z }); } normalize() { return this; } } };
const stages = new Function('THREE', `${js.slice(from, to).join('\n')}\nreturn buildAll30Stages();`)(THREE);
export default stages;
if (process.argv[1]?.endsWith('levels.mjs')) {
  for (const s of stages) {
    const lows = s.pieces.map((p) => p.pos[1]);
    console.log(String(s.levelNum).padStart(2), s.name.padEnd(20), 'pieces', s.pieces.length, 'leaves', s.leaves.length, 'bump', s.bumpers.length, 'pend', s.pendulums.length, 'boost', s.boosts.length, 'up', s.updrafts.length, 'pad', s.pads.length, 'chk', s.checkpoints.length, 'lant', s.lanterns.length, 'low', Math.min(...lows).toFixed(1), 'end z', s.goal[2].toFixed(0), 'x', Math.min(...s.pieces.map((p) => p.pos[0])).toFixed(0), Math.max(...s.pieces.map((p) => p.pos[0])).toFixed(0), 'par', s.par, 'limit', s.timeLimit);
  }
}

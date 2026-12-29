// Makes the page: the first version's own menus, saves and shop, with the new game under them.
// `node build.mjs` writes ../index.html.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
// Koalistic is expected next to this repository; KOALISTIC=/some/where says otherwise.
const KOALISTIC = new URL(`${process.env.KOALISTIC ?? '../../koalistic'}/src/`, import.meta.url);
const [{ pack }, { compile }, { PARTS }] = await Promise.all(['build.js', 'index.js', 'link.js'].map((f) => import(new URL(f, KOALISTIC))));
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const page = readFileSync('first-version.html', 'utf8');
const js = page.slice(page.lastIndexOf('<script>') + 8, page.lastIndexOf('</script>'));
const names = JSON.parse(readFileSync('names.json', 'utf8'));
/** A stretch of the original's script, from one text up to another. */
const cut = (from, to) => {
  const a = js.indexOf(from), b = js.indexOf(to, a + from.length);
  if (a < 0 || b < 0) throw new Error(`not in the original: ${a < 0 ? from : to}`);
  return js.slice(a, b);
};
const { program, diagnostics, ok } = compile(readFileSync('game/koala-roll.koala', 'utf8'));
if (!ok) throw new Error(JSON.stringify(diagnostics[0]));
const files = Object.fromEntries(program.files.map((f) => [f, readFileSync(join('game', f)).toString('base64')]));
const kept = {
  SAVES: cut('let lastHapticTs = 0;', '// ====='),
  SHOP: cut('const taste = {', 'function applyCustomization() {'),
  VOYAGE: cut('const ENDLESS_MILESTONES = [', 'function applyLightingMood() {').replace('let maxCleared = -1;', 'let maxCleared = PREVIEW ? STAGES.length - 1 : -1;'),
  BEST: cut('function loadEndlessBest() {', 'function initEndlessWorld() {'),
  PLACES: cut("const hudEl = document.getElementById('hud');", "let phase = 'TITLE';"),
  HANDS: cut('const input = {', 'function resetBallToStart(').replace(/^.*if \(phase === 'FALLOUT'\).*\n/m, ''), // a fall is over so soon that nothing needs to skip it
  MENUS: cut('function syncPlayLabel() {', '// =====').replace("taste.cinemaLight ? 'Painted Sunset' : 'Crisp Morning'", "taste.cinemaLight ? 'Every Kind' : 'Always Clear'"),
};
const shell = readFileSync('shell.js', 'utf8').replace(/^\/\/ @(\w+)$/gm, (_, name) => {
  if (!kept[name]) throw new Error(`no part called ${name}`);
  return kept[name];
});
const safe = (t) => t.replaceAll('</script', '<\\/script').replaceAll('<!--', '<\\!--');
const about = { name: program.name, mode: program.mode, inputs: program.inputs, fingerprint: program.fingerprint, files: program.files };
let out = page.slice(0, page.lastIndexOf('<script>'));
const tail = page.slice(page.lastIndexOf('</script>') + 9);
const swap = (a, b) => { if (!out.includes(a)) throw new Error(`not in the page: ${a}`); out = out.replace(a, b); };
swap(/ *<script src="https:\/\/cdnjs[^>]*three\.min\.js"><\/script>\n/.exec(out)[0], '');
swap('</style>', `${readFileSync('shell.css', 'utf8')}</style>`);
swap('<button class="btn-secondary" id="btn-share-score">📤 SHARE</button>', '<button class="btn-secondary" id="btn-film">🎬 FILM</button>\n        <button class="btn-secondary" id="btn-share-score">📤 SHARE</button>');
swap('<div id="game-container"></div>', '<div id="game-container"></div>\n  <div id="kr-loading" role="status"><p>Koda is getting into his ball</p><i></i></div>');
swap('🐨 KOALA ROLL // HAND-PAINTED ZEN SANCTUARY', '🐨 KOALA ROLL');
swap('Unwind in a hand-painted 3D storybook world. Roll Koda through thermal updrafts, bouncy lotus pads, and musical Torii gates across 30 Campaign levels or an infinite low-cortisol Endless Journey.', 'Roll Koda down a real valley: snowy mountains, sea cliffs and red autumn hills. 30 Campaign levels, or an Endless Journey.');
swap('<span class="kr-setting-name">🌅 Style</span><span id="lbl-light-mode">Painted Sunset</span>', '<span class="kr-setting-name">🌦️ Weather</span><span id="lbl-light-mode">Every Kind</span>');
swap('<!-- Stage Clear Modal -->', '<!-- Film -->\n  <div id="film-overlay" class="hidden" role="dialog" aria-label="Your film"><div class="finish-card" id="film-card"></div></div>\n\n  <!-- Stage Clear Modal -->');
swap('Desktop: WASD/Arrows + Space + Shift + R', 'Desktop: WASD/Arrows + Space + Shift + R<br />Made with <a href="https://davidsandyofficial.github.io/koalistic/" target="_blank" rel="noopener">Koalistic</a>');
swap('across 30 hand-painted 3D sky-courses and an Endless Voyage mode with', 'down 30 runs through snowy mountains, sea cliffs and red autumn hills, or an Endless Voyage with');
swap('across 30 hand-painted 3D sky-courses and an Endless Voyage mode right', 'down 30 runs through snowy mountains, sea cliffs and red autumn hills, right');
swap('A hand-painted, mobile-first 3D balance physics browser game', 'A mobile-first 3D balance physics browser game with real light, weather and sea,');
out += `<script type="module">
${safe(pack('player.js', 'link.js'))}
const code = (${PARTS.join(', ')}) => {${safe(program.js)}
};
const program = $link_js.link(code, ${safe(JSON.stringify(about))});
const files = ${safe(JSON.stringify(files))};
const STAGES = ${JSON.stringify(names)};
${safe(shell)}
</script>${tail}`;
// The copy on GitHub says where the original is.
swap(/(<meta name="viewport"[^>]*>)/.exec(out)[1], `${/(<meta name="viewport"[^>]*>)/.exec(out)[1]}\n  <meta name="author" content="David Sandy">`);
swap('<html', '<!-- Original live version by David Sandy: https://davidsandyofficial.com/koala-roll/ -->\n<html');
swap('</head>', '<style>#title-overlay.hidden #ds-attribution { visibility:hidden!important; pointer-events:none!important; }</style>\n</head>');
swap('<div class="hero-block kr-dock">', `<div class="hero-block kr-dock">\n${readFileSync('credit.html', 'utf8').trim()}`);
writeFileSync('../index.html', out);
console.log('index.html', (out.length / 1024).toFixed(0), 'KB');

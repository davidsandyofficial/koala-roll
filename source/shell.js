// What joins the menus to the game. The parts marked with an at sign are the original page's own code, unchanged.
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const put = (id, text) => { document.getElementById(id).textContent = text; };
const ENDLESS = 30;
const PREVIEW = false;             // true in the private try-out page, where every level is open
const START = STAGES.map((s) => s.start); // where each level begins in the valley
const POWERS = { magnet: 'magnet', doubleJump: 'cloud_hop', dash: 'dasher', glide: 'glider', shield: 'halo', flowAura: 'flow' };
const ORBS = [null, 'magnet', 'doubleJump', 'glide', 'shield'];
const ORB_NAMES = ['', '🧲 LEAF MAGNET', '☁️ CLOUD HOP', '☂️ FEATHER GLIDE', '✨ GUARDIAN HALO'];
const LANDS = ['Alpine Sky-Ridge', 'Emerald Sea-Stacks', 'Kyoto Sky-Shrine'];
let api = null;                     // the game, once it is here
let phase = 'TITLE';                // 'TITLE' | 'CUSTOMIZE' | 'READY' | 'PLAYING' | 'FALLOUT' | 'GOAL'
let activeStageIdx = 0;
let activeStage = STAGES[0];
let endlessState = { active: false, dist: 0, bestDist: 0, paidMilestones: new Set() };
let activeCheckpoint = null;
let tempPower = { id: null, timer: 0 };
let workshopReturnPhase = 'TITLE';
let activeWsTab = 'powers';
let endlessLives = 3;
let endlessRunLeaves = 0;
let shieldCharges = 0;
let fallCount = 0;
let elapsedTime = 0;
let timeLeft = 0;
let collectedLeaves = 0;
let toastTimer = 0;
let goBannerTimer = null;
let ghostRecord = [];
const hero = { root: { position: { x: 0, y: 0, z: 0 } } };
const spawnBurst = () => {};
const audio = {
  muted: false,
  unlock() { if (api && !this.muted) api.sound = true; },
  setMuted(m) { this.muted = m; if (api) api.sound = !m; },
  playTick() { api?.play('Tock', 0.5); },
  playLeaf(n) { api?.play('Ting', 0.7, 1 + 0.06 * n); },
  playCheckpoint() { api?.play('Chimes', 0.8); },
  playUnlockFanfare() { api?.play('Fanfare', 0.8); },
  updateRoll() {}, clearTimers() {},
};

// @SAVES
// @SHOP
// @VOYAGE
// @BEST
// @PLACES
// @HANDS

// --- starting levels ---------------------------------------------------------------------------------
const place = (list, id) => Math.max(0, list.findIndex((x) => x.id === id));
/** What the game needs to know before a run. */
function setup(waits) {
  const { fur, hat, scarf, ball, trail } = profile.equipped;
  return {
    level: endlessState.active ? ENDLESS : activeStageIdx,
    fur: place(FUR_CATALOG, fur), hat: place(HAT_CATALOG, hat), scarf: place(SCARF_CATALOG, scarf), ball_: place(BALL_CATALOG, ball), trail: place(TRAIL_CATALOG, trail),
    ...Object.fromEntries(Object.entries(POWERS).map(([id, name]) => [name, profile.equippedPowers.includes(id)])),
    zen: taste.zenMode, leaning: taste.camBank, crisp: !taste.cinemaLight, waits,
  };
}
let loaded = '';
let pulse = false;                  // presses the game's own start button for one tick
let fallBase = 0;
let seen = null;                    // the counters at the last tick
function load(waits) {
  if (!api) return;
  const ghost = endlessState.active ? null : loadGhost(activeStageIdx);
  $tables_js.addTable('ghost.csv', ghost?.length > 2 ? `t,x,y,z\n${ghost.map((r) => r.join()).join('\n')}\n` : 't,x,y,z\n-1,0,0,0\n');
  api.restart(setup(waits));
  loaded = JSON.stringify(setup(false));
  fallBase = 0;
  seen = null;
}
function buildStage(i) {
  activeStageIdx = clamp(i, 0, STAGES.length - 1);
  activeStage = STAGES[activeStageIdx];
  put('hud-level', `Lv ${activeStageIdx + 1}/30`);
}
function initEndlessWorld() {
  endlessState = { active: true, dist: 0, bestDist: loadEndlessBest(), paidMilestones: new Set() };
  endlessRunLeaves = 0;
  put('hud-level', '0m');
}
const resetBallToStart = () => load(true);
const applyLightingMood = () => load(true);
function applyCustomization() {
  if (api) for (const [name, v] of Object.entries(setup(true))) if (['fur', 'hat', 'scarf', 'ball_', 'trail'].includes(name)) api.sim.state[`$${name}`] = v;
  refreshProfileUI();
}
function startRun(resetFalls, quickRestart) {
  if (!api) return;
  audio.unlock();
  clearTimeout(goBannerTimer);
  if (taste.gameMode === 'endless') initEndlessWorld();
  if (loaded !== JSON.stringify(setup(false))) load(true);
  pulse = true;
  if (resetFalls) fallBase = api.sim.state.$falls;
  fallCount = api.sim.state.$falls - fallBase;
  ghostRecord = [];
  closeTitleSheets();
  titleEl.classList.add('hidden');
  finishEl.classList.add('hidden');
  for (const e of [hudEl, timerDialEl, touchEl]) e.classList.remove('hidden');
  timerDialEl.classList.toggle('zen', taste.zenMode || endlessState.active);
  timerDialEl.classList.remove('urgent');
  hudStreakPill.classList.add('hidden');
  refreshProfileUI();
  phase = 'READY';
  if (quickRestart) hideBanner(); else showBanner('READY...', '');
}
function showMenu() {
  phase = 'TITLE';
  clearTimeout(goBannerTimer);
  document.getElementById('speed-lines').style.opacity = '0';
  document.getElementById('power-tray').classList.add('hidden');
  activeStageIdx = Math.min(activeStageIdx, getMaxUnlockedStage());
  activeChapterTab = Math.floor(activeStageIdx / 10);
  clearInputs();
  hideBanner();
  closeTitleSheets();
  titleEl.classList.remove('hidden');
  for (const e of [finishEl, hudEl, timerDialEl, touchEl]) e.classList.add('hidden');
  if (taste.gameMode === 'endless') initEndlessWorld(); else { endlessState.active = false; buildStage(activeStageIdx); }
  renderLevelGrid(activeChapterTab);
  load(true);
}

// @MENUS

// --- what the game tells the page ------------------------------------------------------------------------
const COUNTS = ['taken', 'paid', 'hops', 'clouds_', 'knocks', 'bongs', 'rides', 'rings', 'slams', 'saves_', 'blocks', 'dashes', 'orbs_', 'smashed', 'checked', 'falls'];
let ghostWait = 0;
let lastLand = 0;
function ticked(sim) {
  pulse = false;
  tapped.jump = tapped.dash = tapped.brake = false;
  const S = sim.state;
  const now = Object.fromEntries(COUNTS.map((n) => [n, S[`$${n}`]]));
  const was = seen ?? now;
  const up = (n) => Math.max(0, now[n] - was[n]);
  seen = now;
  collectedLeaves = now.taken;
  elapsedTime = S.$spent;
  timeLeft = S.$left;
  tempPower = { id: ORBS[S.$orb], timer: S.$orb_time };
  shieldCharges = S.$halos;
  if (!['READY', 'PLAYING', 'FALLOUT'].includes(phase)) return;

  if (up('taken')) {
    const paid = up('paid');
    profile.leavesBank += paid;
    if (endlessState.active) endlessRunLeaves += paid;
    profile.xp += 2 * up('taken');
    saveProfile();
    refreshProfileUI();
    const flow = S.$streak;
    const mult = Math.min(5, 1 + Math.floor(flow / 3));
    if (paid >= 2) spawnFloatPop(flow % 3 === 0 ? `STREAK ×${mult}!` : `+${paid} 🍃`, flow % 3 === 0 ? '#fde047' : '#fef08a');
    if (flow >= 3 && flow % 3 === 0) showToast(`FLOW STREAK x${mult} (+${paid} 🍃)`);
    advanceChallenge('leaves', up('taken'), false);
    advanceChallenge('streak', flow, true);
    haptic(8);
  }
  if (up('rides')) { showToast('WHEEE!'); haptic(14); advanceChallenge('pads', up('rides'), false); }
  if (up('rings')) { showToast('Wind Chime Breeze ✨'); haptic(12); advanceChallenge('chimes', up('rings'), false); }
  if (up('hops')) haptic(10);
  if (up('clouds_')) { showToast('CLOUD HOP ☁️'); haptic(12); }
  if (up('dashes')) { showToast('LOTUS DASH 🍃'); haptic(15); }
  if (up('blocks')) { showToast('GUARDIAN HALO ✨'); haptic([10, 20, 12]); }
  if (up('saves_')) { showToast('CLUTCH SAVE!'); haptic(16); }
  if (up('checked')) { showToast('Sanctuary Checkpoint Saved ✨'); haptic(18); }
  if (up('orbs_')) { showToast(`${ORB_NAMES[S.$orb]} (9s) ✨`); haptic(16); refreshProfileUI(); }
  if (up('smashed')) { showToast('SMASH!'); haptic([18, 14, 10]); }
  if (up('knocks') || up('slams')) haptic(14);
  if (up('bongs')) haptic([14, 20, 14]);

  if (S.$phase === 2 && phase !== 'PLAYING') {
    if (phase === 'READY') {
      showBanner('GO!', 'goal');
      clearTimeout(goBannerTimer);
      goBannerTimer = setTimeout(() => phase === 'PLAYING' && hideBanner(), 480);
    } else hideBanner();
    phase = 'PLAYING';
  }
  if (up('falls')) {
    fallCount += up('falls');
    haptic(25);
    endlessLives = S.$lives;
    phase = 'FALLOUT';
    showBanner(endlessState.active && !taste.zenMode ? `${endlessLives} BREEZE ${endlessLives === 1 ? 'LIFE' : 'LIVES'} LEFT` : S.$why === 1 ? 'TIME OVER!' : S.$check_at > 0 ? 'BACK TO CHECKPOINT' : 'TRY AGAIN', 'fallout');
  }
  if (S.$phase === 2 && !endlessState.active) {
    // The best run is remembered ten times a second, as the original game did.
    const [x, y, z] = S.$Ball[0].$position;
    while (S.$spent >= ghostRecord.length * 0.1) ghostRecord.push([ghostRecord.length / 10, ...[x - START[activeStageIdx][0], y - START[activeStageIdx][1], z - START[activeStageIdx][2]].map((v) => Number(v.toFixed(2)))]);
    if (ghostRecord.length > 10 && S.$spent < (ghostRecord.length - 12) * 0.1) ghostRecord = [];
  }
  if (endlessState.active) voyage(Math.floor(S.$far), S);
  if (S.$phase === 4 && phase !== 'GOAL') home();
  if (S.$phase === 5 && phase !== 'GOAL') { showBanner('VOYAGE COMPLETE!', 'goal'); triggerEndlessGameOver(); }
}
/** Rewards along the endless run. */
function voyage(dist) {
  const es = endlessState;
  if (dist <= es.dist) return;
  const hundredths = Math.floor(es.dist / 50);
  es.dist = dist;
  saveEndlessBest(dist);
  advanceChallenge('endlessDist', dist, true);
  put('hud-level', `${dist}m`);
  if (Math.floor(dist / 50) > hundredths) {
    const tier = Math.min(4, 1 + Math.floor(dist / 150));
    const bonus = Math.round((15 + (tier - 1) * 12) * (hasPower('flowAura') ? 1.5 : 1));
    profile.leavesBank += bonus;
    endlessRunLeaves += bonus;
    profile.xp += 18;
    saveProfile();
    refreshProfileUI();
    showToast(`${dist}m (x${tier} FARM) +${bonus} 🍃`);
  }
  for (const m of ENDLESS_MILESTONES) {
    if (dist < m.dist || es.paidMilestones.has(m.dist)) continue;
    es.paidMilestones.add(m.dist);
    const list = profile.unlocked[m.cat];
    if (list && !list.includes(m.itemId)) {
      list.push(m.itemId);
      profile.equipped[m.cat] = m.itemId;
      showToast(`🎉 ENDLESS UNLOCK: ${m.title}!`);
      spawnFloatPop(`UNLOCKED ${m.title}!`, '#fde047');
    } else {
      profile.leavesBank += m.fallback;
      endlessRunLeaves += m.fallback;
      showToast(`🏅 ${m.dist}m MILESTONE BONUS +${m.fallback} 🍃`);
      spawnFloatPop(`+${m.fallback} 🍃`, '#86efac');
    }
    saveProfile();
    applyCustomization();
    audio.playUnlockFanfare();
  }
  const land = Math.floor(((dist + 40) % 1800) / 600);
  if (land !== lastLand) { lastLand = land; showToast(`Entering ${LANDS[land]} ✨`); }
}
/** Through the gate: the score, the leaves and what they unlock. */
function home() {
  phase = 'GOAL';
  haptic(30);
  showBanner('GOAL!', 'goal');
  const share = collectedLeaves / Math.max(1, activeStage.leaves);
  const score = Math.round(timeLeft * 150) + collectedLeaves * 250 + (fallCount === 0 ? 2000 : 0);
  const rank = elapsedTime <= activeStage.par && fallCount === 0 && share >= 0.5 ? 'S' : elapsedTime <= activeStage.par + 8 && fallCount <= 1 ? 'A' : 'B';
  const before = loadBest(activeStageIdx);
  saveBest(activeStageIdx, elapsedTime, rank, ghostRecord);
  if (!before || elapsedTime < before.time) loaded = ''; // the ghost has changed
  const cleared = activeStageIdx + 1;
  const bonus = Math.round((15 + cleared * 2 + (rank === 'S' ? 15 : rank === 'A' ? 8 : 0)) * (hasPower('flowAura') ? 1.5 : 1));
  profile.leavesBank += bonus;
  profile.xp += 30 + (rank === 'S' ? 20 : 10);
  let fresh = null;
  for (const pw of POWERUP_CATALOG) {
    if (cleared < pw.stageUnlock || profile.unlockedPowers.includes(pw.id)) continue;
    profile.unlockedPowers.push(pw.id);
    if (profile.equippedPowers.length < 3) profile.equippedPowers.push(pw.id);
    fresh = pw;
  }
  saveProfile();
  advanceChallenge('clear', 1, false);
  if (fallCount === 0) advanceChallenge('cleanClear', 1, false);
  refreshProfileUI();
  const [time, taken, falls] = [elapsedTime, collectedLeaves, fallCount];
  setTimeout(() => {
    if (phase !== 'GOAL') return;
    hideBanner();
    for (const e of [hudEl, timerDialEl, touchEl]) e.classList.add('hidden');
    document.getElementById('speed-lines').style.opacity = '0';
    finishEl.classList.remove('hidden');
    put('finish-kicker', 'GOAL! STAGE CLEAR');
    put('stat-rank', rank);
    put('finish-title', activeStage.name);
    put('stat-time', `${time.toFixed(2)}s`);
    put('stat-leaves', `${taken}/${activeStage.leaves}`);
    put('stat-score', score.toLocaleString());
    put('stat-falls', String(falls));
    put('btn-next', activeStageIdx < STAGES.length - 1 ? `LEVEL ${activeStageIdx + 2}` : 'PLAY LEVEL 1');
    put('finish-reward-text', fresh ? `🎉 UNLOCKED ${fresh.icon} ${fresh.name}! (+${bonus} 🍃)` : `+${bonus} Golden Leaves Banked! (Total: ${profile.leavesBank} 🍃)`);
    const next = getNextUnlockInfo();
    const need = next ? Math.max(0, next.cost - profile.leavesBank) : 0;
    put('finish-next-target', !next ? 'All Sanctuary Items Unlocked ✨' : need === 0 ? `Ready: ${next.name}!` : `${need} 🍃 to ${next.name}`);
    document.getElementById('finish-unlock-fill').style.width = next ? `${Math.min(100, (profile.leavesBank / next.cost) * 100)}%` : '100%';
  }, 950);
}

// --- what the page tells the game --------------------------------------------------------------------------
const tapped = { jump: false, dash: false, brake: false }; // so that a tap between two pictures still counts
for (const [button, name] of [[btnJump, 'jump'], [btnDash, 'dash'], [btnBrake, 'brake']]) button.addEventListener('pointerdown', () => { tapped[name] = true; });
function inputs() {
  const { keys } = input;
  let x = input.joyX + (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  let y = -input.joyY + (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
  const l = Math.hypot(x, y);
  if (l > 1) { x /= l; y /= l; }
  const on = phase === 'READY' || phase === 'PLAYING' || phase === 'FALLOUT';
  return { move: on ? [x, y] : [0, 0], jump: on && (input.jump || tapped.jump), slow: on && (input.brake || tapped.brake), dash: on && (input.dash || tapped.dash), begin_: pulse };
}

// --- the words over the picture --------------------------------------------------------------------------------
let before = 0;
const lines = document.getElementById('speed-lines');
const tray = document.getElementById('power-tray');
const jumpSub = document.getElementById('jump-sub');
const write = (e, text) => { if (e.textContent !== text) e.textContent = text; };
function words(t) {
  requestAnimationFrame(words);
  const dt = Math.min(0.1, (t - before) / 1000);
  before = t;
  if (toastTimer > 0 && (toastTimer -= dt) <= 0) toastEl.classList.remove('show');
  const S = api.sim.state;
  S.$shop = phase === 'CUSTOMIZE';
  if (!['READY', 'PLAYING', 'FALLOUT'].includes(phase)) return;
  const [vx, , vz] = S.$Ball[0].$velocity;
  const fast = Math.hypot(vx, vz);
  write(timerDialEl, endlessState.active ? `${taste.zenMode ? '' : '❤️'.repeat(Math.max(0, S.$lives))} ${endlessState.dist}m` : taste.zenMode ? `${S.$spent.toFixed(1)}s` : `${S.$left.toFixed(1)}s`);
  timerDialEl.classList.toggle('urgent', !taste.zenMode && !endlessState.active && S.$left <= 10);
  write(hudSpeedEl, String(Math.round(fast * 2.237)));
  write(hudLeavesEl, endlessState.active ? String(S.$taken) : `${S.$taken}/${activeStage.leaves}`);
  const mult = Math.min(5, 1 + Math.floor(S.$streak / 3));
  hudStreakPill.classList.toggle('hidden', mult < 2);
  write(hudStreakEl, `x${mult}`);
  lines.style.opacity = String(phase === 'PLAYING' ? clamp((fast - 19) / 15, 0, 1) * (S.$dash_on > 0 ? 1 : 0.72) : 0);
  if (!btnDash.classList.contains('hidden')) {
    btnDash.classList.toggle('cooling', S.$dash_wait > 0);
    write(dashSubEl, S.$dash_wait > 0 ? `${S.$dash_wait.toFixed(1)}s` : 'READY');
  }
  const chips = [];
  if (hasPower('shield')) chips.push(`<span class="pt-chip${S.$halos > 0 ? '' : ' spent'}">🛡️ ${S.$halos > 0 ? 'READY' : 'USED'}</span>`);
  if (hasPower('doubleJump')) chips.push(`<span class="pt-chip">☁️ ×${(S.$ground ? 1 : 0) + S.$air_hops}</span>`);
  if (hasPower('glide')) chips.push('<span class="pt-chip">🍃 GLIDE</span>');
  if (S.$orb_time > 0) chips.push(`<span class="pt-chip temp">⚡ ${Math.ceil(S.$orb_time)}s</span>`);
  const next = endlessState.active && ENDLESS_MILESTONES.find((m) => endlessState.dist < m.dist);
  if (next) chips.push(`<span class="pt-chip">🎯 ${next.dist}m</span>`);
  tray.classList.toggle('hidden', !chips.length);
  const html = chips.join('');
  if (tray.dataset.now !== html) { tray.innerHTML = html; tray.dataset.now = html; }
  write(jumpSub, !S.$ground && hasPower('glide') ? 'HOLD GLIDE' : hasPower('doubleJump') && S.$air_hops > 0 ? '×2 HOP' : '');
}

// --- a film of the run ---------------------------------------------------------------------------------------
const filmEl = document.getElementById('film-overlay');
const filmCard = document.getElementById('film-card');
const make = (tag, more = {}, ...inside) => { const e = Object.assign(document.createElement(tag), more); e.append(...inside); return e; };
async function filmRun() {
  audio.unlock();
  let quit = false;
  const bar = make('progress', { max: 1, value: 0 });
  const status = make('p', { textContent: 'Getting ready' });
  status.setAttribute('role', 'status');
  const close = () => { filmEl.classList.add('hidden'); filmCard.replaceChildren(); };
  const button = (text, act, main) => make('button', { type: 'button', className: main ? 'btn-primary' : 'btn-secondary', textContent: text, onclick: act });
  const row = (...b) => make('div', { className: 'finish-actions' }, ...b);
  filmCard.replaceChildren(make('h2', { className: 'finish-title', textContent: 'Making your film' }), bar, status, row(button('STOP', () => { quit = true; })));
  filmEl.classList.remove('hidden');
  try {
    const film = await api.film({ seconds: Math.min(20, Math.max(6, elapsedTime + 1.5)), shape: innerHeight > innerWidth ? 'tall' : 'wide', title: 'Koala Roll', quit: () => quit, progress(share, text) { bar.value = share; status.textContent = text; } });
    if (!film) return close();
    const file = new File([film.bytes], 'Koala Roll.mp4', { type: 'video/mp4' });
    const url = URL.createObjectURL(file);
    const save = async (e) => {
      if (!PREVIEW) return void make('a', { href: url, download: file.name }).click();
      const { target } = e;
      try {
        const downloads = await globalThis.claude?.use('downloads');
        if (!downloads) throw new Error('unavailable');
        await downloads.save({ filename: file.name, data: file });
      } catch { target.textContent = 'NOT SAVED'; }
    };
    const canShare = navigator.canShare?.({ files: [file] });
    filmCard.replaceChildren(make('h2', { className: 'finish-title', textContent: 'Your film' }), make('video', { src: url, controls: true, playsInline: true, loop: true, autoplay: true, muted: true }),
      row(...(canShare ? [button('SHARE IT', () => navigator.share({ files: [file], title: 'Koala Roll' }).catch(() => {}), true)] : []), button('SAVE IT', save, !canShare), button('CLOSE', () => { URL.revokeObjectURL(url); close(); })));
  } catch (e) {
    console.error(e);
    filmCard.replaceChildren(make('h2', { className: 'finish-title', textContent: 'That didn\'t work' }), make('p', { textContent: e.message }), row(button('CLOSE', close, true)));
  }
  return undefined;
}

// --- and go ------------------------------------------------------------------------------------------------------
const loading = document.getElementById('kr-loading');
try {
  const get = async (name) => Uint8Array.from(atob(files[name]), (c) => c.charCodeAt(0)).buffer;
  const models = await $player_js.loadFiles(program, get);
  buildStage(PREVIEW ? Math.max(0, STAGES.findIndex((_, i) => !loadBest(i))) : getMaxUnlockedStage());
  activeChapterTab = Math.floor(activeStageIdx / 10);
  api = $player_js.playGame(document.getElementById('game-container'), program, { models, loadFile: get, bare: true, quiet: true, start: setup(true), inputs, ticked });
  loaded = JSON.stringify(setup(false));
  load(true);
  renderLevelGrid(activeChapterTab);
  refreshProfileUI();
  const film = document.getElementById('btn-film');
  Promise.resolve(api.canFilm).then((can) => { film.hidden = !can; if (!can) film.style.display = 'none'; });
  film.addEventListener('click', filmRun);
  globalThis.koalaRoll = api;
  requestAnimationFrame(words);
  // A new device's graphics driver can need some seconds the first time.
  const slow = setTimeout(() => { loading.querySelector('p').textContent = 'Still packing snacks. Only the first visit takes this long'; }, 5000);
  await api.ready.finally(() => clearTimeout(slow));
  loading.classList.add('gone');
  setTimeout(() => loading.remove(), 700);
} catch (e) {
  console.error(e);
  loading.classList.add('stuck');
  loading.querySelector('p').textContent = /WebGL/i.test(e.message) ? 'This browser can\'t draw 3D. Try a newer one, or turn on hardware acceleration.' : `Something went wrong: ${e.message}`;
}

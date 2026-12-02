import { STR } from "./strings.js";
import { Sound } from "./audio.js";

/* ===================== boot / DOM ===================== */
const $ = (id) => document.getElementById(id);
const canvas = $("c"), ctx = canvas.getContext("2d");

// apply externalized strings to any [data-str] element
document.querySelectorAll("[data-str]").forEach(el => {
  const k = el.getAttribute("data-str");
  if (STR[k] != null) el.textContent = STR[k];
});
$("howBody").innerHTML = STR.howtoBody.map(l => `<p>${l || "&nbsp;"}</p>`).join("");

const isTouch = ("ontouchstart" in window) || navigator.maxTouchPoints > 0;

/* ===================== assets ===================== */
const ASSET_FILES = {
  // sprites
  toad: "toad.png", car: "car.png", truck: "truck.png", log: "log.png",
  turtle: "turtle.png", lily: "lily.png", fly: "fly.png",
  // themed tiles
  grass: "grass.png", swamp_road: "swamp_road.png", swamp_water: "swamp_water.png",
  snow_safe: "snow_safe.png", snow_road: "snow_road.png", snow_water: "snow_water.png",
  china_safe: "china_safe.png", china_road: "china_road.png", china_water: "china_water.png",
  miami_safe: "miami_safe.png", miami_road: "miami_road.png", miami_water: "miami_water.png",
  la_safe: "la_safe.png", la_road: "la_road.png", la_water: "la_water.png",
  // arcade cabinet art (desktop frame)
  cab_side: "cab_side.jpg", cab_deck: "cab_deck.jpg",
};
const IMG = {};
let assetsLeft = Object.keys(ASSET_FILES).length;
function loadAssets(done) {
  if (assetsLeft === 0) return done();
  for (const [k, f] of Object.entries(ASSET_FILES)) {
    const im = new Image();
    im.onload = () => { IMG[k] = im; if (--assetsLeft === 0) done(); };
    im.onerror = () => { IMG[k] = null; if (--assetsLeft === 0) done(); }; // graceful fallback
    im.src = "./assets/" + f;
  }
}
// menu hero image fallback
{
  const hero = $("heroImg");
  hero.onerror = () => { hero.style.display = "none"; $("menuTitle").style.display = "block"; };
}

/* ===================== rng (deterministic) ===================== */
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let rng = mulberry32(12345);

/* ===================== config ===================== */
const COLS = 13, ROWS = 13;
const PAD_COLS = [0, 3, 6, 9, 12];
const HOP_DUR = 0.11;
const FALLBACK_COLORS = {
  grass: "#2f5d34", road: "#3a3f47", water: "#173f4a", home: "#123a30",
  car: "#ff7a3c", truck: "#ffb24a", log: "#7a5a33", turtle: "#3f9d6a",
  lily: "#3fc8bd", fly: "#ffe66a", toad: "#9be34b",
};
// fixed field structure (row 0 = bottom start, 12 = top home)
const ROW_TYPES = ["safe", "road", "road", "road", "road", "road",
  "safe", "water", "water", "water", "water", "water", "home"];
const ROAD_ROWS = [1, 2, 3, 4, 5];
const WATER_ROWS = [7, 8, 9, 10, 11];
const TOTAL_LEVELS = 5;

// 5 authored levels. roads[]/waters[] map to ROAD_ROWS/WATER_ROWS bottom->top.
// road lane: {dir, speed, veh, w, gap}   water lane: {dir, speed, plat, w, gap, dip}
const LEVELS = [
  { // 1 — Swamp (gentle introduction)
    name: "Swamp Stroll", theme: "swamp", crossTime: 32,
    roads: [
      { dir: -1, speed: 1.7, veh: "car", w: 1.7, gap: 5.5 },
      { dir: 1, speed: 2.1, veh: "truck", w: 3.0, gap: 7.5 },
      { dir: -1, speed: 1.9, veh: "car", w: 1.7, gap: 5.0 },
      { dir: 1, speed: 1.6, veh: "car", w: 1.7, gap: 6.0 },
      { dir: -1, speed: 2.3, veh: "truck", w: 3.0, gap: 8.0 },
    ],
    waters: [
      { dir: 1, speed: 1.3, plat: "log", w: 3.5, gap: 3.0 },
      { dir: -1, speed: 1.5, plat: "turtle", w: 3.0, gap: 3.0 },
      { dir: 1, speed: 1.7, plat: "log", w: 4.0, gap: 3.4 },
      { dir: -1, speed: 1.4, plat: "turtle", w: 3.0, gap: 3.2 },
      { dir: 1, speed: 1.9, plat: "log", w: 3.5, gap: 3.6 },
    ],
  },
  { // 2 — Snowy (busier road)
    name: "Snow Day", theme: "snow", crossTime: 30,
    roads: [
      { dir: 1, speed: 2.2, veh: "car", w: 1.7, gap: 4.6 },
      { dir: -1, speed: 2.6, veh: "truck", w: 3.0, gap: 6.4 },
      { dir: 1, speed: 2.4, veh: "car", w: 1.7, gap: 4.2 },
      { dir: -1, speed: 2.0, veh: "car", w: 1.7, gap: 4.8 },
      { dir: 1, speed: 2.9, veh: "truck", w: 3.0, gap: 7.0 },
    ],
    waters: [
      { dir: -1, speed: 1.6, plat: "log", w: 3.2, gap: 3.2 },
      { dir: 1, speed: 2.0, plat: "turtle", w: 2.5, gap: 3.0, dip: true },
      { dir: -1, speed: 1.8, plat: "log", w: 3.6, gap: 3.6 },
      { dir: 1, speed: 2.2, plat: "turtle", w: 3.0, gap: 3.4 },
      { dir: -1, speed: 2.0, plat: "log", w: 3.0, gap: 3.6 },
    ],
  },
  { // 3 — Chinatown (choppy water)
    name: "Chinatown Nights", theme: "china", crossTime: 28,
    roads: [
      { dir: -1, speed: 2.6, veh: "car", w: 1.7, gap: 4.2 },
      { dir: 1, speed: 3.0, veh: "car", w: 1.7, gap: 3.8 },
      { dir: -1, speed: 2.4, veh: "truck", w: 3.0, gap: 6.0 },
      { dir: 1, speed: 2.8, veh: "car", w: 1.7, gap: 4.0 },
      { dir: -1, speed: 3.3, veh: "truck", w: 3.2, gap: 6.6 },
    ],
    waters: [
      { dir: 1, speed: 2.0, plat: "turtle", w: 2.5, gap: 3.2, dip: true },
      { dir: -1, speed: 2.4, plat: "log", w: 3.0, gap: 3.6 },
      { dir: 1, speed: 2.2, plat: "turtle", w: 3.0, gap: 3.4, dip: true },
      { dir: -1, speed: 2.6, plat: "log", w: 2.6, gap: 3.8 },
      { dir: 1, speed: 2.4, plat: "turtle", w: 2.5, gap: 3.4, dip: true },
    ],
  },
  { // 4 — Miami (fast and tight)
    name: "Miami Splash", theme: "miami", crossTime: 26,
    roads: [
      { dir: 1, speed: 3.0, veh: "car", w: 1.7, gap: 3.6 },
      { dir: -1, speed: 3.4, veh: "truck", w: 3.0, gap: 5.6 },
      { dir: 1, speed: 3.2, veh: "car", w: 1.7, gap: 3.4 },
      { dir: -1, speed: 2.8, veh: "car", w: 1.7, gap: 3.8 },
      { dir: 1, speed: 3.7, veh: "truck", w: 3.2, gap: 6.2 },
    ],
    waters: [
      { dir: -1, speed: 2.6, plat: "log", w: 2.8, gap: 3.6 },
      { dir: 1, speed: 3.0, plat: "turtle", w: 2.5, gap: 3.4, dip: true },
      { dir: -1, speed: 2.8, plat: "log", w: 3.0, gap: 3.8 },
      { dir: 1, speed: 3.2, plat: "turtle", w: 2.5, gap: 3.6, dip: true },
      { dir: -1, speed: 3.0, plat: "log", w: 2.6, gap: 3.8 },
    ],
  },
  { // 5 — LA (the gauntlet)
    name: "L.A. Gridlock", theme: "la", crossTime: 24,
    roads: [
      { dir: -1, speed: 3.5, veh: "car", w: 1.7, gap: 3.2 },
      { dir: 1, speed: 3.9, veh: "truck", w: 3.0, gap: 5.2 },
      { dir: -1, speed: 3.7, veh: "car", w: 1.7, gap: 3.0 },
      { dir: 1, speed: 3.3, veh: "car", w: 1.7, gap: 3.4 },
      { dir: -1, speed: 4.2, veh: "truck", w: 3.2, gap: 5.8 },
    ],
    waters: [
      { dir: 1, speed: 3.0, plat: "turtle", w: 2.2, gap: 3.6, dip: true },
      { dir: -1, speed: 3.4, plat: "log", w: 2.6, gap: 3.8 },
      { dir: 1, speed: 3.2, plat: "turtle", w: 2.5, gap: 3.6, dip: true },
      { dir: -1, speed: 3.6, plat: "log", w: 2.4, gap: 4.0 },
      { dir: 1, speed: 3.4, plat: "turtle", w: 2.2, gap: 3.8, dip: true },
    ],
  },
];

// per-theme tile keys + fallback colors (used if an image fails to load)
const THEMES = {
  snow:  { safe: "snow_safe",  road: "snow_road",  water: "snow_water",  fb: { safe: "#e3edf5", road: "#8b97a3", water: "#bfe2ec" } },
  china: { safe: "china_safe", road: "china_road", water: "china_water", fb: { safe: "#7a7370", road: "#33373f", water: "#1f5a4f" } },
  miami: { safe: "miami_safe", road: "miami_road", water: "miami_water", fb: { safe: "#ecd9a3", road: "#a6abb0", water: "#1bc3d6" } },
  swamp: { safe: "grass",      road: "swamp_road", water: "swamp_water", fb: { safe: "#2f5d34", road: "#3a3f47", water: "#2a9fb0" } },
  la:    { safe: "la_safe",    road: "la_road",    water: "la_water",    fb: { safe: "#bcc0c4", road: "#3a3f47", water: "#3f97a0" } },
};
let curTheme = THEMES.snow;

/* ===================== state ===================== */
let mode = "menu";          // menu | play | pause | over
let phase = "ready";        // ready | run | dead | clear
let level = 1, score = 0, lives = 3, flies = 0, combo = 0;
let best = readBest();
let timeLeft = 30, crossTime = 30;
let phaseTimer = 0;         // counts seconds in ready/dead/clear
let lanes = [];             // runtime lanes with entity arrays
let pads = [false, false, false, false, false];
let toad = newToad();
let collectibles = [];      // fireflies + shield
let particles = [];
let flySpawnT = 0, shieldSpawnT = 0, comboTimer = 0;
let deathCause = "crash";
let winPending = false;
let toast = { txt: "", t: 0 };
let banner = { t1: "", t2: "", t: 0, dur: 0 };
let lastBest = false;

function newToad() {
  return {
    x: (COLS - 1) / 2, row: 0, facing: "up", maxRow: 0,
    anim: null, shield: false, invuln: 0, ride: null, breathe: 0,
  };
}
function readBest() { try { return parseInt(localStorage.getItem("tj_best") || "0", 10) || 0; } catch { return 0; } }
function writeBest(v) { try { localStorage.setItem("tj_best", String(v)); } catch {} }

/* ===================== layout ===================== */
let W = 0, H = 0, T = 32, originX = 0, originY = 0, pat = {};
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.floor(W * dpr); canvas.height = Math.floor(H * dpr);
  canvas.style.width = W + "px"; canvas.style.height = H + "px";
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const topMargin = 60;
  // mobile: room for the on-screen d-pad; desktop: room for the cabinet control deck
  const botMargin = isTouch ? 176 : 208;
  const availW = W - 12, availH = H - topMargin - botMargin;
  T = Math.max(18, Math.min(74, Math.min(availW / COLS, availH / ROWS)));
  const fw = COLS * T, fh = ROWS * T;
  originX = Math.round((W - fw) / 2);
  originY = Math.round(topMargin + (availH - fh) / 2);
  buildPatterns();
}
function buildPatterns() {
  pat = {};
  for (const kind of ["safe", "road", "water"]) {
    const im = IMG[curTheme[kind]];
    const off = document.createElement("canvas");
    const sz = Math.max(8, Math.round(T));
    off.width = sz; off.height = sz;
    const octx = off.getContext("2d");
    if (im) octx.drawImage(im, 0, 0, sz, sz);
    else { octx.fillStyle = curTheme.fb[kind]; octx.fillRect(0, 0, sz, sz); }
    pat[kind] = ctx.createPattern(off, "repeat");
  }
}
const cx = (x) => originX + (x + 0.5) * T;
const cy = (row) => originY + (ROWS - 1 - row) * T + T / 2;
const rowTop = (row) => originY + (ROWS - 1 - row) * T;

/* ===================== level setup ===================== */
function levelCfg() { return LEVELS[Math.min(level, TOTAL_LEVELS) - 1]; }
function speedFactor() { return level <= TOTAL_LEVELS ? 1 : 1 + (level - TOTAL_LEVELS) * 0.1; }

function setupLevel() {
  const cfg = levelCfg();
  curTheme = THEMES[cfg.theme] || THEMES.swamp;
  rng = mulberry32(0x9E37 + level * 2654435761);
  const sf = speedFactor();
  let roadI = 0, waterI = 0;
  lanes = ROW_TYPES.map((t, r) => {
    const lane = { t, entities: [] };
    if (t === "road" || t === "water") {
      const d = t === "road" ? cfg.roads[roadI++] : cfg.waters[waterI++];
      const w = d.w, gap = d.gap;
      const spacing = w + gap;
      const count = Math.max(2, Math.ceil((COLS + w + 4) / spacing) + 1);
      lane.dir = d.dir; lane.speedEff = d.speed * sf;
      lane.spacing = spacing; lane.track = count * spacing;
      if (t === "road") lane.veh = d.veh;
      else { lane.plat = d.plat; lane.dip = !!d.dip; }
      const offset = rng() * spacing;
      for (let i = 0; i < count; i++) {
        lane.entities.push({ x: i * spacing + offset - 1, w, dir: d.dir, speedEff: lane.speedEff, phase: rng() * Math.PI * 2 });
      }
    }
    return lane;
  });
  buildPatterns();
}

/* ===================== game flow ===================== */
function setMode(m) {
  mode = m;
  $("hud").classList.toggle("show", m === "play" || m === "pause" || m === "over");
  $("dpad").classList.toggle("show", m === "play" && isTouch);
  $("menu").classList.toggle("show", m === "menu");
  $("pause").classList.toggle("show", m === "pause");
  $("gameover").classList.toggle("show", m === "over");
  $("win").classList.toggle("show", m === "win");
  if (m !== "howto") $("howto").classList.remove("show");
}

function startGame() {
  Sound.init();
  if (Sound.musicEnabled) Sound.startMusic();
  level = 1; score = 0; lives = 3; flies = 0; combo = 0;
  lastBest = false; winPending = false;
  newLevelReset(true);
  setMode("play");
}
function newLevelReset(full) {
  setupLevel();
  const cfg = levelCfg();
  pads = [false, false, false, false, false];
  crossTime = Math.max(12, cfg.crossTime - Math.max(0, level - TOTAL_LEVELS) * 1.5);
  timeLeft = crossTime;
  collectibles = []; particles = [];
  flySpawnT = 2.5; shieldSpawnT = 14; comboTimer = 0;
  toad = newToad();
  if (full) combo = 0;
  updateHud();
  startPhase("ready", 1.3, STR.levelWord + " " + Math.min(level, TOTAL_LEVELS), cfg.name);
}
function startPhase(p, dur, t1, t2) {
  phase = p; phaseTimer = dur;
  if (t1) showBanner(t1, t2 || "", dur);
}
function respawnToad() {
  toad.x = (COLS - 1) / 2; toad.row = 0; toad.facing = "up";
  toad.maxRow = 0; toad.anim = null; toad.ride = null;
  toad.invuln = 1.2;
  timeLeft = crossTime;
  startPhase("run", 0, "", "");
}

function loseLife(cause) {
  if (toad.invuln > 0 && cause !== "time") return;
  if (toad.shield && cause !== "time") {
    toad.shield = false; toad.invuln = 0.8;
    showToast(STR.shieldGet ? "SHIELD GONE" : "", 0.0);
    Sound.sfx("shield");
    spawnBurst(cx(toad.x), cy(toad.row), "#56e0d6", 14);
    return;
  }
  lives--;
  deathCause = cause;
  Sound.sfx(cause === "splash" ? "splash" : "crash");
  Sound.sfx("lifelost");
  spawnBurst(cx(toad.x), cy(toad.row), cause === "splash" ? "#56e0d6" : "#ff7a3c", 18);
  combo = 0;
  startPhase("dead", 0.95, "", "");
  updateHud();
}

function fillPad(idx) {
  pads[idx] = true;
  const bonus = 50 + Math.floor(timeLeft) * 5;
  score += bonus;
  Sound.sfx("home");
  spawnBurst(cx(PAD_COLS[idx]), cy(ROWS - 1), "#ffd24a", 20);
  if (pads.every(Boolean)) {
    score += 500;
    Sound.sfx("levelup");
    if (level >= TOTAL_LEVELS) { winPending = true; startPhase("clear", 2.4, STR.win, STR.allClear); }
    else startPhase("clear", 1.8, STR.levelClear, "+500");
  } else {
    respawnToad();
  }
  updateHud();
}

function gameOver() {
  setMode("over");
  if (score > best) { best = score; writeBest(best); lastBest = true; }
  $("goScore").textContent = score;
  $("goBest").textContent = best;
  $("goNew").style.display = lastBest ? "inline" : "none";
  Sound.sfx("gameover");
  updateHud();
}

function showWin() {
  hideBanner();
  setMode("win");
  if (score > best) { best = score; writeBest(best); lastBest = true; }
  $("winScore").textContent = score;
  $("winBest").textContent = best;
  $("winNew").style.display = lastBest ? "inline" : "none";
  Sound.sfx("levelup");
}

/* ===================== hop ===================== */
function tryHop(dir) {
  if (mode !== "play" || phase !== "run") return;
  if (toad.anim) return;
  let dx = 0, dy = 0;
  if (dir === "up") dy = 1; else if (dir === "down") dy = -1;
  else if (dir === "left") dx = -1; else if (dir === "right") dx = 1;
  toad.facing = dir;
  let nx = toad.x + dx, nrow = toad.row + dy;
  nx = Math.max(0, Math.min(COLS - 1, nx));
  nrow = Math.max(0, Math.min(ROWS - 1, nrow));
  if (Math.abs(nx - toad.x) < 1e-4 && nrow === toad.row) return; // blocked at edge
  toad.anim = { t: 0, fromX: toad.x, fromRow: toad.row, toX: nx, toRow: nrow };
  toad.ride = null;
  Sound.sfx("hop");
}
function finishHop() {
  const a = toad.anim;
  toad.x = a.toX; toad.row = a.toRow; toad.anim = null;
  // forward progress score
  if (toad.row > toad.maxRow && ROW_TYPES[toad.row] !== "home") {
    score += 10; toad.maxRow = toad.row; updateHud();
  }
  resolveLanding();
}
function resolveLanding() {
  if (ROW_TYPES[toad.row] === "home") {
    // must land on an empty pad
    let bestIdx = -1, bestD = 0.62;
    for (let i = 0; i < PAD_COLS.length; i++) {
      if (pads[i]) continue;
      const d = Math.abs(toad.x - PAD_COLS[i]);
      if (d < bestD) { bestD = d; bestIdx = i; }
    }
    if (bestIdx >= 0) { toad.x = PAD_COLS[bestIdx]; fillPad(bestIdx); }
    else loseLife("splash");
    return;
  }
  // water/road resolved continuously in update()
}

/* ===================== update ===================== */
function moveLanes(dt) {
  for (const lane of lanes) {
    if (!lane.entities.length) continue;
    for (const e of lane.entities) {
      e.x += e.dir * e.speedEff * dt;
      if (e.dir > 0 && e.x - e.w / 2 > COLS + 2) e.x -= lane.track;
      else if (e.dir < 0 && e.x + e.w / 2 < -2) e.x += lane.track;
    }
  }
}
function turtleSubmerged(e, lane) {
  if (!lane.dip) return false;
  return Math.sin(simTime * 1.4 + e.phase) < -0.55;
}
let simTime = 0;

function update(dt) {
  simTime += dt;
  toad.breathe += dt;
  if (toad.invuln > 0) toad.invuln -= dt;

  if (mode !== "play") return;
  // lanes animate in all play phases (so the world feels alive)
  moveLanes(dt);
  updateCollectibles(dt);
  updateParticles(dt);
  if (toast.t > 0) toast.t -= dt;
  if (banner.t > 0) banner.t -= dt;

  // hop animation
  if (toad.anim) {
    toad.anim.t += dt;
    if (toad.anim.t >= HOP_DUR) finishHop();
  }

  if (phase === "ready") {
    phaseTimer -= dt;
    if (phaseTimer <= 0) { phase = "run"; hideBanner(); }
    return;
  }
  if (phase === "dead") {
    phaseTimer -= dt;
    if (phaseTimer <= 0) {
      if (lives <= 0) gameOver();
      else respawnToad();
    }
    return;
  }
  if (phase === "clear") {
    phaseTimer -= dt;
    if (phaseTimer <= 0) {
      if (winPending) { winPending = false; showWin(); }
      else { level++; newLevelReset(false); }
    }
    return;
  }
  // ---- phase run ----
  if (!toad.anim) {
    const lane = lanes[toad.row];
    if (lane.t === "road") {
      for (const e of lane.entities) {
        if (Math.abs(toad.x - e.x) < 0.42 + e.w / 2 - 0.14) { loseLife("crash"); break; }
      }
    } else if (lane.t === "water") {
      let onPlat = null;
      for (const e of lane.entities) {
        if (Math.abs(toad.x - e.x) <= e.w / 2 + 0.12 && !turtleSubmerged(e, lane)) { onPlat = e; break; }
      }
      if (onPlat) {
        toad.ride = onPlat;
        toad.x += onPlat.dir * onPlat.speedEff * dt;
        if (toad.x < -0.45 || toad.x > COLS - 0.55) loseLife("splash");
      } else if (toad.invuln <= 0) {
        loseLife("splash");
      }
    } else {
      toad.ride = null;
    }
  }

  // timer
  if (phase === "run") {
    timeLeft -= dt;
    if (timeLeft <= 0) { timeLeft = 0; loseLife("time"); }
    updateTimebar();
  }
}

/* ===================== collectibles ===================== */
function updateCollectibles(dt) {
  if (comboTimer > 0) { comboTimer -= dt; if (comboTimer <= 0) combo = 0; }
  // spawn fireflies (max 2)
  flySpawnT -= dt;
  const flyCount = collectibles.filter(c => c.kind === "fly").length;
  if (flySpawnT <= 0 && flyCount < 2) { spawnFly(); flySpawnT = 3.0 + rng() * 2.5; }
  // spawn shield occasionally (max 1)
  shieldSpawnT -= dt;
  if (shieldSpawnT <= 0 && !collectibles.some(c => c.kind === "shield") && !toad.shield) {
    spawnShield(); shieldSpawnT = 20 + rng() * 8;
  }
  for (const c of collectibles) {
    c.life -= dt; c.bob += dt;
    if (c.platRef) c.x = c.platRef.x; // ride a platform
  }
  // collect
  if (phase === "run" && !toad.anim) {
    for (const c of collectibles) {
      if (c.dead) continue;
      if (c.row === toad.row && Math.abs(c.x - toad.x) < 0.6) {
        c.dead = true;
        if (c.kind === "fly") {
          flies++; combo = Math.min(8, combo + 1); comboTimer = 4;
          const pts = 25 * combo; score += pts;
          Sound.sfx(combo >= 3 ? "combo" : "collect");
          if (combo > 1) showToast("x" + combo + "  +" + pts, 0.9);
          spawnBurst(cx(c.x), cy(c.row), "#ffe66a", 12);
        } else {
          toad.shield = true;
          Sound.sfx("shield");
          showToast(STR.shieldGet, 1.1);
          spawnBurst(cx(c.x), cy(c.row), "#56e0d6", 16);
        }
        updateHud();
      }
    }
  }
  collectibles = collectibles.filter(c => !c.dead && c.life > 0);
}
function spawnFly() {
  // place on a log lane platform, or on a safe row
  const r = rng();
  if (r < 0.6) {
    const logRows = [7, 9, 11];
    const row = logRows[(rng() * logRows.length) | 0];
    const ents = lanes[row].entities;
    if (ents.length) {
      const e = ents[(rng() * ents.length) | 0];
      collectibles.push({ kind: "fly", row, x: e.x, platRef: e, life: 8, bob: rng() * 6 });
      return;
    }
  }
  const safeRows = [0, 6];
  const row = safeRows[(rng() * safeRows.length) | 0];
  collectibles.push({ kind: "fly", row, x: 1 + rng() * (COLS - 2), platRef: null, life: 8, bob: rng() * 6 });
}
function spawnShield() {
  collectibles.push({ kind: "shield", row: 6, x: 1 + rng() * (COLS - 2), platRef: null, life: 10, bob: rng() * 6 });
}

/* ===================== particles ===================== */
function spawnBurst(px, py, color, n) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rng();
    const sp = 40 + rng() * 120;
    particles.push({ x: px, y: py, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, life: 0.5 + rng() * 0.4, max: 0.9, color, r: 2 + rng() * 3 });
  }
  if (particles.length > 220) particles.splice(0, particles.length - 220);
}
function updateParticles(dt) {
  for (const p of particles) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 240 * dt; }
  particles = particles.filter(p => p.life > 0);
}

/* ===================== render ===================== */
function drawSprite(img, ccx, ccy, w, h, rotDeg, flipX, alpha, fallbackColor) {
  ctx.save();
  ctx.globalAlpha = alpha == null ? 1 : alpha;
  ctx.translate(ccx, ccy);
  if (rotDeg) ctx.rotate(rotDeg * Math.PI / 180);
  if (flipX) ctx.scale(-1, 1);
  if (img) ctx.drawImage(img, -w / 2, -h / 2, w, h);
  else { roundRect(-w / 2, -h / 2, w, h, Math.min(w, h) * 0.25); ctx.fillStyle = fallbackColor || "#888"; ctx.fill(); }
  ctx.restore();
}
function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/* ===================== arcade cabinet (desktop only) ===================== */
function rrPath(x, y, w, h, r) {
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function drawGrille(gx, gy, wd) {
  const cols = 6, rows = 3, gap = wd / cols;
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    ctx.beginPath();
    ctx.arc(gx - wd / 2 + gap / 2 + c * gap, gy + r * gap * 0.9, Math.max(2, gap * 0.16), 0, 7);
    ctx.fill();
  }
}
function drawSidePanel(x0, x1, fy, fh, side) {
  const w = x1 - x0; if (w < 26) return;
  const cxp = (x0 + x1) / 2;
  // neon strip hugging the screen edge
  const stripX = side < 0 ? x1 - 8 : x0 + 2;
  const sg = ctx.createLinearGradient(stripX - 7, 0, stripX + 7, 0);
  sg.addColorStop(0, "rgba(86,224,214,0)"); sg.addColorStop(0.5, "rgba(86,224,214,0.45)"); sg.addColorStop(1, "rgba(86,224,214,0)");
  ctx.fillStyle = sg; ctx.fillRect(stripX - 7, fy, 14, fh);
  if (w < 70) return;
  drawGrille(cxp, fy + 34, Math.min(w * 0.55, 130));
  // toad sticker
  if (IMG.toad) {
    const s = Math.min(w * 0.5, 120);
    drawSprite(IMG.toad, cxp, fy + fh * 0.30, s, s, side < 0 ? 10 : -10, false, 0.92, FALLBACK_COLORS.toad);
  }
  // vertical marquee title
  if (w > 130) {
    ctx.save();
    ctx.translate(cxp, fy + fh * 0.64);
    ctx.rotate(side < 0 ? -Math.PI / 2 : Math.PI / 2);
    ctx.font = "900 " + Math.min(46, w * 0.32) + 'px "Trebuchet MS",sans-serif';
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(155,227,75,0.18)";
    ctx.fillText("TOAD JUMPER", 0, 0);
    ctx.restore();
  }
}
function drawJoystick(jx, jy, r) {
  ctx.save();
  ctx.fillStyle = "#0b0f0d"; ctx.beginPath(); ctx.ellipse(jx, jy + r * 0.55, r * 0.95, r * 0.42, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = "#cfd3cf"; ctx.lineWidth = Math.max(3, r * 0.18); ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(jx, jy + r * 0.45); ctx.lineTo(jx, jy - r * 0.45); ctx.stroke();
  const bg = ctx.createRadialGradient(jx - r * 0.15, jy - r * 0.6, 2, jx, jy - r * 0.45, r * 0.55);
  bg.addColorStop(0, "#ff9a7a"); bg.addColorStop(1, "#d83c2a");
  ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(jx, jy - r * 0.45, r * 0.45, 0, 7); ctx.fill();
  ctx.restore();
}
function drawArcadeButtons(bx, by, r) {
  const cols = ["#ffd24a", "#56e0d6", "#ff7a3c"];
  for (let i = 0; i < 3; i++) {
    const x = bx + (i - 1) * r * 2.5;
    ctx.fillStyle = "rgba(0,0,0,0.4)"; ctx.beginPath(); ctx.arc(x, by + 2, r, 0, 7); ctx.fill();
    const g = ctx.createRadialGradient(x - r * 0.3, by - r * 0.3, 1, x, by, r);
    g.addColorStop(0, "#ffffff"); g.addColorStop(0.35, cols[i]); g.addColorStop(1, "rgba(0,0,0,0.4)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, by, r, 0, 7); ctx.fill();
  }
}
function drawControlDeck(fx, fw, topY) {
  const h = H - topY; if (h < 36) return;
  const g = ctx.createLinearGradient(0, topY, 0, H);
  g.addColorStop(0, "#27332c"); g.addColorStop(1, "#10160f");
  ctx.fillStyle = g;
  ctx.beginPath(); rrPath(fx - T * 0.3, topY + 6, fw + T * 0.6, h + 24, 18); ctx.fill();
  ctx.strokeStyle = "rgba(155,227,75,0.5)"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(fx, topY + 9); ctx.lineTo(fx + fw, topY + 9); ctx.stroke();
  const cyd = topY + h * 0.52;
  drawGrille(fx + fw * 0.22, cyd, Math.min(fw * 0.26, 150));
  drawJoystick(fx + fw * 0.66, cyd, Math.min(h * 0.42, 46));
  drawArcadeButtons(fx + fw * 0.85, cyd, Math.min(h * 0.2, 17));
}
function coverDraw(img, dx, dy, dw, dh, anchorX, anchorY) {
  if (!img || dw <= 0 || dh <= 0) return false;
  if (anchorX == null) anchorX = 0.5;
  if (anchorY == null) anchorY = 0.5;
  const ir = img.width / img.height, dr = dw / dh;
  let sw, sh, sx, sy;
  if (ir > dr) { sh = img.height; sw = sh * dr; sx = (img.width - sw) * anchorX; sy = 0; }
  else { sw = img.width; sh = sw / dr; sx = 0; sy = (img.height - sh) * anchorY; }
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
  return true;
}
function drawCabinet() {
  const fw = COLS * T, fh = ROWS * T, fx = originX, fy = originY;
  // base body gradient (shows through any uncovered area)
  const g = ctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, "#0a0d0b"); g.addColorStop(0.5, "#1d2722"); g.addColorStop(1, "#0a0d0b");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const rightX = fx + fw, rightW = W - rightX;
  const bzw = Math.max(10, T * 0.3);            // matches the bezel overhang
  const deckY = fy + fh + bzw, deckH = H - deckY; // start the deck BELOW the bezel frame
  // side panels span full height (they fill the bottom corners too)
  if (!coverDraw(IMG.cab_side, 0, 0, fx, H)) drawSidePanel(0, fx, fy, fh, -1);
  if (!coverDraw(IMG.cab_side, rightX, 0, rightW, H)) drawSidePanel(rightX, W, fy, fh, 1);
  // control deck under the screen (centered crop keeps the whole joystick in view)
  if (deckH > 8) { if (!coverDraw(IMG.cab_deck, fx, deckY, fw, deckH, 0.5, 0.5)) drawControlDeck(fx, fw, deckY); }
  // gentle top sheen / bottom shade
  const vg = ctx.createLinearGradient(0, 0, 0, H);
  vg.addColorStop(0, "rgba(255,255,255,0.04)"); vg.addColorStop(0.3, "rgba(255,255,255,0)"); vg.addColorStop(1, "rgba(0,0,0,0.22)");
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
}
function drawBezel() {
  const fw = COLS * T, fh = ROWS * T, bw = Math.max(10, T * 0.3);
  ctx.save();
  // bezel ring (outer rounded rect minus the screen hole)
  ctx.beginPath();
  rrPath(originX - bw, originY - bw, fw + bw * 2, fh + bw * 2, Math.min(26, bw + 10));
  ctx.rect(originX, originY, fw, fh);
  ctx.fillStyle = "#0e1512"; ctx.fill("evenodd");
  // bevel highlight
  ctx.lineWidth = 2; ctx.strokeStyle = "rgba(255,255,255,0.10)";
  ctx.beginPath(); rrPath(originX - bw + 2, originY - bw + 2, fw + bw * 2 - 4, fh + bw * 2 - 4, bw); ctx.stroke();
  // neon screen trim
  ctx.strokeStyle = "rgba(86,224,214,0.55)"; ctx.lineWidth = 3;
  ctx.strokeRect(originX - 1.5, originY - 1.5, fw + 3, fh + 3);
  ctx.strokeStyle = "rgba(155,227,75,0.22)"; ctx.lineWidth = 7;
  ctx.strokeRect(originX - 4.5, originY - 4.5, fw + 9, fh + 9);
  // corner screws
  ctx.fillStyle = "#070a09";
  for (const [sx, sy] of [[originX - bw / 2, originY - bw / 2], [originX + fw + bw / 2, originY - bw / 2], [originX - bw / 2, originY + fh + bw / 2], [originX + fw + bw / 2, originY + fh + bw / 2]]) {
    ctx.beginPath(); ctx.arc(sx, sy, Math.max(2, bw * 0.18), 0, 7); ctx.fill();
  }
  ctx.restore();
}

function render() {
  ctx.clearRect(0, 0, W, H);
  const cab = !isTouch && mode !== "menu";
  if (cab) drawCabinet();
  else { ctx.fillStyle = "#0c1f18"; ctx.fillRect(0, 0, W, H); }
  if (mode === "menu") return; // menu overlay covers screen

  const fw = COLS * T, fhClip = ROWS * T;
  // clip ALL gameplay drawing to the screen rectangle so nothing spills into the cabinet
  ctx.save();
  ctx.beginPath(); ctx.rect(originX, originY, fw, fhClip); ctx.clip();
  // lane backgrounds
  for (let r = 0; r < ROWS; r++) {
    const ttype = ROW_TYPES[r];
    const y = rowTop(r);
    let key = ttype === "safe" ? "safe" : ttype === "road" ? "road" : "water";
    ctx.save();
    ctx.beginPath(); ctx.rect(originX, y, fw, T); ctx.clip();
    if (pat[key]) { ctx.fillStyle = pat[key]; ctx.fillRect(originX, y, fw, T); }
    else { ctx.fillStyle = curTheme.fb[key]; ctx.fillRect(originX, y, fw, T); }
    // subtle shade so lanes read distinctly
    ctx.fillStyle = (r % 2 === 0) ? "rgba(0,0,0,0.05)" : "rgba(255,255,255,0.03)";
    ctx.fillRect(originX, y, fw, T);
    ctx.restore();
    // road dashed center line
    if (ttype === "road") {
      ctx.strokeStyle = "rgba(255,255,255,0.25)"; ctx.lineWidth = Math.max(1, T * 0.04);
      ctx.setLineDash([T * 0.28, T * 0.28]); ctx.beginPath();
      ctx.moveTo(originX, y + T / 2); ctx.lineTo(originX + fw, y + T / 2); ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  // border around the field
  ctx.strokeStyle = "rgba(0,0,0,0.35)"; ctx.lineWidth = 3;
  ctx.strokeRect(originX + 1, originY + 1, fw - 2, ROWS * T - 2);

  // home pads
  for (let i = 0; i < PAD_COLS.length; i++) {
    const px = cx(PAD_COLS[i]), py = cy(ROWS - 1);
    drawSprite(IMG.lily, px, py, T * 1.0, T * 1.0, 0, false, 1, FALLBACK_COLORS.lily);
    if (pads[i]) {
      // filled: a happy toad sitting on the pad
      drawSprite(IMG.toad, px, py, T * 0.72, T * 0.72, 0, false, 1, FALLBACK_COLORS.toad);
    }
  }

  // entities
  for (let r = 0; r < ROWS; r++) {
    const lane = lanes[r];
    if (!lane.entities || !lane.entities.length) continue;
    const y = cy(r);
    for (const e of lane.entities) {
      const ex = cx(e.x);
      if (ex < originX - T * 4 || ex > originX + fw + T * 4) continue;
      if (lane.t === "road") {
        const img = IMG[lane.veh];
        drawSprite(img, ex, y, e.w * T, T * 0.92, 0, e.dir < 0, 1, FALLBACK_COLORS[lane.veh]);
      } else if (lane.t === "water") {
        if (lane.plat === "log") {
          drawSprite(IMG.log, ex, y, e.w * T, T * 0.82, 0, false, 1, FALLBACK_COLORS.log);
        } else {
          const sub = turtleSubmerged(e, lane);
          const n = Math.max(1, Math.round(e.w));
          const a = sub ? 0.35 : 1;
          const sc = sub ? 0.78 : 1;
          for (let k = 0; k < n; k++) {
            const tx = cx(e.x - e.w / 2 + 0.5 + k);
            drawSprite(IMG.turtle, tx, y, T * 0.92 * sc, T * 0.92 * sc, 0, false, a, FALLBACK_COLORS.turtle);
          }
        }
      }
    }
  }

  // collectibles
  for (const c of collectibles) {
    const px = cx(c.x), py = cy(c.row) + Math.sin(c.bob * 4) * T * 0.06;
    const fade = c.life < 1.2 ? Math.max(0.25, c.life / 1.2) : 1;
    if (c.kind === "fly") {
      const pulse = 0.6 + 0.4 * Math.sin(c.bob * 8);
      ctx.save(); ctx.globalAlpha = fade;
      const g = ctx.createRadialGradient(px, py, 0, px, py, T * 0.5);
      g.addColorStop(0, "rgba(255,240,120,0.9)"); g.addColorStop(1, "rgba(255,240,120,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, T * 0.5 * pulse, 0, 7); ctx.fill();
      ctx.restore();
      drawSprite(IMG.fly, px, py, T * 0.55, T * 0.55, 0, false, fade, FALLBACK_COLORS.fly);
    } else {
      const pulse = 0.85 + 0.15 * Math.sin(c.bob * 6);
      ctx.save(); ctx.globalAlpha = fade * 0.9;
      ctx.strokeStyle = "#7eeee4"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(px, py, T * 0.42 * pulse, 0, 7); ctx.stroke();
      ctx.fillStyle = "rgba(86,224,214,0.25)"; ctx.fill();
      ctx.restore();
    }
  }

  // toad
  drawToad();

  // particles
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore(); // end screen clip
  if (cab) drawBezel();
}

function drawToad() {
  let tx = toad.x, trow = toad.row, lift = 0, sx = 1, sy = 1;
  if (toad.anim) {
    const p = Math.min(1, toad.anim.t / HOP_DUR);
    const e = p; // linear lerp is fine over 110ms
    tx = toad.anim.fromX + (toad.anim.toX - toad.anim.fromX) * e;
    trow = toad.anim.fromRow + (toad.anim.toRow - toad.anim.fromRow) * e;
    lift = Math.sin(p * Math.PI) * 0.42;
    sy = 1 + 0.22 * Math.sin(p * Math.PI);
    sx = 1 - 0.16 * Math.sin(p * Math.PI);
  } else {
    const b = Math.sin(toad.breathe * 4) * 0.03;
    sy = 1 + b; sx = 1 - b;
  }
  const px = cx(tx);
  const py = cy(trow) - lift * T;
  const rot = { up: 0, right: 90, down: 180, left: 270 }[toad.facing] || 0;

  // shield aura
  if (toad.shield) {
    ctx.save();
    ctx.strokeStyle = "rgba(86,224,214,0.9)"; ctx.lineWidth = 3;
    ctx.fillStyle = "rgba(86,224,214,0.15)";
    ctx.beginPath(); ctx.arc(px, py, T * 0.62 * (0.92 + 0.08 * Math.sin(simTime * 6)), 0, 7);
    ctx.fill(); ctx.stroke(); ctx.restore();
  }

  let alpha = 1;
  if (phase === "dead") {
    const p = 1 - Math.max(0, phaseTimer / 0.95);
    if (deathCause === "splash") { sx = sy = 1 - p * 0.6; alpha = 1 - p; }
    else { sy = 1 - p * 0.6; sx = 1 + p * 0.4; alpha = 1 - p * 0.7; }
  }
  if (toad.invuln > 0 && phase !== "dead") {
    alpha = (Math.floor(simTime * 12) % 2 === 0) ? 0.4 : 1;
  }
  // soft shadow
  ctx.save(); ctx.globalAlpha = 0.18 * alpha; ctx.fillStyle = "#000";
  ctx.beginPath(); ctx.ellipse(px, cy(trow) + T * 0.32, T * 0.32, T * 0.16, 0, 0, 7); ctx.fill(); ctx.restore();

  drawSprite(IMG.toad, px, py, T * 0.9 * sx, T * 0.9 * sy, rot, false, alpha, FALLBACK_COLORS.toad);
}

/* ===================== HUD / banner / toast ===================== */
function updateHud() {
  $("score").textContent = score;
  $("level").textContent = Math.min(level, TOTAL_LEVELS) + "/" + TOTAL_LEVELS;
  $("flies").textContent = flies;
  $("best").textContent = Math.max(best, score);
  const lv = $("lives"); lv.innerHTML = "";
  for (let i = 0; i < Math.max(0, lives); i++) { const d = document.createElement("div"); d.className = "life"; lv.appendChild(d); }
}
function updateTimebar() {
  const f = $("timefill");
  const pct = Math.max(0, Math.min(1, timeLeft / crossTime));
  f.style.width = (pct * 100) + "%";
  f.classList.toggle("low", pct < 0.3);
}
function showToast(txt, t) { if (!txt) return; toast.txt = txt; toast.t = Math.max(t, 0.6); const el = $("toast"); el.textContent = txt; el.style.opacity = "1"; }
function showBanner(t1, t2, dur) { banner = { t1, t2, t: dur, dur }; $("bannerT").textContent = t1; $("bannerS").textContent = t2 || ""; $("banner").style.display = "block"; }
function hideBanner() { banner.t = 0; $("banner").style.display = "none"; }
function tickDom() {
  $("toast").style.opacity = toast.t > 0 ? "1" : "0";
  if (banner.t > 0) $("banner").style.display = "block"; else $("banner").style.display = "none";
}

/* ===================== main loop ===================== */
const STEP = 1000 / 60;
let acc = 0, last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let delta = now - last; last = now;
  if (delta > 250) delta = 250; // avoid spiral after tab switch
  acc += delta;
  pollGamepad();
  while (acc >= STEP) { update(STEP / 1000); acc -= STEP; }
  render();
  tickDom();
}

/* ===================== input ===================== */
// keyboard (physical codes)
const KEYMAP = {
  ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down",
  ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
};
addEventListener("keydown", (e) => {
  if (e.code === "Escape") { if (mode === "play") openPause(); else if (mode === "pause") resumeGame(); return; }
  if ((e.code === "Space" || e.code === "Enter")) {
    if (mode === "menu") { e.preventDefault(); startGame(); return; }
    if (mode === "over") { e.preventDefault(); startGame(); return; }
  }
  const d = KEYMAP[e.code];
  if (d) { e.preventDefault(); ensureAudio(); tryHop(d); }
});

// on-screen d-pad
function bindHold(id, dir) {
  const el = $(id);
  const fire = (e) => { e.preventDefault(); ensureAudio(); tryHop(dir); };
  el.addEventListener("pointerdown", fire);
}
bindHold("dup", "up"); bindHold("ddown", "down"); bindHold("dleft", "left"); bindHold("dright", "right");

// swipe / tap on the canvas
let sw = null;
canvas.addEventListener("pointerdown", (e) => { ensureAudio(); sw = { x: e.clientX, y: e.clientY, t: performance.now() }; });
canvas.addEventListener("pointerup", (e) => {
  if (!sw) return;
  const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
  const ad = Math.abs(dx), ady = Math.abs(dy);
  if (ad < 24 && ady < 24) { tryHop("up"); } // tap = hop forward
  else if (ad > ady) tryHop(dx > 0 ? "right" : "left");
  else tryHop(dy > 0 ? "down" : "up");
  sw = null;
});

// gamepad
const padPrev = {};
function pollGamepad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const gp of pads) {
    if (!gp) continue;
    const cur = {};
    const b = gp.buttons;
    cur.up = (b[12] && b[12].pressed) || gp.axes[1] < -0.5;
    cur.down = (b[13] && b[13].pressed) || gp.axes[1] > 0.5;
    cur.left = (b[14] && b[14].pressed) || gp.axes[0] < -0.5;
    cur.right = (b[15] && b[15].pressed) || gp.axes[0] > 0.5;
    const start = (b[9] && b[9].pressed) || (b[0] && b[0].pressed);
    for (const d of ["up", "down", "left", "right"]) {
      if (cur[d] && !padPrev[d]) { ensureAudio(); tryHop(d); }
      padPrev[d] = cur[d];
    }
    if (start && !padPrev.start) {
      ensureAudio();
      if (mode === "menu" || mode === "over") startGame();
      else if (mode === "play") openPause();
      else if (mode === "pause") resumeGame();
    }
    padPrev.start = start;
    break;
  }
}

/* ===================== audio unlock + toggles ===================== */
let audioReady = false;
function ensureAudio() {
  if (audioReady) return;
  audioReady = true;
  Sound.init();
  if (Sound.musicEnabled) Sound.startMusic();
}
addEventListener("pointerdown", ensureAudio, { once: false });

function refreshSwitches() {
  for (const id of ["swMusic", "swMusic2"]) setSwitch(id, Sound.musicEnabled);
  for (const id of ["swSfx", "swSfx2"]) setSwitch(id, Sound.sfxEnabled);
}
function setSwitch(id, on) {
  const el = $(id); if (!el) return;
  el.textContent = on ? STR.on : STR.off;
  el.className = on ? "sw-on" : "sw-off";
}
$("swMusic").onclick = $("swMusic2").onclick = () => { Sound.init(); Sound.setMusic(!Sound.musicEnabled); refreshSwitches(); Sound.sfx("click"); };
$("swSfx").onclick = $("swSfx2").onclick = () => { Sound.init(); Sound.setSfx(!Sound.sfxEnabled); refreshSwitches(); Sound.sfx("click"); };

/* ===================== buttons ===================== */
function openPause() { if (mode !== "play") return; setMode("pause"); refreshSwitches(); }
function resumeGame() { if (mode !== "pause") return; setMode("play"); last = performance.now(); }
$("btnStart").onclick = () => { Sound.sfx("click"); startGame(); };
$("btnHow").onclick = () => { Sound.sfx("click"); $("howto").classList.add("show"); };
$("btnHowClose").onclick = () => { Sound.sfx("click"); $("howto").classList.remove("show"); };
$("btnMenu").onclick = () => { Sound.sfx("click"); openPause(); };
$("btnBack").onclick = () => { Sound.sfx("click"); toMenu(); };
$("btnResume").onclick = () => { Sound.sfx("click"); resumeGame(); };
$("btnRestart").onclick = () => { Sound.sfx("click"); startGame(); };
$("btnToMenu").onclick = () => { Sound.sfx("click"); toMenu(); };
$("btnAgain").onclick = () => { Sound.sfx("click"); startGame(); };
$("btnGoMenu").onclick = () => { Sound.sfx("click"); toMenu(); };
$("btnWinAgain").onclick = () => { Sound.sfx("click"); startGame(); };
$("btnWinMenu").onclick = () => { Sound.sfx("click"); toMenu(); };
function toMenu() { setMode("menu"); $("menuBest").textContent = best; }

addEventListener("blur", () => { if (mode === "play") openPause(); });
addEventListener("resize", resize);
addEventListener("orientationchange", () => setTimeout(resize, 200));

/* ===================== start ===================== */
function boot() {
  resize();
  refreshSwitches();
  updateHud();
  $("menuBest").textContent = best;
  setMode("menu");
  $("loading").style.display = "none";
  requestAnimationFrame((t) => { last = t; requestAnimationFrame(frame); });
}
// dev-only helpers (active only with ?dev=1) — used for theme/level verification
if (new URLSearchParams(location.search).has("dev")) {
  window.__dev = {
    setLevel(n) { Sound.init(); level = n; score = 0; lives = 3; winPending = false; newLevelReset(false); setMode("play"); phase = "run"; hideBanner(); },
    win() { score = 12345; showWin(); },
    gameover() { gameOver(); },
    state() { return { mode, phase, level, score, lives, flies, combo, row: toad.row, x: Math.round(toad.x * 100) / 100, shield: toad.shield, anim: !!toad.anim }; },
    hop(d) { tryHop(d); },
    tick(n) { n = n || 1; for (let i = 0; i < n; i++) update(STEP / 1000); return window.__dev.state(); },
    tp(x, row) { toad.x = x; toad.row = row; toad.anim = null; return window.__dev.state(); },
    pads() { return pads.slice(); },
    cols() { return collectibles.map(c => ({ k: c.kind, row: c.row, x: Math.round(c.x * 10) / 10 })); },
    addShield() { toad.shield = true; },
  };
}
loadAssets(() => { buildPatterns(); boot(); });

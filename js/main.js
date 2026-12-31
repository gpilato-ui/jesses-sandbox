// Jesse's Sandbox — Main Game Controller (Touch + Desktop, Sandbox + Play-As + Challenges)
import { SoundEngine } from './audio.js';
import { PhysicsWorld, dist, clamp } from './physics.js';
import {
  STARTER_HEROES, PROP_CATALOG, POWERS,
  loadCustomHeroes, saveCustomHeroes
} from './presets.js';
import { triggerPower, updateTeamAI } from './powers.js';
import { ARENAS, loadArena, ChallengeManager } from './arenas.js';
import { ComicRenderer } from './renderer.js?v=4';
import { HeroForge } from './forge.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

const sfx = new SoundEngine();
const world = new PhysicsWorld(sfx);
const renderer = new ComicRenderer();

// App State
let customHeroes = loadCustomHeroes();
const uiState = {
  tool: 'grab', // 'grab' | 'power' | 'weld' | 'rope' | 'portal' | 'blackhole' | 'freeze' | 'blast' | 'spawnHero' | 'spawnProp'
  spawnHeroId: 'web-striker',
  spawnPropId: 'crate',
  activeTab: 'heroes', // 'heroes' | 'tools' | 'props'
  dockCollapsed: false,
  selectedHeroId: null,
  possessedHeroId: null,
  dragLine: null
};

// Pointer / Drag interaction state
let activePointerId = null;
let dragStartWorld = null;
let dragMoved = false;
let grabbedTarget = null; // { type:'hero', hero, nodeIdx } | { type:'prop', prop }
let pointerWorld = { x: 800, y: 450 };
let prevPointerWorld = { x: 800, y: 450 };
let linkStartAnchor = null;

// Play-As inputs (Keyboard + Touch Joystick)
const keys = new Set();
const joy = { active: false, pointerId: null, cx: 0, cy: 0, dx: 0, dy: 0 };
let jumpHold = false;

// Challenge Manager
const challenges = new ChallengeManager(world, () => renderChallengeHud());

// Hook AI into PhysicsWorld
world.onAiUpdate = (dt) => {
  updateTeamAI(world, dt, uiState.possessedHeroId);
  challenges.step(dt);
};

// Hero Forge Modal
const forge = new HeroForge(document.getElementById('forge-dialog'), (heroCfg, spawnNow) => {
  const idx = customHeroes.findIndex(h => h.id === heroCfg.id);
  if (idx >= 0) customHeroes[idx] = heroCfg;
  else customHeroes.unshift(heroCfg);
  saveCustomHeroes(customHeroes);
  renderDockContent();
  if (spawnNow) {
    const spawned = world.addHero(heroCfg, world.worldW * 0.5 + (Math.random() - 0.5) * 180, 260);
    selectHero(spawned.id);
    world.spawnPopup(spawned.x, spawned.y - 40, 'NEW HERO!', '#facc15', 1.25);
  }
});

function getAllHeroes() {
  return [...customHeroes, ...STARTER_HEROES];
}

function getHeroById(id) {
  return world.heroes.find(h => h.id === id) || null;
}

// ---------- CANVAS RESIZE ----------
let lastCanvasW = 0, lastCanvasH = 0;
function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(1, Math.floor(rect.width * dpr));
  const h = Math.max(1, Math.floor(rect.height * dpr));
  if (w !== lastCanvasW || h !== lastCanvasH) {
    lastCanvasW = w;
    lastCanvasH = h;
    canvas.width = w;
    canvas.height = h;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resizeCanvas);
if (typeof ResizeObserver !== 'undefined') {
  new ResizeObserver(() => resizeCanvas()).observe(document.getElementById('stage-wrap'));
}
resizeCanvas();

function syncWorldAspect() {
  const rect = canvas.getBoundingClientRect();
  if (rect.width > 50 && rect.height > 50) {
    const aspect = rect.width / rect.height;
    world.worldH = 760;
    world.worldW = clamp(Math.round(world.worldH * aspect), 1160, 2100);
  }
}

// ---------- HIT TESTING ----------
function findHeroAt(wx, wy, pad = 42) {
  for (let i = world.heroes.length - 1; i >= 0; i--) {
    const h = world.heroes[i];
    const rs = h.renderScale || h.scale;
    let bestIdx = -1, bestD = pad * rs;
    for (let ni = 0; ni < h.nodes.length; ni++) {
      const n = h.nodes[ni];
      const d = dist(wx, wy, n.x, n.y);
      if (d < bestD) { bestD = d; bestIdx = ni; }
    }
    if (bestIdx !== -1) return { hero: h, nodeIdx: bestIdx };
  }
  return null;
}

function findPropAt(wx, wy, pad = 20) {
  for (let i = world.props.length - 1; i >= 0; i--) {
    const p = world.props[i];
    if (p.dead) continue;
    const c = Math.cos(-p.angle), s = Math.sin(-p.angle);
    const dx = wx - p.x, dy = wy - p.y;
    const lx = dx * c - dy * s;
    const ly = dx * s + dy * c;
    if (Math.abs(lx) <= p.halfW + pad && Math.abs(ly) <= p.halfH + pad) {
      return p;
    }
  }
  return null;
}

function makeAnchorAt(wx, wy) {
  const hHit = findHeroAt(wx, wy, 38);
  if (hHit) return { type: 'hero', heroId: hHit.hero.id, nodeIdx: hHit.nodeIdx };
  const pHit = findPropAt(wx, wy, 18);
  if (pHit) {
    const c = Math.cos(-pHit.angle), s = Math.sin(-pHit.angle);
    const dx = wx - pHit.x, dy = wy - pHit.y;
    return { type: 'prop', propId: pHit.id, lx: dx * c - dy * s, ly: dx * s + dy * c };
  }
  return { type: 'world', x: wx, y: wy };
}

// ---------- SELECTION & POSSESSION ----------
function selectHero(id) {
  uiState.selectedHeroId = id;
  renderHeroInspector();
}

function enterPlayAs(heroId) {
  const h = getHeroById(heroId);
  if (!h) return;
  h.frozen = false;
  h.limp = false;
  if (h.koTimer > 0) h.revive();
  uiState.possessedHeroId = h.id;
  uiState.selectedHeroId = h.id;
  uiState.dockCollapsed = true;
  syncDockCollapse();
  renderHeroInspector();
  renderPlayAsOverlay();
  sfx.pop();
  world.spawnPopup(h.x, h.y - 45, 'PLAYER 1!', '#4ade80', 1.15);
}

function exitPlayAs() {
  const h = getHeroById(uiState.possessedHeroId);
  if (h) { h.moveX = 0; h.moveY = 0; }
  uiState.possessedHeroId = null;
  uiState.dockCollapsed = false;
  syncDockCollapse();
  renderPlayAsOverlay();
  renderHeroInspector();
  updateStatusPill();
}

// ---------- CANVAS POINTER, PINCH-ZOOM & PAN EVENTS ----------
const activePointers = new Map();
let pinchState = null; // { dist, mx, my }

// Prevent iOS Safari from pinching/zooming the outer browser page
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
}

function updateZoomReadout() {
  const btn = document.getElementById('btn-zoom-reset');
  if (btn) btn.textContent = `${Math.round(renderer.camera.zoom * 100)}%`;
}

document.getElementById('btn-zoom-out').addEventListener('click', () => {
  sfx.unlock();
  renderer.setZoom(renderer.camera.zoom - 0.25, undefined, undefined, world);
  updateZoomReadout();
});
document.getElementById('btn-zoom-in').addEventListener('click', () => {
  sfx.unlock();
  renderer.setZoom(renderer.camera.zoom + 0.25, undefined, undefined, world);
  updateZoomReadout();
});
document.getElementById('btn-zoom-reset').addEventListener('click', () => {
  sfx.unlock();
  renderer.resetCamera();
  updateZoomReadout();
});

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const rect = canvas.getBoundingClientRect();
  const sx = e.clientX - rect.left;
  const sy = e.clientY - rect.top;
  const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
  renderer.setZoom(renderer.camera.zoom * factor, sx, sy, world);
  updateZoomReadout();
}, { passive: false });

function getCanvasPoint(e) {
  const rect = canvas.getBoundingClientRect();
  return renderer.screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
}

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('pointerdown', (e) => {
  sfx.unlock();
  const rect = canvas.getBoundingClientRect();
  activePointers.set(e.pointerId, { x: e.clientX - rect.left, y: e.clientY - rect.top });

  // Two-finger Pinch-to-Zoom & Pan! Cancel any single-finger grab/drag cleanly
  if (activePointers.size === 2) {
    const pts = [...activePointers.values()];
    pinchState = {
      dist: Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1,
      mx: (pts[0].x + pts[1].x) * 0.5,
      my: (pts[0].y + pts[1].y) * 0.5
    };
    activePointerId = null;
    grabbedTarget = null;
    linkStartAnchor = null;
    uiState.dragLine = null;
    canvas.setPointerCapture(e.pointerId);
    return;
  }

  const pt = getCanvasPoint(e);
  pointerWorld = pt;
  prevPointerWorld = { ...pt };

  // PLAY-AS MODE: tap/click anywhere on arena aims & fires Power 1 (or right-click Power 2)!
  if (uiState.possessedHeroId) {
    const hero = getHeroById(uiState.possessedHeroId);
    if (hero) {
      hero.aimX = pt.x;
      hero.aimY = pt.y;
      const slot = e.button === 2 ? 2 : 1;
      triggerPower(world, hero, slot, pt.x, pt.y);
      return;
    } else {
      exitPlayAs();
    }
  }

  activePointerId = e.pointerId;
  canvas.setPointerCapture(e.pointerId);
  dragStartWorld = { ...pt };
  dragMoved = false;

  const tool = uiState.tool;

  if (tool === 'spawnHero') {
    const cfg = getAllHeroes().find(h => h.id === uiState.spawnHeroId);
    if (cfg) {
      const h = world.addHero(cfg, pt.x, pt.y);
      selectHero(h.id);
    }
    return;
  }
  if (tool === 'spawnProp') {
    const spec = PROP_CATALOG.find(p => p.id === uiState.spawnPropId);
    if (spec) {
      world.addProp(spec, pt.x, pt.y);
      sfx.pop();
    }
    return;
  }
  if (tool === 'portal') {
    world.placePortal(pt.x, pt.y, 0, -1);
    return;
  }
  if (tool === 'blackhole') {
    world.spawnBlackHole(pt.x, pt.y);
    return;
  }
  if (tool === 'freeze') {
    const hHit = findHeroAt(pt.x, pt.y, 44);
    if (hHit) {
      hHit.hero.frozen = !hHit.hero.frozen;
      sfx.freeze();
      world.spawnPopup(hHit.hero.x, hHit.hero.y - 30, hHit.hero.frozen ? 'FROZEN!' : 'THAWED!', '#38bdf8', 0.95);
      renderHeroInspector();
      return;
    }
    const pHit = findPropAt(pt.x, pt.y, 20);
    if (pHit) {
      pHit.frozen = !pHit.frozen;
      sfx.freeze();
      return;
    }
    return;
  }
  if (tool === 'blast') {
    world.explode(pt.x, pt.y, 210, 26, 48, 'KABOOM!');
    return;
  }
  if (tool === 'power') {
    let hero = getHeroById(uiState.selectedHeroId);
    if (!hero && world.heroes.length > 0) {
      hero = world.heroes.reduce((a, b) => dist(pt.x, pt.y, a.x, a.y) < dist(pt.x, pt.y, b.x, b.y) ? a : b);
      selectHero(hero.id);
    }
    if (hero) {
      uiState.dragLine = { x1: hero.chest.x, y1: hero.chest.y, x2: pt.x, y2: pt.y, color: '#38bdf8' };
    }
    return;
  }
  if (tool === 'weld' || tool === 'rope') {
    linkStartAnchor = makeAnchorAt(pt.x, pt.y);
    uiState.dragLine = {
      x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y,
      color: tool === 'weld' ? '#facc15' : '#ffffff'
    };
    return;
  }

  // Default: GRAB & FLING (God-Hand!)
  const hHit = findHeroAt(pt.x, pt.y, 48);
  if (hHit) {
    grabbedTarget = { type: 'hero', hero: hHit.hero, nodeIdx: hHit.nodeIdx };
    selectHero(hHit.hero.id);
    return;
  }
  const pHit = findPropAt(pt.x, pt.y, 22);
  if (pHit) {
    grabbedTarget = { type: 'prop', prop: pHit };
    return;
  }
  selectHero(null);
});

canvas.addEventListener('pointermove', (e) => {
  const rect = canvas.getBoundingClientRect();
  if (activePointers.has(e.pointerId)) {
    activePointers.set(e.pointerId, { x: e.clientX - rect.left, y: e.clientY - rect.top });
  }

  // Handle two-finger pinch zoom + pan
  if (activePointers.size >= 2 && pinchState) {
    const pts = [...activePointers.values()];
    const newDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
    const newMx = (pts[0].x + pts[1].x) * 0.5;
    const newMy = (pts[0].y + pts[1].y) * 0.5;
    const ratio = newDist / pinchState.dist;
    renderer.panBy(newMx - pinchState.mx, newMy - pinchState.my, world);
    renderer.setZoom(renderer.camera.zoom * ratio, newMx, newMy, world);
    updateZoomReadout();
    pinchState = { dist: newDist, mx: newMx, my: newMy };
    return;
  }

  const pt = getCanvasPoint(e);
  prevPointerWorld = { ...pointerWorld };
  pointerWorld = pt;

  if (uiState.possessedHeroId) {
    const hero = getHeroById(uiState.possessedHeroId);
    if (hero) { hero.aimX = pt.x; hero.aimY = pt.y; }
    return;
  }

  if (e.pointerId !== activePointerId) return;
  if (dragStartWorld && dist(dragStartWorld.x, dragStartWorld.y, pt.x, pt.y) > 10) {
    dragMoved = true;
  }
  if (uiState.dragLine) {
    uiState.dragLine.x2 = pt.x;
    uiState.dragLine.y2 = pt.y;
    if (uiState.tool === 'power') {
      const h = getHeroById(uiState.selectedHeroId);
      if (h) { uiState.dragLine.x1 = h.chest.x; uiState.dragLine.y1 = h.chest.y; }
    }
  }
});

function handlePointerEnd(e) {
  activePointers.delete(e.pointerId);
  if (activePointers.size < 2) pinchState = null;

  if (e.pointerId !== activePointerId) return;
  const pt = getCanvasPoint(e);
  activePointerId = null;

  if (uiState.tool === 'power') {
    const h = getHeroById(uiState.selectedHeroId);
    if (h) triggerPower(world, h, e.button === 2 ? 2 : 1, pt.x, pt.y);
  } else if (uiState.tool === 'weld' && linkStartAnchor) {
    const endAnchor = makeAnchorAt(pt.x, pt.y);
    if (dist(dragStartWorld.x, dragStartWorld.y, pt.x, pt.y) > 16) {
      world.addWeld(linkStartAnchor, endAnchor);
      world.spawnPopup(pt.x, pt.y - 20, 'WELDED!', '#facc15', 0.9);
    }
  } else if (uiState.tool === 'rope' && linkStartAnchor) {
    const endAnchor = makeAnchorAt(pt.x, pt.y);
    if (dist(dragStartWorld.x, dragStartWorld.y, pt.x, pt.y) > 18) {
      world.addRope(linkStartAnchor, endAnchor, { kind: 'rope', color: '#facc15' });
      sfx.thwip();
    }
  } else if (uiState.tool === 'grab' && grabbedTarget && !dragMoved) {
    // Quick tap on rocket thruster toggles it ON/OFF!
    if (grabbedTarget.type === 'prop' && grabbedTarget.prop.material === 'thruster') {
      grabbedTarget.prop.thrusterOn = !grabbedTarget.prop.thrusterOn;
      sfx.pop();
    }
  }

  grabbedTarget = null;
  linkStartAnchor = null;
  uiState.dragLine = null;
}

canvas.addEventListener('pointerup', handlePointerEnd);
canvas.addEventListener('pointercancel', handlePointerEnd);

// Apply smooth spring drag force each physics frame when grabbing
function applyGrabForce() {
  if (!grabbedTarget || activePointerId === null) return;
  const dvx = clamp(pointerWorld.x - prevPointerWorld.x, -30, 30);
  const dvy = clamp(pointerWorld.y - prevPointerWorld.y, -30, 30);

  if (grabbedTarget.type === 'hero') {
    const h = grabbedTarget.hero;
    const node = h.nodes[grabbedTarget.nodeIdx] || h.chest;
    if (h.frozen) {
      const dx = pointerWorld.x - node.x;
      const dy = pointerWorld.y - node.y;
      for (const n of h.nodes) { n.x += dx; n.y += dy; n.ox = n.x; n.oy = n.y; }
    } else {
      const dx = pointerWorld.x - node.x;
      const dy = pointerWorld.y - node.y;
      node.x += dx * 0.42;
      node.y += dy * 0.42;
      node.setVel(clamp(dx * 0.34 + dvx * 0.55, -34, 34), clamp(dy * 0.34 + dvy * 0.55, -34, 34));
      if (Math.hypot(dvx, dvy) > 9) h.knockRagdoll(0.8);
    }
  } else if (grabbedTarget.type === 'prop') {
    const p = grabbedTarget.prop;
    if (p.dead) { grabbedTarget = null; return; }
    if (p.frozen || p.isStaticLike) {
      p.x = pointerWorld.x;
      p.y = pointerWorld.y;
    } else {
      const dx = pointerWorld.x - p.x;
      const dy = pointerWorld.y - p.y;
      p.vx = clamp(dx * 0.32 + dvx * 0.65, -38, 38);
      p.vy = clamp(dy * 0.32 + dvy * 0.65, -38, 38);
      p.va *= 0.85;
    }
  }
}

// ---------- KEYBOARD & VIRTUAL JOYSTICK (PLAY AS) ----------
window.addEventListener('keydown', (e) => {
  if (document.getElementById('forge-dialog').open) return;
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  keys.add(e.code);
  if (e.code === 'Escape' && uiState.possessedHeroId) exitPlayAs();
  if (uiState.possessedHeroId) {
    const hero = getHeroById(uiState.possessedHeroId);
    if (hero) {
      if (e.code === 'KeyQ') triggerPower(world, hero, 1, pointerWorld.x, pointerWorld.y);
      if (e.code === 'KeyE') triggerPower(world, hero, 2, pointerWorld.x, pointerWorld.y);
    }
  }
  if (e.code === 'KeyT') toggleSlowMo();
  if (e.code === 'KeyP') togglePause();
});
window.addEventListener('keyup', (e) => keys.delete(e.code));

function applyPossessedControl() {
  if (!uiState.possessedHeroId) return;
  const hero = getHeroById(uiState.possessedHeroId);
  if (!hero) { exitPlayAs(); return; }

  let mx = joy.active ? joy.dx : 0;
  let my = joy.active ? joy.dy : 0;

  if (keys.has('KeyA') || keys.has('ArrowLeft')) mx = -1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) mx = 1;
  if (keys.has('KeyW') || keys.has('ArrowUp') || keys.has('Space') || jumpHold) my = -1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) my = 1;

  hero.moveX = clamp(mx, -1, 1);
  hero.moveY = clamp(my, -1, 1);
}

// Bind Virtual Joystick & Play-As touch buttons
const joyBase = document.getElementById('joy-base');
const joyStick = document.getElementById('joy-stick');
joyBase.addEventListener('pointerdown', (e) => {
  sfx.unlock();
  joy.active = true;
  joy.pointerId = e.pointerId;
  joyBase.setPointerCapture(e.pointerId);
  const r = joyBase.getBoundingClientRect();
  joy.cx = r.left + r.width * 0.5;
  joy.cy = r.top + r.height * 0.5;
  updateJoy(e.clientX, e.clientY);
});
joyBase.addEventListener('pointermove', (e) => {
  if (!joy.active || e.pointerId !== joy.pointerId) return;
  updateJoy(e.clientX, e.clientY);
});
const endJoy = (e) => {
  if (e.pointerId !== joy.pointerId) return;
  joy.active = false; joy.dx = 0; joy.dy = 0;
  joyStick.style.transform = 'translate(0px, 0px)';
};
joyBase.addEventListener('pointerup', endJoy);
joyBase.addEventListener('pointercancel', endJoy);

function updateJoy(x, y) {
  const maxR = 38;
  const dx = x - joy.cx;
  const dy = y - joy.cy;
  const d = Math.hypot(dx, dy) || 1;
  const clamped = Math.min(maxR, d);
  const nx = (dx / d) * (clamped / maxR);
  const ny = (dy / d) * (clamped / maxR);
  joy.dx = nx;
  joy.dy = ny;
  joyStick.style.transform = `translate(${nx * maxR}px, ${ny * maxR}px)`;
}

const btnJump = document.getElementById('play-jump');
btnJump.addEventListener('pointerdown', () => { sfx.unlock(); jumpHold = true; });
btnJump.addEventListener('pointerup', () => { jumpHold = false; });
btnJump.addEventListener('pointercancel', () => { jumpHold = false; });

document.getElementById('play-p1').addEventListener('pointerdown', () => {
  sfx.unlock();
  const h = getHeroById(uiState.possessedHeroId);
  if (h) triggerPower(world, h, 1, h.chest.x + h.facing * 260, h.chest.y - 30);
});
document.getElementById('play-p2').addEventListener('pointerdown', () => {
  sfx.unlock();
  const h = getHeroById(uiState.possessedHeroId);
  if (h) triggerPower(world, h, 2, h.chest.x + h.facing * 260, h.chest.y - 20);
});
document.getElementById('play-exit').addEventListener('click', exitPlayAs);

// ---------- TOP BAR ACTIONS ----------
function toggleSlowMo() {
  world.slowMo = !world.slowMo;
  sfx.slowmo(world.slowMo);
  document.getElementById('btn-slowmo').classList.toggle('active', world.slowMo);
}
function togglePause() {
  world.paused = !world.paused;
  const b = document.getElementById('btn-pause');
  b.classList.toggle('active', world.paused);
  b.innerHTML = world.paused ? '▶️ <span>PLAY</span>' : '⏸️ <span>PAUSE</span>';
}

document.getElementById('btn-fight').addEventListener('click', () => {
  sfx.unlock();
  world.fightMode = !world.fightMode;
  document.getElementById('btn-fight').classList.toggle('active', world.fightMode);
  if (world.fightMode) {
    sfx.thunder();
    world.spawnPopup(world.worldW * 0.5, 220, 'FIGHT!', '#ef4444', 1.45);
  }
});
document.getElementById('btn-slowmo').addEventListener('click', () => { sfx.unlock(); toggleSlowMo(); });
document.getElementById('btn-pause').addEventListener('click', () => { sfx.unlock(); togglePause(); });
document.getElementById('btn-zerog').addEventListener('click', () => {
  sfx.unlock();
  world.zeroG = !world.zeroG;
  document.getElementById('btn-zerog').classList.toggle('active', world.zeroG);
  world.spawnPopup(world.worldW * 0.5, 220, world.zeroG ? 'ZERO-G!' : 'GRAVITY ON!', '#38bdf8', 1.2);
});
document.getElementById('btn-mute').addEventListener('click', () => {
  sfx.setMuted(!sfx.muted);
  const b = document.getElementById('btn-mute');
  b.textContent = sfx.muted ? '🔇' : '🔊';
  b.classList.toggle('active', sfx.muted);
});
document.getElementById('btn-reset').addEventListener('click', () => {
  sfx.unlock();
  exitPlayAs();
  challenges.stop();
  syncWorldAspect();
  renderer.resetCamera();
  updateZoomReadout();
  loadArena(world, world.arenaId, true);
  selectHero(null);
  world.fightMode = false;
  document.getElementById('btn-fight').classList.remove('active');
});

// Arena & Challenge Popover Menus
const arenaMenu = document.getElementById('arena-menu');
const challengeMenu = document.getElementById('challenge-menu');

document.getElementById('btn-arena').addEventListener('click', (e) => {
  e.stopPropagation();
  challengeMenu.classList.add('hidden');
  arenaMenu.classList.toggle('hidden');
});
document.getElementById('btn-challenges').addEventListener('click', (e) => {
  e.stopPropagation();
  arenaMenu.classList.add('hidden');
  challengeMenu.classList.toggle('hidden');
});
document.addEventListener('click', () => {
  arenaMenu.classList.add('hidden');
  challengeMenu.classList.add('hidden');
});

// Populate Arena Menu
arenaMenu.innerHTML = '';
for (const a of ARENAS) {
  const b = document.createElement('button');
  b.className = 'menu-item';
  b.innerHTML = `<span class="mi-ico">${a.icon}</span><span>${a.name}</span>`;
  b.addEventListener('click', () => {
    sfx.unlock();
    exitPlayAs();
    challenges.stop();
    syncWorldAspect();
    renderer.resetCamera();
    updateZoomReadout();
    loadArena(world, a.id, true);
    world.fightMode = false;
    document.getElementById('btn-fight').classList.remove('active');
    world.spawnPopup(world.worldW * 0.5, 220, a.name.toUpperCase() + '!', '#facc15', 1.3);
    arenaMenu.classList.add('hidden');
  });
  arenaMenu.appendChild(b);
}

// Populate Challenge Menu
const CHALLENGE_OPTS = [
  { id: 'brawl', icon: '⚔️', label: '3v3 Superhero Brawl' },
  { id: 'waves', icon: '🤖', label: 'Robot Wave Survival' },
  { id: 'tower', icon: '🏢', label: 'Twin Tower Smash (30s)' },
  { id: 'boss', icon: '🦾', label: 'Boss Fight: Mega Mech' },
  { id: 'stop', icon: '🎨', label: 'Back to Free Sandbox' }
];
challengeMenu.innerHTML = '';
for (const ch of CHALLENGE_OPTS) {
  const b = document.createElement('button');
  b.className = 'menu-item';
  b.innerHTML = `<span class="mi-ico">${ch.icon}</span><span>${ch.label}</span>`;
  b.addEventListener('click', () => {
    sfx.unlock();
    exitPlayAs();
    syncWorldAspect();
    renderer.resetCamera();
    updateZoomReadout();
    if (ch.id === 'stop') {
      challenges.stop();
      loadArena(world, world.arenaId, true);
      world.fightMode = false;
    } else {
      challenges.start(ch.id);
    }
    document.getElementById('btn-fight').classList.toggle('active', world.fightMode);
    challengeMenu.classList.add('hidden');
  });
  challengeMenu.appendChild(b);
}

// ---------- BOTTOM DOCK (HEROES / TOOLS / PROPS) ----------
const TOOLS = [
  { id: 'grab', icon: '✋', name: 'Grab & Fling', tip: 'Drag & throw anyone' },
  { id: 'power', icon: '⚡', name: 'Aim Power', tip: 'Tap/drag to fire power' },
  { id: 'weld', icon: '🔗', name: 'Weld / Pin', tip: 'Drag A → B to weld' },
  { id: 'rope', icon: '🕸️', name: 'Rope / Web', tip: 'Drag A → B to tie' },
  { id: 'portal', icon: '🌀', name: 'Portal Gun', tip: 'Tap to place portals' },
  { id: 'blackhole', icon: '⚫', name: 'Black Hole', tip: 'Drop gravity vortex' },
  { id: 'freeze', icon: '🧊', name: 'Freeze Pose', tip: 'Tap hero/prop to freeze' },
  { id: 'blast', icon: '💥', name: 'Mega Blast', tip: 'Tap to explode' }
];

document.querySelectorAll('.dock-tab').forEach(btn => {
  btn.addEventListener('click', () => {
    uiState.activeTab = btn.dataset.tab;
    uiState.dockCollapsed = false;
    syncDockCollapse();
    document.querySelectorAll('.dock-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === uiState.activeTab));
    renderDockContent();
  });
});

document.getElementById('dock-toggle').addEventListener('click', () => {
  uiState.dockCollapsed = !uiState.dockCollapsed;
  syncDockCollapse();
});

function syncDockCollapse() {
  const dock = document.getElementById('bottom-dock');
  dock.classList.toggle('collapsed', uiState.dockCollapsed);
  document.getElementById('dock-toggle').textContent = uiState.dockCollapsed ? '▲' : '▼';
}

function setTool(toolId) {
  uiState.tool = toolId;
  renderDockContent();
  updateStatusPill();
}

function updateStatusPill() {
  const pill = document.getElementById('tool-hint');
  if (uiState.possessedHeroId) {
    pill.textContent = '🎮 Tap arena to aim & blast! Move with joystick or WASD';
    return;
  }
  if (uiState.tool === 'spawnHero') {
    const h = getAllHeroes().find(x => x.id === uiState.spawnHeroId);
    pill.textContent = `🦸 Tap anywhere to spawn ${h ? h.name : 'Hero'}!`;
  } else if (uiState.tool === 'spawnProp') {
    const p = PROP_CATALOG.find(x => x.id === uiState.spawnPropId);
    pill.textContent = `📦 Tap anywhere to drop ${p ? p.name : 'Prop'}!`;
  } else {
    const t = TOOLS.find(x => x.id === uiState.tool);
    pill.textContent = t ? `${t.icon} ${t.name} — ${t.tip}` : '';
  }
}

function renderDockContent() {
  const strip = document.getElementById('dock-strip');
  strip.innerHTML = '';

  if (uiState.activeTab === 'heroes') {
    // Prominent Hero Forge Button!
    const forgeCard = document.createElement('button');
    forgeCard.className = 'dock-card forge-cta';
    forgeCard.innerHTML = `<div class="dc-icon">✨</div><div class="dc-name">HERO FORGE</div><div class="dc-sub">Build Your Own!</div>`;
    forgeCard.addEventListener('click', () => { sfx.unlock(); forge.open(null); });
    strip.appendChild(forgeCard);

    for (const h of getAllHeroes()) {
      const active = uiState.tool === 'spawnHero' && uiState.spawnHeroId === h.id;
      const p1 = POWERS[h.power1];
      const card = document.createElement('button');
      card.className = `dock-card ${active ? 'active' : ''} team-${h.team}`;
      card.innerHTML = `
        <div class="dc-swatch" style="background:linear-gradient(135deg, ${h.primaryColor} 55%, ${h.secondaryColor} 55%); border-color:${h.accentColor}">
          <span>${p1 ? p1.icon : '⚡'}</span>
        </div>
        <div class="dc-name">${h.name}</div>
        <div class="dc-sub">${h.custom ? '★ CUSTOM' : (p1 ? p1.short : 'HERO')}</div>
      `;
      card.addEventListener('click', () => {
        sfx.unlock();
        if (uiState.tool === 'spawnHero' && uiState.spawnHeroId === h.id) {
          // Second tap immediately drops hero in arena center!
          const spawned = world.addHero(h, world.worldW * 0.5 + (Math.random() - 0.5) * 260, 260);
          selectHero(spawned.id);
        } else {
          uiState.spawnHeroId = h.id;
          setTool('spawnHero');
        }
      });
      strip.appendChild(card);
    }
  } else if (uiState.activeTab === 'tools') {
    for (const t of TOOLS) {
      const card = document.createElement('button');
      card.className = `dock-card ${uiState.tool === t.id ? 'active' : ''}`;
      card.innerHTML = `<div class="dc-icon">${t.icon}</div><div class="dc-name">${t.name}</div><div class="dc-sub">${t.tip}</div>`;
      card.addEventListener('click', () => { sfx.unlock(); setTool(t.id); });
      strip.appendChild(card);
    }
  } else if (uiState.activeTab === 'props') {
    for (const p of PROP_CATALOG) {
      const active = uiState.tool === 'spawnProp' && uiState.spawnPropId === p.id;
      const card = document.createElement('button');
      card.className = `dock-card ${active ? 'active' : ''}`;
      card.innerHTML = `<div class="dc-icon">${p.icon}</div><div class="dc-name">${p.name}</div><div class="dc-sub">Tap to Drop</div>`;
      card.addEventListener('click', () => {
        sfx.unlock();
        if (uiState.tool === 'spawnProp' && uiState.spawnPropId === p.id) {
          world.addProp(p, world.worldW * 0.5 + (Math.random() - 0.5) * 220, 260);
          sfx.pop();
        } else {
          uiState.spawnPropId = p.id;
          setTool('spawnProp');
        }
      });
      strip.appendChild(card);
    }
  }
  updateStatusPill();
}

// ---------- FLOATING HERO INSPECTOR BAR ----------
function renderHeroInspector() {
  const bar = document.getElementById('hero-inspector');
  const h = getHeroById(uiState.selectedHeroId);
  if (!h || uiState.possessedHeroId) {
    bar.classList.add('hidden');
    return;
  }
  bar.classList.remove('hidden');
  const p1 = POWERS[h.config.power1];
  const p2 = POWERS[h.config.power2];

  bar.innerHTML = `
    <span class="hi-name">${h.name}</span>
    <button class="hi-btn play" id="hi-play">🎮 Play As</button>
    <button class="hi-btn" id="hi-p1">${p1 ? p1.icon : '⚡'} ${p1 ? p1.short : 'P1'}</button>
    <button class="hi-btn" id="hi-p2">${p2 ? p2.icon : '💥'} ${p2 ? p2.short : 'P2'}</button>
    <button class="hi-btn ${h.frozen ? 'on' : ''}" id="hi-freeze">🧊 ${h.frozen ? 'Unfreeze' : 'Freeze'}</button>
    <button class="hi-btn ${h.limp ? 'on' : ''}" id="hi-limp">🫠 ${h.limp ? 'Stand' : 'Limp'}</button>
    <button class="hi-btn" id="hi-remix">🎨 Remix</button>
    <button class="hi-btn danger" id="hi-del" aria-label="Remove Hero">🗑️</button>
  `;

  bar.querySelector('#hi-play').addEventListener('click', () => enterPlayAs(h.id));
  bar.querySelector('#hi-p1').addEventListener('click', () => {
    triggerPower(world, h, 1, h.chest.x + h.facing * 260, h.chest.y - 30);
  });
  bar.querySelector('#hi-p2').addEventListener('click', () => {
    triggerPower(world, h, 2, h.chest.x + h.facing * 260, h.chest.y - 20);
  });
  bar.querySelector('#hi-freeze').addEventListener('click', () => {
    h.frozen = !h.frozen; sfx.freeze(); renderHeroInspector();
  });
  bar.querySelector('#hi-limp').addEventListener('click', () => {
    h.limp = !h.limp; sfx.pop(); renderHeroInspector();
  });
  bar.querySelector('#hi-remix').addEventListener('click', () => forge.open(h.config));
  bar.querySelector('#hi-del').addEventListener('click', () => {
    world.heroes = world.heroes.filter(x => x.id !== h.id);
    selectHero(null);
    sfx.pop();
  });
}

function renderPlayAsOverlay() {
  const ov = document.getElementById('play-overlay');
  const h = getHeroById(uiState.possessedHeroId);
  if (!h) {
    ov.classList.add('hidden');
    return;
  }
  ov.classList.remove('hidden');
  document.getElementById('play-hero-name').textContent = h.name;
  const p1 = POWERS[h.config.power1];
  const p2 = POWERS[h.config.power2];
  document.getElementById('play-p1').innerHTML = `<span class="pb-ico">${p1 ? p1.icon : '⚡'}</span><span class="pb-lbl">${p1 ? p1.short : 'P1'}</span>`;
  document.getElementById('play-p2').innerHTML = `<span class="pb-ico">${p2 ? p2.icon : '💥'}</span><span class="pb-lbl">${p2 ? p2.short : 'P2'}</span>`;
  document.getElementById('play-jump').innerHTML = `<span class="pb-ico">${h.canFly ? '🚀' : '⬆️'}</span><span class="pb-lbl">${h.canFly ? 'FLY' : 'JUMP'}</span>`;
  updateStatusPill();
}

function renderChallengeHud() {
  const pill = document.getElementById('challenge-hud');
  const txt = challenges.getHudSummary();
  if (!txt) {
    pill.classList.add('hidden');
  } else {
    pill.classList.remove('hidden');
    pill.textContent = txt;
  }
  const banner = document.getElementById('challenge-banner');
  if (challenges.bannerTimer > 0 && challenges.banner) {
    banner.textContent = challenges.banner;
    banner.classList.remove('hidden');
  } else {
    banner.classList.add('hidden');
  }
}

// ---------- BOOT & MAIN LOOP ----------
renderDockContent();
resizeCanvas();
syncWorldAspect();
loadArena(world, 'city', true);
updateZoomReadout();

// Expose tiny debug hook for automated QA
window.__JESSE_SANDBOX__ = { world, uiState, challenges, loadArena, enterPlayAs, exitPlayAs, triggerPower };

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;

  resizeCanvas();
  applyGrabForce();
  applyPossessedControl();
  world.step(dt);

  const rect = canvas.getBoundingClientRect();
  renderer.render(ctx, rect.width, rect.height, world, uiState);

  if (challenges.active || challenges.bannerTimer > 0) {
    renderChallengeHud();
  }

  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

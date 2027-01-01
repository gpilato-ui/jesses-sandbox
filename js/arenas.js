// 4 Sprawling Circular Multi-District Arenas (4800px wide!) + Optional Quick Challenges
import { PROP_CATALOG, STARTER_HEROES } from './presets.js';

function propSpec(id) {
  return PROP_CATALOG.find(p => p.id === id);
}

function heroSpec(id) {
  return STARTER_HEROES.find(h => h.id === id);
}

export const ARENAS = [
  { id: 'city', name: 'Infinite Metro City', icon: '🏙️', gravity: 0.58, openPit: false },
  { id: 'lab', name: 'Mega Hero Lab', icon: '🔬', gravity: 0.58, openPit: false },
  { id: 'carrier', name: 'Sky Carrier Fleet', icon: '✈️', gravity: 0.56, openPit: true },
  { id: 'moon', name: 'Lunar Horizon', icon: '🌙', gravity: 0.19, openPit: false }
];

export function buildGlassTower(world, cx, floorY, stories = 3) {
  const glass = propSpec('glass');
  const concrete = propSpec('concrete');
  const barrel = propSpec('barrel');
  const crate = propSpec('crate');

  for (let s = 0; s < stories; s++) {
    const levelBase = floorY - s * (glass.h + concrete.h);
    world.addProp(glass, cx - 52, levelBase - glass.h * 0.5);
    world.addProp(glass, cx + 52, levelBase - glass.h * 0.5);
    world.addProp(concrete, cx - 38, levelBase - glass.h - concrete.h * 0.5);
    world.addProp(concrete, cx + 38, levelBase - glass.h - concrete.h * 0.5);
    if (s % 2 === 0) {
      world.addProp(barrel, cx, levelBase - barrel.h * 0.5);
    } else {
      world.addProp(crate, cx, levelBase - crate.h * 0.5);
    }
  }
}

export function loadArena(world, arenaId, withStarterCast = true) {
  const meta = ARENAS.find(a => a.id === arenaId) || ARENAS[0];
  world.clearDynamic();
  world.worldW = 4800;
  world.worldH = 820;
  world.circular = true;
  world.arenaId = meta.id;
  world.arenaName = meta.name;
  world.baseGravity = meta.gravity;
  world.gravity = meta.gravity;
  world.hasOpenPit = meta.openPit;
  world.platforms = [];

  const W = world.worldW;
  const H = world.worldH;
  const C = W * 0.5; // 2400 = Downtown starting center!

  if (meta.id === 'city') {
    // Continuous endless street around the entire circular city
    world.platforms.push({ x: -200, y: H - 64, w: W + 400, h: 120, kind: 'ground' });

    // --- DISTRICT 1: DOWNTOWN CENTER (x = 1800..3000, camera starts at 2400) ---
    world.platforms.push({ x: C - 620, y: H - 245, w: 230, h: 185, kind: 'roof' });
    world.platforms.push({ x: C + 390, y: H - 265, w: 230, h: 205, kind: 'roof' });
    world.platforms.push({ x: C - 440, y: 120, w: 260, h: 24, kind: 'girder' });
    world.platforms.push({ x: C - 130, y: 85, w: 260, h: 24, kind: 'girder' });
    world.platforms.push({ x: C + 180, y: 125, w: 260, h: 24, kind: 'girder' });

    buildGlassTower(world, C, H - 64, 3);
    world.addProp(propSpec('car'), C - 255, H - 96);
    world.addProp(propSpec('car'), C + 255, H - 96);
    world.addProp(propSpec('barrel'), C - 455, H - 275);
    world.addProp(propSpec('crate'), C + 455, H - 295);

    // --- DISTRICT 2: WEST CONSTRUCTION CRANE YARD (x = 700..1700) ---
    world.platforms.push({ x: 860, y: H - 210, w: 260, h: 150, kind: 'roof' });
    world.platforms.push({ x: 760, y: 150, w: 340, h: 24, kind: 'girder' });
    world.platforms.push({ x: 1240, y: 110, w: 340, h: 24, kind: 'girder' });
    buildGlassTower(world, 1340, H - 64, 2);
    world.addProp(propSpec('wrecking'), 1170, H - 102);
    world.addProp(propSpec('bounce'), 1530, H - 76);
    world.addProp(propSpec('barrel'), 960, H - 240);
    world.addProp(propSpec('car'), 640, H - 96);

    // --- DISTRICT 3: EAST MIDTOWN PLAZA & ROOFTOPS (x = 3100..4100) ---
    world.platforms.push({ x: 3320, y: H - 310, w: 240, h: 250, kind: 'roof' });
    world.platforms.push({ x: 3780, y: H - 220, w: 260, h: 160, kind: 'roof' });
    world.platforms.push({ x: 3180, y: 105, w: 320, h: 24, kind: 'girder' });
    world.platforms.push({ x: 3650, y: 145, w: 320, h: 24, kind: 'girder' });
    buildGlassTower(world, 3650, H - 64, 2);
    world.addProp(propSpec('bounce'), 3200, H - 76);
    world.addProp(propSpec('car'), 4160, H - 96);
    world.addProp(propSpec('barrel'), 3440, H - 340);

    // --- DISTRICT 4: EXPRESS HIGHWAY OVERPASS (wraps seamlessly at x = 0 / 4800!) ---
    world.platforms.push({ x: 180, y: H - 235, w: 360, h: 26, kind: 'girder' });
    world.platforms.push({ x: 4280, y: H - 235, w: 360, h: 26, kind: 'girder' });
    world.addProp(propSpec('car'), 340, H - 266);
    world.addProp(propSpec('thruster'), 4440, H - 260);
    world.addProp(propSpec('barrel'), 230, H - 96);

    if (withStarterCast) {
      // Downtown main cast
      world.addHero(heroSpec('web-striker'), C - 320, H - 150);
      world.addHero(heroSpec('iron-nova'), C - 510, H - 335);
      world.addHero(heroSpec('drone-bot'), C + 320, H - 150);
      world.addHero(heroSpec('venom-fang'), C + 510, H - 355);
      // Outlying city heroes to discover when scrolling left/right!
      world.addHero(heroSpec('gamma-titan'), 1180, H - 170);
      world.addHero(heroSpec('thunderlord'), 3440, H - 400);
    }
  } else if (meta.id === 'lab') {
    world.platforms.push({ x: -200, y: H - 64, w: W + 400, h: 120, kind: 'ground' });
    for (const bx of [800, 2400, 4000]) {
      world.platforms.push({ x: bx - 520, y: H - 245, w: 235, h: 24, kind: 'girder' });
      world.platforms.push({ x: bx + 285, y: H - 245, w: 235, h: 24, kind: 'girder' });
      world.platforms.push({ x: bx - 220, y: 150, w: 440, h: 22, kind: 'girder' });
      world.addProp(propSpec('bounce'), bx - 310, H - 76);
      world.addProp(propSpec('bounce'), bx + 310, H - 76);
      buildGlassTower(world, bx, H - 64, 2);
      world.addProp(propSpec('crate'), bx - 410, H - 275);
      world.addProp(propSpec('barrel'), bx + 410, H - 275);
    }
    world.addProp(propSpec('thruster'), C - 160, H - 88);

    if (withStarterCast) {
      world.addHero(heroSpec('thunderlord'), C - 400, H - 155);
      world.addHero(heroSpec('gamma-titan'), C - 220, H - 175);
      world.addHero(heroSpec('crash-dummy'), C, H - 380);
      world.addHero(heroSpec('drone-bot'), C + 360, H - 155);
      world.addHero(heroSpec('star-sentinel'), 800, H - 380);
      world.addHero(heroSpec('solar-optic'), 4000, H - 380);
    }
  } else if (meta.id === 'carrier') {
    // Three giant floating Sky Carrier decks linked by sky gaps!
    for (const cx of [850, 2400, 3950]) {
      world.platforms.push({ x: cx - 500, y: H - 92, w: 1000, h: 46, kind: 'roof' });
      world.platforms.push({ x: cx - 420, y: 130, w: 280, h: 24, kind: 'girder' });
      world.platforms.push({ x: cx + 140, y: 130, w: 280, h: 24, kind: 'girder' });
      world.platforms.push({ x: cx - 155, y: H - 280, w: 310, h: 24, kind: 'girder' });
      world.addProp(propSpec('barrel'), cx - 280, H - 124);
      world.addProp(propSpec('barrel'), cx + 280, H - 124);
      world.addProp(propSpec('crate'), cx - 50, H - 310);
      world.addProp(propSpec('crate'), cx + 50, H - 310);
      world.addProp(propSpec('car'), cx + 140, H - 124);
    }

    if (withStarterCast) {
      world.addHero(heroSpec('star-sentinel'), C - 340, H - 180);
      world.addHero(heroSpec('solar-optic'), C, H - 375);
      world.addHero(heroSpec('drone-bot'), C + 320, H - 180);
      world.addHero(heroSpec('iron-nova'), 850, H - 180);
      world.addHero(heroSpec('venom-fang'), 3950, H - 180);
    }
  } else if (meta.id === 'moon') {
    world.platforms.push({ x: -200, y: H - 64, w: W + 400, h: 120, kind: 'ground' });
    for (const mx of [900, 2400, 3900]) {
      world.platforms.push({ x: mx - 540, y: H - 220, w: 220, h: 30, kind: 'roof' });
      world.platforms.push({ x: mx + 320, y: H - 220, w: 220, h: 30, kind: 'roof' });
      world.platforms.push({ x: mx - 240, y: 135, w: 480, h: 20, kind: 'girder' });
      buildGlassTower(world, mx, H - 64, 3);
      world.addProp(propSpec('wrecking'), mx - 230, H - 102);
      world.addProp(propSpec('barrel'), mx + 260, H - 94);
      world.addProp(propSpec('bounce'), mx - 350, H - 76);
    }

    if (withStarterCast) {
      world.addHero(heroSpec('portal-mage'), C - 430, H - 310);
      world.addHero(heroSpec('cryo-zero'), C - 240, H - 155);
      world.addHero(heroSpec('venom-fang'), C + 430, H - 320);
      world.addHero(heroSpec('web-striker'), 900, H - 460);
    }
  }
}

// ---------- QUICK CHALLENGES MANAGER ----------
export class ChallengeManager {
  constructor(world, onUpdateUI) {
    this.world = world;
    this.onUpdateUI = onUpdateUI;
    this.active = null;
    this.score = 0;
    this.wave = 0;
    this.timer = 0;
    this.banner = '';
    this.bannerTimer = 0;

    world.onHeroKO = (hero) => this._handleHeroKO(hero);
    world.onPropDestroyed = (prop) => this._handlePropDestroyed(prop);
  }

  stop() {
    this.active = null;
    this.banner = '';
    this.onUpdateUI();
  }

  start(mode) {
    const w = this.world;
    const C = w.worldW * 0.5;
    const H = w.worldH;
    this.active = mode;
    this.score = 0;
    this.wave = 1;
    this.timer = 30;
    this.bannerTimer = 2.4;

    if (mode === 'brawl') {
      loadArena(w, w.arenaId, false);
      const y = H - 165;
      w.addHero(heroSpec('web-striker'), C - 380, y);
      w.addHero(heroSpec('iron-nova'), C - 280, y - 90);
      w.addHero(heroSpec('thunderlord'), C - 180, y);
      w.addHero(heroSpec('venom-fang'), C + 180, y);
      w.addHero(heroSpec('drone-bot'), C + 280, y - 90);
      w.addHero(heroSpec('drone-bot'), C + 380, y);
      w.fightMode = true;
      this.banner = '3v3 SUPERHERO BRAWL!';
    } else if (mode === 'waves') {
      loadArena(w, w.arenaId, false);
      const y = H - 165;
      w.addHero(heroSpec('iron-nova'), C - 280, y);
      w.addHero(heroSpec('web-striker'), C - 170, y);
      w.fightMode = true;
      this._spawnWave(1);
      this.banner = 'ROBOT WAVE 1!';
    } else if (mode === 'tower') {
      loadArena(w, 'city', false);
      const floorY = H - 64;
      buildGlassTower(w, C - 115, floorY, 3);
      buildGlassTower(w, C + 115, floorY, 3);
      w.addHero(heroSpec('gamma-titan'), C - 360, floorY - 140);
      w.addHero(heroSpec('thunderlord'), C - 240, floorY - 120);
      w.addHero(heroSpec('drone-bot'), C - 115, floorY - 470);
      w.addHero(heroSpec('drone-bot'), C + 115, floorY - 470);
      w.fightMode = false;
      this.timer = 30;
      this.banner = 'SMASH THE TWIN TOWERS! (30s)';
    } else if (mode === 'boss') {
      loadArena(w, w.arenaId, false);
      const y = H - 175;
      w.addHero(heroSpec('iron-nova'), C - 340, y - 60);
      w.addHero(heroSpec('gamma-titan'), C - 220, y);
      w.addHero(heroSpec('star-sentinel'), C - 110, y);
      w.addHero(heroSpec('mega-mech'), C + 280, y - 50);
      w.addHero(heroSpec('drone-bot'), C + 420, y - 120);
      w.fightMode = true;
      this.banner = 'BOSS FIGHT: MEGA MECH!';
    }

    w.sfx.thunder();
    this.onUpdateUI();
  }

  _spawnWave(num) {
    const w = this.world;
    const C = w.worldW * 0.5;
    const count = Math.min(6, 2 + num);
    for (let i = 0; i < count; i++) {
      const bot = w.addHero(heroSpec(num >= 3 && i === 0 ? 'venom-fang' : 'drone-bot'), C + 220 + (i % 3) * 125, 170 + Math.floor(i / 3) * 120);
      bot.team = 'villain';
    }
  }

  _handleHeroKO(hero) {
    if (!this.active) return;
    if (hero.team === 'villain') {
      this.score += hero.isBoss ? 10 : 1;
      if (this.active === 'boss' && hero.isBoss) {
        this.banner = 'VICTORY! MEGA MECH SHATTERED!';
        this.bannerTimer = 4.0;
      }
    }
    if (this.active === 'brawl') {
      const heroesLeft = this.world.heroes.filter(h => h.team === 'hero' && !h.dead).length;
      const villainsLeft = this.world.heroes.filter(h => h.team === 'villain' && !h.dead).length;
      if (villainsLeft === 0 && heroesLeft > 0) {
        this.banner = '🦸 HEROES WIN!';
        this.bannerTimer = 3.5;
      } else if (heroesLeft === 0 && villainsLeft > 0) {
        this.banner = '😈 VILLAINS WIN!';
        this.bannerTimer = 3.5;
      }
    }
    this.onUpdateUI();
  }

  _handlePropDestroyed() {
    if (this.active === 'tower') {
      this.score++;
      this.onUpdateUI();
    }
  }

  step(dt) {
    if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    if (!this.active) return;

    if (this.active === 'waves') {
      const villainsAlive = this.world.heroes.filter(h => h.team === 'villain' && !h.dead).length;
      if (villainsAlive === 0) {
        this.wave++;
        this._spawnWave(this.wave);
        this.banner = `ROBOT WAVE ${this.wave}!`;
        this.bannerTimer = 2.2;
        this.world.sfx.thunder();
        this.onUpdateUI();
      }
    } else if (this.active === 'tower') {
      if (this.timer > 0) {
        this.timer = Math.max(0, this.timer - dt);
        if (this.timer <= 0) {
          this.banner = `TIME UP! ${this.score} BLOCKS SMASHED!`;
          this.bannerTimer = 4.0;
          this.onUpdateUI();
        }
      }
    }
  }

  getHudSummary() {
    if (!this.active) return null;
    if (this.active === 'waves') return `🤖 Wave ${this.wave} • KOs: ${this.score}`;
    if (this.active === 'tower') return `🏢 Smashed: ${this.score} • ${Math.ceil(this.timer)}s`;
    if (this.active === 'boss') {
      const boss = this.world.heroes.find(h => h.isBoss && !h.dead);
      if (!boss) return `🏆 BOSS DEFEATED!`;
      return `🦾 BOSS HP: ${Math.ceil(boss.hp)}/${boss.maxHp}`;
    }
    if (this.active === 'brawl') {
      const heroes = this.world.heroes.filter(h => h.team === 'hero').length;
      const villains = this.world.heroes.filter(h => h.team === 'villain').length;
      return `⚔️ Heroes ${heroes} vs Villains ${villains}`;
    }
    return null;
  }
}

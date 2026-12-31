// 4 Playable Arenas + Optional Quick Challenges (proportioned for heroic 1360x780 framing)
import { PROP_CATALOG, STARTER_HEROES } from './presets.js';

function propSpec(id) {
  return PROP_CATALOG.find(p => p.id === id);
}

function heroSpec(id) {
  return STARTER_HEROES.find(h => h.id === id);
}

export const ARENAS = [
  { id: 'city', name: 'Metro City', icon: '🏙️', gravity: 0.58, openPit: false },
  { id: 'lab', name: 'Hero Lab', icon: '🔬', gravity: 0.58, openPit: false },
  { id: 'carrier', name: 'Sky Carrier', icon: '✈️', gravity: 0.56, openPit: true },
  { id: 'moon', name: 'Lunar Crater', icon: '🌙', gravity: 0.19, openPit: false }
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
  world.arenaId = meta.id;
  world.arenaName = meta.name;
  world.baseGravity = meta.gravity;
  world.gravity = meta.gravity;
  world.hasOpenPit = meta.openPit;
  world.platforms = [];

  const W = world.worldW;
  const H = world.worldH;

  if (meta.id === 'city') {
    // Street floor
    world.platforms.push({ x: 0, y: H - 64, w: W, h: 90, kind: 'ground' });
    // Flanking rooftops
    world.platforms.push({ x: 0, y: H - 235, w: 235, h: 175, kind: 'roof' });
    world.platforms.push({ x: W - 235, y: H - 255, w: 235, h: 195, kind: 'roof' });
    // Overhead steel construction girders for awesome Web-Swinging!
    world.platforms.push({ x: 220, y: 125, w: 260, h: 24, kind: 'girder' });
    world.platforms.push({ x: W * 0.5 - 135, y: 95, w: 270, h: 24, kind: 'girder' });
    world.platforms.push({ x: W - 480, y: 130, w: 260, h: 24, kind: 'girder' });

    // Central destructible glass-and-concrete skyscraper
    buildGlassTower(world, W * 0.5, H - 64, 3);
    // City cars & street props
    world.addProp(propSpec('car'), W * 0.5 - 260, H - 96);
    world.addProp(propSpec('car'), W * 0.5 + 260, H - 96);
    world.addProp(propSpec('barrel'), 175, H - 265);
    world.addProp(propSpec('crate'), W - 175, H - 285);

    if (withStarterCast) {
      world.addHero(heroSpec('web-striker'), 310, H - 150);
      world.addHero(heroSpec('iron-nova'), 105, H - 320);
      world.addHero(heroSpec('drone-bot'), W - 310, H - 150);
      world.addHero(heroSpec('venom-fang'), W - 105, H - 350);
    }
  } else if (meta.id === 'lab') {
    world.platforms.push({ x: 0, y: H - 64, w: W, h: 90, kind: 'ground' });
    world.platforms.push({ x: 65, y: H - 235, w: 235, h: 24, kind: 'girder' });
    world.platforms.push({ x: W - 300, y: H - 235, w: 235, h: 24, kind: 'girder' });
    world.platforms.push({ x: W * 0.5 - 220, y: 155, w: 440, h: 22, kind: 'girder' });

    world.addProp(propSpec('bounce'), 360, H - 76);
    world.addProp(propSpec('bounce'), W - 360, H - 76);

    buildGlassTower(world, W * 0.5, H - 64, 2);
    world.addProp(propSpec('crate'), 160, H - 265);
    world.addProp(propSpec('barrel'), W - 160, H - 265);
    world.addProp(propSpec('thruster'), W * 0.5 - 150, H - 88);

    if (withStarterCast) {
      world.addHero(heroSpec('thunderlord'), 220, H - 155);
      world.addHero(heroSpec('gamma-titan'), 470, H - 175);
      world.addHero(heroSpec('crash-dummy'), W * 0.5, H - 380);
      world.addHero(heroSpec('drone-bot'), W - 240, H - 155);
    }
  } else if (meta.id === 'carrier') {
    world.platforms.push({ x: 175, y: H - 90, w: W - 350, h: 46, kind: 'roof' });
    world.platforms.push({ x: 250, y: 130, w: 280, h: 24, kind: 'girder' });
    world.platforms.push({ x: W - 530, y: 130, w: 280, h: 24, kind: 'girder' });
    world.platforms.push({ x: W * 0.5 - 155, y: H - 275, w: 310, h: 24, kind: 'girder' });

    world.addProp(propSpec('barrel'), 390, H - 120);
    world.addProp(propSpec('barrel'), W - 390, H - 120);
    world.addProp(propSpec('crate'), W * 0.5 - 50, H - 305);
    world.addProp(propSpec('crate'), W * 0.5 + 50, H - 305);
    world.addProp(propSpec('car'), W * 0.5 + 140, H - 122);

    if (withStarterCast) {
      world.addHero(heroSpec('star-sentinel'), 310, H - 180);
      world.addHero(heroSpec('solar-optic'), W * 0.5, H - 375);
      world.addHero(heroSpec('drone-bot'), W - 320, H - 180);
      world.addHero(heroSpec('drone-bot'), W - 230, H - 180);
    }
  } else if (meta.id === 'moon') {
    world.platforms.push({ x: 0, y: H - 64, w: W, h: 90, kind: 'ground' });
    world.platforms.push({ x: 50, y: H - 220, w: 220, h: 30, kind: 'roof' });
    world.platforms.push({ x: W - 270, y: H - 220, w: 220, h: 30, kind: 'roof' });
    world.platforms.push({ x: W * 0.5 - 240, y: 135, w: 480, h: 20, kind: 'girder' });

    buildGlassTower(world, W * 0.5, H - 64, 3);
    world.addProp(propSpec('wrecking'), 450, H - 102);
    world.addProp(propSpec('barrel'), W - 380, H - 94);
    world.addProp(propSpec('bounce'), 315, H - 76);

    if (withStarterCast) {
      world.addHero(heroSpec('portal-mage'), 160, H - 310);
      world.addHero(heroSpec('cryo-zero'), 390, H - 155);
      world.addHero(heroSpec('venom-fang'), W - 160, H - 320);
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
    const W = w.worldW;
    const H = w.worldH;
    this.active = mode;
    this.score = 0;
    this.wave = 1;
    this.timer = 30;
    this.bannerTimer = 2.4;

    if (mode === 'brawl') {
      loadArena(w, w.arenaId, false);
      const y = H - 165;
      w.addHero(heroSpec('web-striker'), 270, y);
      w.addHero(heroSpec('iron-nova'), 370, y - 90);
      w.addHero(heroSpec('thunderlord'), 470, y);
      w.addHero(heroSpec('venom-fang'), W - 470, y);
      w.addHero(heroSpec('drone-bot'), W - 370, y - 90);
      w.addHero(heroSpec('drone-bot'), W - 270, y);
      w.fightMode = true;
      this.banner = '3v3 SUPERHERO BRAWL!';
    } else if (mode === 'waves') {
      loadArena(w, w.arenaId, false);
      const y = H - 165;
      w.addHero(heroSpec('iron-nova'), 350, y);
      w.addHero(heroSpec('web-striker'), 460, y);
      w.fightMode = true;
      this._spawnWave(1);
      this.banner = 'ROBOT WAVE 1!';
    } else if (mode === 'tower') {
      loadArena(w, 'city', false);
      const floorY = H - 64;
      buildGlassTower(w, W * 0.5 - 105, floorY, 3);
      buildGlassTower(w, W * 0.5 + 105, floorY, 3);
      w.addHero(heroSpec('gamma-titan'), 300, floorY - 140);
      w.addHero(heroSpec('thunderlord'), 430, floorY - 120);
      w.addHero(heroSpec('drone-bot'), W * 0.5 - 105, floorY - 470);
      w.addHero(heroSpec('drone-bot'), W * 0.5 + 105, floorY - 470);
      w.fightMode = false;
      this.timer = 30;
      this.banner = 'SMASH THE TWIN TOWERS! (30s)';
    } else if (mode === 'boss') {
      loadArena(w, w.arenaId, false);
      const y = H - 175;
      w.addHero(heroSpec('iron-nova'), 290, y - 60);
      w.addHero(heroSpec('gamma-titan'), 410, y);
      w.addHero(heroSpec('star-sentinel'), 520, y);
      w.addHero(heroSpec('mega-mech'), W - 340, y - 50);
      w.addHero(heroSpec('drone-bot'), W - 200, y - 120);
      w.fightMode = true;
      this.banner = 'BOSS FIGHT: MEGA MECH!';
    }

    w.sfx.thunder();
    this.onUpdateUI();
  }

  _spawnWave(num) {
    const w = this.world;
    const count = Math.min(6, 2 + num);
    for (let i = 0; i < count; i++) {
      const bot = w.addHero(heroSpec(num >= 3 && i === 0 ? 'venom-fang' : 'drone-bot'), w.worldW - 420 + (i % 3) * 130, 170 + Math.floor(i / 3) * 120);
      bot.team = 'villain';
    }
  }

  _handleHeroKO(hero) {
    if (!this.active) return;
    if (hero.team === 'villain') {
      this.score += hero.isBoss ? 10 : 1;
      hero.dead = true;
      this.world.explode(hero.chest.x, hero.chest.y, 140, 16, 0, hero.isBoss ? 'BOSS DEFEATED!' : 'BOT SMASHED!');
      if (this.active === 'boss' && hero.isBoss) {
        this.banner = 'VICTORY! MEGA MECH DEFEATED!';
        this.bannerTimer = 4.0;
      }
      this.onUpdateUI();
    }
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

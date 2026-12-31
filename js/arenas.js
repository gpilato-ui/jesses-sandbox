// 4 Playable Comic Arenas + Optional Quick Challenges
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
    // Two glass panes supporting a concrete slab
    world.addProp(glass, cx - 54, levelBase - glass.h * 0.5);
    world.addProp(glass, cx + 54, levelBase - glass.h * 0.5);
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
    world.platforms.push({ x: 0, y: H - 250, w: 280, h: 190, kind: 'roof' });
    world.platforms.push({ x: W - 280, y: H - 280, w: 280, h: 220, kind: 'roof' });
    // Overhead steel construction girders for awesome Web-Swinging!
    world.platforms.push({ x: 260, y: 150, w: 300, h: 24, kind: 'girder' });
    world.platforms.push({ x: 670, y: 115, w: 280, h: 24, kind: 'girder' });
    world.platforms.push({ x: 1060, y: 160, w: 290, h: 24, kind: 'girder' });

    // Central destructible glass-and-concrete skyscraper
    buildGlassTower(world, 800, H - 64, 3);
    // City cars & street props
    world.addProp(propSpec('car'), 470, H - 96);
    world.addProp(propSpec('car'), 1120, H - 96);
    world.addProp(propSpec('barrel'), 180, H - 280);
    world.addProp(propSpec('crate'), 1380, H - 310);

    if (withStarterCast) {
      world.addHero(heroSpec('web-striker'), 350, H - 130);
      world.addHero(heroSpec('iron-nova'), 135, H - 315);
      world.addHero(heroSpec('drone-bot'), 1180, H - 130);
      world.addHero(heroSpec('venom-fang'), W - 140, H - 345);
    }
  } else if (meta.id === 'lab') {
    // High-tech testing floor & stepped test decks
    world.platforms.push({ x: 0, y: H - 64, w: W, h: 90, kind: 'ground' });
    world.platforms.push({ x: 90, y: H - 240, w: 260, h: 24, kind: 'girder' });
    world.platforms.push({ x: W - 350, y: H - 240, w: 260, h: 24, kind: 'girder' });
    world.platforms.push({ x: 560, y: 185, w: 480, h: 22, kind: 'girder' });

    // Built-in Bounce Pads!
    world.addProp(propSpec('bounce'), 420, H - 76);
    world.addProp(propSpec('bounce'), 1180, H - 76);

    // Stacked test targets
    buildGlassTower(world, 800, H - 64, 2);
    world.addProp(propSpec('crate'), 200, H - 270);
    world.addProp(propSpec('barrel'), 1380, H - 270);
    world.addProp(propSpec('thruster'), 650, H - 90);

    if (withStarterCast) {
      world.addHero(heroSpec('thunderlord'), 240, H - 130);
      world.addHero(heroSpec('gamma-titan'), 540, H - 145);
      world.addHero(heroSpec('crash-dummy'), 800, H - 350);
      world.addHero(heroSpec('drone-bot'), 1280, H - 130);
    }
  } else if (meta.id === 'carrier') {
    // Flying Carrier Deck with OPEN SKY EDGES on left & right!
    world.platforms.push({ x: 220, y: H - 95, w: W - 440, h: 48, kind: 'roof' });
    // Overhead radar tower truss + flight wings
    world.platforms.push({ x: 320, y: 155, w: 320, h: 24, kind: 'girder' });
    world.platforms.push({ x: 960, y: 155, w: 320, h: 24, kind: 'girder' });
    world.platforms.push({ x: 640, y: H - 290, w: 320, h: 24, kind: 'girder' });

    world.addProp(propSpec('barrel'), 460, H - 125);
    world.addProp(propSpec('barrel'), 1140, H - 125);
    world.addProp(propSpec('crate'), 750, H - 320);
    world.addProp(propSpec('crate'), 850, H - 320);
    world.addProp(propSpec('car'), 940, H - 130);

    if (withStarterCast) {
      world.addHero(heroSpec('star-sentinel'), 410, H - 165);
      world.addHero(heroSpec('solar-optic'), 790, H - 355);
      world.addHero(heroSpec('drone-bot'), 1090, H - 165);
      world.addHero(heroSpec('drone-bot'), 1210, H - 165);
    }
  } else if (meta.id === 'moon') {
    // Low-gravity crater ledges
    world.platforms.push({ x: 0, y: H - 64, w: W, h: 90, kind: 'ground' });
    world.platforms.push({ x: 60, y: H - 220, w: 240, h: 32, kind: 'roof' });
    world.platforms.push({ x: W - 300, y: H - 220, w: 240, h: 32, kind: 'roof' });
    world.platforms.push({ x: 520, y: 160, w: 560, h: 20, kind: 'girder' });

    // Moon-base glass outpost
    buildGlassTower(world, 800, H - 64, 3);
    world.addProp(propSpec('wrecking'), 510, H - 105);
    world.addProp(propSpec('barrel'), 1120, H - 96);
    world.addProp(propSpec('bounce'), 360, H - 76);

    if (withStarterCast) {
      world.addHero(heroSpec('portal-mage'), 180, H - 285);
      world.addHero(heroSpec('cryo-zero'), 430, H - 140);
      world.addHero(heroSpec('venom-fang'), W - 180, H - 285);
    }
  }
}

// ---------- QUICK CHALLENGES MANAGER ----------
export class ChallengeManager {
  constructor(world, onUpdateUI) {
    this.world = world;
    this.onUpdateUI = onUpdateUI;
    this.active = null; // null | 'brawl' | 'waves' | 'tower' | 'boss'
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
    this.active = mode;
    this.score = 0;
    this.wave = 1;
    this.timer = 30;
    this.bannerTimer = 2.4;

    if (mode === 'brawl') {
      loadArena(w, w.arenaId, false);
      const y = w.worldH - 160;
      w.addHero(heroSpec('web-striker'), 310, y);
      w.addHero(heroSpec('iron-nova'), 420, y - 90);
      w.addHero(heroSpec('thunderlord'), 530, y);
      w.addHero(heroSpec('venom-fang'), 1080, y);
      w.addHero(heroSpec('drone-bot'), 1190, y - 90);
      w.addHero(heroSpec('drone-bot'), 1290, y);
      w.fightMode = true;
      this.banner = '3v3 SUPERHERO BRAWL!';
    } else if (mode === 'waves') {
      loadArena(w, w.arenaId, false);
      const y = w.worldH - 160;
      w.addHero(heroSpec('iron-nova'), 420, y);
      w.addHero(heroSpec('web-striker'), 540, y);
      w.fightMode = true;
      this._spawnWave(1);
      this.banner = 'ROBOT WAVE 1!';
    } else if (mode === 'tower') {
      loadArena(w, 'city', false);
      const floorY = w.worldH - 64;
      buildGlassTower(w, 690, floorY, 4);
      buildGlassTower(w, 910, floorY, 4);
      w.addHero(heroSpec('gamma-titan'), 350, floorY - 120);
      w.addHero(heroSpec('thunderlord'), 470, floorY - 120);
      w.addHero(heroSpec('drone-bot'), 690, floorY - 560);
      w.addHero(heroSpec('drone-bot'), 910, floorY - 560);
      w.fightMode = false;
      this.timer = 30;
      this.banner = 'SMASH THE TWIN TOWERS! (30s)';
    } else if (mode === 'boss') {
      loadArena(w, w.arenaId, false);
      const y = w.worldH - 160;
      w.addHero(heroSpec('iron-nova'), 340, y - 60);
      w.addHero(heroSpec('gamma-titan'), 470, y);
      w.addHero(heroSpec('star-sentinel'), 590, y);
      w.addHero(heroSpec('mega-mech'), 1160, y - 40);
      w.addHero(heroSpec('drone-bot'), 1300, y - 120);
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
      const bot = w.addHero(heroSpec(num >= 3 && i === 0 ? 'venom-fang' : 'drone-bot'), 1040 + (i % 3) * 140, 180 + Math.floor(i / 3) * 120);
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

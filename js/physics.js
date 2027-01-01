// Core 2D Hybrid Physics Engine: Active Superhero Ragdolls, Destructible Rigid Props,
// Welds, Webs/Ropes, Portals, Black Holes, Explosions, and Comic FX

let NEXT_ID = 1;
export function uid() { return NEXT_ID++; }

export function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

export function dist(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1);
}

export function safeNum(v, fallback = 0) {
  return Number.isFinite(v) ? v : fallback;
}

export function wrapX(x, W) {
  const m = x % W;
  return m < 0 ? m + W : m;
}

export function wrapDelta(targetX, refX, W) {
  let d = targetX - refX;
  const half = W * 0.5;
  if (d > half) d -= W;
  else if (d < -half) d += W;
  return d;
}

// ---------- VERLET NODE ----------
export class Node {
  constructor(x, y, radius = 8, mass = 1) {
    this.x = x;
    this.y = y;
    this.ox = x;
    this.oy = y;
    this.r = radius;
    this.mass = mass;
    this.invMass = mass > 0 ? 1 / mass : 0;
    this.pinned = false;
    this.grounded = false;
  }

  get vx() { return this.x - this.ox; }
  get vy() { return this.y - this.oy; }

  setVel(vx, vy) {
    this.ox = this.x - clamp(vx, -42, 42);
    this.oy = this.y - clamp(vy, -42, 42);
  }

  addImpulse(ix, iy) {
    if (this.pinned) return;
    this.ox -= clamp(ix * this.invMass, -32, 32);
    this.oy -= clamp(iy * this.invMass, -32, 32);
  }
}

// ---------- ACTIVE HERO RAGDOLL ----------
export class Hero {
  constructor(config, x, y) {
    this.id = uid();
    this.config = { ...config };
    this.name = config.name || 'HERO';
    this.team = config.team || 'hero'; // 'hero' | 'villain' | 'neutral'
    this.scale = clamp(config.scale || 1, 0.75, 1.85);
    this.strength = config.strength || 1;
    this.canFly = !!config.canFly || ['repulsor', 'flight', 'laser', 'frost', 'portal'].includes(config.power1) || ['repulsor', 'flight'].includes(config.power2);
    this.isBoss = !!config.isBoss;

    const s = this.scale * 1.28;
    this.renderScale = s;
    const m = s * s;

    // 12-node articulated skeleton (scaled up for heroic detail & presence)
    // Order: 0:head, 1:neck, 2:chest, 3:pelvis, 4:lElbow, 5:lHand, 6:rElbow, 7:rHand, 8:lKnee, 9:lFoot, 10:rKnee, 11:rFoot
    this.nodes = [
      new Node(x, y - 62 * s, 15 * s, 1.1 * m),          // 0 head
      new Node(x, y - 44 * s, 8 * s, 0.8 * m),           // 1 neck
      new Node(x, y - 24 * s, 15 * s, 2.2 * m),          // 2 chest
      new Node(x, y + 4 * s, 13 * s, 2.0 * m),           // 3 pelvis
      new Node(x - 18 * s, y - 24 * s, 8 * s, 0.65 * m), // 4 lElbow
      new Node(x - 28 * s, y - 8 * s, 9 * s, 0.6 * m),   // 5 lHand
      new Node(x + 18 * s, y - 24 * s, 8 * s, 0.65 * m), // 6 rElbow
      new Node(x + 28 * s, y - 8 * s, 9 * s, 0.6 * m),   // 7 rHand
      new Node(x - 11 * s, y + 26 * s, 9 * s, 0.85 * m), // 8 lKnee
      new Node(x - 13 * s, y + 50 * s, 10 * s, 1.0 * m), // 9 lFoot
      new Node(x + 11 * s, y + 26 * s, 9 * s, 0.85 * m), // 10 rKnee
      new Node(x + 13 * s, y + 50 * s, 10 * s, 1.0 * m), // 11 rFoot
    ];

    this.bones = [
      [0, 1, 18 * s, 1.0],  // head-neck
      [1, 2, 20 * s, 1.0],  // neck-chest
      [2, 3, 27 * s, 1.0],  // chest-pelvis
      [1, 4, 23 * s, 0.95], // lUpperArm
      [4, 5, 22 * s, 0.95], // lForearm
      [1, 6, 23 * s, 0.95], // rUpperArm
      [6, 7, 22 * s, 0.95], // rForearm
      [3, 8, 25 * s, 1.0],  // lThigh
      [8, 9, 25 * s, 1.0],  // lShin
      [3, 10, 25 * s, 1.0], // rThigh
      [10, 11, 25 * s, 1.0],// rShin
      // Structural braces prevent spine folding
      [0, 2, 37 * s, 0.45],
      [1, 3, 46 * s, 0.55],
    ];

    // Flowing cape ribbon (5 cloth points for smooth realistic drapery)
    this.cape = [];
    for (let i = 0; i < 5; i++) {
      this.cape.push(new Node(x - i * 11 * s, y - 42 * s + i * 15 * s, 3, 0.12));
    }

    // State
    this.facing = 1; // 1 right, -1 left
    this.maxHp = config.maxHp || Math.round(115 * s);
    this.hp = this.maxHp;
    this.limp = false;
    this.frozen = false; // Sandbox pose-freeze
    this.iceTimer = 0;   // Freeze ray ice block
    this.burnTimer = 0;
    this.ragdollTimer = 0;
    this.koTimer = 0;
    this.hitFlash = 0;
    this.shieldGuardTimer = 0;
    this.hovering = false;
    this.portalCooldown = 0;

    // Controls / AI inputs
    this.moveX = 0;
    this.moveY = 0;
    this.aimX = x + 160;
    this.aimY = y - 20;
    this.walkPhase = Math.random() * Math.PI * 2;
    this.cd1 = 0;
    this.cd2 = 0;
    this.aiTimer = 0.2 + Math.random() * 0.4;
    this.aiTargetId = null;

    // Active references
    this.activeWebId = null;
    this.hammerPropId = null;
    this.shieldPropId = null;
    this.grabbedBody = null; // For Gamma super-grab
    this.grabTimer = 0;
    this.dead = false;
  }

  get head() { return this.nodes[0]; }
  get neck() { return this.nodes[1]; }
  get chest() { return this.nodes[2]; }
  get pelvis() { return this.nodes[3]; }
  get lHand() { return this.nodes[5]; }
  get rHand() { return this.nodes[7]; }
  get lFoot() { return this.nodes[9]; }
  get rFoot() { return this.nodes[11]; }

  get x() { return this.chest.x; }
  get y() { return this.chest.y; }

  get isActivePose() {
    return !this.limp && !this.frozen && this.ragdollTimer <= 0 && this.iceTimer <= 0 && this.koTimer <= 0;
  }

  knockRagdoll(duration = 1.35) {
    if (this.frozen) return;
    this.ragdollTimer = Math.max(this.ragdollTimer, duration);
  }

  applyImpulseAll(ix, iy) {
    if (this.frozen) return;
    for (const n of this.nodes) {
      n.addImpulse(ix, iy);
    }
  }

  teleportTo(nx, ny, newVx, newVy) {
    const dx = nx - this.chest.x;
    const dy = ny - this.chest.y;
    for (const n of this.nodes) {
      n.x += dx;
      n.y += dy;
      if (newVx !== undefined) n.setVel(newVx, newVy);
      else { n.ox += dx; n.oy += dy; }
    }
    for (const c of this.cape) {
      c.x += dx;
      c.y += dy;
      c.ox += dx;
      c.oy += dy;
    }
  }

  takeDamage(amount, world) {
    if (this.dead || this.frozen || amount <= 0) return;
    if (this.shieldGuardTimer > 0) {
      amount *= 0.2;
      world.sfx.clang();
    }
    this.hp = Math.max(0, this.hp - amount);
    this.hitFlash = 0.16;
    if (this.hp <= 0) {
      this.dead = true;
      this.koTimer = 999;
      world.shatterHero(this);
      if (world.onHeroKO) world.onHeroKO(this);
    }
  }

  revive() {
    this.hp = this.maxHp;
    this.koTimer = 0;
    this.ragdollTimer = 0;
    this.iceTimer = 0;
    this.limp = false;
  }
}

// ---------- RIGID PROP ----------
export class Prop {
  constructor(spec, x, y) {
    this.id = uid();
    this.kind = spec.id || 'crate';
    this.material = spec.material || 'wood';
    this.w = spec.w || 50;
    this.h = spec.h || 50;
    this.isCircle = !!spec.isCircle;
    this.radius = spec.radius || Math.min(this.w, this.h) * 0.5;
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.angle = 0;
    this.va = 0;
    this.mass = spec.mass || 3;
    this.isStaticLike = !!spec.isStaticLike;
    this.invMass = this.isStaticLike ? 0 : 1 / this.mass;
    this.inertia = this.isStaticLike ? 0 : (this.isCircle ? 0.5 * this.mass * this.radius * this.radius : (this.mass * (this.w * this.w + this.h * this.h)) / 12);
    this.invInertia = this.inertia > 0 ? 1 / this.inertia : 0;

    this.maxHp = spec.hp || 60;
    this.hp = this.maxHp;
    this.frozen = false;
    this.iceTimer = 0;
    this.burnTimer = 0;
    this.thrusterOn = this.material === 'thruster';
    this.bounceAnim = 0;
    this.portalCooldown = 0;
    this.dead = false;

    // Special hero weapon / shattered piece tracking
    this.ownerHeroId = null;
    this.returning = false;
    this.ricochetsLeft = 0;
    this.lightningCharged = false;
    this.partData = spec.partData || null;
    this.partLife = spec.partLife || 0;
    this.maxPartLife = spec.partLife || 0;
    this.carColor = ['#facc15', '#ef4444', '#3b82f6', '#10b981', '#f97316'][Math.floor(Math.random() * 5)];
  }

  get effInvMass() {
    return (this.frozen || this.isStaticLike) ? 0 : this.invMass;
  }

  get effInvInertia() {
    return (this.frozen || this.isStaticLike) ? 0 : this.invInertia;
  }

  get halfW() { return this.isCircle ? this.radius : this.w * 0.5; }
  get halfH() { return this.isCircle ? this.radius : this.h * 0.5; }

  applyImpulse(ix, iy, rx = 0, ry = 0) {
    if (this.effInvMass === 0) return;
    this.vx = clamp(this.vx + ix * this.effInvMass, -48, 48);
    this.vy = clamp(this.vy + iy * this.effInvMass, -48, 48);
    const torque = rx * iy - ry * ix;
    this.va = clamp(this.va + torque * this.effInvInertia, -0.45, 0.45);
  }
}

// ---------- PHYSICS WORLD ----------
export class PhysicsWorld {
  constructor(sfx) {
    this.sfx = sfx;
    this.worldW = 4800;
    this.worldH = 820;
    this.circular = true;
    this.gravity = 0.58;
    this.baseGravity = 0.58;
    this.zeroG = false;
    this.slowMo = false;
    this.paused = false;
    this.fightMode = false;

    this.arenaId = 'city';
    this.arenaName = 'Metro City';
    this.platforms = [];
    this.hasOpenPit = false;

    this.heroes = [];
    this.props = [];
    this.ropes = [];
    this.welds = [];
    this.portals = [];
    this.blackHoles = [];
    this.projectiles = [];
    this.beams = [];
    this.lightningArcs = [];
    this.shockwaves = [];
    this.particles = [];
    this.popups = [];

    // Screen juice
    this.shake = 0;
    this.hitStop = 0;
    this.speedLines = 0;
    this.time = 0;
    this._acc = 0;

    // Hooks
    this.onHeroKO = null;
    this.onPropDestroyed = null;
    this.onAiUpdate = null;
    this.onPowerHook = null;
  }

  clearDynamic() {
    this.heroes = [];
    this.props = [];
    this.ropes = [];
    this.welds = [];
    this.portals = [];
    this.blackHoles = [];
    this.projectiles = [];
    this.beams = [];
    this.lightningArcs = [];
    this.shockwaves = [];
    this.particles = [];
    this.popups = [];
  }

  addHero(config, x, y) {
    const wx = this.circular ? wrapX(x, this.worldW) : clamp(x, 80, this.worldW - 80);
    const h = new Hero(config, wx, clamp(y, 80, this.worldH - 120));
    this.heroes.push(h);
    this.spawnParticles(h.x, h.y, config.accentColor || '#38bdf8', 12, 5);
    this.sfx.pop();
    return h;
  }

  addProp(spec, x, y) {
    const wx = this.circular ? wrapX(x, this.worldW) : clamp(x, 60, this.worldW - 60);
    const p = new Prop(spec, wx, clamp(y, 60, this.worldH - 80));
    this.props.push(p);
    return p;
  }

  addShake(amount) {
    this.shake = Math.min(28, Math.max(this.shake, amount));
  }

  addHitStop(sec) {
    this.hitStop = Math.max(this.hitStop, Math.min(0.065, sec));
  }

  spawnPopup(x, y, text, color = '#facc15', scale = 1.0) {
    if (this.popups.length > 18) this.popups.shift();
    this.popups.push({
      x: x + (Math.random() - 0.5) * 24,
      y: y + (Math.random() - 0.5) * 16,
      vx: (Math.random() - 0.5) * 1.4,
      vy: -1.6 - Math.random() * 0.8,
      text,
      color,
      scale,
      rot: (Math.random() - 0.5) * 0.36,
      life: 0.72,
      maxLife: 0.72
    });
  }

  spawnParticles(x, y, color, count = 10, speed = 7, shape = 'spark') {
    const maxP = 280;
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= maxP) this.particles.shift();
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.9) * speed;
      this.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.5,
        size: shape === 'shard' ? 4 + Math.random() * 7 : 3 + Math.random() * 5,
        color,
        shape,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.35,
        life: 0.35 + Math.random() * 0.45,
        maxLife: 0.8,
        gravity: shape === 'glow' ? 0.04 : 0.25
      });
    }
  }

  spawnShockwave(x, y, maxR, color = '#facc15', lineWidth = 8) {
    this.shockwaves.push({
      x, y, r: 10, maxR, color, lineWidth, life: 0.35, maxLife: 0.35
    });
  }

  spawnLightning(x1, y1, x2, y2, color = '#60a5fa', life = 0.22) {
    const pts = [{ x: x1, y: y1 }];
    const steps = 7;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const jitter = (1 - Math.abs(t - 0.5) * 1.4) * 34;
      pts.push({
        x: x1 + (x2 - x1) * t + (Math.random() - 0.5) * jitter,
        y: y1 + (y2 - y1) * t + (Math.random() - 0.5) * jitter
      });
    }
    pts.push({ x: x2, y: y2 });
    this.lightningArcs.push({ pts, color, life, maxLife: life });
  }

  explode(x, y, radius = 210, force = 26, damage = 48, label = 'BOOM!') {
    this.sfx.explode();
    this.addShake(16);
    this.addHitStop(0.04);
    this.speedLines = Math.max(this.speedLines, 0.35);
    this.spawnShockwave(x, y, radius, '#fb923c', 12);
    this.spawnShockwave(x, y, radius * 0.65, '#fef08a', 7);
    this.spawnParticles(x, y, '#f97316', 24, 13, 'spark');
    this.spawnParticles(x, y, '#facc15', 16, 10, 'glow');
    this.spawnParticles(x, y, '#1e293b', 10, 8, 'shard');
    if (label) this.spawnPopup(x, y - 24, label, '#fb923c', 1.35);

    // Blast heroes
    for (const h of this.heroes) {
      if (h.frozen) continue;
      const d = dist(x, y, h.chest.x, h.chest.y);
      if (d < radius && d > 0.1) {
        const falloff = 1 - d / radius;
        const nx = (h.chest.x - x) / d;
        const ny = (h.chest.y - y) / d - 0.35;
        h.knockRagdoll(1.2 + falloff * 1.1);
        if (h.iceTimer > 0) this.shatterIce(h);
        h.applyImpulseAll(nx * force * falloff * 1.15, ny * force * falloff * 1.15);
        h.takeDamage(damage * falloff, this);
      }
    }

    // Blast props
    for (const p of this.props) {
      if (p.dead || p.effInvMass === 0) continue;
      const d = dist(x, y, p.x, p.y);
      if (d < radius && d > 0.1) {
        const falloff = 1 - d / radius;
        const nx = (p.x - x) / d;
        const ny = (p.y - y) / d - 0.3;
        p.applyImpulse(nx * force * falloff * 2.8, ny * force * falloff * 2.8, (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16);
        this.damageProp(p, damage * 1.45 * falloff);
      }
    }
  }

  shatterIce(target) {
    target.iceTimer = 0;
    this.sfx.shatter();
    this.spawnParticles(target.x, target.y, '#67e8f9', 18, 9, 'shard');
    this.spawnParticles(target.x, target.y, '#ffffff', 10, 6, 'shard');
    this.spawnPopup(target.x, target.y - 26, 'CRACK!', '#67e8f9', 1.05);
  }

  shatterHero(hero) {
    const cx = hero.chest.x;
    const cy = hero.chest.y;
    const s = hero.renderScale || hero.scale || 1;
    const cfg = hero.config || {};
    const prim = cfg.primaryColor || '#e11d48';
    const sec = cfg.secondaryColor || '#1d4ed8';
    const acc = cfg.accentColor || '#facc15';
    const baseVx = clamp(hero.chest.vx, -18, 18);
    const baseVy = clamp(hero.chest.vy, -18, 18);

    // Cap total shattered hero pieces to keep 60fps smooth on iPad
    const existingParts = this.props.filter(p => !p.dead && p.material === 'heropart');
    if (existingParts.length > 52) {
      for (let i = 0; i < existingParts.length - 44; i++) {
        existingParts[i].dead = true;
      }
    }

    const baseData = {
      scale: s,
      primaryColor: prim,
      secondaryColor: sec,
      accentColor: acc,
      mask: cfg.mask || 'spider',
      emblem: cfg.emblem || 'none',
      backGear: cfg.backGear || 'none',
      facing: hero.facing || 1
    };

    const spawnPart = (partType, px, py, w, h, opts = {}) => {
      const spec = {
        id: `heropart-${partType}`,
        material: 'heropart',
        w,
        h,
        isCircle: !!opts.isCircle,
        radius: opts.radius || Math.min(w, h) * 0.5,
        mass: opts.mass || 1.25,
        hp: 36,
        partLife: 28,
        partData: { ...baseData, partType, side: opts.side || 1 }
      };
      const p = this.addProp(spec, px, py);
      const dx = px - cx;
      const dy = py - cy;
      const d = Math.hypot(dx, dy) || 1;
      const burst = (opts.burst || 13) * (0.85 + Math.random() * 0.55);
      p.vx = clamp(baseVx * 0.7 + (dx / d) * burst + (Math.random() - 0.5) * 9, -32, 32);
      p.vy = clamp(baseVy * 0.5 + (dy / d) * burst - (6 + Math.random() * 7), -30, 26);
      p.angle = opts.angle || (Math.random() - 0.5) * 0.9;
      p.va = (Math.random() < 0.5 ? -1 : 1) * (0.14 + Math.random() * 0.24);
      return p;
    };

    const mid = (a, b) => ({ x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5, ang: Math.atan2(b.y - a.y, b.x - a.x) });
    const lArm = mid(hero.nodes[4], hero.nodes[5]);
    const rArm = mid(hero.nodes[6], hero.nodes[7]);
    const lLeg = mid(hero.nodes[8], hero.nodes[9]);
    const rLeg = mid(hero.nodes[10], hero.nodes[11]);

    // 1. Helmet / Head
    spawnPart('head', hero.head.x, hero.head.y, 34 * s, 34 * s, { isCircle: true, radius: 17 * s, mass: 1.15, burst: 16 });
    // 2. Armored Chestplate / Torso with Emblem
    spawnPart('torso', hero.chest.x, hero.chest.y, 38 * s, 40 * s, { mass: 1.6, burst: 10 });
    // 3. Utility Belt / Pelvis
    spawnPart('belt', hero.pelvis.x, hero.pelvis.y, 30 * s, 18 * s, { mass: 1.1, burst: 11 });
    // 4-5. Left & Right Gauntleted Arms
    spawnPart('arm', lArm.x, lArm.y, 36 * s, 16 * s, { mass: 0.9, burst: 15, angle: lArm.ang, side: -1 });
    spawnPart('arm', rArm.x, rArm.y, 36 * s, 16 * s, { mass: 0.9, burst: 15, angle: rArm.ang, side: 1 });
    // 6-7. Left & Right Booted Legs
    spawnPart('leg', lLeg.x, lLeg.y, 40 * s, 18 * s, { mass: 1.1, burst: 14, angle: lLeg.ang, side: -1 });
    spawnPart('leg', rLeg.x, rLeg.y, 40 * s, 18 * s, { mass: 1.1, burst: 14, angle: rLeg.ang, side: 1 });
    // 8. Cape / Jetpack / Wings piece if equipped!
    if (cfg.backGear && cfg.backGear !== 'none') {
      spawnPart('gear', hero.neck.x - hero.facing * 12 * s, hero.chest.y, 32 * s, 26 * s, { mass: 0.75, burst: 14 });
    }

    // Epic comic superhero burst FX!
    this.sfx.explode(hero.isBoss ? 1.35 : 0.92);
    this.sfx.shatter();
    this.addShake(hero.isBoss ? 22 : 13);
    this.addHitStop(hero.isBoss ? 0.065 : 0.04);
    this.speedLines = Math.max(this.speedLines, hero.isBoss ? 0.85 : 0.45);
    this.spawnShockwave(cx, cy, hero.isBoss ? 260 : 165, acc);
    this.spawnParticles(cx, cy, prim, 18, 12, 'shard');
    this.spawnParticles(cx, cy, sec, 14, 11, 'shard');
    this.spawnParticles(cx, cy, acc, 20, 14, 'glow');
    this.spawnParticles(cx, cy, '#f97316', 14, 11, 'fire');
    this.spawnParticles(cx, cy, '#1e293b', 10, 6, 'smoke');
    this.spawnPopup(
      cx,
      hero.head.y - 26,
      hero.isBoss ? 'BOSS SHATTERED!' : 'SHATTERED!',
      acc,
      hero.isBoss ? 1.55 : 1.35
    );

    // Subtle outward shockwave push on nearby props & heroes
    const pushR = hero.isBoss ? 240 : 155;
    for (const other of this.heroes) {
      if (other.id === hero.id || other.dead || other.frozen) continue;
      const dx = wrapDelta(other.chest.x, cx, this.worldW);
      const dy = other.chest.y - cy;
      const d = Math.hypot(dx, dy) || 1;
      if (d < pushR) {
        const f = 1 - d / pushR;
        other.applyImpulseAll((dx / d) * 14 * f, (dy / d) * 10 * f - 4 * f);
        if (hero.isBoss) other.takeDamage(25 * f, this);
      }
    }
  }

  damageProp(p, amount) {
    if (p.dead || p.isStaticLike || p.material === 'hammer' || p.material === 'shield') return;
    if (p.iceTimer > 0 && amount > 8) {
      this.shatterIce(p);
    }
    p.hp -= amount;
    if (p.hp <= 0) {
      p.dead = true;
      if (this.onPropDestroyed) this.onPropDestroyed(p);
      if (p.material === 'heropart') {
        this.sfx.shatter();
        const col = (p.partData && p.partData.accentColor) || '#facc15';
        const prim = (p.partData && p.partData.primaryColor) || '#e11d48';
        this.spawnParticles(p.x, p.y, prim, 10, 8, 'shard');
        this.spawnParticles(p.x, p.y, col, 8, 7, 'glow');
      } else if (p.material === 'explosive') {
        this.explode(p.x, p.y, 230, 28, 55, 'KABOOM!');
      } else if (p.material === 'glass') {
        this.sfx.shatter();
        this.spawnParticles(p.x, p.y, '#7dd3fc', 18, 9, 'shard');
        this.spawnParticles(p.x, p.y, '#ffffff', 8, 7, 'shard');
        this.spawnPopup(p.x, p.y - 16, 'CRASH!', '#38bdf8', 0.95);
      } else if (p.material === 'concrete') {
        this.sfx.smash();
        this.spawnParticles(p.x, p.y, '#94a3b8', 16, 8, 'shard');
        this.spawnParticles(p.x, p.y, '#cbd5e1', 8, 6, 'shard');
        this.spawnPopup(p.x, p.y - 16, 'CRUMBLE!', '#cbd5e1', 0.95);
      } else if (p.material === 'car') {
        this.explode(p.x, p.y, 190, 22, 40, 'WRECKED!');
      } else {
        this.sfx.hit(0.75);
        this.spawnParticles(p.x, p.y, p.material === 'wood' ? '#d97706' : '#64748b', 14, 7, 'shard');
        this.spawnPopup(p.x, p.y - 14, 'SNAP!', '#f59e0b', 0.85);
      }
    }
  }

  // Resolve anchor position for ropes & welds
  getAnchorPos(anchor) {
    if (!anchor) return null;
    if (anchor.type === 'world') return { x: anchor.x, y: anchor.y };
    if (anchor.type === 'hero') {
      const h = this.heroes.find(hh => hh.id === anchor.heroId);
      if (!h) return null;
      const n = h.nodes[anchor.nodeIdx ?? 2];
      return { x: n.x, y: n.y, node: n, hero: h };
    }
    if (anchor.type === 'prop') {
      const p = this.props.find(pp => pp.id === anchor.propId && !pp.dead);
      if (!p) return null;
      const c = Math.cos(p.angle), s = Math.sin(p.angle);
      const lx = anchor.lx || 0, ly = anchor.ly || 0;
      return { x: p.x + lx * c - ly * s, y: p.y + lx * s + ly * c, prop: p };
    }
    return null;
  }

  addRope(a, b, opts = {}) {
    const pa = this.getAnchorPos(a);
    const pb = this.getAnchorPos(b);
    if (!pa || !pb) return null;
    const rope = {
      id: uid(),
      a,
      b,
      len: opts.len ?? Math.max(24, dist(pa.x, pa.y, pb.x, pb.y)),
      minLen: opts.minLen ?? 28,
      kind: opts.kind || 'rope', // 'rope' | 'web' | 'tendril'
      color: opts.color || '#f8fafc',
      reelSpeed: opts.reelSpeed || 0,
      tautOnly: opts.tautOnly !== false,
      ownerHeroId: opts.ownerHeroId || null,
      life: opts.life ?? 9999,
      maxLife: opts.life ?? 9999
    };
    this.ropes.push(rope);
    return rope;
  }

  addWeld(a, b) {
    const pa = this.getAnchorPos(a);
    const pb = this.getAnchorPos(b);
    if (!pa || !pb) return null;
    const weld = {
      id: uid(),
      a,
      b,
      dx: pb.x - pa.x,
      dy: pb.y - pa.y,
      angleDiff: (pb.prop ? pb.prop.angle : 0) - (pa.prop ? pa.prop.angle : 0)
    };
    this.welds.push(weld);
    this.sfx.clang();
    this.spawnParticles((pa.x + pb.x) * 0.5, (pa.y + pb.y) * 0.5, '#facc15', 10, 5);
    return weld;
  }

  placePortal(x, y, nx = 0, ny = -1) {
    const nextSlot = (!this._lastPortalSlot || this._lastPortalSlot === 'B') ? 'A' : 'B';
    this._lastPortalSlot = nextSlot;
    this.portals = this.portals.filter(p => p.slot !== nextSlot);
    const mag = Math.hypot(nx, ny) || 1;
    const wx = this.circular ? wrapX(x, this.worldW) : clamp(x, 70, this.worldW - 70);
    this.portals.push({
      id: uid(),
      slot: nextSlot,
      x: wx,
      y: clamp(y, -200, this.worldH - 70),
      nx: nx / mag,
      ny: ny / mag,
      color: nextSlot === 'A' ? '#38bdf8' : '#fb923c',
      radius: 44,
      age: 0
    });
    this.sfx.portal();
    this.spawnParticles(wx, y, nextSlot === 'A' ? '#38bdf8' : '#fb923c', 16, 6, 'glow');
  }

  spawnBlackHole(x, y) {
    const wx = this.circular ? wrapX(x, this.worldW) : clamp(x, 80, this.worldW - 80);
    this.blackHoles.push({
      id: uid(),
      x: wx,
      y: clamp(y, -180, this.worldH - 80),
      life: 4.5,
      maxLife: 4.5,
      radius: 300
    });
    this.sfx.portal();
    this.spawnPopup(wx, y - 30, 'VORTEX!', '#38bdf8', 1.15);
  }

  // ---------- MAIN STEP ----------
  step(rawDt) {
    // Always flush dead/shattered heroes immediately even during hitstop or pause
    if (this.heroes.some(h => h.dead)) {
      const aliveIds = new Set(this.heroes.filter(h => !h.dead).map(h => h.id));
      this.heroes = this.heroes.filter(h => !h.dead);
      this.ropes = this.ropes.filter(r =>
        (r.a.type !== 'hero' || aliveIds.has(r.a.heroId)) &&
        (r.b.type !== 'hero' || aliveIds.has(r.b.heroId))
      );
      this.welds = this.welds.filter(w =>
        (w.a.type !== 'hero' || aliveIds.has(w.a.heroId)) &&
        (w.b.type !== 'hero' || aliveIds.has(w.b.heroId))
      );
    }

    if (this.paused) return;

    // Decay screen FX even during hitstop
    this.shake = Math.max(0, this.shake * 0.86 - 0.15);
    this.speedLines = Math.max(0, this.speedLines - rawDt * 1.8);
    if (this.hitStop > 0) {
      this.hitStop -= rawDt;
      return;
    }

    const timeScale = this.slowMo ? 0.28 : 1.0;
    const clamped = Math.min(rawDt, 0.05) * timeScale;
    this._acc += clamped;

    const FIXED_DT = 1 / 60;
    let steps = 0;
    while (this._acc >= FIXED_DT && steps < 3) {
      this._acc -= FIXED_DT;
      this._stepFixed(FIXED_DT);
      steps++;
    }
    if (this._acc > FIXED_DT * 2) this._acc = 0;
  }

  _stepFixed(dt) {
    const stepScale = 1.0;
    this.time += dt;
    const g = this.zeroG ? 0 : this.gravity;

    // 1. Update AI & active power hooks
    if (this.onAiUpdate) this.onAiUpdate(dt);
    if (this.onPowerHook) this.onPowerHook(dt);

    // 2. Update Black Holes
    this._stepBlackHoles(dt, stepScale);

    // 3. Step Heroes (Verlet + Active Balance + Cape)
    this._stepHeroes(dt, stepScale, g);

    // 4. Step Rigid Props
    this._stepProps(dt, stepScale, g);

    // 5. Solve Ropes & Welds
    this._stepRopesAndWelds(dt, stepScale);

    // 6. Collisions (Hero-Platform, Prop-Platform, Prop-Prop, Hero-Prop, Hero-Hero)
    for (let iter = 0; iter < 5; iter++) {
      this._solveHeroBones();
      this._collideHeroesWithPlatforms();
      this._collidePropsWithPlatforms();
      this._collidePropsWithProps();
      this._collideHeroesWithProps();
    }
    // Final bone constraint passes ensure limbs never hyper-stretch over ledges
    this._solveHeroBones();
    this._solveHeroBones();
    this._collideHeroesWithHeroes();

    // 7. Portals
    this._stepPortals(dt);

    // 8. Projectiles & Visual FX
    this._stepProjectiles(dt, stepScale);
    this._stepFX(dt, stepScale);

    // 9. Clean dead heroes, detached ropes/welds, and dead props on the exact same frame
    if (this.heroes.some(h => h.dead)) {
      const aliveIds = new Set(this.heroes.filter(h => !h.dead).map(h => h.id));
      this.heroes = this.heroes.filter(h => !h.dead);
      this.ropes = this.ropes.filter(r =>
        (r.a.type !== 'hero' || aliveIds.has(r.a.heroId)) &&
        (r.b.type !== 'hero' || aliveIds.has(r.b.heroId))
      );
      this.welds = this.welds.filter(w =>
        (w.a.type !== 'hero' || aliveIds.has(w.a.heroId)) &&
        (w.b.type !== 'hero' || aliveIds.has(w.b.heroId))
      );
    }
    this.props = this.props.filter(p => !p.dead);
  }

  _stepBlackHoles(dt, stepScale) {
    for (let i = this.blackHoles.length - 1; i >= 0; i--) {
      const bh = this.blackHoles[i];
      bh.life -= dt;
      if (bh.life <= 0) {
        this.explode(bh.x, bh.y, 260, 32, 40, 'SUPERNOVA!');
        this.blackHoles.splice(i, 1);
        continue;
      }
      // Pull heroes & props with swirl
      for (const h of this.heroes) {
        if (h.frozen) continue;
        const dx = bh.x - h.chest.x;
        const dy = bh.y - h.chest.y;
        const d = Math.hypot(dx, dy);
        if (d < bh.radius && d > 12) {
          const pull = (1 - d / bh.radius) * 1.4 * stepScale;
          const nx = dx / d, ny = dy / d;
          h.knockRagdoll(0.4);
          h.applyImpulseAll((nx * pull - ny * pull * 0.42) * 1.2, (ny * pull + nx * pull * 0.42) * 1.2);
        }
      }
      for (const p of this.props) {
        if (p.dead || p.effInvMass === 0) continue;
        const dx = bh.x - p.x;
        const dy = bh.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d < bh.radius && d > 12) {
          const pull = (1 - d / bh.radius) * 4.5 * stepScale;
          const nx = dx / d, ny = dy / d;
          p.applyImpulse(nx * pull - ny * pull * 0.35, ny * pull + nx * pull * 0.35, 3, 2);
        }
      }
    }
  }

  _stepHeroes(dt, stepScale, g) {
    for (const h of this.heroes) {
      if (h.dead) continue;
      h.cd1 = Math.max(0, h.cd1 - dt);
      h.cd2 = Math.max(0, h.cd2 - dt);
      h.hitFlash = Math.max(0, h.hitFlash - dt);
      h.shieldGuardTimer = Math.max(0, h.shieldGuardTimer - dt);
      h.portalCooldown = Math.max(0, h.portalCooldown - dt);
      if (h.ragdollTimer > 0) h.ragdollTimer = Math.max(0, h.ragdollTimer - dt);
      if (h.iceTimer > 0) {
        h.iceTimer = Math.max(0, h.iceTimer - dt);
        if (h.iceTimer <= 0) this.shatterIce(h);
      }
      if (h.burnTimer > 0) {
        h.burnTimer = Math.max(0, h.burnTimer - dt);
        if (Math.random() < 0.35) this.spawnParticles(h.chest.x, h.chest.y, '#f97316', 1, 3, 'glow');
      }

      if (h.frozen) {
        for (const n of h.nodes) { n.ox = n.x; n.oy = n.y; }
        continue;
      }

      // Verlet integration
      const drag = h.iceTimer > 0 ? 0.994 : (this.zeroG ? 0.992 : 0.985);
      const gravY = h.hovering ? g * 0.08 : g;

      for (const n of h.nodes) {
        if (n.pinned) { n.ox = n.x; n.oy = n.y; continue; }
        const vx = clamp((n.x - n.ox) * drag, -36, 36);
        const vy = clamp((n.y - n.oy) * drag, -36, 36);
        n.ox = n.x;
        n.oy = n.y;
        n.x += vx * stepScale;
        n.y += (vy + gravY * stepScale) * stepScale;
        n.grounded = false;
      }

      // Active Hero Self-Balancing & Locomotion
      if (h.isActivePose) {
        this._applyHeroBalanceAndControl(h, dt, stepScale);
      } else {
        h.hovering = false;
      }

      // Update flowing cape
      if (h.config.backGear === 'cape') {
        const rs = h.renderScale || h.scale;
        const neck = h.neck;
        h.cape[0].x = neck.x - h.facing * 5 * rs;
        h.cape[0].y = neck.y + 2 * rs;
        const capeLen = 15 * rs;
        for (let i = 1; i < h.cape.length; i++) {
          const c = h.cape[i];
          const vx = clamp((c.x - c.ox) * 0.94, -18, 18);
          const vy = clamp((c.y - c.oy) * 0.94, -18, 18);
          c.ox = c.x; c.oy = c.y;
          const wind = -h.facing * 0.4 + Math.sin(this.time * 6 + i) * 0.25;
          c.x += (vx + wind) * stepScale;
          c.y += (vy + g * 0.65) * stepScale;
        }
        for (let iter = 0; iter < 3; iter++) {
          for (let i = 1; i < h.cape.length; i++) {
            const p1 = h.cape[i - 1], p2 = h.cape[i];
            const dx = p2.x - p1.x, dy = p2.y - p1.y;
            const d = Math.hypot(dx, dy) || 0.001;
            const diff = (d - capeLen) / d;
            p2.x -= dx * diff;
            p2.y -= dy * diff;
          }
        }
      }

      // Seamless circular horizontal wrap!
      if (this.circular) {
        let shift = 0;
        if (h.chest.x < 0) shift = this.worldW;
        else if (h.chest.x >= this.worldW) shift = -this.worldW;
        if (shift !== 0) {
          for (const n of h.nodes) { n.x += shift; n.ox += shift; }
          for (const c of h.cape) { c.x += shift; c.ox += shift; }
        }
      }

      // Sky Carrier Pit: falling off shatters the hero so they must be respawned
      if (this.hasOpenPit && h.chest.y > this.worldH + 220) {
        h.takeDamage(9999, this);
      }
    }
    this.heroes = this.heroes.filter(h => !h.dead);
  }

  _applyHeroBalanceAndControl(h, dt, stepScale) {
    const s = h.renderScale || h.scale;
    const head = h.head, neck = h.neck, chest = h.chest, pelvis = h.pelvis;
    const lFoot = h.lFoot, rFoot = h.rFoot;

    // Check if near a surface below feet
    const footY = Math.max(lFoot.y, rFoot.y);
    let supportY = null;
    for (const plat of this.platforms) {
      if (pelvis.x >= plat.x - 16 && pelvis.x <= plat.x + plat.w + 16) {
        if (footY <= plat.y + 30 && footY >= plat.y - 44 * s) {
          if (supportY === null || plat.y < supportY) supportY = plat.y;
        }
      }
    }
    // Also allow standing on props!
    if (supportY === null) {
      for (const p of this.props) {
        if (p.dead) continue;
        if (Math.abs(pelvis.x - p.x) < p.halfW + 18 && footY <= p.y - p.halfH + 30 && footY >= p.y - p.halfH - 36 * s) {
          supportY = p.y - p.halfH;
          break;
        }
      }
    }

    const hasWeb = h.activeWebId && this.ropes.some(r => r.id === h.activeWebId);
    const wantsFly = h.canFly && (h.moveY < -0.25 || (supportY === null && (Math.abs(h.moveX) > 0.2 || h.moveY < 0.2)));
    h.hovering = wantsFly && !hasWeb;

    if (Math.abs(h.moveX) > 0.1) h.facing = h.moveX > 0 ? 1 : -1;
    else if (Math.abs(h.aimX - chest.x) > 18) h.facing = h.aimX > chest.x ? 1 : -1;

    // Upright spine stabilization (gentle PD forces — responsive, never stiff/glitchy)
    const kUpright = (hasWeb ? 0.08 : 0.22) * stepScale;
    const targetChestX = pelvis.x + (h.hovering ? h.moveX * 14 * s : 0);
    const targetChestY = pelvis.y - 27 * s;
    chest.x += (targetChestX - chest.x) * kUpright;
    chest.y += (targetChestY - chest.y) * kUpright;

    const targetHeadX = chest.x + (h.hovering ? h.moveX * 10 * s : h.facing * 2 * s);
    const targetHeadY = chest.y - 38 * s;
    head.x += (targetHeadX - head.x) * kUpright * 1.1;
    head.y += (targetHeadY - head.y) * kUpright * 1.1;

    // Standing on ground/platform
    if (supportY !== null && !h.hovering && !hasWeb) {
      const standPelvisY = supportY - 50 * s;
      const errY = standPelvisY - pelvis.y;
      pelvis.y += clamp(errY * 0.26, -14, 14) * stepScale;
      // Damp vertical bounce when standing
      const pvy = pelvis.y - pelvis.oy;
      pelvis.oy = pelvis.y - pvy * 0.78;

      // Walking / Running
      if (Math.abs(h.moveX) > 0.08) {
        const speed = (7.2 + (1.2 - Math.min(1.1, h.scale * 0.4))) * h.moveX;
        const moveImpulse = (speed - pelvis.vx) * 0.28 * stepScale;
        pelvis.x += moveImpulse;
        chest.x += moveImpulse * 0.9;
        h.walkPhase += dt * (11 + Math.abs(h.moveX) * 5);
        const stride = 22 * s;
        const lift = 15 * s;
        const txL = pelvis.x + Math.sin(h.walkPhase) * stride;
        const tyL = supportY - Math.max(0, Math.cos(h.walkPhase)) * lift - lFoot.r;
        const txR = pelvis.x + Math.sin(h.walkPhase + Math.PI) * stride;
        const tyR = supportY - Math.max(0, Math.cos(h.walkPhase + Math.PI)) * lift - rFoot.r;
        lFoot.x += (txL - lFoot.x) * 0.34 * stepScale;
        lFoot.y += (tyL - lFoot.y) * 0.34 * stepScale;
        rFoot.x += (txR - rFoot.x) * 0.34 * stepScale;
        rFoot.y += (tyR - rFoot.y) * 0.34 * stepScale;
      } else {
        // Heroic wide stance
        const stance = 16 * s;
        lFoot.x += (pelvis.x - stance - lFoot.x) * 0.2 * stepScale;
        rFoot.x += (pelvis.x + stance - rFoot.x) * 0.2 * stepScale;
        // Damp horizontal slide
        pelvis.ox = pelvis.x - (pelvis.x - pelvis.ox) * 0.82;
      }

      // Jump!
      if (h.moveY < -0.45) {
        const jumpForce = (16.5 + (h.config.power1 === 'gamma' ? 5.5 : 0)) * (h.scale > 1.2 ? 1.15 : 1);
        for (const n of h.nodes) n.setVel(n.vx + h.moveX * 2.5, -jumpForce);
        this.spawnParticles(pelvis.x, supportY - 4, '#ffffff', 6, 4);
      }
    } else if (h.hovering) {
      // Smooth Iron-Man / Superman Flight!
      const flySpeed = 9.8;
      const fx = h.moveX * flySpeed;
      const fy = h.moveY * flySpeed;
      for (const n of h.nodes) {
        n.setVel(n.vx * 0.88 + fx * 0.14, n.vy * 0.88 + fy * 0.14);
      }
      // Trail legs neatly behind flight direction
      const trailX = -h.moveX * 16 * s - h.facing * 8 * s;
      lFoot.x += (pelvis.x + trailX - 7 * s - lFoot.x) * 0.18 * stepScale;
      lFoot.y += (pelvis.y + 48 * s - lFoot.y) * 0.18 * stepScale;
      rFoot.x += (pelvis.x + trailX + 7 * s - rFoot.x) * 0.18 * stepScale;
      rFoot.y += (pelvis.y + 46 * s - rFoot.y) * 0.18 * stepScale;

      if (Math.random() < 0.45) {
        const jetCol = h.config.accentColor || '#38bdf8';
        this.spawnParticles(lFoot.x, lFoot.y + 6, jetCol, 1, 2.2, 'glow');
        this.spawnParticles(rFoot.x, rFoot.y + 6, jetCol, 1, 2.2, 'glow');
      }
    } else if (hasWeb) {
      // Spider-Man swing pump!
      if (Math.abs(h.moveX) > 0.1) {
        chest.addImpulse(h.moveX * 1.15 * stepScale, 0);
        pelvis.addImpulse(h.moveX * 1.15 * stepScale, 0);
      }
      // Cool tucked spider swing legs
      h.nodes[8].y += (pelvis.y + 10 * s - h.nodes[8].y) * 0.15;
      h.nodes[10].y += (pelvis.y + 18 * s - h.nodes[10].y) * 0.15;
    } else if (Math.abs(h.moveX) > 0.1) {
      // Air control
      chest.addImpulse(h.moveX * 0.55 * stepScale, 0);
      pelvis.addImpulse(h.moveX * 0.55 * stepScale, 0);
    }

    // Expressive Hero Arms (aim lead hand toward target, guard with off-hand)
    const ang = Math.atan2(h.aimY - chest.y, h.aimX - chest.x);
    const leadHand = h.facing > 0 ? h.rHand : h.lHand;
    const offHand = h.facing > 0 ? h.lHand : h.rHand;
    const reach = 38 * s;
    const targetLeadX = chest.x + Math.cos(ang) * reach;
    const targetLeadY = chest.y + Math.sin(ang) * reach;
    leadHand.x += (targetLeadX - leadHand.x) * 0.22 * stepScale;
    leadHand.y += (targetLeadY - leadHand.y) * 0.22 * stepScale;

    const targetOffX = chest.x - h.facing * 22 * s;
    const targetOffY = chest.y + 10 * s + Math.sin(this.time * 4 + h.id) * 4;
    offHand.x += (targetOffX - offHand.x) * 0.16 * stepScale;
    offHand.y += (targetOffY - offHand.y) * 0.16 * stepScale;
  }

  _solveHeroBones() {
    for (const h of this.heroes) {
      if (h.frozen) continue;
      for (const [ia, ib, restLen, stiff] of h.bones) {
        const a = h.nodes[ia];
        const b = h.nodes[ib];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.0001;
        const diff = ((d - restLen) / d) * stiff;
        const wA = a.pinned ? 0 : a.invMass;
        const wB = b.pinned ? 0 : b.invMass;
        const wSum = wA + wB;
        if (wSum <= 0) continue;
        const fA = wA / wSum;
        const fB = wB / wSum;
        a.x += dx * diff * fA;
        a.y += dy * diff * fA;
        b.x -= dx * diff * fB;
        b.y -= dy * diff * fB;
      }
    }
  }

  _stepProps(dt, stepScale, g) {
    for (const p of this.props) {
      if (p.dead) continue;
      p.portalCooldown = Math.max(0, p.portalCooldown - dt);
      p.bounceAnim = Math.max(0, p.bounceAnim - dt * 5);

      if (p.material === 'heropart' && p.partLife > 0) {
        p.partLife -= dt;
        if (p.partLife <= 0) {
          p.dead = true;
          continue;
        }
        const spd = Math.hypot(p.vx, p.vy);
        if (spd > 8 && Math.random() < 0.35) {
          const acc = (p.partData && p.partData.accentColor) || '#facc15';
          this.spawnParticles(p.x, p.y, Math.random() < 0.65 ? acc : '#94a3b8', 1, 2.2, Math.random() < 0.65 ? 'glow' : 'smoke');
        }
      }

      if (p.iceTimer > 0) {
        p.iceTimer = Math.max(0, p.iceTimer - dt);
        if (p.iceTimer <= 0) this.shatterIce(p);
      }
      if (p.burnTimer > 0) {
        p.burnTimer = Math.max(0, p.burnTimer - dt);
        if (Math.random() < 0.35) this.spawnParticles(p.x, p.y, '#f97316', 1, 3, 'glow');
        if (p.material === 'explosive' && p.burnTimer < 0.6) {
          this.damageProp(p, 999);
          continue;
        }
      }

      if (p.effInvMass === 0) {
        p.vx = 0; p.vy = 0; p.va = 0;
        continue;
      }

      // Rocket thruster prop propulsion!
      if (p.material === 'thruster' && p.thrusterOn) {
        const tx = Math.cos(p.angle) * 1.15 * stepScale;
        const ty = Math.sin(p.angle) * 1.15 * stepScale;
        p.vx = clamp(p.vx + tx, -34, 34);
        p.vy = clamp(p.vy + ty, -34, 34);
        if (Math.random() < 0.65) {
          const ex = p.x - Math.cos(p.angle) * (p.w * 0.55);
          const ey = p.y - Math.sin(p.angle) * (p.w * 0.55);
          this.spawnParticles(ex, ey, Math.random() < 0.5 ? '#f97316' : '#facc15', 1, 3.5, 'glow');
        }
      }

      // Returning Hammer or Ricochet Shield logic!
      if (p.returning && p.ownerHeroId) {
        const owner = this.heroes.find(hh => hh.id === p.ownerHeroId);
        if (!owner) {
          p.returning = false;
        } else {
          const hand = owner.facing > 0 ? owner.rHand : owner.lHand;
          const dx = hand.x - p.x;
          const dy = hand.y - p.y;
          const d = Math.hypot(dx, dy);
          if (d < 46) {
            p.returning = false;
            p.vx = 0; p.vy = 0; p.va = 0;
            this.sfx.clang();
            this.spawnParticles(hand.x, hand.y, p.material === 'hammer' ? '#60a5fa' : '#ef4444', 10, 5, 'glow');
            // Shield vanishes back onto arm; hammer stays gripped
            if (p.material === 'shield') p.dead = true;
          } else {
            const spd = p.material === 'hammer' ? 28 : 24;
            p.vx = (dx / d) * spd;
            p.vy = (dy / d) * spd;
            p.va = 0.35;
            if (p.material === 'hammer' && Math.random() < 0.4) {
              this.spawnParticles(p.x, p.y, '#60a5fa', 1, 3, 'glow');
            }
          }
        }
      } else {
        // Normal gravity
        p.vy += g * stepScale;
      }

      // Air damping
      const airDamp = p.iceTimer > 0 ? 0.996 : 0.992;
      p.vx *= airDamp;
      p.vy *= airDamp;
      p.va *= 0.96;

      // Micro-sleep to keep stacked skyscrapers super crisp & jitter-free!
      if (!p.returning && !p.thrusterOn && Math.hypot(p.vx, p.vy) < 0.14 && Math.abs(p.va) < 0.008) {
        p.vx *= 0.7;
        p.va *= 0.7;
      }

      p.x = safeNum(p.x + p.vx * stepScale, this.worldW * 0.5);
      if (this.circular) p.x = wrapX(p.x, this.worldW);
      p.y = safeNum(p.y + p.vy * stepScale, this.worldH * 0.5);
      p.angle = safeNum(p.angle + p.va * stepScale, 0);

      // Sky Carrier Pit cleanup
      if (this.hasOpenPit && p.y > this.worldH + 260) {
        p.dead = true;
      }
    }
  }

  _stepRopesAndWelds(dt, stepScale) {
    // Ropes / Webs / Tendrils
    for (let i = this.ropes.length - 1; i >= 0; i--) {
      const r = this.ropes[i];
      r.life -= dt;
      const pa = this.getAnchorPos(r.a);
      const pb = this.getAnchorPos(r.b);
      if (r.life <= 0 || !pa || !pb) {
        this.ropes.splice(i, 1);
        continue;
      }
      if (r.reelSpeed > 0) {
        r.len = Math.max(r.minLen, r.len - r.reelSpeed * stepScale);
      }
      const dx = pb.x - pa.x;
      const dy = pb.y - pa.y;
      const d = Math.hypot(dx, dy) || 0.0001;
      if (r.tautOnly && d <= r.len) continue;
      const diff = (d - r.len) / d;
      const nx = dx / d, ny = dy / d;

      const wA = pa.node ? (pa.node.pinned ? 0 : pa.node.invMass) : (pa.prop ? pa.prop.effInvMass : 0);
      const wB = pb.node ? (pb.node.pinned ? 0 : pb.node.invMass) : (pb.prop ? pb.prop.effInvMass : 0);
      const wSum = wA + wB;
      if (wSum <= 0) continue;

      const corr = (d - r.len) * 0.65;
      if (pa.node && wA > 0) {
        const sA = wA / wSum;
        pa.node.x += nx * corr * sA;
        pa.node.y += ny * corr * sA;
      } else if (pa.prop && wA > 0) {
        const sA = wA / wSum;
        pa.prop.x += nx * corr * sA;
        pa.prop.y += ny * corr * sA;
        pa.prop.vx += nx * diff * 2.2 * sA;
        pa.prop.vy += ny * diff * 2.2 * sA;
      }
      if (pb.node && wB > 0) {
        const sB = wB / wSum;
        pb.node.x -= nx * corr * sB;
        pb.node.y -= ny * corr * sB;
      } else if (pb.prop && wB > 0) {
        const sB = wB / wSum;
        pb.prop.x -= nx * corr * sB;
        pb.prop.y -= ny * corr * sB;
        pb.prop.vx -= nx * diff * 2.2 * sB;
        pb.prop.vy -= ny * diff * 2.2 * sB;
      }
    }

    // Welds (rigidly link two bodies or body-to-world)
    for (let i = this.welds.length - 1; i >= 0; i--) {
      const w = this.welds[i];
      const pa = this.getAnchorPos(w.a);
      const pb = this.getAnchorPos(w.b);
      if (!pa || !pb) {
        this.welds.splice(i, 1);
        continue;
      }
      // Target offset rotated by body A's angle if A is a prop
      const angA = pa.prop ? pa.prop.angle : 0;
      const c = Math.cos(angA), s = Math.sin(angA);
      const tx = pa.x + (w.dx * c - w.dy * s);
      const ty = pa.y + (w.dx * s + w.dy * c);
      const ex = tx - pb.x;
      const ey = ty - pb.y;

      if (pb.prop && pb.prop.effInvMass > 0) {
        pb.prop.x += ex * 0.72;
        pb.prop.y += ey * 0.72;
        if (pa.prop) {
          const avgVx = (pa.prop.vx + pb.prop.vx) * 0.5;
          const avgVy = (pa.prop.vy + pb.prop.vy) * 0.5;
          if (pa.prop.effInvMass > 0) {
            pa.prop.vx = avgVx; pa.prop.vy = avgVy;
            pa.prop.x -= ex * 0.25; pa.prop.y -= ey * 0.25;
          }
          pb.prop.vx = avgVx; pb.prop.vy = avgVy;
          pb.prop.angle = pa.prop.angle + w.angleDiff;
        } else if (pa.node) {
          pb.prop.vx = pa.node.vx;
          pb.prop.vy = pa.node.vy;
          // If rocket thruster welded to hero, push hero too!
          if (pb.prop.material === 'thruster' && pb.prop.thrusterOn) {
            pa.node.addImpulse(Math.cos(pb.prop.angle) * 2.2, Math.sin(pb.prop.angle) * 2.2);
          }
        } else {
          // Welded to world!
          pb.prop.vx *= 0.2;
          pb.prop.vy *= 0.2;
          pb.prop.va *= 0.2;
        }
      } else if (pb.node && !pb.node.pinned) {
        pb.node.x += ex * 0.7;
        pb.node.y += ey * 0.7;
      }
    }
  }

  _collideHeroesWithPlatforms() {
    for (const h of this.heroes) {
      if (h.frozen) continue;
      for (const n of h.nodes) {
        // World borders (no side walls in circular infinite cityscape!)
        if (!this.circular) {
          if (n.x < n.r + 10) { n.x = n.r + 10; n.ox = n.x + (n.x - n.ox) * 0.3; }
          if (n.x > this.worldW - n.r - 10) { n.x = this.worldW - n.r - 10; n.ox = n.x + (n.x - n.ox) * 0.3; }
        }
        if (n.y < -360) { n.y = -360; n.oy = n.y + (n.y - n.oy) * 0.3; }
        if (!this.hasOpenPit && n.y > this.worldH - n.r - 10) {
          n.y = this.worldH - n.r - 10;
          n.grounded = true;
        }

        // Static platforms
        for (const plat of this.platforms) {
          if (plat.oneWay && n.vy < 0) continue;
          const cx = clamp(n.x, plat.x, plat.x + plat.w);
          const cy = clamp(n.y, plat.y, plat.y + plat.h);
          const dx = n.x - cx;
          const dy = n.y - cy;
          const d2 = dx * dx + dy * dy;
          if (d2 < n.r * n.r) {
            let nx = 0, ny = -1, pen = 0;
            if (d2 > 0.0001) {
              const d = Math.sqrt(d2);
              nx = dx / d; ny = dy / d;
              pen = n.r - d;
            } else {
              // Inside AABB: push out nearest edge
              const dl = n.x - plat.x;
              const dr = plat.x + plat.w - n.x;
              const dt = n.y - plat.y;
              const db = plat.y + plat.h - n.y;
              const m = Math.min(dl, dr, dt, db);
              if (m === dt) { nx = 0; ny = -1; pen = dt + n.r; }
              else if (m === db) { nx = 0; ny = 1; pen = db + n.r; }
              else if (m === dl) { nx = -1; ny = 0; pen = dl + n.r; }
              else { nx = 1; ny = 0; pen = dr + n.r; }
            }
            const vx = n.x - n.ox;
            const vy = n.y - n.oy;
            const impact = -(vx * nx + vy * ny);
            n.x += nx * pen;
            n.y += ny * pen;
            if (ny < -0.6) n.grounded = true;

            // Friction & bounce
            const fric = h.iceTimer > 0 ? 0.98 : 0.72;
            const tx = -ny, ty = nx;
            const vt = vx * tx + vy * ty;
            const bounce = impact > 10 ? 0.25 : 0.05;
            const nvx = tx * vt * fric + nx * Math.max(0, impact * bounce);
            const nvy = ty * vt * fric + ny * Math.max(0, impact * bounce);
            n.ox = n.x - nvx;
            n.oy = n.y - nvy;

            if (impact > 16 && n === h.chest) {
              this.sfx.hit(Math.min(1, impact / 24));
              this.addShake(Math.min(10, impact * 0.35));
              this.spawnParticles(n.x, n.y, '#facc15', 7, 6);
              if (impact > 20) {
                this.spawnPopup(n.x, n.y - 24, 'WHAM!', '#facc15', 1.0);
                h.takeDamage(impact * 0.65, this);
              }
            }
          }
        }
      }
    }
  }

  _collidePropsWithPlatforms() {
    for (const p of this.props) {
      if (p.dead || p.effInvMass === 0) continue;
      const hw = p.halfW;
      const hh = p.halfH;

      // World side/top bounds (open sides in circular world!)
      if (!this.circular) {
        if (p.x - hw < 10) {
          p.x = 10 + hw;
          this._bouncePropWall(p, 1, 0);
        } else if (p.x + hw > this.worldW - 10) {
          p.x = this.worldW - 10 - hw;
          this._bouncePropWall(p, -1, 0);
        }
      }
      if (p.y - hh < -380) {
        p.y = -380 + hh;
        this._bouncePropWall(p, 0, 1);
      }

      for (const plat of this.platforms) {
        // Approximate rotated box AABB extents for ultra-stable stacking
        const c = Math.abs(Math.cos(p.angle)), s = Math.abs(Math.sin(p.angle));
        const ex = p.isCircle ? p.radius : (p.w * 0.5 * c + p.h * 0.5 * s);
        const ey = p.isCircle ? p.radius : (p.w * 0.5 * s + p.h * 0.5 * c);

        const ox = Math.min(p.x + ex, plat.x + plat.w) - Math.max(p.x - ex, plat.x);
        const oy = Math.min(p.y + ey, plat.y + plat.h) - Math.max(p.y - ey, plat.y);
        if (ox > 0 && oy > 0) {
          if (oy <= ox) {
            const ny = p.y < plat.y + plat.h * 0.5 ? -1 : 1;
            p.y += ny * oy;
            this._bouncePropWall(p, 0, ny);
            // Gently level blocks resting on flat surfaces
            if (ny < 0 && !p.isCircle && Math.abs(p.vy) < 1.5) {
              const nearestRight = Math.round(p.angle / (Math.PI / 2)) * (Math.PI / 2);
              p.angle += (nearestRight - p.angle) * 0.14;
              p.va *= 0.65;
            }
          } else {
            const nx = p.x < plat.x + plat.w * 0.5 ? -1 : 1;
            p.x += nx * ox;
            this._bouncePropWall(p, nx, 0);
          }
        }
      }
    }
  }

  _bouncePropWall(p, nx, ny) {
    const vn = p.vx * nx + p.vy * ny;
    if (vn >= 0) return;
    const impact = -vn;

    // Vibranium shield ricochet!
    if (p.material === 'shield' && p.ricochetsLeft > 0) {
      p.ricochetsLeft--;
      p.vx -= 2 * vn * nx;
      p.vy -= 2 * vn * ny;
      p.va = (Math.random() > 0.5 ? 1 : -1) * 0.35;
      this.sfx.clang();
      this.spawnParticles(p.x, p.y, '#38bdf8', 10, 7);
      this.spawnPopup(p.x, p.y - 20, 'CLANG!', '#38bdf8', 0.95);
      if (p.ricochetsLeft <= 0) p.returning = true;
      return;
    }

    const rest = p.material === 'shield' ? 0.85 : (p.material === 'metal' ? 0.25 : 0.15);
    const fric = p.iceTimer > 0 ? 0.98 : (p.material === 'car' ? 0.95 : 0.78);

    p.vx -= (1 + rest) * vn * nx;
    p.vy -= (1 + rest) * vn * ny;
    const tx = -ny, ty = nx;
    const vt = p.vx * tx + p.vy * ty;
    p.vx -= vt * (1 - fric) * tx;
    p.vy -= vt * (1 - fric) * ty;

    if (impact > 9.5) {
      this.sfx.hit(Math.min(1, impact / 22));
      if (p.material === 'glass' && impact > 9.5) this.damageProp(p, impact * 2.8);
      else if (p.material === 'explosive' && impact > 14) this.damageProp(p, impact * 2.2);
      else if (impact > 16) this.damageProp(p, impact * 1.4);
    }
  }

  _collidePropsWithProps() {
    const n = this.props.length;
    for (let i = 0; i < n; i++) {
      const a = this.props[i];
      if (a.dead) continue;
      const ca = Math.abs(Math.cos(a.angle)), sa = Math.abs(Math.sin(a.angle));
      const aex = a.isCircle ? a.radius : (a.w * 0.5 * ca + a.h * 0.5 * sa);
      const aey = a.isCircle ? a.radius : (a.w * 0.5 * sa + a.h * 0.5 * ca);

      for (let j = i + 1; j < n; j++) {
        const b = this.props[j];
        if (b.dead) continue;
        if (a.effInvMass === 0 && b.effInvMass === 0) continue;

        const cb = Math.abs(Math.cos(b.angle)), sb = Math.abs(Math.sin(b.angle));
        const bex = b.isCircle ? b.radius : (b.w * 0.5 * cb + b.h * 0.5 * sb);
        const bey = b.isCircle ? b.radius : (b.w * 0.5 * sb + b.h * 0.5 * cb);

        const ox = Math.min(a.x + aex, b.x + bex) - Math.max(a.x - aex, b.x - bex);
        const oy = Math.min(a.y + aey, b.y + bey) - Math.max(a.y - aey, b.y - bey);
        if (ox <= 0 || oy <= 0) continue;

        let nx = 0, ny = 0, pen = 0;
        if (ox < oy) {
          nx = a.x < b.x ? 1 : -1;
          pen = ox;
        } else {
          ny = a.y < b.y ? 1 : -1;
          pen = oy;
        }

        const wSum = a.effInvMass + b.effInvMass;
        if (wSum <= 0) continue;

        // Positional separation
        const sep = pen * 0.82 / wSum;
        a.x -= nx * sep * a.effInvMass;
        a.y -= ny * sep * a.effInvMass;
        b.x += nx * sep * b.effInvMass;
        b.y += ny * sep * b.effInvMass;

        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const vn = rvx * nx + rvy * ny;
        if (vn > 0) continue;

        const impact = -vn;

        // Bounce pad super-launch!
        if (a.material === 'bounce' || b.material === 'bounce') {
          const pad = a.material === 'bounce' ? a : b;
          const other = pad === a ? b : a;
          pad.bounceAnim = 1;
          other.vy = -22;
          other.vx += (Math.random() - 0.5) * 4;
          this.sfx.boing();
          this.spawnPopup(pad.x, pad.y - 24, 'BOING!', '#4ade80', 1.0);
          continue;
        }

        // Shield ricochet off props
        if ((a.material === 'shield' && a.ricochetsLeft > 0) || (b.material === 'shield' && b.ricochetsLeft > 0)) {
          const sh = a.material === 'shield' ? a : b;
          const other = sh === a ? b : a;
          sh.ricochetsLeft--;
          sh.vx = -sh.vx * 0.9 + (Math.random() - 0.5) * 6;
          sh.vy = -sh.vy * 0.9 - 3;
          other.applyImpulse((sh === a ? nx : -nx) * 32, (sh === a ? ny : -ny) * 32);
          this.damageProp(other, 32);
          this.sfx.clang();
          this.spawnPopup(sh.x, sh.y - 18, 'CLANG!', '#38bdf8', 0.95);
          if (sh.ricochetsLeft <= 0) sh.returning = true;
          continue;
        }

        const rest = 0.14;
        const jImp = -(1 + rest) * vn / wSum;
        a.vx -= jImp * nx * a.effInvMass;
        a.vy -= jImp * ny * a.effInvMass;
        b.vx += jImp * nx * b.effInvMass;
        b.vy += jImp * ny * b.effInvMass;

        // Friction on stacked blocks
        const tx = -ny, ty = nx;
        const vt = rvx * tx + rvy * ty;
        const jt = clamp(-vt * 0.35 / wSum, -Math.abs(jImp) * 0.6, Math.abs(jImp) * 0.6);
        a.vx -= jt * tx * a.effInvMass;
        a.vy -= jt * ty * a.effInvMass;
        b.vx += jt * tx * b.effInvMass;
        b.vy += jt * ty * b.effInvMass;

        // Damage on fast smash
        if (impact > 8.5) {
          const heavyBonus = (a.material === 'hammer' || b.material === 'hammer' || a.material === 'car' || b.material === 'car') ? 2.4 : 1.0;
          this.damageProp(a, impact * 1.8 * heavyBonus);
          this.damageProp(b, impact * 1.8 * heavyBonus);
          if (impact > 12) {
            this.sfx.hit(Math.min(1, impact / 20));
            this.addShake(Math.min(10, impact * 0.35));
            this.spawnParticles((a.x + b.x) * 0.5, (a.y + b.y) * 0.5, '#facc15', 8, 6);
          }
        }
      }
    }
  }

  _collideHeroesWithProps() {
    for (const h of this.heroes) {
      for (const p of this.props) {
        if (p.dead) continue;
        // Skip owner's own returning hammer/shield so it doesn't smack them
        if (p.ownerHeroId === h.id && (p.returning || p.ricochetsLeft > 0)) continue;

        const c = Math.cos(-p.angle), s = Math.sin(-p.angle);
        const hw = p.halfW, hh = p.halfH;

        for (const n of h.nodes) {
          // Transform node to prop local space
          const rdx = n.x - p.x;
          const rdy = n.y - p.y;
          const lx = rdx * c - rdy * s;
          const ly = rdx * s + rdy * c;

          let hit = false, lnx = 0, lny = 0, pen = 0;
          if (p.isCircle) {
            const d = Math.hypot(lx, ly);
            if (d < p.radius + n.r && d > 0.0001) {
              hit = true;
              lnx = lx / d; lny = ly / d;
              pen = p.radius + n.r - d;
            }
          } else {
            const cx = clamp(lx, -hw, hw);
            const cy = clamp(ly, -hh, hh);
            const dx = lx - cx;
            const dy = ly - cy;
            const d2 = dx * dx + dy * dy;
            if (d2 < n.r * n.r) {
              hit = true;
              if (d2 > 0.0001) {
                const d = Math.sqrt(d2);
                lnx = dx / d; lny = dy / d;
                pen = n.r - d;
              } else {
                const px = hw - Math.abs(lx);
                const py = hh - Math.abs(ly);
                if (px < py) { lnx = lx < 0 ? -1 : 1; pen = px + n.r; }
                else { lny = ly < 0 ? -1 : 1; pen = py + n.r; }
              }
            }
          }

          if (!hit) continue;

          // Rotate normal back to world space
          const wc = Math.cos(p.angle), ws = Math.sin(p.angle);
          const nx = lnx * wc - lny * ws;
          const ny = lnx * ws + lny * wc;

          // Bounce pad launches hero!
          if (p.material === 'bounce') {
            p.bounceAnim = 1;
            h.applyImpulseAll(nx * 4, -22);
            this.sfx.boing();
            this.spawnPopup(p.x, p.y - 26, 'BOING!', '#4ade80', 1.1);
            break;
          }

          const wN = (h.frozen || n.pinned) ? 0 : n.invMass;
          const wP = p.effInvMass;
          const wSum = wN + wP;
          if (wSum <= 0) continue;

          const sep = pen / wSum;
          if (wN > 0) {
            n.x += nx * sep * wN;
            n.y += ny * sep * wN;
            if (ny < -0.6) n.grounded = true;
          }
          if (wP > 0) {
            p.x -= nx * sep * wP;
            p.y -= ny * sep * wP;
          }

          const rvx = n.vx - p.vx;
          const rvy = n.vy - p.vy;
          const vn = rvx * nx + rvy * ny;
          if (vn >= 0) continue;

          const impact = -vn;
          const imp = (1.15 * impact) / wSum;
          if (wN > 0) n.addImpulse(nx * imp, ny * imp);
          if (wP > 0) p.applyImpulse(-nx * imp * 1.1, -ny * imp * 1.1, rdx * 0.25, rdy * 0.25);

          // Special Hammer / Shield impact on enemies!
          if ((p.material === 'hammer' || p.material === 'shield') && impact > 7) {
            if (p.material === 'hammer') {
              this.sfx.thunder();
              this.addShake(11);
              this.addHitStop(0.035);
              h.knockRagdoll(1.7);
              h.applyImpulseAll(-nx * 18, -ny * 12 - 8);
              h.takeDamage(34, this);
              this.spawnPopup(h.chest.x, h.chest.y - 30, 'ZAP-BOOM!', '#60a5fa', 1.25);
              // Chain lightning to another nearby foe!
              this._chainLightningFrom(h.chest.x, h.chest.y, p.ownerHeroId, h.id);
              break;
            } else if (p.material === 'shield') {
              this.sfx.clang();
              this.addShake(8);
              h.knockRagdoll(1.3);
              h.applyImpulseAll(-nx * 15, -ny * 10 - 6);
              h.takeDamage(24, this);
              this.spawnPopup(h.chest.x, h.chest.y - 28, 'CLANG!', '#ef4444', 1.15);
              if (p.ricochetsLeft > 0) {
                p.ricochetsLeft--;
                p.vx = -p.vx * 0.9;
                p.vy = -p.vy * 0.9 - 3;
                if (p.ricochetsLeft <= 0) p.returning = true;
              }
              break;
            }
          }

          // Hero smashing through glass / props OR fast prop hitting hero!
          if (impact > 9.5) {
            const heroSpeed = Math.hypot(n.vx, n.vy);
            const propSpeed = Math.hypot(p.vx, p.vy);
            this.damageProp(p, impact * (h.strength * 2.2));
            if (propSpeed > 10 && propSpeed > heroSpeed * 0.85 && p.mass >= 2.2) {
              h.knockRagdoll(1.2);
              if (h.iceTimer > 0) this.shatterIce(h);
              h.takeDamage(impact * 1.4, this);
              this.sfx.hit(Math.min(1, impact / 20));
              this.addShake(Math.min(10, impact * 0.4));
              this.spawnPopup(h.chest.x, h.chest.y - 24, impact > 16 ? 'POW!' : 'BAM!', '#facc15', 1.05);
              break;
            }
          }
        }
      }
    }
  }

  _collideHeroesWithHeroes() {
    const count = this.heroes.length;
    for (let i = 0; i < count; i++) {
      const a = this.heroes[i];
      for (let j = i + 1; j < count; j++) {
        const b = this.heroes[j];
        const dx = b.chest.x - a.chest.x;
        const dy = b.chest.y - a.chest.y;
        const minDist = (a.chest.r + b.chest.r) * 1.35;
        const d = Math.hypot(dx, dy);
        if (d < minDist && d > 0.01) {
          const nx = dx / d, ny = dy / d;
          const overlap = (minDist - d) * 0.45;
          if (!a.frozen) { a.chest.x -= nx * overlap; a.chest.y -= ny * overlap; }
          if (!b.frozen) { b.chest.x += nx * overlap; b.chest.y += ny * overlap; }

          const rvx = a.chest.vx - b.chest.vx;
          const rvy = a.chest.vy - b.chest.vy;
          const closing = rvx * nx + rvy * ny;
          if (closing > 10.5) {
            // Super collision / Dash tackle!
            const dmgA = closing * 0.9 * b.strength;
            const dmgB = closing * 0.9 * a.strength;
            if (a.strength > b.strength * 1.2 || closing > 14) {
              b.knockRagdoll(1.3);
              b.applyImpulseAll(nx * closing * 0.85, ny * closing * 0.85 - 5);
              b.takeDamage(dmgB, this);
            }
            if (b.strength > a.strength * 1.2 || closing > 16) {
              a.knockRagdoll(1.1);
              a.applyImpulseAll(-nx * closing * 0.65, -ny * closing * 0.65 - 4);
              a.takeDamage(dmgA, this);
            }
            this.sfx.hit(Math.min(1, closing / 20));
            this.addShake(Math.min(12, closing * 0.45));
            this.addHitStop(0.03);
            this.spawnParticles((a.chest.x + b.chest.x) * 0.5, (a.chest.y + b.chest.y) * 0.5, '#facc15', 12, 8);
            this.spawnPopup((a.chest.x + b.chest.x) * 0.5, (a.chest.y + b.chest.y) * 0.5 - 26, closing > 16 ? 'POW!' : 'BAM!', '#facc15', 1.15);
          }
        }
      }
    }
  }

  _chainLightningFrom(x, y, ownerHeroId, ignoreHeroId) {
    let best = null, bestD = 260;
    for (const h of this.heroes) {
      if (h.id === ownerHeroId || h.id === ignoreHeroId) continue;
      const d = dist(x, y, h.chest.x, h.chest.y);
      if (d < bestD) { bestD = d; best = h; }
    }
    if (best) {
      this.spawnLightning(x, y, best.chest.x, best.chest.y, '#60a5fa', 0.28);
      best.knockRagdoll(1.1);
      best.applyImpulseAll((best.chest.x - x) * 0.08, -9);
      best.takeDamage(20, this);
      this.spawnPopup(best.chest.x, best.chest.y - 26, 'ZAP!', '#38bdf8', 1.0);
    }
  }

  _stepPortals(dt) {
    for (const pt of this.portals) pt.age += dt;
    if (this.portals.length < 2) return;
    const pA = this.portals.find(p => p.slot === 'A');
    const pB = this.portals.find(p => p.slot === 'B');
    if (!pA || !pB) return;

    const pairs = [[pA, pB], [pB, pA]];
    for (const [entry, exit] of pairs) {
      // Teleport heroes
      for (const h of this.heroes) {
        if (h.frozen || h.portalCooldown > 0) continue;
        if (dist(h.chest.x, h.chest.y, entry.x, entry.y) < entry.radius * 0.92) {
          const spd = Math.max(13, Math.hypot(h.chest.vx, h.chest.vy) * 1.15);
          const outX = exit.x + exit.nx * (exit.radius + 26);
          const outY = exit.y + exit.ny * (exit.radius + 26);
          h.teleportTo(outX, outY, exit.nx * spd, exit.ny * spd - 3);
          h.portalCooldown = 0.48;
          this.sfx.portal();
          this.spawnParticles(exit.x, exit.y, exit.color, 14, 7, 'glow');
          this.spawnPopup(exit.x, exit.y - 30, 'WHOOSH!', exit.color, 0.95);
        }
      }
      // Teleport props
      for (const p of this.props) {
        if (p.dead || p.effInvMass === 0 || p.portalCooldown > 0) continue;
        if (dist(p.x, p.y, entry.x, entry.y) < entry.radius * 0.95) {
          const spd = Math.max(14, Math.hypot(p.vx, p.vy) * 1.18);
          p.x = exit.x + exit.nx * (exit.radius + 28);
          p.y = exit.y + exit.ny * (exit.radius + 28);
          p.vx = exit.nx * spd;
          p.vy = exit.ny * spd - 2;
          p.portalCooldown = 0.42;
          this.sfx.portal();
          this.spawnParticles(exit.x, exit.y, exit.color, 10, 6, 'glow');
        }
      }
    }
  }

  _stepProjectiles(dt, stepScale) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      pr.x += pr.vx * stepScale;
      pr.y += pr.vy * stepScale;
      if (this.circular) pr.x = wrapX(pr.x, this.worldW);

      if (pr.life <= 0 || (!this.circular && (pr.x < 0 || pr.x > this.worldW)) || pr.y < -450 || pr.y > this.worldH + 200) {
        this.projectiles.splice(i, 1);
        continue;
      }

      // Hit platforms
      let hit = false;
      for (const plat of this.platforms) {
        if (pr.x > plat.x && pr.x < plat.x + plat.w && pr.y > plat.y && pr.y < plat.y + plat.h) {
          hit = true;
          this.spawnParticles(pr.x, pr.y, pr.color, 10, 6, 'glow');
          break;
        }
      }

      // Hit heroes
      if (!hit) {
        for (const h of this.heroes) {
          if (h.id === pr.ownerHeroId) continue;
          if (dist(pr.x, pr.y, h.chest.x, h.chest.y) < 30 * h.scale + pr.r) {
            hit = true;
            // Vibranium shield guard deflects blasts back!
            if (h.shieldGuardTimer > 0) {
              pr.vx = -pr.vx;
              pr.vy = -pr.vy;
              pr.ownerHeroId = h.id;
              this.sfx.clang();
              this.spawnPopup(h.chest.x, h.chest.y - 30, 'DEFLECT!', '#38bdf8', 1.0);
              hit = false;
              break;
            }
            const spd = Math.hypot(pr.vx, pr.vy) || 1;
            const nx = pr.vx / spd, ny = pr.vy / spd;
            if (pr.kind === 'frost') {
              h.iceTimer = 3.8;
              h.knockRagdoll(1.8);
              this.sfx.freeze();
              this.spawnPopup(h.chest.x, h.chest.y - 30, 'FREEZE!', '#67e8f9', 1.1);
            } else {
              h.knockRagdoll(1.1);
              h.applyImpulseAll(nx * pr.knockback, ny * pr.knockback - 4);
              h.takeDamage(pr.damage, this);
              this.sfx.hit(0.75);
              this.addShake(6);
              this.spawnPopup(h.chest.x, h.chest.y - 24, pr.popup || 'ZAP!', pr.color, 1.0);
            }
            this.spawnParticles(pr.x, pr.y, pr.color, 14, 8, 'glow');
            break;
          }
        }
      }

      // Hit props
      if (!hit) {
        for (const p of this.props) {
          if (p.dead) continue;
          if (Math.abs(pr.x - p.x) < p.halfW + pr.r && Math.abs(pr.y - p.y) < p.halfH + pr.r) {
            hit = true;
            const spd = Math.hypot(pr.vx, pr.vy) || 1;
            if (pr.kind === 'frost') {
              p.iceTimer = 5.0;
              this.sfx.freeze();
            } else {
              p.applyImpulse((pr.vx / spd) * pr.knockback * 2.2, (pr.vy / spd) * pr.knockback * 2.2);
              this.damageProp(p, pr.damage * 1.4);
            }
            this.spawnParticles(pr.x, pr.y, pr.color, 10, 6, 'glow');
            break;
          }
        }
      }

      if (hit) this.projectiles.splice(i, 1);
    }
  }

  _stepFX(dt, stepScale) {
    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].life -= dt;
      if (this.beams[i].life <= 0) this.beams.splice(i, 1);
    }
    for (let i = this.lightningArcs.length - 1; i >= 0; i--) {
      this.lightningArcs[i].life -= dt;
      if (this.lightningArcs[i].life <= 0) this.lightningArcs.splice(i, 1);
    }
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      const t = 1 - Math.max(0, sw.life / sw.maxLife);
      sw.r = 12 + (sw.maxR - 12) * (1 - Math.pow(1 - t, 3));
      if (sw.life <= 0) this.shockwaves.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) { this.particles.splice(i, 1); continue; }
      pt.vy += pt.gravity * stepScale;
      pt.x += pt.vx * stepScale;
      pt.y += pt.vy * stepScale;
      pt.rot += pt.vrot * stepScale;
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pp = this.popups[i];
      pp.life -= dt;
      if (pp.life <= 0) { this.popups.splice(i, 1); continue; }
      pp.x += pp.vx * stepScale;
      pp.y += pp.vy * stepScale;
      pp.vy *= 0.94;
    }
  }
}

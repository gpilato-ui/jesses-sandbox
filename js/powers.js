// All 12 Superhero Powers + Autonomous Superhero Team AI
import { POWERS, PROP_CATALOG } from './presets.js';
import { dist, clamp } from './physics.js?v=7';

function pointToSegmentDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 < 0.0001) return Math.hypot(px - x1, py - y1);
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / len2, 0, 1);
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export function triggerPower(world, hero, slot, tx, ty) {
  if (!hero || hero.frozen || hero.koTimer > 0 || hero.iceTimer > 0) return false;
  const powerId = slot === 2 ? hero.config.power2 : hero.config.power1;
  const def = POWERS[powerId];
  if (!def) return false;

  if (slot === 2) {
    if (hero.cd2 > 0) return false;
    hero.cd2 = def.cooldown;
  } else {
    if (hero.cd1 > 0) return false;
    hero.cd1 = def.cooldown;
  }

  hero.aimX = tx;
  hero.aimY = ty;
  hero.facing = tx >= hero.chest.x ? 1 : -1;

  const hand = hero.facing > 0 ? hero.rHand : hero.lHand;
  const dx = tx - hand.x;
  const dy = ty - hand.y;
  const d = Math.hypot(dx, dy) || 1;
  const nx = dx / d;
  const ny = dy / d;

  switch (powerId) {
    case 'web':
      return powerWeb(world, hero, hand, tx, ty, nx, ny);
    case 'repulsor':
      return powerRepulsor(world, hero, hand, nx, ny);
    case 'unibeam':
      return powerUnibeam(world, hero, nx, ny);
    case 'hammer':
      return powerHammer(world, hero, hand, tx, ty, nx, ny);
    case 'gamma':
      return powerGamma(world, hero, nx, ny);
    case 'shield':
      return powerShield(world, hero, hand, nx, ny);
    case 'laser':
      return powerLaser(world, hero, nx, ny);
    case 'frost':
      return powerFrost(world, hero, hand, nx, ny);
    case 'portal':
      return powerPortal(world, hero, tx, ty, nx, ny);
    case 'telekinesis':
      return powerTelekinesis(world, hero, tx, ty, nx, ny);
    case 'symbiote':
      return powerSymbiote(world, hero, hand, tx, ty, nx, ny);
    case 'flight':
      return powerDash(world, hero, nx, ny);
    default:
      return false;
  }
}

// 1. WEB-SLINGING & WEB-YANK
function powerWeb(world, hero, hand, tx, ty, nx, ny) {
  // If already swinging on a web, release it with an awesome acrobatic flip!
  if (hero.activeWebId) {
    const idx = world.ropes.findIndex(r => r.id === hero.activeWebId);
    if (idx !== -1) {
      world.ropes.splice(idx, 1);
      hero.activeWebId = null;
      hero.applyImpulseAll(nx * 5, -9);
      world.sfx.thwip();
      world.spawnPopup(hero.chest.x, hero.chest.y - 30, 'FLIP!', '#e2e8f0', 0.9);
      return true;
    }
    hero.activeWebId = null;
  }

  world.sfx.thwip();

  // Check if aiming near an enemy hero or dynamic prop to WEB-YANK!
  let targetHero = null;
  let bestD = 120;
  for (const other of world.heroes) {
    if (other.id === hero.id) continue;
    const dd = dist(tx, ty, other.chest.x, other.chest.y);
    if (dd < bestD && dist(hero.chest.x, hero.chest.y, other.chest.x, other.chest.y) < 680) {
      bestD = dd;
      targetHero = other;
    }
  }
  if (targetHero) {
    world.addRope(
      { type: 'hero', heroId: hero.id, nodeIdx: hero.facing > 0 ? 7 : 5 },
      { type: 'hero', heroId: targetHero.id, nodeIdx: 2 },
      { kind: 'web', color: '#f8fafc', reelSpeed: 9, minLen: 55, life: 1.3, ownerHeroId: hero.id }
    );
    targetHero.knockRagdoll(1.2);
    const pullX = (hero.chest.x - targetHero.chest.x);
    const pullY = (hero.chest.y - targetHero.chest.y);
    const pd = Math.hypot(pullX, pullY) || 1;
    targetHero.applyImpulseAll((pullX / pd) * 16, (pullY / pd) * 12 - 7);
    world.spawnPopup(targetHero.chest.x, targetHero.chest.y - 30, 'THWIP!', '#ffffff', 1.15);
    return true;
  }

  let targetProp = null;
  let bestPD = 100;
  for (const p of world.props) {
    if (p.dead || p.effInvMass === 0) continue;
    const dd = dist(tx, ty, p.x, p.y);
    if (dd < bestPD && dist(hero.chest.x, hero.chest.y, p.x, p.y) < 650) {
      bestPD = dd;
      targetProp = p;
    }
  }
  if (targetProp) {
    world.addRope(
      { type: 'hero', heroId: hero.id, nodeIdx: hero.facing > 0 ? 7 : 5 },
      { type: 'prop', propId: targetProp.id, lx: 0, ly: 0 },
      { kind: 'web', color: '#f8fafc', reelSpeed: 10, minLen: 60, life: 1.4, ownerHeroId: hero.id }
    );
    const pullX = hero.chest.x - targetProp.x;
    const pullY = hero.chest.y - targetProp.y;
    const pd = Math.hypot(pullX, pullY) || 1;
    targetProp.applyImpulse((pullX / pd) * 42, (pullY / pd) * 32 - 14);
    world.spawnPopup(targetProp.x, targetProp.y - 24, 'YOINK!', '#ffffff', 1.0);
    return true;
  }

  // Otherwise shoot an overhead web swing anchor!
  let ax = clamp(hand.x + nx * 360, 40, world.worldW - 40);
  let ay = clamp(Math.min(hand.y + ny * 360, hand.y - 140), 32, world.worldH - 220);

  // Snap to overhead girders/rooftops if near ray!
  for (const plat of world.platforms) {
    if (plat.kind === 'girder' || plat.y < hand.y - 60) {
      const cx = clamp(ax, plat.x + 10, plat.x + plat.w - 10);
      const cy = plat.y + plat.h * 0.5;
      if (dist(ax, ay, cx, cy) < 160) {
        ax = cx;
        ay = cy;
        break;
      }
    }
  }

  const webLen = clamp(dist(hand.x, hand.y, ax, ay) * 0.86, 95, 360);
  const rope = world.addRope(
    { type: 'hero', heroId: hero.id, nodeIdx: hero.facing > 0 ? 7 : 5 },
    { type: 'world', x: ax, y: ay },
    { kind: 'web', color: '#f8fafc', len: webLen, reelSpeed: 1.6, minLen: 90, life: 4.5, ownerHeroId: hero.id }
  );
  if (rope) {
    hero.activeWebId = rope.id;
    // Give exhilarating swing launch!
    hero.applyImpulseAll(nx * 10, -8.5);
    world.spawnParticles(ax, ay, '#ffffff', 8, 4);
    world.spawnPopup(hand.x, hand.y - 24, 'THWIP!', '#ffffff', 1.05);
  }
  return true;
}

// 2. REPULSOR BLAST & HOVER
function powerRepulsor(world, hero, hand, nx, ny) {
  world.sfx.repulsor();
  world.projectiles.push({
    x: hand.x + nx * 12,
    y: hand.y + ny * 12,
    vx: nx * 26,
    vy: ny * 26,
    r: 11,
    color: hero.config.accentColor || '#38bdf8',
    glow: '#fde047',
    kind: 'repulsor',
    ownerHeroId: hero.id,
    team: hero.team,
    damage: 22 * hero.strength,
    knockback: 16,
    popup: 'PEW!',
    life: 1.4
  });
  // Cool jet recoil!
  hero.applyImpulseAll(-nx * 2.5, -ny * 2.0 - 1.5);
  world.spawnParticles(hand.x, hand.y, '#38bdf8', 8, 6, 'glow');
  return true;
}

// 3. MEGA UNIBEAM
function powerUnibeam(world, hero, nx, ny) {
  world.sfx.unibeam();
  world.addShake(14);
  world.addHitStop(0.035);
  world.speedLines = Math.max(world.speedLines, 0.35);

  const sx = hero.chest.x + nx * 14;
  const sy = hero.chest.y + ny * 14;
  const ex = sx + nx * 1350;
  const ey = sy + ny * 1350;

  world.beams.push({
    x1: sx, y1: sy, x2: ex, y2: ey,
    width: 34 * hero.scale,
    color: '#22d3ee',
    core: '#ffffff',
    life: 0.34,
    maxLife: 0.34
  });
  world.spawnPopup(sx + nx * 90, sy + ny * 90 - 24, 'UNIBEAM!', '#22d3ee', 1.35);
  hero.applyImpulseAll(-nx * 7, -ny * 5);

  // Blast every hero & prop along beam!
  for (const other of world.heroes) {
    if (other.id === hero.id) continue;
    if (pointToSegmentDist(other.chest.x, other.chest.y, sx, sy, ex, ey) < 42 * other.scale) {
      other.knockRagdoll(1.8);
      if (other.iceTimer > 0) world.shatterIce(other);
      other.applyImpulseAll(nx * 24, ny * 18 - 8);
      other.takeDamage(38 * hero.strength, world);
      world.spawnParticles(other.chest.x, other.chest.y, '#22d3ee', 16, 10, 'glow');
    }
  }
  for (const p of world.props) {
    if (p.dead) continue;
    if (pointToSegmentDist(p.x, p.y, sx, sy, ex, ey) < Math.max(p.halfW, p.halfH) + 26) {
      p.applyImpulse(nx * 55, ny * 45 - 12);
      world.damageProp(p, 75);
      world.spawnParticles(p.x, p.y, '#fde047', 10, 8, 'glow');
    }
  }
  return true;
}

// 4. RETURNING LIGHTNING HAMMER
function powerHammer(world, hero, hand, tx, ty, nx, ny) {
  let hammer = hero.hammerPropId ? world.props.find(p => p.id === hero.hammerPropId && !p.dead) : null;

  if (hammer) {
    // STORM RECALL! Summon sky lightning + fly back to hand!
    hammer.returning = true;
    hammer.ownerHeroId = hero.id;
    hammer.lightningCharged = true;
    world.sfx.thunder();
    world.addShake(10);
    world.spawnLightning(hammer.x, 12, hammer.x, hammer.y, '#60a5fa', 0.32);
    world.spawnLightning(hero.head.x, 12, hand.x, hand.y, '#facc15', 0.25);
    world.spawnPopup(hammer.x, hammer.y - 26, 'RECALL!', '#60a5fa', 1.15);
    return true;
  }

  // Spawn & hurl Uru Hammer!
  const spec = PROP_CATALOG.find(p => p.id === 'hammer_gear');
  hammer = world.addProp(spec, hand.x + nx * 24, hand.y + ny * 24);
  hammer.ownerHeroId = hero.id;
  hammer.lightningCharged = true;
  hammer.vx = nx * 29;
  hammer.vy = ny * 29 - 2;
  hammer.va = hero.facing * 0.38;
  hero.hammerPropId = hammer.id;

  world.sfx.thunder();
  world.addShake(8);
  world.spawnLightning(hand.x, hand.y, hand.x + nx * 130, hand.y + ny * 130, '#60a5fa', 0.2);
  world.spawnPopup(hand.x + nx * 40, hand.y - 24, 'THUNDER!', '#60a5fa', 1.15);
  return true;
}

// 5. GAMMA SMASH & SUPER HURL
function powerGamma(world, hero, nx, ny) {
  // Check for nearby enemy or prop to SUPER HURL!
  let nearProp = null, bestPD = 135;
  for (const p of world.props) {
    if (p.dead || p.effInvMass === 0) continue;
    const dd = dist(hero.chest.x, hero.chest.y, p.x, p.y);
    if (dd < bestPD) { bestPD = dd; nearProp = p; }
  }
  if (nearProp) {
    nearProp.x = hero.head.x + nx * 36;
    nearProp.y = hero.head.y - 18;
    nearProp.vx = nx * 30;
    nearProp.vy = ny * 26 - 8;
    nearProp.va = hero.facing * 0.28;
    world.sfx.smash();
    world.addShake(11);
    world.spawnShockwave(hero.chest.x, hero.chest.y, 120, '#4ade80', 8);
    world.spawnPopup(hero.head.x, hero.head.y - 34, 'HURL!', '#4ade80', 1.25);
    return true;
  }

  // Otherwise MASSIVE GAMMA GROUND SMASH!
  world.sfx.smash();
  world.addShake(18);
  world.addHitStop(0.045);
  world.speedLines = Math.max(world.speedLines, 0.4);

  const sx = hero.pelvis.x;
  const sy = hero.pelvis.y + 32 * hero.scale;
  const radius = 285 * Math.max(1, hero.scale * 0.85);
  world.spawnShockwave(sx, sy, radius, '#4ade80', 14);
  world.spawnShockwave(sx, sy, radius * 0.65, '#bef264', 8);
  world.spawnParticles(sx, sy, '#4ade80', 22, 12, 'spark');
  world.spawnParticles(sx, sy, '#94a3b8', 14, 10, 'shard');
  world.spawnPopup(sx, hero.head.y - 36, 'SMASH!', '#4ade80', 1.45);

  // Hero lunges slightly into smash
  hero.applyImpulseAll(nx * 6, 8);

  for (const other of world.heroes) {
    if (other.id === hero.id || other.frozen) continue;
    const d = dist(sx, sy, other.chest.x, other.chest.y);
    if (d < radius && d > 0.1) {
      const f = 1 - d / radius;
      const ox = (other.chest.x - sx) / d;
      other.knockRagdoll(1.8);
      if (other.iceTimer > 0) world.shatterIce(other);
      other.applyImpulseAll(ox * 24 * f, -(18 + 10 * f));
      other.takeDamage(34 * hero.strength * (0.4 + 0.6 * f), world);
    }
  }
  for (const p of world.props) {
    if (p.dead || p.effInvMass === 0) continue;
    const d = dist(sx, sy, p.x, p.y);
    if (d < radius && d > 0.1) {
      const f = 1 - d / radius;
      const ox = (p.x - sx) / d;
      p.applyImpulse(ox * 58 * f, -(42 + 24 * f), (Math.random() - 0.5) * 20, (Math.random() - 0.5) * 20);
      world.damageProp(p, 58 * f);
    }
  }
  return true;
}

// 6. VIBRANIUM RICOCHET SHIELD
function powerShield(world, hero, hand, nx, ny) {
  hero.shieldGuardTimer = 0.85;
  // Remove old shield if stuck
  const existing = hero.shieldPropId ? world.props.find(p => p.id === hero.shieldPropId && !p.dead) : null;
  if (existing) {
    existing.returning = true;
    world.sfx.clang();
    return true;
  }

  const spec = PROP_CATALOG.find(p => p.id === 'shield_gear');
  const shield = world.addProp(spec, hand.x + nx * 24, hand.y + ny * 24);
  shield.ownerHeroId = hero.id;
  shield.ricochetsLeft = 5;
  shield.vx = nx * 26;
  shield.vy = ny * 26;
  shield.va = hero.facing * 0.42;
  hero.shieldPropId = shield.id;

  world.sfx.clang();
  world.spawnParticles(hand.x, hand.y, '#ef4444', 10, 6, 'glow');
  world.spawnPopup(hand.x + nx * 36, hand.y - 24, 'CLANG!', '#3b82f6', 1.1);
  return true;
}

// 7. LASER VISION
function powerLaser(world, hero, nx, ny) {
  world.sfx.laser();
  const sx = hero.head.x + hero.facing * 6 * hero.scale;
  const sy = hero.head.y - 2 * hero.scale;
  const ex = sx + nx * 1200;
  const ey = sy + ny * 1200;

  world.beams.push({
    x1: sx, y1: sy - 2, x2: ex, y2: ey - 2,
    width: 11 * hero.scale,
    color: '#ff2e4c',
    core: '#fef08a',
    life: 0.18,
    maxLife: 0.18
  });

  for (const other of world.heroes) {
    if (other.id === hero.id) continue;
    if (pointToSegmentDist(other.chest.x, other.chest.y, sx, sy, ex, ey) < 30 * other.scale) {
      if (other.shieldGuardTimer > 0) {
        world.sfx.clang();
        world.spawnPopup(other.chest.x, other.chest.y - 28, 'BLOCKED!', '#38bdf8', 0.95);
        continue;
      }
      other.burnTimer = 1.6;
      other.knockRagdoll(0.95);
      other.applyImpulseAll(nx * 14, ny * 10 - 4);
      other.takeDamage(18 * hero.strength, world);
      world.spawnParticles(other.chest.x, other.chest.y, '#ff2e4c', 10, 7, 'glow');
      if (Math.random() < 0.45) world.spawnPopup(other.chest.x, other.chest.y - 24, 'ZAP!', '#ff2e4c', 1.0);
    }
  }
  for (const p of world.props) {
    if (p.dead) continue;
    if (pointToSegmentDist(p.x, p.y, sx, sy, ex, ey) < Math.max(p.halfW, p.halfH) + 16) {
      p.burnTimer = 2.0;
      p.applyImpulse(nx * 24, ny * 20 - 4);
      world.damageProp(p, 28);
      world.spawnParticles(p.x, p.y, '#fb923c', 6, 5, 'glow');
    }
  }
  return true;
}

// 8. FREEZE RAY
function powerFrost(world, hero, hand, nx, ny) {
  world.sfx.freeze();
  world.beams.push({
    x1: hand.x, y1: hand.y, x2: hand.x + nx * 420, y2: hand.y + ny * 420,
    width: 24,
    color: '#67e8f9',
    core: '#ffffff',
    life: 0.24,
    maxLife: 0.24
  });
  world.projectiles.push({
    x: hand.x + nx * 16,
    y: hand.y + ny * 16,
    vx: nx * 24,
    vy: ny * 24,
    r: 16,
    color: '#67e8f9',
    glow: '#ffffff',
    kind: 'frost',
    ownerHeroId: hero.id,
    team: hero.team,
    damage: 8,
    knockback: 6,
    popup: 'FREEZE!',
    life: 1.0
  });
  world.spawnParticles(hand.x, hand.y, '#67e8f9', 12, 6, 'shard');
  return true;
}

// 9. PHYSICS PORTALS
function powerPortal(world, hero, tx, ty, nx, ny) {
  // Orient portal normal back toward hero (or upward if near floor)
  let pnx = -nx;
  let pny = -ny;
  if (ty > world.worldH - 160) { pnx = 0; pny = -1; }
  world.placePortal(tx, ty, pnx, pny);
  world.spawnPopup(tx, ty - 34, 'PORTAL!', '#38bdf8', 1.05);
  return true;
}

// 10. TELEKINESIS TOSS
function powerTelekinesis(world, hero, tx, ty, nx, ny) {
  world.sfx.portal();
  world.spawnShockwave(tx, ty, 190, '#f472b6', 8);
  world.spawnPopup(tx, ty - 34, 'PSYCHIC!', '#f472b6', 1.15);

  let count = 0;
  for (const other of world.heroes) {
    if (other.id === hero.id || other.frozen) continue;
    if (dist(tx, ty, other.chest.x, other.chest.y) < 230 && count < 5) {
      count++;
      other.knockRagdoll(1.5);
      other.applyImpulseAll(nx * 20, ny * 14 - 14);
      world.spawnParticles(other.chest.x, other.chest.y, '#f472b6', 12, 6, 'glow');
    }
  }
  for (const p of world.props) {
    if (p.dead || p.effInvMass === 0) continue;
    if (dist(tx, ty, p.x, p.y) < 240 && count < 8) {
      count++;
      p.applyImpulse(nx * 46, ny * 36 - 26, 10, -8);
      world.spawnParticles(p.x, p.y, '#38bdf8', 8, 5, 'glow');
    }
  }
  return true;
}

// 11. SYMBIOTE TENDRILS
function powerSymbiote(world, hero, hand, tx, ty, nx, ny) {
  world.sfx.tendril();
  let snatched = 0;
  const maxDist = 420;

  for (const other of world.heroes) {
    if (other.id === hero.id || other.frozen) continue;
    if (dist(hero.chest.x, hero.chest.y, other.chest.x, other.chest.y) < maxDist && snatched < 3) {
      snatched++;
      world.addRope(
        { type: 'hero', heroId: hero.id, nodeIdx: 2 },
        { type: 'hero', heroId: other.id, nodeIdx: 2 },
        { kind: 'tendril', color: '#0f172a', reelSpeed: 12, minLen: 60, life: 0.9, ownerHeroId: hero.id }
      );
      other.knockRagdoll(1.4);
      other.applyImpulseAll(nx * 14, -12);
      other.takeDamage(18 * hero.strength, world);
      world.spawnParticles(other.chest.x, other.chest.y, '#0f172a', 10, 6);
    }
  }
  for (const p of world.props) {
    if (p.dead || p.effInvMass === 0) continue;
    if (dist(hero.chest.x, hero.chest.y, p.x, p.y) < maxDist && snatched < 4) {
      snatched++;
      world.addRope(
        { type: 'hero', heroId: hero.id, nodeIdx: 2 },
        { type: 'prop', propId: p.id, lx: 0, ly: 0 },
        { kind: 'tendril', color: '#0f172a', reelSpeed: 11, minLen: 55, life: 0.85, ownerHeroId: hero.id }
      );
      p.applyImpulse(nx * 36, -20);
    }
  }
  // Also feral lunge!
  hero.applyImpulseAll(nx * 14, ny * 10 - 5);
  world.spawnPopup(hand.x + nx * 50, hand.y - 24, snatched > 0 ? 'SNATCH!' : 'SLASH!', '#f8fafc', 1.15);
  return true;
}

// 12. SUPERSONIC DASH
function powerDash(world, hero, nx, ny) {
  world.sfx.repulsor();
  world.addShake(7);
  world.speedLines = Math.max(world.speedLines, 0.35);
  for (const n of hero.nodes) {
    n.setVel(nx * 24, ny * 20 - 3);
  }
  world.spawnShockwave(hero.chest.x, hero.chest.y, 110, hero.config.accentColor || '#facc15', 7);
  world.spawnParticles(hero.chest.x, hero.chest.y, hero.config.accentColor || '#facc15', 16, 9, 'glow');
  world.spawnPopup(hero.chest.x, hero.chest.y - 28, 'WHOOSH!', '#facc15', 1.1);
  return true;
}

// ---------- AUTONOMOUS SUPERHERO TEAM AI ----------
export function updateTeamAI(world, dt, possessedHeroId) {
  if (!world.fightMode) return;

  for (const h of world.heroes) {
    if (h.id === possessedHeroId || h.frozen || h.limp || h.koTimer > 0 || h.iceTimer > 0) continue;
    if (h.team === 'neutral') continue;

    // Find nearest enemy hero
    let foe = null, bestD = Infinity;
    for (const other of world.heroes) {
      if (other.id === h.id || other.team === 'neutral' || other.team === h.team || other.koTimer > 0) continue;
      const d = dist(h.chest.x, h.chest.y, other.chest.x, other.chest.y);
      if (d < bestD) { bestD = d; foe = other; }
    }

    if (!foe) {
      h.moveX = 0;
      h.moveY = 0;
      continue;
    }

    const dx = foe.chest.x - h.chest.x;
    const dy = foe.chest.y - h.chest.y;
    h.aimX = foe.chest.x;
    h.aimY = foe.chest.y;

    // Desired range based on primary power
    const melee = h.config.power1 === 'gamma' || h.config.power1 === 'symbiote';
    const idealDist = melee ? 95 : 290;

    if (bestD > idealDist + 40) {
      h.moveX = dx > 0 ? 1 : -1;
    } else if (bestD < idealDist - 70 && !melee) {
      h.moveX = dx > 0 ? -0.75 : 0.75;
    } else {
      h.moveX = Math.sin(world.time * 2.5 + h.id) * 0.4;
    }

    if (h.canFly) {
      const targetY = clamp(foe.chest.y - 70, 140, world.worldH - 220);
      h.moveY = clamp((targetY - h.chest.y) / 140, -1, 1);
    } else {
      h.moveY = (dy < -85 && Math.random() < 0.04) ? -1 : 0;
    }

    h.aiTimer -= dt;
    if (h.aiTimer <= 0) {
      h.aiTimer = 0.45 + Math.random() * 0.65;
      // Avoid AI spamming portals randomly
      const p1 = h.config.power1;
      const p2 = h.config.power2;
      if (h.cd1 <= 0 && (p1 !== 'portal' || world.portals.length < 2)) {
        triggerPower(world, h, 1, foe.chest.x, foe.chest.y);
      } else if (h.cd2 <= 0 && p2 !== 'portal') {
        triggerPower(world, h, 2, foe.chest.x, foe.chest.y);
      }
    }
  }
}

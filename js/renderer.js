// Cinematic Realistic 2.5D Renderer for JESSE'S SANDBOX
// Procedural surface textures, circular infinite parallax cityscape, smooth 35%-240% camera pan/zoom,
// volumetric directional lighting, anatomical hero sculpting, rim highlights, and realistic fire/smoke FX.
import { wrapX, wrapDelta } from './physics.js?v=7';

const EDGE_SHADOW = 'rgba(7, 11, 20, 0.58)';

// ---------- COLOR & SHADING UTILITIES ----------
function hexToRgb(col) {
  if (!col || typeof col !== 'string') return { r: 140, g: 140, b: 140 };
  if (col.startsWith('rgb')) {
    const m = col.match(/\d+/g);
    if (m && m.length >= 3) return { r: +m[0], g: +m[1], b: +m[2] };
  }
  const h = col.replace('#', '');
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h.padEnd(6, '0');
  const num = parseInt(full.slice(0, 6), 16);
  if (Number.isNaN(num)) return { r: 140, g: 140, b: 140 };
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function shade(col, factor) {
  const { r, g, b } = hexToRgb(col);
  if (factor >= 0) {
    return `rgb(${Math.round(r + (255 - r) * factor)},${Math.round(g + (255 - g) * factor)},${Math.round(b + (255 - b) * factor)})`;
  }
  const f = 1 + factor;
  return `rgb(${Math.max(0, Math.round(r * f))},${Math.max(0, Math.round(g * f))},${Math.max(0, Math.round(b * Math.min(1, f * 1.1)))})`;
}

function rgba(col, a) {
  const { r, g, b } = hexToRgb(col);
  return `rgba(${r},${g},${b},${a})`;
}

// ---------- PROCEDURAL SURFACE TEXTURES (Cached once for 60fps on iPad) ----------
let TEX_CACHE = null;
function getTextures(ctx) {
  if (TEX_CACHE) return TEX_CACHE;

  const makePat = (w, h, drawFn) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    drawFn(c.getContext('2d'), w, h);
    return ctx.createPattern(c, 'repeat');
  };

  // 1. Tactical Kevlar / Micro-Hex Suit Weave
  const kevlar = makePat(10, 10, (g) => {
    g.fillStyle = 'rgba(0,0,0,0.12)';
    g.fillRect(0, 0, 5, 5);
    g.fillRect(5, 5, 5, 5);
    g.fillStyle = 'rgba(255,255,255,0.08)';
    g.fillRect(1, 1, 2, 2);
    g.fillRect(6, 6, 2, 2);
  });

  // 2. Brushed Titanium / Machined Metal Grain
  const brushed = makePat(64, 16, (g, w, h) => {
    for (let y = 0; y < h; y++) {
      const v = (y * 37) % 2 === 0 ? 'rgba(255,255,255,0.065)' : 'rgba(0,0,0,0.075)';
      g.fillStyle = v;
      g.fillRect(0, y, w, 1);
    }
    g.fillStyle = 'rgba(255,255,255,0.09)';
    g.fillRect(8, 3, 28, 1);
    g.fillRect(32, 11, 24, 1);
  });

  // 3. Weathered Architectural Concrete / Stone Grain
  const concrete = makePat(48, 48, (g, w, h) => {
    for (let i = 0; i < 160; i++) {
      const x = (i * 29) % w;
      const y = (i * 43) % h;
      g.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.11)';
      g.fillRect(x, y, 2, 2);
    }
  });

  // 4. Asphalt Road Tarmac Grain
  const asphalt = makePat(40, 40, (g, w, h) => {
    for (let i = 0; i < 140; i++) {
      const x = (i * 31) % w;
      const y = (i * 17) % h;
      g.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.18)';
      g.fillRect(x, y, 2, 2);
    }
  });

  // 5. Realistic Wood Grain
  const wood = makePat(48, 24, (g, w, h) => {
    g.strokeStyle = 'rgba(69, 26, 3, 0.25)';
    g.lineWidth = 1.4;
    for (let y = 3; y < h; y += 5) {
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(16, y + 2, 32, y - 2, w, y);
      g.stroke();
    }
  });

  TEX_CACHE = { kevlar, brushed, concrete, asphalt, wood };
  return TEX_CACHE;
}

export class ComicRenderer {
  constructor() {
    this.view = { scale: 1, baseScale: 1, offX: 0, offY: 0, canvasW: 1200, canvasH: 700 };
    // Circular world-space camera: cx wraps [0, worldW), scrollX tracks continuous parallax offset!
    this.camera = { cx: 2400, cy: 425, scrollX: 2400, zoom: 1.0, vx: 0, vy: 0 };
  }

  _clampVertical(world) {
    const minY = -120;
    const maxY = world ? world.worldH - 180 : 640;
    this.camera.cy = Math.max(minY, Math.min(maxY, this.camera.cy));
  }

  stepCamera(world, followHero = null) {
    if (followHero) {
      const dx = wrapDelta(followHero.chest.x, this.camera.cx, world.worldW);
      const dy = (followHero.chest.y - 30) - this.camera.cy;
      this.camera.cx = wrapX(this.camera.cx + dx * 0.14, world.worldW);
      this.camera.scrollX += dx * 0.14;
      this.camera.cy += dy * 0.1;
      this.camera.vx = 0;
      this.camera.vy = 0;
      this._clampVertical(world);
    } else if (Math.abs(this.camera.vx) > 0.1 || Math.abs(this.camera.vy) > 0.1) {
      this.camera.cx = wrapX(this.camera.cx + this.camera.vx, world.worldW);
      this.camera.scrollX += this.camera.vx;
      this.camera.cy += this.camera.vy;
      this.camera.vx *= 0.91;
      this.camera.vy *= 0.91;
      this._clampVertical(world);
    }
  }

  setZoom(nextZoom, pivotSX, pivotSY, world) {
    const clamped = Math.max(0.35, Math.min(2.4, nextZoom));
    if (pivotSX !== undefined && pivotSY !== undefined && world) {
      this.computeCamera(this.view.canvasW, this.view.canvasH, world);
      const before = this.screenToWorld(pivotSX, pivotSY);
      this.camera.zoom = clamped;
      this.computeCamera(this.view.canvasW, this.view.canvasH, world);
      const after = this.screenToWorld(pivotSX, pivotSY);
      const ddx = before.x - after.x;
      const ddy = before.y - after.y;
      this.camera.cx = wrapX(this.camera.cx + ddx, world.worldW);
      this.camera.scrollX += ddx;
      this.camera.cy += ddy;
      this._clampVertical(world);
      this.computeCamera(this.view.canvasW, this.view.canvasH, world);
    } else {
      this.camera.zoom = clamped;
      if (clamped <= 0.65 && world) {
        this.camera.cy += (world.worldH * 0.48 - this.camera.cy) * 0.35;
      }
      this._clampVertical(world);
      if (world) this.computeCamera(this.view.canvasW, this.view.canvasH, world);
    }
  }

  pinchZoomAndPan(zoomFactor, prevMx, prevMy, nextMx, nextMy, world) {
    if (!world) return;
    this.computeCamera(this.view.canvasW, this.view.canvasH, world);
    const anchor = this.screenToWorld(prevMx, prevMy);
    this.camera.zoom = Math.max(0.35, Math.min(2.4, this.camera.zoom * zoomFactor));
    const scale = this.view.baseScale * this.camera.zoom;
    const newCx = anchor.x - (nextMx - this.view.canvasW * 0.5) / scale;
    const newCy = anchor.y - (nextMy - this.view.canvasH * 0.5) / scale;
    const ddx = newCx - this.camera.cx;
    this.camera.cx = wrapX(this.camera.cx + ddx, world.worldW);
    this.camera.scrollX += ddx;
    this.camera.cy = newCy;
    this._clampVertical(world);
    this.computeCamera(this.view.canvasW, this.view.canvasH, world);
  }

  panByScreen(dxScreen, dyScreen, world) {
    const s = this.view.scale || 1;
    const dxW = -dxScreen / s;
    const dyW = -dyScreen / s;
    this.camera.cx = wrapX(this.camera.cx + dxW, world.worldW);
    this.camera.scrollX += dxW;
    this.camera.cy += dyW;
    this._clampVertical(world);
    if (world) this.computeCamera(this.view.canvasW, this.view.canvasH, world);
  }

  setPanVelocity(vxScreen, vyScreen) {
    const s = this.view.scale || 1;
    this.camera.vx = Math.max(-65, Math.min(65, -vxScreen / s));
    this.camera.vy = Math.max(-35, Math.min(35, -vyScreen / s));
  }

  resetCamera(world, keepX = false) {
    this.camera.zoom = 1.0;
    this.camera.vx = 0;
    this.camera.vy = 0;
    if (world) {
      if (!keepX) {
        this.camera.cx = world.worldW * 0.5;
        this.camera.scrollX = world.worldW * 0.5;
      }
      this.camera.cy = world.worldH * 0.52;
      this.computeCamera(this.view.canvasW, this.view.canvasH, world);
    }
  }

  computeCamera(canvasW, canvasH, world) {
    // Scale by vertical height so heroes stay big & heroic at 100% while world extends horizontally infinitely!
    const baseScale = canvasH / world.worldH;
    const scale = baseScale * this.camera.zoom;
    const offX = canvasW * 0.5 - this.camera.cx * scale;
    const offY = canvasH * 0.5 - this.camera.cy * scale;
    this.view = { scale, baseScale, offX, offY, canvasW, canvasH };
    return this.view;
  }

  screenToWorld(sx, sy) {
    return {
      x: (sx - this.view.offX) / this.view.scale,
      y: (sy - this.view.offY) / this.view.scale
    };
  }

  worldToScreen(wx, wy) {
    return {
      x: wx * this.view.scale + this.view.offX,
      y: wy * this.view.scale + this.view.offY
    };
  }

  _wrapShift(objX, world) {
    if (!world.circular) return 0;
    return (this.camera.cx + wrapDelta(objX, this.camera.cx, world.worldW)) - objX;
  }

  render(ctx, canvasW, canvasH, world, uiState) {
    const tex = getTextures(ctx);
    const view = this.computeCamera(canvasW, canvasH, world);
    ctx.save();

    const shakeX = world.shake > 0.2 ? (Math.random() - 0.5) * world.shake * 1.25 : 0;
    const shakeY = world.shake > 0.2 ? (Math.random() - 0.5) * world.shake * 1.25 : 0;
    ctx.translate(view.offX + shakeX * view.scale, view.offY + shakeY * view.scale);
    ctx.scale(view.scale, view.scale);

    const vis = {
      left: (-view.offX) / view.scale - 60,
      top: (-view.offY) / view.scale - 60,
      right: (canvasW - view.offX) / view.scale + 60,
      bottom: (canvasH - view.offY) / view.scale + 60
    };
    vis.w = vis.right - vis.left;
    vis.h = vis.bottom - vis.top;

    // 1. Infinite Multi-Layer Parallax Atmospheric Backdrop
    this._drawArenaBackdrop(ctx, world, vis, tex);

    // 2. Wrapped Static Architecture, Rooftops, Steel Girders & Continuous Ground
    this._drawPlatforms(ctx, world, vis, tex);

    // 3. Soft Grounded Ambient-Occlusion Shadows (wrapped)
    this._drawContactShadows(ctx, world);

    // 4. Portals & Gravitational Vortices (wrapped)
    this._drawPortals(ctx, world);
    this._drawBlackHoles(ctx, world);

    // 5. Realistic Webs, Cables & Organic Tendrils (wrapped)
    this._drawRopesAndWelds(ctx, world);

    // 6. Photoreal-Shaded Destructible Props & Cars (wrapped seamlessly!)
    for (const p of world.props) {
      if (p.dead) continue;
      const sx = this._wrapShift(p.x, world);
      ctx.save();
      ctx.translate(sx, 0);
      this._drawProp(ctx, p, world.time, tex);
      ctx.restore();
    }

    // 7. Cinematic Movie-Grade Anatomical Superheroes (wrapped seamlessly!)
    for (const h of world.heroes) {
      if (h.dead) continue;
      const sx = this._wrapShift(h.chest.x, world);
      ctx.save();
      ctx.translate(sx, 0);
      this._drawHero(ctx, h, world.time, tex, uiState.selectedHeroId === h.id, uiState.possessedHeroId === h.id);
      ctx.restore();
    }

    // 8. HDR Beams, Lightning, Projectiles, Shockwaves & Realistic Fire/Smoke/Sparks (wrapped)
    this._drawBeamsAndLightning(ctx, world);
    this._drawProjectiles(ctx, world);
    this._drawShockwaves(ctx, world);
    this._drawParticles(ctx, world);

    // 9. Interactive Aim / Link Overlays
    this._drawInteractionOverlays(ctx, world, uiState);

    // 10. Sleek Cinematic Impact Badges (wrapped)
    this._drawPopups(ctx, world);

    // 11. Subtle Cinematic Lighting / Slow-Mo Grade / Impact Flash
    if (world.slowMo) {
      ctx.fillStyle = 'rgba(14, 165, 233, 0.1)';
      ctx.fillRect(vis.left, vis.top, vis.w, vis.h);
    }
    if (world.shake > 11) {
      ctx.fillStyle = `rgba(255, 240, 210, ${Math.min(0.18, (world.shake - 11) * 0.015)})`;
      ctx.fillRect(vis.left, vis.top, vis.w, vis.h);
    }
    if (world.speedLines > 0.02) {
      this._drawSpeedLines(ctx, world);
    }

    ctx.restore();
  }

  _findGroundBelow(world, x, y) {
    let best = null;
    for (const plat of world.platforms) {
      if (x >= plat.x - 10 && x <= plat.x + plat.w + 10 && plat.y >= y - 6) {
        if (best === null || plat.y < best) best = plat.y;
      }
    }
    return best;
  }

  _drawContactShadows(ctx, world) {
    ctx.save();
    for (const h of world.heroes) {
      if (h.dead) continue;
      const s = h.renderScale || h.scale;
      const sx = this._wrapShift(h.chest.x, world);
      const px = h.pelvis.x + sx;
      const footY = Math.max(h.lFoot.y, h.rFoot.y);
      const gy = this._findGroundBelow(world, h.pelvis.x, footY - 12);
      if (gy !== null) {
        const height = Math.max(0, gy - footY);
        const fade = Math.max(0, 1 - height / 280);
        if (fade > 0.04) {
          const rx = (38 * s) * (0.65 + 0.45 * fade);
          const ry = (9 * s) * fade;
          const g = ctx.createRadialGradient(px, gy + 2, 2, px, gy + 2, rx);
          g.addColorStop(0, `rgba(2, 6, 15, ${0.58 * fade})`);
          g.addColorStop(0.6, `rgba(2, 6, 15, ${0.22 * fade})`);
          g.addColorStop(1, 'rgba(2, 6, 15, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.ellipse(px, gy + 2, rx, Math.max(3, ry), 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    for (const p of world.props) {
      if (p.dead || p.isStaticLike) continue;
      const sx = this._wrapShift(p.x, world);
      const px = p.x + sx;
      const gy = this._findGroundBelow(world, p.x, p.y);
      if (gy !== null) {
        const height = Math.max(0, gy - (p.y + p.halfH));
        const fade = Math.max(0, 1 - height / 220);
        if (fade > 0.04) {
          const g = ctx.createRadialGradient(px, gy + 2, 3, px, gy + 2, p.halfW * 1.15);
          g.addColorStop(0, `rgba(2, 6, 15, ${0.52 * fade})`);
          g.addColorStop(1, 'rgba(2, 6, 15, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.ellipse(px, gy + 2, p.halfW * 1.15, Math.max(3, 8 * fade), 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  _drawArenaBackdrop(ctx, world, vis, tex) {
    const H = world.worldH, t = world.time;
    const L = vis.left, T = vis.top, VW = vis.w, VH = vis.h, B = vis.bottom;
    const camX = this.camera.cx;
    const scroll = this.camera.scrollX;

    if (world.arenaId === 'city') {
      // Photorealistic Golden-Hour Atmospheric Sky
      const grad = ctx.createLinearGradient(0, Math.min(T, -120), 0, H);
      grad.addColorStop(0, '#09142b');
      grad.addColorStop(0.28, '#23406e');
      grad.addColorStop(0.56, '#9c5a57');
      grad.addColorStop(0.78, '#e88b4b');
      grad.addColorStop(0.95, '#fcd38d');
      grad.addColorStop(1, '#fef0c7');
      ctx.fillStyle = grad;
      ctx.fillRect(L, T, VW, VH);

      // Slow-parallax volumetric low-angle sun!
      const sunShift = (camX - scroll * 0.08);
      const sunX = camX + 340 - ((scroll * 0.06) % 1800) * 0.15;
      const sunY = 220;
      const sunGlow = ctx.createRadialGradient(sunX, sunY, 14, sunX, sunY, 520);
      sunGlow.addColorStop(0, 'rgba(255, 253, 240, 1)');
      sunGlow.addColorStop(0.14, 'rgba(255, 232, 168, 0.82)');
      sunGlow.addColorStop(0.45, 'rgba(245, 138, 66, 0.28)');
      sunGlow.addColorStop(1, 'rgba(245, 138, 66, 0)');
      ctx.fillStyle = sunGlow;
      ctx.fillRect(L, T, VW, VH);
      void sunShift;

      drawRealisticClouds(ctx, VW, t * 7 - scroll * 0.14, 'rgba(255, 238, 214, 0.44)', 'rgba(110, 68, 86, 0.22)', L);

      // LAYER 1 (0.24x Parallax): Endless Distant Metropolis Skyscrapers & Suspension Spires!
      ctx.save();
      const parFar = camX - scroll * 0.24;
      ctx.translate(parFar, 0);
      const farL = L - parFar - 180;
      const farR = vis.right - parFar + 180;
      const startFar = Math.floor(farL / 118) * 118;
      for (let bx = startFar; bx < farR; bx += 118) {
        const seed = Math.abs(Math.sin(bx * 0.017) * 1000);
        const by = 125 + (seed % 190);
        const bw = 92 + (seed % 38);
        const fg = ctx.createLinearGradient(bx, by, bx, H - 64);
        fg.addColorStop(0, 'rgba(42, 56, 88, 0.62)');
        fg.addColorStop(1, 'rgba(220, 152, 112, 0.34)');
        ctx.fillStyle = fg;
        ctx.fillRect(bx, by, bw, B - by);
        // Setback crown / spire with blinking aviation beacon
        if (Math.floor(seed) % 3 === 0) {
          ctx.fillStyle = 'rgba(42, 56, 88, 0.56)';
          ctx.fillRect(bx + bw * 0.2, by - 22, bw * 0.6, 22);
          ctx.fillRect(bx + bw * 0.48, by - 68, 3, 46);
          if (Math.sin(t * 3.5 + bx) > 0.2) {
            ctx.fillStyle = 'rgba(239, 68, 68, 0.9)';
            ctx.beginPath(); ctx.arc(bx + bw * 0.48 + 1.5, by - 68, 3.2, 0, Math.PI * 2); ctx.fill();
          }
        }
      }
      ctx.restore();

      // LAYER 2 (0.52x Parallax): Endless Detailed Glass & Steel Midground Skyscrapers!
      ctx.save();
      const parMid = camX - scroll * 0.52;
      ctx.translate(parMid, 0);
      const midL = L - parMid - 200;
      const midR = vis.right - parMid + 200;
      const startMid = Math.floor(midL / 154) * 154;
      for (let bx = startMid; bx < midR; bx += 154) {
        const seed = Math.abs(Math.cos(bx * 0.023) * 1000);
        const by = 195 + (seed % 185);
        const bw = 122 + (seed % 34);
        const bg = ctx.createLinearGradient(bx, by, bx + bw, by);
        bg.addColorStop(0, '#121b2e');
        bg.addColorStop(0.7, '#1d2b45');
        bg.addColorStop(0.95, '#3b4f6e');
        bg.addColorStop(1, '#f3b37a');
        ctx.fillStyle = bg;
        ctx.fillRect(bx, by, bw, B - by);

        ctx.fillStyle = tex.concrete;
        ctx.fillRect(bx, by, bw, B - by);

        for (let wy = by + 18; wy < H - 70; wy += 24) {
          for (let wx = bx + 10; wx < bx + bw - 16; wx += 20) {
            const hval = Math.abs(Math.floor(wx * 11 + wy * 17)) % 7;
            if (hval === 0) ctx.fillStyle = 'rgba(255, 232, 165, 0.72)';
            else if (hval === 1) ctx.fillStyle = 'rgba(253, 186, 116, 0.35)';
            else ctx.fillStyle = 'rgba(125, 178, 235, 0.14)';
            ctx.fillRect(wx, wy, 13, 14);
          }
        }
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(bx + 16, by - 14, 34, 14);
        ctx.fillRect(bx + bw - 40, by - 9, 22, 9);
      }
      ctx.restore();

      // Warm volumetric golden-hour street mist
      const haze = ctx.createLinearGradient(0, H - 260, 0, H - 55);
      haze.addColorStop(0, 'rgba(253, 186, 116, 0)');
      haze.addColorStop(1, 'rgba(253, 210, 152, 0.28)');
      ctx.fillStyle = haze;
      ctx.fillRect(L, H - 260, VW, 205);
    } else if (world.arenaId === 'lab') {
      const grad = ctx.createLinearGradient(0, T, 0, B);
      grad.addColorStop(0, '#0f172a'); grad.addColorStop(0.25, '#1e293b');
      grad.addColorStop(0.75, '#334155'); grad.addColorStop(1, '#0f172a');
      ctx.fillStyle = grad; ctx.fillRect(L, T, VW, VH);
      ctx.fillStyle = tex.brushed; ctx.fillRect(L, T, VW, VH);

      ctx.strokeStyle = 'rgba(2, 6, 23, 0.48)'; ctx.lineWidth = 2;
      const sx = Math.floor(L / 140) * 140;
      for (let x = sx; x < vis.right; x += 140) {
        ctx.beginPath(); ctx.moveTo(x, T); ctx.lineTo(x, B); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.06)';
        ctx.beginPath(); ctx.moveTo(x + 2, T); ctx.lineTo(x + 2, B); ctx.stroke();
        ctx.strokeStyle = 'rgba(2, 6, 23, 0.48)';
      }
      const sy = Math.floor(T / 130) * 130;
      for (let y = sy; y < B; y += 130) {
        ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(vis.right, y); ctx.stroke();
      }

      // Repeating overhead spotlights & observation galleries along the circular lab!
      const startBay = Math.floor(L / 800) * 800;
      for (let lx = startBay; lx < vis.right + 800; lx += 800) {
        const beam = ctx.createRadialGradient(lx, 0, 12, lx, 280, 380);
        beam.addColorStop(0, 'rgba(224, 242, 254, 0.42)');
        beam.addColorStop(0.45, 'rgba(125, 211, 252, 0.12)');
        beam.addColorStop(1, 'rgba(125, 211, 252, 0)');
        ctx.fillStyle = beam; ctx.fillRect(lx - 380, T, 760, VH);
        ctx.fillStyle = '#f0f9ff'; ctx.fillRect(lx - 52, 0, 104, 7);

        const gw = 480, gh = 210, gx = lx - gw * 0.5, gy = 175;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.roundRect(gx, gy, gw, gh, 12); ctx.fill(); ctx.stroke();
        ctx.font = '800 34px system-ui, sans-serif'; ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(226, 232, 240, 0.12)';
        ctx.fillText("JESSE'S HERO LAB", lx, gy + 115);
      }
    } else if (world.arenaId === 'carrier') {
      const grad = ctx.createLinearGradient(0, T, 0, B);
      grad.addColorStop(0, '#072a57'); grad.addColorStop(0.4, '#1a65a8');
      grad.addColorStop(0.78, '#7cc6f7'); grad.addColorStop(1, '#e6f4fe');
      ctx.fillStyle = grad; ctx.fillRect(L, T, VW, VH);

      drawRealisticClouds(ctx, VW, t * 22 - scroll * 0.25, 'rgba(255, 255, 255, 0.88)', 'rgba(148, 180, 214, 0.48)', L);

      for (const cx of [850, 2400, 3950]) {
        const rx = cx + this._wrapShift(cx, world);
        ctx.fillStyle = 'rgba(30, 41, 59, 0.48)';
        ctx.fillRect(rx - 110, 220, 220, 480);
        ctx.fillStyle = 'rgba(186, 230, 253, 0.42)';
        ctx.fillRect(rx - 88, 256, 176, 34);
        for (const ox of [-320, 160]) {
          const tx = rx + ox;
          const tg = ctx.createLinearGradient(tx, H - 56, tx + 160, H - 56);
          tg.addColorStop(0, '#0f172a'); tg.addColorStop(0.45, '#64748b'); tg.addColorStop(1, '#090d16');
          ctx.fillStyle = tg; ctx.fillRect(tx, H - 56, 160, 44);
          const wash = ctx.createLinearGradient(tx, H - 14, tx, H + 76);
          wash.addColorStop(0, 'rgba(125, 211, 252, 0.85)'); wash.addColorStop(1, 'rgba(14, 165, 233, 0)');
          ctx.fillStyle = wash; ctx.fillRect(tx + 12, H - 14, 136, 90);
        }
      }
    } else if (world.arenaId === 'moon') {
      const grad = ctx.createLinearGradient(0, T, 0, B);
      grad.addColorStop(0, '#010308'); grad.addColorStop(0.6, '#070f21'); grad.addColorStop(1, '#162033');
      ctx.fillStyle = grad; ctx.fillRect(L, T, VW, VH);

      // Slow-parallax starfield
      const starShift = camX - scroll * 0.1;
      for (let i = 0; i < 180; i++) {
        const rawX = starShift + ((i * 211 + 37) % 2600) - 1300;
        const sx = L + wrapX(rawX - L, Math.max(1800, VW));
        const sy = T + ((i * 127 + 19) % Math.max(600, Math.ceil(VH - 120)));
        const alpha = 0.32 + ((i * 19) % 10) * 0.068;
        ctx.fillStyle = i % 9 === 0 ? `rgba(186,230,253,${alpha})` : `rgba(255,252,245,${alpha})`;
        ctx.beginPath(); ctx.arc(sx, sy, (i % 11 === 0) ? 2.0 : 1.05, 0, Math.PI * 2); ctx.fill();
      }

      // Photoreal Shaded Earth gliding gently in the sky
      ctx.save();
      const ex = camX + 340 - ((scroll * 0.08) % 2400) * 0.25, ey = 185, er = 112;
      const atmo = ctx.createRadialGradient(ex, ey, er * 0.9, ex, ey, er * 1.38);
      atmo.addColorStop(0, 'rgba(56, 189, 248, 0.72)'); atmo.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = atmo; ctx.beginPath(); ctx.arc(ex, ey, er * 1.38, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(ex, ey, er, 0, Math.PI * 2); ctx.clip();
      const ocean = ctx.createRadialGradient(ex - 40, ey - 36, 14, ex, ey, er * 1.25);
      ocean.addColorStop(0, '#38bdf8'); ocean.addColorStop(0.5, '#1d4ed8'); ocean.addColorStop(1, '#081436');
      ctx.fillStyle = ocean; ctx.fillRect(ex - er, ey - er, er * 2, er * 2);
      ctx.fillStyle = '#1f8a4c';
      ctx.beginPath(); ctx.ellipse(ex - 28, ey - 20, 44, 27, -0.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(ex + 32, ey + 26, 38, 22, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.beginPath(); ctx.ellipse(ex - 12, ey - 44, 58, 10, 0.15, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(ex + 18, ey + 6, 66, 12, -0.1, 0, Math.PI * 2); ctx.fill();
      const term = ctx.createRadialGradient(ex - 46, ey - 42, er * 0.42, ex + 26, ey + 26, er * 1.15);
      term.addColorStop(0, 'rgba(0,0,0,0)'); term.addColorStop(0.65, 'rgba(2,6,23,0.16)'); term.addColorStop(1, 'rgba(2,6,23,0.92)');
      ctx.fillStyle = term; ctx.fillRect(ex - er, ey - er, er * 2, er * 2);
      ctx.restore();

      // Parallax Lunar mountain ridge
      ctx.save();
      const parRidge = camX - scroll * 0.35;
      ctx.translate(parRidge, 0);
      const rL = Math.floor((L - parRidge) / 500) * 500 - 500;
      const rR = vis.right - parRidge + 500;
      const ridge = ctx.createLinearGradient(0, H - 180, 0, H - 64);
      ridge.addColorStop(0, '#475569'); ridge.addColorStop(1, '#1e293b');
      ctx.fillStyle = ridge;
      ctx.beginPath();
      ctx.moveTo(rL, H - 64);
      for (let rx = rL; rx < rR; rx += 500) {
        ctx.quadraticCurveTo(rx + 250, H - 175 - (Math.abs(Math.sin(rx)) * 40), rx + 500, H - 72);
      }
      ctx.lineTo(rR, B); ctx.lineTo(rL, B); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }

  _drawPlatforms(ctx, world, vis, tex) {
    for (const p of world.platforms) {
      if (p.kind !== 'ground') {
        const baseSx = this._wrapShift(p.x + p.w * 0.5, world);
        const offsets = world.circular ? [baseSx - world.worldW, baseSx, baseSx + world.worldW] : [baseSx];
        for (const sx of offsets) {
          const drawX = p.x + sx;
          if (drawX + p.w < vis.left - 40 || drawX > vis.right + 40) continue;
          ctx.save();
          ctx.translate(sx, 0);
          if (p.kind === 'girder') {
            // Photorealistic painted weathered structural steel I-beam
            const g = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
            g.addColorStop(0, '#fbbf24'); g.addColorStop(0.2, '#b45309');
            g.addColorStop(0.75, '#78350f'); g.addColorStop(1, '#3b1806');
            ctx.fillStyle = g;
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.fillStyle = tex.brushed;
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.fillStyle = 'rgba(255, 245, 210, 0.48)'; ctx.fillRect(p.x, p.y, p.w, 3);
            ctx.fillStyle = 'rgba(15, 23, 42, 0.58)'; ctx.fillRect(p.x, p.y + p.h - 4, p.w, 4);
            ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)'; ctx.lineWidth = 2.4;
            ctx.beginPath();
            for (let x = p.x; x < p.x + p.w - 18; x += 28) {
              ctx.moveTo(x, p.y + 4); ctx.lineTo(x + 28, p.y + p.h - 4);
              ctx.moveTo(x + 28, p.y + 4); ctx.lineTo(x, p.y + p.h - 4);
            }
            ctx.stroke();
            ctx.strokeStyle = EDGE_SHADOW; ctx.lineWidth = 1.5;
            ctx.strokeRect(p.x, p.y, p.w, p.h);
          } else if (p.kind === 'roof') {
            const g = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
            if (world.arenaId === 'carrier') {
              g.addColorStop(0, '#64748b'); g.addColorStop(0.22, '#475569'); g.addColorStop(1, '#1e293b');
            } else if (world.arenaId === 'moon') {
              g.addColorStop(0, '#94a3b8'); g.addColorStop(0.3, '#64748b'); g.addColorStop(1, '#334155');
            } else {
              g.addColorStop(0, '#475569'); g.addColorStop(0.18, '#334155'); g.addColorStop(1, '#141e30');
            }
            ctx.fillStyle = g;
            ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.fillStyle = world.arenaId === 'carrier' ? tex.brushed : tex.concrete;
            ctx.fillRect(p.x, p.y, p.w, p.h);

            // Beveled concrete parapet / flight deck edge
            ctx.fillStyle = world.arenaId === 'carrier' ? '#eab308' : '#cbd5e1';
            ctx.fillRect(p.x, p.y, p.w, 6);
            ctx.fillStyle = 'rgba(0,0,0,0.35)';
            ctx.fillRect(p.x, p.y + 6, p.w, 4);

            if (world.arenaId === 'carrier') {
              ctx.fillStyle = 'rgba(248, 250, 252, 0.8)';
              for (let rx = p.x + 50; rx < p.x + p.w - 70; rx += 96) ctx.fillRect(rx, p.y + 18, 48, 6);
            } else if (world.arenaId === 'city') {
              // Architectural windows with sunset glare
              for (let wy = p.y + 24; wy < p.y + p.h - 22; wy += 36) {
                for (let wx = p.x + 16; wx < p.x + p.w - 28; wx += 40) {
                  const wg = ctx.createLinearGradient(wx, wy, wx + 26, wy + 22);
                  wg.addColorStop(0, 'rgba(186, 230, 253, 0.32)');
                  wg.addColorStop(0.6, 'rgba(15, 23, 42, 0.65)');
                  wg.addColorStop(1, 'rgba(253, 186, 116, 0.28)');
                  ctx.fillStyle = wg;
                  ctx.fillRect(wx, wy, 26, 22);
                  ctx.strokeStyle = 'rgba(15,23,42,0.5)'; ctx.lineWidth = 1; ctx.strokeRect(wx, wy, 26, 22);
                }
              }
            }
            ctx.strokeStyle = EDGE_SHADOW; ctx.lineWidth = 1.6;
            ctx.strokeRect(p.x, p.y, p.w, p.h);
          }
          ctx.restore();
        }
        continue;
      }
      ctx.save();
      {
        // Edge-to-Edge Textured Asphalt Street / Glossy Lab Floor / Lunar Regolith
        const gx = vis.left, gw = vis.w, gh = Math.max(p.h, vis.bottom - p.y + 20);
        const g = ctx.createLinearGradient(0, p.y, 0, p.y + 100);
        if (world.arenaId === 'moon') {
          g.addColorStop(0, '#94a3b8'); g.addColorStop(0.22, '#64748b'); g.addColorStop(1, '#334155');
        } else if (world.arenaId === 'lab') {
          g.addColorStop(0, '#475569'); g.addColorStop(0.16, '#1e293b'); g.addColorStop(1, '#090d16');
        } else {
          g.addColorStop(0, '#334155'); g.addColorStop(0.14, '#1b2434'); g.addColorStop(1, '#0c121e');
        }
        ctx.fillStyle = g;
        ctx.fillRect(gx, p.y, gw, gh);
        ctx.fillStyle = world.arenaId === 'lab' ? tex.brushed : (world.arenaId === 'moon' ? tex.concrete : tex.asphalt);
        ctx.fillRect(gx, p.y, gw, gh);

        // Top curb / glowing lab trim
        ctx.fillStyle = world.arenaId === 'lab' ? '#38bdf8' : '#cbd5e1';
        ctx.fillRect(gx, p.y, gw, 4);
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.fillRect(gx, p.y + 4, gw, 4);

        if (world.arenaId === 'city') {
          ctx.fillStyle = 'rgba(234, 179, 8, 0.85)';
          const startDash = Math.floor(gx / 96) * 96;
          for (let sx = startDash; sx < vis.right; sx += 96) ctx.fillRect(sx, p.y + 24, 48, 6);
        } else if (world.arenaId === 'lab') {
          // Subtle mirror-like floor sheen under spotlights!
          for (const lx of [world.worldW * 0.2, world.worldW * 0.5, world.worldW * 0.8]) {
            const sheen = ctx.createRadialGradient(lx, p.y + 16, 4, lx, p.y + 16, 170);
            sheen.addColorStop(0, 'rgba(186, 230, 253, 0.24)');
            sheen.addColorStop(1, 'rgba(186, 230, 253, 0)');
            ctx.fillStyle = sheen;
            ctx.fillRect(lx - 170, p.y, 340, 60);
          }
        } else if (world.arenaId === 'moon') {
          const startCrater = Math.floor(gx / 190) * 190;
          for (let cx = startCrater; cx < vis.right; cx += 190) {
            ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
            ctx.beginPath(); ctx.ellipse(cx, p.y + 24, 36, 9, 0, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = 'rgba(226, 232, 240, 0.28)'; ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.ellipse(cx, p.y + 24, 36, 9, 0, 0.2, Math.PI - 0.2); ctx.stroke();
          }
        }
      }
      ctx.restore();
    }
  }

  _drawPortals(ctx, world) {
    for (const pt of world.portals) {
      const sx = this._wrapShift(pt.x, world);
      ctx.save();
      ctx.translate(pt.x + sx, pt.y);
      const pulse = 1 + Math.sin(world.time * 9) * 0.08;
      ctx.globalCompositeOperation = 'lighter';
      const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, pt.radius * 1.85 * pulse);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.35, pt.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(0, 0, pt.radius * 1.85 * pulse, 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';

      ctx.rotate(world.time * (pt.slot === 'A' ? 4.5 : -4.5));
      ctx.fillStyle = '#040812';
      ctx.beginPath(); ctx.ellipse(0, 0, pt.radius * 0.72, pt.radius * 0.96, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = pt.color; ctx.lineWidth = 6; ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.setLineDash([12, 10]);
      ctx.beginPath(); ctx.ellipse(0, 0, pt.radius * 0.56, pt.radius * 0.76, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }

  _drawBlackHoles(ctx, world) {
    for (const bh of world.blackHoles) {
      const sx = this._wrapShift(bh.x, world);
      ctx.save();
      ctx.translate(bh.x + sx, bh.y);
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(0, 0, 14, 0, 0, 135);
      g.addColorStop(0, 'rgba(186,230,253,0.95)');
      g.addColorStop(0.35, 'rgba(249,115,22,0.52)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, 135, 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';

      ctx.rotate(world.time * 7);
      ctx.strokeStyle = '#fdba74'; ctx.lineWidth = 3.5;
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI * 0.5);
        ctx.beginPath(); ctx.arc(0, 0, 38 + (i % 2) * 14, 0, Math.PI * 0.65); ctx.stroke();
      }
      ctx.fillStyle = '#000000';
      ctx.beginPath(); ctx.arc(0, 0, 27, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.restore();
    }
  }

  _drawRopesAndWelds(ctx, world) {
    for (const r of world.ropes) {
      const pa = world.getAnchorPos(r.a);
      const pb = world.getAnchorPos(r.b);
      if (!pa || !pb) continue;
      const sx = this._wrapShift(pa.x, world);
      const ax = pa.x + sx;
      const bx = ax + wrapDelta(pb.x, pa.x, world.worldW);
      ctx.save();
      if (r.kind === 'tendril') {
        ctx.strokeStyle = '#050810';
        ctx.lineWidth = 9; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ax, pa.y);
        const mx = (ax + bx) * 0.5 + Math.sin(world.time * 24 + r.id) * 15;
        const my = (pa.y + pb.y) * 0.5 + Math.cos(world.time * 20 + r.id) * 15;
        ctx.quadraticCurveTo(mx, my, bx, pb.y);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1.8; ctx.stroke();
      } else if (r.kind === 'web') {
        ctx.strokeStyle = 'rgba(15,23,42,0.35)'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(ax, pa.y); ctx.lineTo(bx, pb.y); ctx.stroke();
        ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(ax, pa.y); ctx.lineTo(bx, pb.y); ctx.stroke();
        ctx.fillStyle = 'rgba(248,250,252,0.9)';
        ctx.beginPath(); ctx.arc(bx, pb.y, 5.5, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(ax, pa.y); ctx.lineTo(bx, pb.y); ctx.stroke();
        ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2.4; ctx.setLineDash([7, 4]);
        ctx.beginPath(); ctx.moveTo(ax, pa.y); ctx.lineTo(bx, pb.y); ctx.stroke();
      }
      ctx.restore();
    }

    for (const w of world.welds) {
      const pa = world.getAnchorPos(w.a);
      const pb = world.getAnchorPos(w.b);
      if (!pa || !pb) continue;
      ctx.save();
      ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(pb.x, pb.y, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  _drawProp(ctx, p, time, tex) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);

    if (p.material === 'heropart' && p.partData) {
      const d = p.partData;
      const s = d.scale || 1;
      if (p.partLife > 0 && p.partLife < 3) {
        ctx.globalAlpha = Math.max(0, p.partLife / 3);
      }
      const isArmored = d.mask === 'iron' || d.mask === 'bot' || d.mask === 'winged';
      const isBrute = d.mask === 'brute';
      const isSymbiote = d.mask === 'symbiote';
      const suitPat = isArmored ? tex.brushed : (isBrute || isSymbiote ? null : tex.kevlar);

      if (d.partType === 'head') {
        drawRealisticHead(ctx, d.mask, 16.5 * s, d.primaryColor, d.secondaryColor, d.accentColor, d.facing || 1, tex);
      } else if (d.partType === 'torso') {
        drawRealisticTorso(ctx, s, d.primaryColor, d.secondaryColor, d.accentColor, d.emblem, d.mask, isArmored, isBrute, isSymbiote, suitPat);
      } else if (d.partType === 'arm') {
        drawRealisticLimb(
          ctx,
          { x: -p.w * 0.42, y: 0 },
          { x: p.w * 0.42, y: 0 },
          9.4 * s,
          7.6 * s,
          d.secondaryColor,
          isArmored,
          isSymbiote,
          suitPat,
          'glove',
          d.facing || 1,
          d.accentColor
        );
      } else if (d.partType === 'leg') {
        drawRealisticLimb(
          ctx,
          { x: -p.w * 0.44, y: 0 },
          { x: p.w * 0.44, y: 0 },
          10.8 * s,
          8.4 * s,
          d.primaryColor,
          isArmored,
          isSymbiote,
          suitPat,
          'boot',
          d.facing || 1
        );
      } else if (d.partType === 'belt') {
        const bg = ctx.createLinearGradient(-p.w * 0.5, -p.h * 0.5, p.w * 0.5, p.h * 0.5);
        bg.addColorStop(0, shade(d.secondaryColor, 0.25));
        bg.addColorStop(0.55, d.secondaryColor);
        bg.addColorStop(1, shade(d.secondaryColor, -0.5));
        ctx.fillStyle = bg;
        ctx.beginPath(); ctx.roundRect(-p.w * 0.5, -p.h * 0.42, p.w, p.h * 0.84, 5 * s); ctx.fill();
        ctx.fillStyle = d.accentColor;
        ctx.beginPath(); ctx.roundRect(-6 * s, -5 * s, 12 * s, 10 * s, 2.5 * s); ctx.fill();
        ctx.strokeStyle = EDGE_SHADOW; ctx.lineWidth = 1.4;
        ctx.strokeRect(-p.w * 0.5, -p.h * 0.42, p.w, p.h * 0.84);
      } else if (d.partType === 'gear') {
        if (d.backGear === 'jetpack') {
          const jg = ctx.createLinearGradient(-p.w * 0.4, -p.h * 0.5, p.w * 0.4, p.h * 0.5);
          jg.addColorStop(0, shade(d.secondaryColor, 0.35));
          jg.addColorStop(1, shade(d.secondaryColor, -0.5));
          ctx.fillStyle = jg;
          ctx.beginPath(); ctx.roundRect(-p.w * 0.42, -p.h * 0.48, p.w * 0.84, p.h * 0.96, 5); ctx.fill();
          ctx.fillStyle = d.accentColor;
          ctx.fillRect(-p.w * 0.25, p.h * 0.22, p.w * 0.5, 4);
        } else if (d.backGear === 'wings') {
          const wg = ctx.createLinearGradient(-p.w * 0.5, -p.h * 0.5, p.w * 0.5, p.h * 0.5);
          wg.addColorStop(0, shade(d.accentColor, 0.35));
          wg.addColorStop(1, shade(d.secondaryColor, -0.3));
          ctx.fillStyle = wg;
          ctx.beginPath();
          ctx.moveTo(-p.w * 0.5, 0);
          ctx.lineTo(p.w * 0.45, -p.h * 0.5);
          ctx.lineTo(p.w * 0.25, p.h * 0.45);
          ctx.closePath();
          ctx.fill();
        } else {
          // Flowing cape piece
          const cg = ctx.createLinearGradient(-p.w * 0.5, -p.h * 0.5, p.w * 0.5, p.h * 0.5);
          cg.addColorStop(0, shade(d.secondaryColor, 0.2));
          cg.addColorStop(1, shade(d.secondaryColor, -0.5));
          ctx.fillStyle = cg;
          ctx.beginPath();
          ctx.moveTo(-p.w * 0.48, -p.h * 0.35);
          ctx.quadraticCurveTo(0, -p.h * 0.55, p.w * 0.48, -p.h * 0.15);
          ctx.lineTo(p.w * 0.35, p.h * 0.45);
          ctx.quadraticCurveTo(-p.w * 0.1, p.h * 0.2, -p.w * 0.48, p.h * 0.38);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
      return;
    }

    if (p.material === 'glass') {
      // Photoreal tempered skyscraper glass pane with specular sky reflection
      const g = ctx.createLinearGradient(-p.w / 2, -p.h / 2, p.w / 2, p.h / 2);
      g.addColorStop(0, 'rgba(210, 240, 255, 0.72)');
      g.addColorStop(0.45, 'rgba(56, 165, 225, 0.36)');
      g.addColorStop(1, 'rgba(14, 95, 130, 0.62)');
      ctx.fillStyle = g;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
      ctx.beginPath();
      ctx.moveTo(-p.w / 2 + 2, -p.h / 2 + 12); ctx.lineTo(p.w / 2 - 2, -p.h / 2 + 30);
      ctx.lineTo(p.w / 2 - 2, -p.h / 2 + 44); ctx.lineTo(-p.w / 2 + 2, -p.h / 2 + 26);
      ctx.closePath(); ctx.fill();
      // Brushed aluminum curtain-wall mullion frame
      ctx.strokeStyle = '#475569'; ctx.lineWidth = 2.5;
      ctx.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h);
      if (p.hp < p.maxHp * 0.75) {
        ctx.strokeStyle = 'rgba(255,255,255,0.88)'; ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(-p.w * 0.4, -p.h * 0.2); ctx.lineTo(2, 0); ctx.lineTo(p.w * 0.4, p.h * 0.25);
        ctx.moveTo(2, 0); ctx.lineTo(-p.w * 0.3, p.h * 0.35);
        ctx.stroke();
      }
    } else if (p.material === 'concrete') {
      const g = ctx.createLinearGradient(0, -p.h / 2, 0, p.h / 2);
      g.addColorStop(0, '#cbd5e1'); g.addColorStop(0.22, '#94a3b8'); g.addColorStop(1, '#475569');
      ctx.fillStyle = g;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.fillStyle = tex.concrete;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.fillStyle = 'rgba(255,255,255,0.34)';
      ctx.fillRect(-p.w / 2 + 1, -p.h / 2 + 1, p.w - 2, 3);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(-p.w / 2 + 1, p.h / 2 - 3, p.w - 2, 3);
      ctx.strokeStyle = EDGE_SHADOW; ctx.lineWidth = 1.4;
      ctx.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h);
      if (p.hp < p.maxHp * 0.65) {
        ctx.strokeStyle = 'rgba(15,23,42,0.75)'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(-p.w * 0.18, -p.h * 0.5); ctx.lineTo(2, 2); ctx.lineTo(p.w * 0.16, p.h * 0.5); ctx.stroke();
      }
    } else if (p.material === 'wood') {
      const g = ctx.createLinearGradient(-p.w / 2, -p.h / 2, p.w / 2, p.h / 2);
      g.addColorStop(0, '#d98a3c'); g.addColorStop(0.5, '#a85a1c'); g.addColorStop(1, '#63310c');
      ctx.fillStyle = g;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.fillStyle = tex.wood;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.strokeStyle = 'rgba(45, 18, 4, 0.72)'; ctx.lineWidth = 1.8;
      ctx.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.strokeRect(-p.w / 2 + 6, -p.h / 2 + 6, p.w - 12, p.h - 12);
      ctx.beginPath();
      ctx.moveTo(-p.w / 2 + 6, -p.h / 2 + 6); ctx.lineTo(p.w / 2 - 6, p.h / 2 - 6);
      ctx.moveTo(p.w / 2 - 6, -p.h / 2 + 6); ctx.lineTo(-p.w / 2 + 6, p.h / 2 - 6);
      ctx.stroke();
    } else if (p.material === 'explosive') {
      // Realistic cylindrical shaded industrial fuel drum
      const g = ctx.createLinearGradient(-p.w / 2, 0, p.w / 2, 0);
      g.addColorStop(0, '#5a1212'); g.addColorStop(0.28, '#dc2626');
      g.addColorStop(0.46, '#fca5a5'); g.addColorStop(0.7, '#b91c1c'); g.addColorStop(1, '#3b0808');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.roundRect(-p.w / 2, -p.h / 2, p.w, p.h, 4); ctx.fill();
      ctx.fillStyle = tex.brushed;
      ctx.beginPath(); ctx.roundRect(-p.w / 2, -p.h / 2, p.w, p.h, 4); ctx.fill();
      // Shaded hazard band
      const yg = ctx.createLinearGradient(-p.w / 2, 0, p.w / 2, 0);
      yg.addColorStop(0, '#a16207'); yg.addColorStop(0.46, '#fef08a'); yg.addColorStop(1, '#713f12');
      ctx.fillStyle = yg;
      ctx.fillRect(-p.w / 2 + 1, -10, p.w - 2, 20);
      ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-p.w / 2, -p.h * 0.28); ctx.lineTo(p.w / 2, -p.h * 0.28);
      ctx.moveTo(-p.w / 2, p.h * 0.28); ctx.lineTo(p.w / 2, p.h * 0.28);
      ctx.stroke();
      ctx.fillStyle = '#090d16';
      ctx.font = '900 11px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('TNT', 0, 1);
    } else if (p.material === 'car') {
      // Sleek Photoreal Metallic Clearcoat City Sedan with glowing headlights & spinning alloy rims!
      const hw = p.w / 2, hh = p.h / 2;
      const bodyGrad = ctx.createLinearGradient(0, -hh, 0, hh);
      bodyGrad.addColorStop(0, shade(p.carColor, 0.45));
      bodyGrad.addColorStop(0.32, p.carColor);
      bodyGrad.addColorStop(0.65, shade(p.carColor, -0.25));
      bodyGrad.addColorStop(1, shade(p.carColor, -0.58));

      // Cabin greenhouse
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.moveTo(-hw + 20, -2);
      ctx.quadraticCurveTo(-hw + 30, -hh, -hw + 44, -hh);
      ctx.lineTo(hw - 40, -hh);
      ctx.quadraticCurveTo(hw - 26, -hh, hw - 14, -2);
      ctx.closePath();
      ctx.fill();

      // Reflective tinted glass cabin
      const winGrad = ctx.createLinearGradient(0, -hh, 0, -2);
      winGrad.addColorStop(0, '#e0f2fe'); winGrad.addColorStop(0.38, '#38bdf8'); winGrad.addColorStop(1, '#0b1324');
      ctx.fillStyle = winGrad;
      ctx.beginPath();
      ctx.moveTo(-hw + 27, -4);
      ctx.lineTo(-hw + 42, -hh + 4);
      ctx.lineTo(hw - 40, -hh + 4);
      ctx.lineTo(hw - 22, -4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-4, -hh + 4); ctx.lineTo(-6, -4); ctx.stroke();

      // Sculpted lower clearcoat body
      ctx.fillStyle = bodyGrad;
      ctx.beginPath(); ctx.roundRect(-hw, -4, p.w, hh + 1, [8, 12, 5, 5]); ctx.fill();
      // Crisp chrome clearcoat horizon reflection
      ctx.fillStyle = 'rgba(255,255,255,0.38)';
      ctx.fillRect(-hw + 8, 0, p.w - 16, 3.5);
      // Door seam & handle
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-6, -3); ctx.lineTo(-6, hh - 4); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(-16, 4, 8, 2.5);

      // Glowing headlight + subtle light beam + glowing taillight
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(hw - 9, 0, 8, 8);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const hl = ctx.createRadialGradient(hw, 4, 2, hw + 22, 6, 38);
      hl.addColorStop(0, 'rgba(254, 249, 195, 0.55)');
      hl.addColorStop(1, 'rgba(254, 249, 195, 0)');
      ctx.fillStyle = hl;
      ctx.beginPath(); ctx.arc(hw + 12, 5, 36, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-hw + 1, 1, 7, 8);

      // Wheel arches + shaded rubber tires + 5-spoke metallic alloy rims
      const wheelRot = p.x * 0.06;
      for (const wx of [-hw + 30, hw - 30]) {
        ctx.fillStyle = '#060910';
        ctx.beginPath(); ctx.arc(wx, hh - 1, 16, Math.PI, 0); ctx.fill();
        const tire = ctx.createRadialGradient(wx - 3, hh - 3, 2, wx, hh - 1, 15);
        tire.addColorStop(0, '#334155'); tire.addColorStop(0.65, '#111827'); tire.addColorStop(1, '#030712');
        ctx.fillStyle = tire;
        ctx.beginPath(); ctx.arc(wx, hh - 1, 14.5, 0, Math.PI * 2); ctx.fill();
        const rim = ctx.createRadialGradient(wx - 2, hh - 3, 1, wx, hh - 1, 8.5);
        rim.addColorStop(0, '#ffffff'); rim.addColorStop(0.6, '#94a3b8'); rim.addColorStop(1, '#334155');
        ctx.fillStyle = rim;
        ctx.beginPath(); ctx.arc(wx, hh - 1, 8.5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 1.6;
        for (let k = 0; k < 5; k++) {
          const a = wheelRot + (k / 5) * Math.PI * 2;
          ctx.beginPath(); ctx.moveTo(wx, hh - 1); ctx.lineTo(wx + Math.cos(a) * 7.5, hh - 1 + Math.sin(a) * 7.5); ctx.stroke();
        }
      }
    } else if (p.material === 'bounce') {
      const sy = 1 + p.bounceAnim * 0.45;
      ctx.scale(1, sy);
      const g = ctx.createLinearGradient(0, -p.h / 2, 0, p.h / 2);
      g.addColorStop(0, '#86efac'); g.addColorStop(0.35, '#16a34a'); g.addColorStop(1, '#052e16');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.roundRect(-p.w / 2, -p.h / 2, p.w, p.h, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(-p.w / 2 + 10, -p.h / 2 + 2, p.w - 20, 3.5);
    } else if (p.material === 'thruster') {
      const g = ctx.createLinearGradient(0, -p.h / 2, 0, p.h / 2);
      g.addColorStop(0, '#fca5a5'); g.addColorStop(0.35, '#dc2626'); g.addColorStop(1, '#450a0a');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.roundRect(-p.w / 2, -p.h / 2, p.w, p.h, 5); ctx.fill();
      ctx.fillStyle = '#e2e8f0'; ctx.fillRect(-6, -p.h / 2 + 2, 16, p.h - 4);
      if (p.thrusterOn) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const fg = ctx.createLinearGradient(-p.w / 2, 0, -p.w / 2 - 34, 0);
        fg.addColorStop(0, '#ffffff'); fg.addColorStop(0.35, '#facc15'); fg.addColorStop(0.75, '#f97316'); fg.addColorStop(1, 'rgba(249,115,22,0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(-p.w / 2, -8);
        ctx.lineTo(-p.w / 2 - 32 - Math.sin(time * 48) * 8, 0);
        ctx.lineTo(-p.w / 2, 8);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    } else if (p.material === 'hammer') {
      const hdl = ctx.createLinearGradient(-22, -4, -22, 4);
      hdl.addColorStop(0, '#b45309'); hdl.addColorStop(0.5, '#78350f'); hdl.addColorStop(1, '#291205');
      ctx.fillStyle = hdl;
      ctx.fillRect(-24, -3.8, 25, 7.6);
      const uru = ctx.createLinearGradient(0, -15, 26, 15);
      uru.addColorStop(0, '#f8fafc'); uru.addColorStop(0.4, '#94a3b8'); uru.addColorStop(1, '#1e293b');
      ctx.fillStyle = uru;
      ctx.beginPath(); ctx.roundRect(-1, -15, 27, 30, 4); ctx.fill();
      ctx.fillStyle = tex.brushed; ctx.fill();
      if (p.lightningCharged || p.returning) {
        ctx.strokeStyle = '#60a5fa'; ctx.lineWidth = 2;
        ctx.strokeRect(-2, -16, 29, 32);
      }
    } else if (p.material === 'shield') {
      const r = p.radius;
      ctx.fillStyle = '#b91c1c'; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.arc(0, 0, r * 0.74, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(0, 0, r * 0.52, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1e3a8a'; ctx.beginPath(); ctx.arc(0, 0, r * 0.35, 0, Math.PI * 2); ctx.fill();
      drawStar(ctx, 0, 0, 5, r * 0.29, r * 0.13, '#f8fafc');
      // Anisotropic brushed metal specular sheen
      const sheen = ctx.createLinearGradient(-r, -r, r, r);
      sheen.addColorStop(0, 'rgba(255,255,255,0.58)');
      sheen.addColorStop(0.45, 'rgba(255,255,255,0.06)');
      sheen.addColorStop(0.55, 'rgba(0,0,0,0.05)');
      sheen.addColorStop(1, 'rgba(0,0,0,0.42)');
      ctx.fillStyle = sheen;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    } else if (p.isCircle) {
      const g = ctx.createRadialGradient(-p.radius * 0.32, -p.radius * 0.32, 3, 0, 0, p.radius);
      g.addColorStop(0, '#cbd5e1'); g.addColorStop(0.45, '#475569'); g.addColorStop(1, '#090d16');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, Math.PI * 2); ctx.fill();
    } else {
      const g = ctx.createLinearGradient(-p.w / 2, -p.h / 2, p.w / 2, p.h / 2);
      g.addColorStop(0, '#cbd5e1'); g.addColorStop(0.5, '#475569'); g.addColorStop(1, '#1e293b');
      ctx.fillStyle = g;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.fillStyle = tex.brushed;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    }

    if (p.iceTimer > 0) {
      const ig = ctx.createLinearGradient(-p.halfW, -p.halfH, p.halfW, p.halfH);
      ig.addColorStop(0, 'rgba(224,242,254,0.75)'); ig.addColorStop(1, 'rgba(6,182,212,0.42)');
      ctx.fillStyle = ig; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
      ctx.fillRect(-p.halfW - 6, -p.halfH - 6, p.halfW * 2 + 12, p.halfH * 2 + 12);
      ctx.strokeRect(-p.halfW - 6, -p.halfH - 6, p.halfW * 2 + 12, p.halfH * 2 + 12);
    } else if (p.frozen) {
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
      ctx.strokeRect(-p.halfW - 4, -p.halfH - 4, p.halfW * 2 + 8, p.halfH * 2 + 8);
    }
    ctx.restore();
  }

  _drawHero(ctx, h, time, tex, isSelected, isPossessed) {
    const s = h.renderScale || h.scale;
    const cfg = h.config;
    const n = h.nodes;
    const prim = h.hitFlash > 0 ? '#ffffff' : cfg.primaryColor;
    const sec = h.hitFlash > 0 ? '#fef08a' : cfg.secondaryColor;
    const acc = cfg.accentColor || '#38bdf8';
    const isArmored = cfg.mask === 'iron' || cfg.mask === 'bot' || cfg.mask === 'winged';
    const isBrute = cfg.mask === 'brute';
    const isSymbiote = cfg.mask === 'symbiote';
    const suitPat = isArmored ? tex.brushed : (isBrute || isSymbiote ? null : tex.kevlar);

    ctx.save();

    // 1. Photoreal Shaded Drapery Cape / Layered Metal Wings / Brushed Steel Jetpack
    if (cfg.backGear === 'cape' && h.cape.length >= 4) {
      const c0 = h.cape[0], c1 = h.cape[1], c2 = h.cape[2], c3 = h.cape[h.cape.length - 1];
      // Inner shadow lining
      ctx.beginPath();
      ctx.moveTo(c0.x, c0.y);
      ctx.quadraticCurveTo(c1.x + h.facing * 6 * s, c1.y + 8 * s, c3.x + h.facing * 14 * s, c3.y + 13 * s);
      ctx.lineTo(c3.x - h.facing * 12 * s, c3.y + 12 * s);
      ctx.closePath();
      ctx.fillStyle = shade(sec, -0.62);
      ctx.fill();

      // Outer billowing fabric with specular fold ridge
      const capeGrad = ctx.createLinearGradient(c0.x, c0.y, c3.x - h.facing * 16 * s, c3.y + 10 * s);
      capeGrad.addColorStop(0, shade(sec, 0.24));
      capeGrad.addColorStop(0.45, sec);
      capeGrad.addColorStop(0.75, shade(sec, -0.35));
      capeGrad.addColorStop(1, shade(sec, -0.58));
      ctx.beginPath();
      ctx.moveTo(c0.x, c0.y);
      ctx.quadraticCurveTo(c1.x, c1.y, c3.x - h.facing * 18 * s, c3.y + 10 * s);
      ctx.quadraticCurveTo(c2.x, c3.y + 18 * s, c3.x + h.facing * 12 * s, c3.y + 12 * s);
      ctx.quadraticCurveTo(c1.x + h.facing * 10 * s, c1.y + 8 * s, h.chest.x + h.facing * 4 * s, h.chest.y + 6 * s);
      ctx.closePath();
      ctx.fillStyle = capeGrad; ctx.fill();
      if (tex.kevlar) { ctx.fillStyle = tex.kevlar; ctx.fill(); }
      // Fabric highlight crest
      ctx.strokeStyle = rgba(shade(sec, 0.45), 0.42); ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(c0.x - h.facing * 2 * s, c0.y + 3 * s);
      ctx.quadraticCurveTo(c1.x - h.facing * 6 * s, c1.y + 2 * s, c3.x - h.facing * 10 * s, c3.y + 9 * s);
      ctx.stroke();
    } else if (cfg.backGear === 'wings') {
      ctx.save();
      ctx.translate(h.chest.x, h.chest.y - 5 * s);
      for (const dir of [-1, 1]) {
        const wg = ctx.createLinearGradient(0, -28 * s, dir * 52 * s, 16 * s);
        wg.addColorStop(0, shade(acc, 0.45)); wg.addColorStop(0.55, acc); wg.addColorStop(1, shade(acc, -0.48));
        ctx.fillStyle = wg;
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(dir * 52 * s, -28 * s);
        ctx.lineTo(dir * 46 * s, -6 * s); ctx.lineTo(dir * 36 * s, 14 * s); ctx.lineTo(dir * 12 * s, 9 * s);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = tex.brushed; ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(dir * 6 * s, -2 * s); ctx.lineTo(dir * 44 * s, -18 * s);
        ctx.moveTo(dir * 8 * s, 3 * s); ctx.lineTo(dir * 36 * s, 2 * s);
        ctx.stroke();
      }
      ctx.restore();
    } else if (cfg.backGear === 'jetpack') {
      ctx.save();
      ctx.translate(h.chest.x - h.facing * 13 * s, h.chest.y);
      const jg = ctx.createLinearGradient(-9 * s, 0, 9 * s, 0);
      jg.addColorStop(0, shade(sec, -0.5)); jg.addColorStop(0.4, shade(sec, 0.38)); jg.addColorStop(1, shade(sec, -0.45));
      ctx.fillStyle = jg;
      ctx.beginPath(); ctx.roundRect(-8.5 * s, -15 * s, 17 * s, 29 * s, 4); ctx.fill();
      ctx.fillStyle = tex.brushed; ctx.fill();
      ctx.fillStyle = '#090d16'; ctx.fillRect(-6 * s, 12 * s, 12 * s, 5 * s);
      if (h.hovering) {
        ctx.globalCompositeOperation = 'lighter';
        const flame = ctx.createLinearGradient(0, 16 * s, 0, 52 * s);
        flame.addColorStop(0, '#ffffff'); flame.addColorStop(0.35, acc); flame.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = flame;
        ctx.beginPath();
        ctx.moveTo(-7 * s, 16 * s);
        ctx.lineTo(0, 50 * s + Math.sin(time * 48) * 8);
        ctx.lineTo(7 * s, 16 * s);
        ctx.closePath(); ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.restore();
    } else if (cfg.backGear === 'spikes') {
      for (let i = -1; i <= 1; i++) {
        const sg = ctx.createLinearGradient(h.chest.x, h.chest.y + i * 9 * s, h.chest.x - h.facing * 30 * s, h.chest.y + (i * 14 - 10) * s);
        sg.addColorStop(0, prim); sg.addColorStop(1, shade(prim, 0.25));
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.moveTo(h.chest.x - h.facing * 9 * s, h.chest.y + i * 9 * s);
        ctx.lineTo(h.chest.x - h.facing * 30 * s, h.chest.y + (i * 14 - 10) * s);
        ctx.lineTo(h.chest.x - h.facing * 7 * s, h.chest.y + (i * 9 + 7) * s);
        ctx.closePath(); ctx.fill();
      }
    }

    // 2. Back Leg & Back Arm (recessed ambient-occlusion shade for 3D depth)
    const backArm = h.facing > 0 ? [1, 4, 5] : [1, 6, 7];
    const frontArm = h.facing > 0 ? [1, 6, 7] : [1, 4, 5];
    const legPrim = sec;
    const bootCol = prim;

    drawRealisticLimb(ctx, n[3], n[8], 14 * s, 10.5 * s, shade(legPrim, -0.26), isArmored, isSymbiote, suitPat, 'thigh');
    drawRealisticLimb(ctx, n[8], n[9], 11 * s, 8.6 * s, shade(bootCol, -0.26), isArmored, isSymbiote, suitPat, 'boot', h.facing);
    drawRealisticLimb(ctx, n[backArm[0]], n[backArm[1]], 11.5 * s, 9.2 * s, shade(prim, -0.26), isArmored, isSymbiote, suitPat, 'bicep');
    drawRealisticLimb(ctx, n[backArm[1]], n[backArm[2]], 9.8 * s, 8.2 * s, shade(sec, -0.26), isArmored, isSymbiote, suitPat, 'glove', h.facing);

    // 3. Front Leg + Sculpted Boot
    drawRealisticLimb(ctx, n[3], n[10], 14.5 * s, 11 * s, legPrim, isArmored, isSymbiote, suitPat, 'thigh');
    drawRealisticLimb(ctx, n[10], n[11], 11.4 * s, 9 * s, bootCol, isArmored, isSymbiote, suitPat, 'boot', h.facing);

    // 4. Movie-Grade Sculpted Torso (with Kevlar/Titanium texture & HDR Emblem)
    const torsoAng = Math.atan2(n[1].y - n[3].y, n[1].x - n[3].x) + Math.PI * 0.5;
    ctx.save();
    ctx.translate((n[2].x + n[3].x) * 0.5, (n[2].y + n[3].y) * 0.5 - 5 * s);
    ctx.rotate(torsoAng);
    drawRealisticTorso(ctx, s, prim, sec, acc, cfg.emblem, cfg.mask, isArmored, isBrute, isSymbiote, suitPat);
    ctx.restore();

    // 5. Front Arm + Shoulder Deltoid + Gauntlet/Fist
    drawRealisticLimb(ctx, n[frontArm[0]], n[frontArm[1]], 12 * s, 9.6 * s, prim, isArmored, isSymbiote, suitPat, 'bicep');
    drawRealisticLimb(ctx, n[frontArm[1]], n[frontArm[2]], 10.2 * s, 8.5 * s, sec, isArmored, isSymbiote, suitPat, 'glove', h.facing, acc);

    // 6. Photoreal Sculpted Head & Movie-Grade Mask/Helmet!
    const headAng = Math.atan2(n[0].y - n[1].y, n[0].x - n[1].x) + Math.PI * 0.5;
    ctx.save();
    ctx.translate(n[0].x, n[0].y);
    ctx.rotate(headAng);
    drawRealisticHead(ctx, cfg.mask, 16.5 * s, prim, sec, acc, h.facing, tex);
    ctx.restore();

    // 7. Vibranium Shield Deflect Field
    if (h.shieldGuardTimer > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(h.chest.x, h.chest.y, 48 * s, h.facing > 0 ? -1.05 : Math.PI - 1.05, h.facing > 0 ? 1.05 : Math.PI + 1.05);
      ctx.stroke();
      ctx.restore();
    }

    // 8. Translucent Refractive Ice Encasement
    if (h.iceTimer > 0) {
      ctx.save();
      const ig = ctx.createLinearGradient(h.chest.x - 36 * s, h.head.y - 20 * s, h.chest.x + 36 * s, h.pelvis.y + 60 * s);
      ig.addColorStop(0, 'rgba(235, 248, 255, 0.72)');
      ig.addColorStop(0.5, 'rgba(103, 232, 249, 0.36)');
      ig.addColorStop(1, 'rgba(8, 145, 178, 0.52)');
      ctx.fillStyle = ig; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.roundRect(h.chest.x - 38 * s, h.head.y - 24 * s, 76 * s, 128 * s, 8);
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }

    // 9. Dizzy KO Stars
    if (h.koTimer > 0) {
      for (let i = 0; i < 3; i++) {
        const a = time * 5 + i * (Math.PI * 2 / 3);
        drawStar(ctx, h.head.x + Math.cos(a) * 26 * s, h.head.y - 26 * s + Math.sin(a) * 7, 5, 7, 3, '#fde047');
      }
    }

    // 10. Sleek Tactical Selection Ring + Nameplate & HP Bar
    if (isPossessed || isSelected || h.isBoss || h.hp < h.maxHp) {
      const topY = h.head.y - 32 * s;
      if (isPossessed || isSelected) {
        ctx.strokeStyle = isPossessed ? 'rgba(74, 222, 128, 0.9)' : 'rgba(250, 204, 21, 0.85)';
        ctx.lineWidth = 2.2; ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.arc(h.chest.x, h.chest.y - 4 * s, 54 * s, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      }
      const badgeColor = h.team === 'hero' ? '#3b82f6' : (h.team === 'villain' ? '#ef4444' : '#94a3b8');
      ctx.font = '800 11.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const label = (isPossessed ? '🎮 ' : '') + h.name;
      const tw = ctx.measureText(label).width + 16;
      ctx.fillStyle = 'rgba(8, 12, 22, 0.82)';
      ctx.beginPath(); ctx.roundRect(h.head.x - tw * 0.5, topY - 19, tw, 19, 6); ctx.fill();
      ctx.strokeStyle = badgeColor; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(label, h.head.x, topY - 6);

      if (h.hp < h.maxHp || h.isBoss) {
        const bw = h.isBoss ? 96 : 60;
        const pct = Math.max(0, h.hp / h.maxHp);
        ctx.fillStyle = 'rgba(8, 12, 22, 0.85)';
        ctx.fillRect(h.head.x - bw * 0.5, topY + 3, bw, 6);
        ctx.fillStyle = h.team === 'villain' ? '#ef4444' : '#22c55e';
        ctx.fillRect(h.head.x - bw * 0.5 + 1, topY + 4, (bw - 2) * pct, 4);
      }
    }

    if (h.frozen) {
      ctx.fillStyle = '#38bdf8';
      ctx.font = '900 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🧊 FROZEN', h.head.x, h.head.y - 44 * s);
    }

    ctx.restore();
  }

  _drawBeamsAndLightning(ctx, world) {
    ctx.save();
    for (const b of world.beams) {
      const sx = this._wrapShift(b.x1, world);
      const alpha = Math.max(0, b.life / b.maxLife);
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.width * (0.85 + alpha * 0.75);
      ctx.beginPath(); ctx.moveTo(b.x1 + sx, b.y1); ctx.lineTo(b.x2 + sx, b.y2); ctx.stroke();
      ctx.strokeStyle = b.core;
      ctx.lineWidth = b.width * 0.36;
      ctx.beginPath(); ctx.moveTo(b.x1 + sx, b.y1); ctx.lineTo(b.x2 + sx, b.y2); ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
    }
    for (const arc of world.lightningArcs) {
      if (!arc.pts.length) continue;
      const sx = this._wrapShift(arc.pts[0].x, world);
      const alpha = Math.max(0, arc.life / arc.maxLife);
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = arc.color; ctx.lineWidth = 10;
      ctx.beginPath();
      arc.pts.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x + sx, pt.y) : ctx.lineTo(pt.x + sx, pt.y));
      ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.8;
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
  }

  _drawProjectiles(ctx, world) {
    ctx.save();
    for (const pr of world.projectiles) {
      const px = pr.x + this._wrapShift(pr.x, world);
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(px, pr.y, 2, px, pr.y, pr.r * 2.5);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.4, pr.color); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(px, pr.y, pr.r * 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(px, pr.y, pr.r * 0.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  _drawShockwaves(ctx, world) {
    ctx.save();
    for (const sw of world.shockwaves) {
      const sx = sw.x + this._wrapShift(sw.x, world);
      const alpha = Math.max(0, sw.life / sw.maxLife);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha * 0.85;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = sw.lineWidth * alpha;
      ctx.beginPath(); ctx.arc(sx, sw.y, sw.r, 0, Math.PI * 2); ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
  }

  _drawParticles(ctx, world) {
    ctx.save();
    for (const pt of world.particles) {
      const px = pt.x + this._wrapShift(pt.x, world);
      const alpha = Math.max(0, Math.min(1, pt.life / 0.42));
      ctx.globalAlpha = alpha;
      ctx.save();
      ctx.translate(px, pt.y);
      if (pt.shape === 'glow') {
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, pt.size * 2.1);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.45, pt.color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, pt.size * 2.1, 0, Math.PI * 2); ctx.fill();
      } else if (pt.shape === 'shard') {
        ctx.rotate(pt.rot);
        const sg = ctx.createLinearGradient(-pt.size, -pt.size, pt.size, pt.size);
        sg.addColorStop(0, shade(pt.color, 0.35));
        sg.addColorStop(1, shade(pt.color, -0.35));
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.moveTo(-pt.size, -pt.size * 0.45);
        ctx.lineTo(pt.size, 0);
        ctx.lineTo(-pt.size * 0.25, pt.size);
        ctx.closePath(); ctx.fill();
      } else {
        const ang = Math.atan2(pt.vy, pt.vx);
        const spd = Math.min(18, Math.hypot(pt.vx, pt.vy) * 1.4 + 4);
        ctx.rotate(ang);
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = Math.max(1.8, pt.size * 0.48);
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-spd, 0); ctx.lineTo(2, 0); ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  _drawPopups(ctx, world) {
    ctx.save();
    for (const pp of world.popups) {
      const px = pp.x + this._wrapShift(pp.x, world);
      const t = 1 - pp.life / pp.maxLife;
      const popScale = (t < 0.16 ? 0.55 + (t / 0.16) * 0.55 : 1.1 - (t - 0.16) * 0.2) * pp.scale * 0.85;
      const alpha = pp.life < 0.22 ? pp.life / 0.22 : 1;
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.translate(px, pp.y);
      ctx.rotate(pp.rot * 0.6);
      ctx.scale(popScale, popScale);
      ctx.font = '900 22px Impact, "Arial Black", system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.shadowColor = pp.color;
      ctx.shadowBlur = 14;
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(7, 11, 20, 0.9)';
      ctx.strokeText(pp.text, 0, 0);
      const tg = ctx.createLinearGradient(0, -12, 0, 12);
      tg.addColorStop(0, '#ffffff'); tg.addColorStop(1, pp.color);
      ctx.fillStyle = tg;
      ctx.fillText(pp.text, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  _drawSpeedLines(ctx, world) {
    const cx = this.camera.cx, cy = this.camera.cy;
    ctx.save();
    ctx.globalAlpha = Math.min(0.28, world.speedLines);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + world.time * 0.6;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 480, cy + Math.sin(a) * 290);
      ctx.lineTo(cx + Math.cos(a) * 860, cy + Math.sin(a) * 540);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawInteractionOverlays(ctx, world, uiState) {
    if (uiState.dragLine) {
      const dl = uiState.dragLine;
      ctx.save();
      ctx.strokeStyle = dl.color || '#facc15';
      ctx.lineWidth = 3; ctx.setLineDash([10, 7]);
      ctx.beginPath(); ctx.moveTo(dl.x1, dl.y1); ctx.lineTo(dl.x2, dl.y2); ctx.stroke();
      ctx.fillStyle = dl.color || '#facc15';
      ctx.beginPath(); ctx.arc(dl.x2, dl.y2, 6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
}

// ---------- REALISTIC SOFT LAYERED CLOUDS ----------
function drawRealisticClouds(ctx, W, offset, topCol, botCol, leftOffset = 0) {
  ctx.save();
  const span = W + 420;
  const count = Math.max(6, Math.ceil(span / 270) + 1);
  for (let i = 0; i < count; i++) {
    const cx = leftOffset + wrapX(i * 290 + offset * (0.65 + (i % 3) * 0.35), span) - 210;
    const cy = 92 + (i % 3) * 140;
    const g = ctx.createLinearGradient(cx, cy - 48, cx, cy + 36);
    g.addColorStop(0, topCol);
    g.addColorStop(1, botCol);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, 38, 0, Math.PI * 2);
    ctx.arc(cx + 38, cy - 18, 52, 0, Math.PI * 2);
    ctx.arc(cx + 90, cy - 6, 44, 0, Math.PI * 2);
    ctx.arc(cx + 128, cy + 10, 32, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---------- REALISTIC 3D-SHADED ANATOMICAL LIMBS, TORSO & HEADS ----------
function drawRealisticLimb(ctx, a, b, rStart, rEnd, color, isArmored, isSymbiote, suitPat, detail = null, facing = 1, glowAcc = null) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 0.001;
  const ang = Math.atan2(dy, dx);

  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(ang);

  const w1 = rStart * 0.56;
  const w2 = rEnd * 0.52;
  const bulge = Math.max(w1, w2) * (detail === 'bicep' || detail === 'thigh' ? 1.2 : 1.06);

  // Realistic 4-stop cylindrical lighting gradient (key highlight, lit midtone, core shadow, subtle rim bounce!)
  const grad = ctx.createLinearGradient(0, -bulge, 0, bulge);
  grad.addColorStop(0, shade(color, isArmored ? 0.55 : (isSymbiote ? 0.42 : 0.32)));
  grad.addColorStop(0.28, shade(color, 0.1));
  grad.addColorStop(0.76, shade(color, -0.42));
  grad.addColorStop(1, shade(color, -0.22)); // Soft environmental bounce light on underside!

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -w1);
  ctx.bezierCurveTo(len * 0.32, -bulge * 1.06, len * 0.68, -bulge * 0.92, len, -w2);
  ctx.arc(len, 0, w2, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.bezierCurveTo(len * 0.68, bulge * 0.9, len * 0.32, bulge * 1.05, 0, w1);
  ctx.arc(0, 0, w1, Math.PI * 0.5, -Math.PI * 0.5);
  ctx.closePath();
  ctx.fill();

  if (suitPat) { ctx.fillStyle = suitPat; ctx.fill(); }
  ctx.strokeStyle = EDGE_SHADOW; ctx.lineWidth = 1.15; ctx.stroke();

  // Sharp metallic / glossy specular highlight strip
  if (isArmored || isSymbiote) {
    ctx.fillStyle = isSymbiote ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.34)';
    ctx.beginPath();
    ctx.roundRect(len * 0.14, -bulge * 0.72, len * 0.7, bulge * 0.25, 3);
    ctx.fill();
  }

  // Anatomical joints & realistic gear details
  if (detail === 'bicep') {
    // Sculpted deltoid shoulder cap / armor pauldron
    const padG = ctx.createRadialGradient(-w1 * 0.35, -w1 * 0.45, 1, 0, 0, w1 * 1.35);
    padG.addColorStop(0, shade(color, isArmored ? 0.55 : 0.32));
    padG.addColorStop(0.6, color);
    padG.addColorStop(1, shade(color, -0.48));
    ctx.fillStyle = padG;
    ctx.beginPath(); ctx.ellipse(0, 0, w1 * 1.18, w1 * 1.08, 0, 0, Math.PI * 2); ctx.fill();
    if (suitPat) { ctx.fillStyle = suitPat; ctx.fill(); }
    ctx.strokeStyle = EDGE_SHADOW; ctx.lineWidth = 1.1; ctx.stroke();
  } else if (detail === 'glove') {
    // Tactical bracer cuff + sculpted clenched fist with thumb & knuckle ridge
    ctx.fillStyle = shade(color, -0.35);
    ctx.fillRect(len * 0.38, -w2 * 1.12, 4, w2 * 2.24);
    const fg = ctx.createRadialGradient(len + 1, -w2 * 0.35, 1, len + 2, 0, w2 * 1.45);
    fg.addColorStop(0, shade(color, 0.35)); fg.addColorStop(1, shade(color, -0.45));
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.roundRect(len - w2 * 0.65, -w2 * 1.12, w2 * 2.0, w2 * 2.24, w2 * 0.65); ctx.fill();
    ctx.strokeStyle = EDGE_SHADOW; ctx.lineWidth = 1.1; ctx.stroke();
    // Knuckle specular line
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(len + w2 * 0.55, -w2 * 0.72, 2.2, w2 * 1.44);
    if (glowAcc && isArmored) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const rg = ctx.createRadialGradient(len + w2 * 0.55, 0, 0.5, len + w2 * 0.55, 0, w2 * 1.1);
      rg.addColorStop(0, '#ffffff'); rg.addColorStop(0.5, glowAcc); rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.arc(len + w2 * 0.55, 0, w2 * 1.1, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  } else if (detail === 'thigh') {
    // Sculpted layered armored knee pad
    const kg = ctx.createRadialGradient(len - 2, -w2 * 0.3, 1, len, 0, w2 * 1.15);
    kg.addColorStop(0, shade(color, 0.22)); kg.addColorStop(1, shade(color, -0.48));
    ctx.fillStyle = kg;
    ctx.beginPath(); ctx.ellipse(len, 0, w2 * 0.92, w2 * 1.08, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = EDGE_SHADOW; ctx.lineWidth = 1.1; ctx.stroke();
  } else if (detail === 'boot') {
    // Tactical shin guard seam + sculpted combat boot with tread sole!
    ctx.fillStyle = shade(color, -0.38);
    ctx.fillRect(len * 0.3, -w2 * 1.16, 4.5, w2 * 2.32);
    ctx.restore();
    ctx.save();
    ctx.translate(b.x, b.y);
    const bootG = ctx.createLinearGradient(0, -w2, 0, w2);
    bootG.addColorStop(0, shade(color, isArmored ? 0.45 : 0.28));
    bootG.addColorStop(0.55, color);
    bootG.addColorStop(1, shade(color, -0.55));
    ctx.fillStyle = bootG;
    ctx.beginPath();
    if (facing >= 0) {
      ctx.roundRect(-w2 * 1.1, -w2 * 0.72, w2 * 3.2, w2 * 1.62, [4, 9, 3, 3]);
    } else {
      ctx.roundRect(-w2 * 2.1, -w2 * 0.72, w2 * 3.2, w2 * 1.62, [9, 4, 3, 3]);
    }
    ctx.fill();
    ctx.strokeStyle = EDGE_SHADOW; ctx.lineWidth = 1.1; ctx.stroke();
    // Specular toe cap highlight
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.ellipse(facing >= 0 ? w2 * 1.35 : -w2 * 1.35, -w2 * 0.25, w2 * 0.55, w2 * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    // Textured rubber combat sole
    ctx.fillStyle = '#070b14';
    ctx.fillRect(facing >= 0 ? -w2 * 1.1 : -w2 * 2.1, w2 * 0.58, w2 * 3.2, w2 * 0.42);
    ctx.restore();
    return;
  }

  ctx.restore();
}

function drawRealisticTorso(ctx, s, prim, sec, acc, emblem, maskStyle, isArmored, isBrute, isSymbiote, suitPat) {
  const sw = (isBrute ? 22 : 19.5) * s;
  const ww = (isBrute ? 15.5 : 12.8) * s;
  const th = 22.5 * s;
  const bh = 20.5 * s;

  // Anatomical neck & trapezius muscles
  const ng = ctx.createLinearGradient(-6 * s, 0, 6 * s, 0);
  ng.addColorStop(0, shade(prim, -0.35)); ng.addColorStop(0.45, shade(prim, 0.15)); ng.addColorStop(1, shade(prim, -0.45));
  ctx.fillStyle = ng;
  ctx.beginPath();
  ctx.moveTo(-10 * s, -th + 2 * s);
  ctx.lineTo(-5.5 * s, -th - 7 * s);
  ctx.lineTo(5.5 * s, -th - 7 * s);
  ctx.lineTo(10 * s, -th + 2 * s);
  ctx.closePath(); ctx.fill();

  // 3D Sculpted V-tapered superhero torso
  const tg = ctx.createLinearGradient(-sw, -th, sw, bh);
  tg.addColorStop(0, shade(prim, isArmored ? 0.5 : (isSymbiote ? 0.36 : 0.3)));
  tg.addColorStop(0.35, prim);
  tg.addColorStop(0.82, shade(prim, -0.45));
  tg.addColorStop(1, shade(prim, -0.28));

  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.moveTo(-sw, -th + 3 * s);
  ctx.quadraticCurveTo(0, -th - 5 * s, sw, -th + 3 * s);
  ctx.bezierCurveTo(sw * 0.88, -2 * s, ww + 2 * s, 6 * s, ww, bh);
  ctx.lineTo(-ww, bh);
  ctx.bezierCurveTo(-ww - 2 * s, 6 * s, -sw * 0.88, -2 * s, -sw, -th + 3 * s);
  ctx.closePath();
  ctx.fill();
  if (suitPat) { ctx.fillStyle = suitPat; ctx.fill(); }
  ctx.strokeStyle = EDGE_SHADOW; ctx.lineWidth = 1.25; ctx.stroke();

  // Sculpted 3D pectoral shading & core abdominal plates
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(-sw * 0.36, -3 * s, sw * 0.34, 4.2 * s, 0.12, 0, Math.PI);
  ctx.ellipse(sw * 0.36, -3 * s, sw * 0.34, 4.2 * s, -0.12, 0, Math.PI);
  ctx.fill();

  // Upper pectoral key-light highlight
  ctx.fillStyle = isArmored ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.ellipse(-sw * 0.34, -12 * s, sw * 0.28, 3.5 * s, -0.1, 0, Math.PI * 2);
  ctx.ellipse(sw * 0.34, -12 * s, sw * 0.28, 3.5 * s, 0.1, 0, Math.PI * 2);
  ctx.fill();

  // Abdominal definition / armor ribs
  ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(0, -1 * s); ctx.lineTo(0, 10 * s);
  ctx.moveTo(-ww * 0.45, 3 * s); ctx.lineTo(ww * 0.45, 3 * s);
  ctx.moveTo(-ww * 0.4, 7.5 * s); ctx.lineTo(ww * 0.4, 7.5 * s);
  ctx.stroke();

  // Tactical side paneling
  if (maskStyle === 'spider' || maskStyle === 'cowl' || maskStyle === 'iron') {
    ctx.fillStyle = shade(sec, -0.1);
    ctx.globalAlpha = 0.88;
    ctx.beginPath();
    ctx.moveTo(-sw + 2 * s, -th + 5 * s);
    ctx.lineTo(-ww - 0.5 * s, 9 * s);
    ctx.lineTo(-ww + 3.5 * s, 9 * s);
    ctx.lineTo(-sw + 7 * s, -th + 5 * s);
    ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
  }

  // 3D Tactical Utility Belt + Pouches + Metallic Clasp
  const bg = ctx.createLinearGradient(0, 11 * s, 0, 19 * s);
  bg.addColorStop(0, shade(sec, 0.25)); bg.addColorStop(0.5, sec); bg.addColorStop(1, shade(sec, -0.52));
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.roundRect(-ww - 0.8 * s, 11 * s, (ww * 2) + 1.6 * s, 7.6 * s, 2); ctx.fill();
  ctx.strokeStyle = EDGE_SHADOW; ctx.lineWidth = 1.1; ctx.stroke();
  // Belt buckle
  const buckG = ctx.createLinearGradient(-4.5 * s, 11 * s, 4.5 * s, 18 * s);
  buckG.addColorStop(0, shade(acc, 0.45)); buckG.addColorStop(1, shade(acc, -0.35));
  ctx.fillStyle = buckG;
  ctx.beginPath(); ctx.roundRect(-4.5 * s, 11.4 * s, 9 * s, 6.8 * s, 2); ctx.fill(); ctx.stroke();

  // Chest Emblem (with real radial glow for energy cores!)
  drawEmblem(ctx, emblem, 0, -7 * s, 9.8 * s, acc, sec);
}

function drawRealisticHead(ctx, style, r, prim, sec, acc, facing, tex) {
  const isArmored = style === 'iron' || style === 'bot' || style === 'winged';
  const isSymbiote = style === 'symbiote';
  const headBase = style === 'dummy' ? '#eab308' : prim;

  // Sculpted 3D cranial + jawline silhouette
  const hg = ctx.createRadialGradient(-facing * r * 0.28, -r * 0.38, r * 0.1, 0, 0, r * 1.22);
  hg.addColorStop(0, shade(headBase, isArmored ? 0.56 : (isSymbiote ? 0.45 : 0.34)));
  hg.addColorStop(0.5, headBase);
  hg.addColorStop(0.88, shade(headBase, -0.48));
  hg.addColorStop(1, shade(headBase, -0.32));

  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.06);
  ctx.bezierCurveTo(r * 0.96, -r * 1.05, r * 1.02, -r * 0.08, r * 0.76, r * 0.56);
  ctx.quadraticCurveTo(facing * r * 0.3, r * 1.12, 0, r * 1.06);
  ctx.quadraticCurveTo(-facing * r * 0.3, r * 1.12, -r * 0.76, r * 0.56);
  ctx.bezierCurveTo(-r * 1.02, -r * 0.08, -r * 0.96, -r * 1.05, 0, -r * 1.06);
  ctx.closePath();
  ctx.fill();
  if (isArmored) { ctx.fillStyle = tex.brushed; ctx.fill(); }
  else if (style === 'spider' || style === 'cowl') { ctx.fillStyle = tex.kevlar; ctx.fill(); }
  ctx.strokeStyle = EDGE_SHADOW; ctx.lineWidth = 1.25; ctx.stroke();

  const fx = facing * r * 0.24;

  if (style === 'spider') {
    // Curved 3D metallic webbing across mask
    ctx.strokeStyle = 'rgba(10, 15, 28, 0.38)'; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(fx, -r); ctx.lineTo(fx, r * 0.98);
    ctx.moveTo(-r * 0.8, -r * 0.2); ctx.quadraticCurveTo(fx, 0, r * 0.8, -r * 0.2);
    ctx.moveTo(-r * 0.7, r * 0.36); ctx.quadraticCurveTo(fx, r * 0.48, r * 0.7, r * 0.36);
    ctx.stroke();
    // Convex reflective glass spider-lens with metallic frame
    const lg = ctx.createRadialGradient(fx + facing * r * 0.3, -r * 0.3, 1, fx + facing * r * 0.3, -r * 0.1, r * 0.55);
    lg.addColorStop(0, '#ffffff'); lg.addColorStop(0.65, '#dbeafe'); lg.addColorStop(1, '#64748b');
    ctx.fillStyle = lg; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(fx - facing * 2, 0);
    ctx.quadraticCurveTo(fx + facing * 6, -r * 0.65, fx + facing * r * 0.7, -r * 0.32);
    ctx.quadraticCurveTo(fx + facing * r * 0.54, r * 0.22, fx - facing * 2, 0);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (style === 'iron') {
    // Beveled brushed-gold titanium faceplate + HDR glowing cyan eye slit
    const fg = ctx.createLinearGradient(fx - r * 0.4, -r * 0.7, fx + r * 0.6, r * 0.85);
    fg.addColorStop(0, shade(sec, 0.55)); fg.addColorStop(0.45, sec); fg.addColorStop(1, shade(sec, -0.45));
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(fx - facing * r * 0.35, -r * 0.68);
    ctx.lineTo(fx + facing * r * 0.54, -r * 0.56);
    ctx.lineTo(fx + facing * r * 0.64, r * 0.12);
    ctx.lineTo(fx + facing * r * 0.38, r * 0.85);
    ctx.lineTo(fx - facing * r * 0.22, r * 0.85);
    ctx.lineTo(fx - facing * r * 0.42, r * 0.1);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = tex.brushed; ctx.fill();
    ctx.strokeStyle = EDGE_SHADOW; ctx.lineWidth = 1.2; ctx.stroke();
    // Glowing HDR cyan eye slit
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const eg = ctx.createRadialGradient(fx + facing * r * 0.24, -r * 0.12, 1, fx + facing * r * 0.24, -r * 0.12, r * 0.42);
    eg.addColorStop(0, '#ffffff'); eg.addColorStop(0.45, acc); eg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = eg;
    ctx.beginPath(); ctx.arc(fx + facing * r * 0.24, -r * 0.12, r * 0.42, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(fx, -r * 0.17, facing * r * 0.46, 3.2);
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(fx - facing * 1, r * 0.52); ctx.lineTo(fx + facing * r * 0.38, r * 0.52); ctx.stroke();
  } else if (style === 'winged') {
    // Realistic shaded face + brushed steel Asgardian battle helm + layered silver wing
    const skinG = ctx.createRadialGradient(fx, r * 0.2, 2, fx, r * 0.3, r * 0.65);
    skinG.addColorStop(0, '#f3c6a0'); skinG.addColorStop(1, '#a9704d');
    ctx.fillStyle = skinG;
    ctx.beginPath(); ctx.arc(fx, r * 0.28, r * 0.62, 0, Math.PI); ctx.fill();
    const mg = ctx.createLinearGradient(-r, -r, r, 0);
    mg.addColorStop(0, '#ffffff'); mg.addColorStop(0.42, '#94a3b8'); mg.addColorStop(1, '#1e293b');
    ctx.fillStyle = mg;
    ctx.beginPath(); ctx.arc(0, -r * 0.1, r * 0.98, Math.PI * 0.95, 0.05); ctx.closePath(); ctx.fill();
    ctx.fillStyle = tex.brushed; ctx.fill();
    // Layered brushed-silver feather wing
    const wingG = ctx.createLinearGradient(-facing * r * 1.4, -r, 0, 0);
    wingG.addColorStop(0, '#ffffff'); wingG.addColorStop(1, '#64748b');
    ctx.fillStyle = wingG;
    ctx.beginPath();
    ctx.moveTo(-facing * r * 0.32, -r * 0.18);
    ctx.lineTo(-facing * r * 1.48, -r * 1.04);
    ctx.lineTo(-facing * r * 1.15, -r * 0.38);
    ctx.lineTo(-facing * r * 1.32, -r * 0.15);
    ctx.lineTo(-facing * r * 0.85, r * 0.18);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = EDGE_SHADOW; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = acc;
    ctx.beginPath(); ctx.arc(fx + facing * r * 0.22, -1, 3, 0, Math.PI * 2); ctx.fill();
  } else if (style === 'brute') {
    // Sculpted Hulk-style brow, hair strands, cheekbones & fierce glowing eyes
    const hairG = ctx.createLinearGradient(0, -r * 1.2, 0, -r * 0.1);
    hairG.addColorStop(0, '#1e293b'); hairG.addColorStop(1, '#020617');
    ctx.fillStyle = hairG;
    ctx.beginPath();
    ctx.moveTo(-r * 0.94, -r * 0.14); ctx.lineTo(-r * 0.76, -r * 0.98);
    ctx.lineTo(-r * 0.26, -r * 1.2); ctx.lineTo(r * 0.2, -r * 1.04);
    ctx.lineTo(r * 0.8, -r * 1.14); ctx.lineTo(r * 0.94, -r * 0.18);
    ctx.quadraticCurveTo(0, -r * 0.48, -r * 0.94, -r * 0.14);
    ctx.closePath(); ctx.fill();
    // Heavy sculpted brow ridge shadow
    ctx.fillStyle = shade(prim, -0.52);
    ctx.fillRect(fx - r * 0.2, -r * 0.28, r * 0.76, 4.5);
    ctx.fillStyle = acc;
    ctx.fillRect(fx + facing * 1, -r * 0.13, facing * 7.5, 3.2);
    // Clenched teeth + jaw shadow
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(fx, r * 0.36, facing * r * 0.42, 4.2);
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1; ctx.strokeRect(fx, r * 0.36, facing * r * 0.42, 4.2);
  } else if (style === 'cowl') {
    const skinG = ctx.createRadialGradient(fx + facing * 2, r * 0.3, 2, fx + facing * 2, r * 0.38, r * 0.58);
    skinG.addColorStop(0, '#f3c6a0'); skinG.addColorStop(1, '#a9704d');
    ctx.fillStyle = skinG;
    ctx.beginPath(); ctx.arc(fx + facing * 2, r * 0.36, r * 0.56, -0.1, Math.PI + 0.1); ctx.fill();
    ctx.fillStyle = shade(prim, -0.15);
    ctx.fillRect(-facing * r * 0.2, r * 0.14, facing * r * 0.34, r * 0.72);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(fx + facing * 2, -r * 0.15, facing * 7, 3.6);
    drawStar(ctx, fx + facing * 2, -r * 0.54, 5, 5.2, 2.2, '#e2e8f0');
  } else if (style === 'visor') {
    const skinG = ctx.createRadialGradient(fx + facing * 2, r * 0.3, 2, fx + facing * 2, r * 0.38, r * 0.56);
    skinG.addColorStop(0, '#f3c6a0'); skinG.addColorStop(1, '#a9704d');
    ctx.fillStyle = skinG;
    ctx.beginPath(); ctx.arc(fx + facing * 2, r * 0.38, r * 0.55, 0, Math.PI); ctx.fill();
    // Glowing ruby-quartz tactical visor
    const vg = ctx.createLinearGradient(fx - r * 0.4, -r * 0.25, fx + r * 0.7, r * 0.1);
    vg.addColorStop(0, shade(acc, 0.45)); vg.addColorStop(0.5, acc); vg.addColorStop(1, shade(acc, -0.4));
    ctx.fillStyle = vg;
    ctx.beginPath(); ctx.roundRect(fx - r * 0.35, -r * 0.28, r * 1.05, r * 0.42, 4); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.72)'; ctx.fillRect(fx - r * 0.2, -r * 0.22, r * 0.65, 2.2);
  } else if (style === 'bot') {
    const vg = ctx.createLinearGradient(-r, -r, r, r);
    vg.addColorStop(0, '#f1f5f9'); vg.addColorStop(0.45, '#64748b'); vg.addColorStop(1, '#0f172a');
    ctx.fillStyle = vg; ctx.fill();
    ctx.fillStyle = tex.brushed; ctx.fill();
    ctx.fillStyle = '#060a14'; ctx.fillRect(fx - r * 0.32, -r * 0.24, r * 0.96, r * 0.38);
    // Glowing HDR droid scanner
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = acc; ctx.fillRect(fx - r * 0.22, -r * 0.14, r * 0.78, r * 0.18);
    ctx.restore();
    ctx.strokeStyle = 'rgba(2,6,23,0.65)'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(fx + facing * (i * 4.5 - 2), r * 0.38); ctx.lineTo(fx + facing * (i * 4.5 - 2), r * 0.72); ctx.stroke();
    }
  } else if (style === 'symbiote') {
    // Wet glistening liquid specular highlight + sweeping white symbiote eye + sharp fangs
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath(); ctx.ellipse(-facing * r * 0.26, -r * 0.54, r * 0.42, r * 0.18, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(fx - facing * 2, 1);
    ctx.quadraticCurveTo(fx + facing * 6, -r * 0.8, fx + facing * r * 0.76, -r * 0.22);
    ctx.lineTo(fx + facing * r * 0.35, 3);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f1f5f9';
    ctx.beginPath();
    ctx.moveTo(fx - facing * 2, r * 0.38); ctx.lineTo(fx + facing * r * 0.18, r * 0.66);
    ctx.lineTo(fx + facing * r * 0.35, r * 0.35); ctx.lineTo(fx + facing * r * 0.55, r * 0.66);
    ctx.lineTo(fx + facing * r * 0.68, r * 0.32); ctx.closePath(); ctx.fill();
  } else if (style === 'frost') {
    const cg = ctx.createLinearGradient(-r * 0.4, -r * 1.35, r * 0.5, -r * 0.5);
    cg.addColorStop(0, 'rgba(255,255,255,0.92)'); cg.addColorStop(1, 'rgba(103,232,249,0.55)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.moveTo(-r * 0.5, -r * 0.7); ctx.lineTo(-r * 0.2, -r * 1.38);
    ctx.lineTo(r * 0.1, -r * 0.85); ctx.lineTo(r * 0.45, -r * 1.28);
    ctx.lineTo(r * 0.65, -r * 0.65); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(fx, -r * 0.16, facing * 8, 3.6);
  } else if (style === 'dummy') {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r * 0.88, 0, Math.PI * 0.5); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r * 0.88, Math.PI, Math.PI * 1.5); ctx.fill();
  } else {
    const skinG = ctx.createRadialGradient(fx + facing * 1, r * 0.08, 2, fx + facing * 1, r * 0.14, r * 0.68);
    skinG.addColorStop(0, '#f3c6a0'); skinG.addColorStop(1, '#a9704d');
    ctx.fillStyle = skinG;
    ctx.beginPath(); ctx.arc(fx + facing * 1, r * 0.12, r * 0.68, -0.3, Math.PI + 0.3); ctx.fill();
    ctx.fillStyle = acc; ctx.fillRect(fx, -r * 0.18, facing * 8, 3.8);
  }
}

function drawStar(ctx, cx, cy, spikes, outerR, innerR, fill) {
  let rot = -Math.PI / 2;
  const step = Math.PI / spikes;
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const x = cx + Math.cos(rot) * r;
    const y = cy + Math.sin(rot) * r;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    rot += step;
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawEmblem(ctx, style, x, y, r, acc, sec) {
  if (!style || style === 'none') return;
  ctx.save();
  ctx.translate(x, y);
  if (style === 'arc') {
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 1.9);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, acc); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2); ctx.fill();
  } else if (style === 'star') {
    drawStar(ctx, 0, 0, 5, r * 0.92, r * 0.42, acc);
  } else if (style === 'bolt') {
    const bg = ctx.createLinearGradient(0, -r, 0, r);
    bg.addColorStop(0, '#fef08a'); bg.addColorStop(1, '#eab308');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(2, -r); ctx.lineTo(-r * 0.62, 1); ctx.lineTo(0, 1);
    ctx.lineTo(-2, r); ctx.lineTo(r * 0.62, -1); ctx.lineTo(0, -1);
    ctx.closePath(); ctx.fill();
  } else if (style === 'spider' || style === 'fang') {
    const c = style === 'fang' ? acc : '#090d16';
    ctx.fillStyle = c; ctx.strokeStyle = c; ctx.lineWidth = 1.9;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.38, r * 0.56, 0, 0, Math.PI * 2); ctx.fill();
    for (const s of [-1, 1]) {
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath(); ctx.moveTo(0, i * 2); ctx.lineTo(s * r * 0.95, i * r * 0.62); ctx.stroke();
      }
    }
  } else if (style === 'frost') {
    ctx.strokeStyle = acc; ctx.lineWidth = 2.2;
    for (let i = 0; i < 3; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath(); ctx.moveTo(-r * 0.85, 0); ctx.lineTo(r * 0.85, 0); ctx.stroke();
    }
  } else if (style === 'portal') {
    ctx.strokeStyle = acc; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.75, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = acc;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.85); ctx.lineTo(r * 0.82, 0); ctx.lineTo(0, r * 0.85); ctx.lineTo(-r * 0.82, 0);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

// ---------- LIVE ANIMATED HERO FORGE PREVIEW ----------
export function renderHeroPreview(ctx, w, h, cfg, time) {
  const tex = getTextures(ctx);
  ctx.clearRect(0, 0, w, h);
  const grad = ctx.createRadialGradient(w * 0.5, h * 0.4, 16, w * 0.5, h * 0.5, w * 0.82);
  grad.addColorStop(0, '#223f75');
  grad.addColorStop(0.55, '#111b30');
  grad.addColorStop(1, '#060a12');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Volumetric studio spotlight & ground contact shadow
  ctx.fillStyle = 'rgba(0,0,0,0.52)';
  ctx.beginPath(); ctx.ellipse(w * 0.5, h * 0.88, 56, 11, 0, 0, Math.PI * 2); ctx.fill();

  const cx = w * 0.5;
  const cy = h * 0.54 + Math.sin(time * 3.2) * 3.5;
  const s = (cfg.scale || 1) * 1.15;
  const isArmored = cfg.mask === 'iron' || cfg.mask === 'bot' || cfg.mask === 'winged';
  const isBrute = cfg.mask === 'brute';
  const isSymbiote = cfg.mask === 'symbiote';
  const suitPat = isArmored ? tex.brushed : (isBrute || isSymbiote ? null : tex.kevlar);

  const head = { x: cx, y: cy - 58 * s };
  const neck = { x: cx, y: cy - 38 * s };
  const chest = { x: cx, y: cy - 18 * s };
  const pelvis = { x: cx, y: cy + 8 * s };
  const lElb = { x: cx - 24 * s, y: cy - 12 * s };
  const lHnd = { x: cx - 34 * s, y: cy + 8 * s + Math.sin(time * 3) * 3 };
  const rElb = { x: cx + 24 * s, y: cy - 16 * s };
  const rHnd = { x: cx + 40 * s, y: cy - 26 * s + Math.cos(time * 3) * 3 };
  const lKnee = { x: cx - 13 * s, y: cy + 32 * s };
  const lFoot = { x: cx - 17 * s, y: cy + 56 * s };
  const rKnee = { x: cx + 13 * s, y: cy + 32 * s };
  const rFoot = { x: cx + 17 * s, y: cy + 56 * s };

  if (cfg.backGear === 'cape') {
    const cg = ctx.createLinearGradient(neck.x, neck.y, cx - 44 * s, cy + 50 * s);
    cg.addColorStop(0, shade(cfg.secondaryColor, 0.25));
    cg.addColorStop(1, shade(cfg.secondaryColor, -0.55));
    ctx.beginPath();
    ctx.moveTo(neck.x - 6 * s, neck.y);
    ctx.quadraticCurveTo(cx - 32 * s, cy + 12 * s, cx - 48 * s + Math.sin(time * 4.5) * 6, cy + 50 * s);
    ctx.lineTo(cx - 8 * s + Math.sin(time * 4.5 + 1) * 5, cy + 54 * s);
    ctx.lineTo(chest.x + 8 * s, chest.y);
    ctx.closePath(); ctx.fillStyle = cg; ctx.fill();
  } else if (cfg.backGear === 'wings') {
    ctx.fillStyle = cfg.accentColor;
    for (const d of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(chest.x, chest.y);
      ctx.lineTo(chest.x + d * 54 * s, chest.y - 28 * s);
      ctx.lineTo(chest.x + d * 42 * s, chest.y + 14 * s);
      ctx.closePath(); ctx.fill();
    }
  } else if (cfg.backGear === 'jetpack') {
    ctx.fillStyle = cfg.secondaryColor;
    ctx.beginPath(); ctx.roundRect(chest.x - 22 * s, chest.y - 14 * s, 16 * s, 28 * s, 4); ctx.fill();
  }

  drawRealisticLimb(ctx, pelvis, lKnee, 14 * s, 10.5 * s, shade(cfg.secondaryColor, -0.25), isArmored, isSymbiote, suitPat, 'thigh');
  drawRealisticLimb(ctx, lKnee, lFoot, 11 * s, 8.6 * s, shade(cfg.primaryColor, -0.25), isArmored, isSymbiote, suitPat, 'boot', 1);
  drawRealisticLimb(ctx, neck, lElb, 11.5 * s, 9.2 * s, shade(cfg.primaryColor, -0.25), isArmored, isSymbiote, suitPat, 'bicep');
  drawRealisticLimb(ctx, lElb, lHnd, 9.8 * s, 8.2 * s, shade(cfg.secondaryColor, -0.25), isArmored, isSymbiote, suitPat, 'glove', 1);
  drawRealisticLimb(ctx, pelvis, rKnee, 14.5 * s, 11 * s, cfg.secondaryColor, isArmored, isSymbiote, suitPat, 'thigh');
  drawRealisticLimb(ctx, rKnee, rFoot, 11.4 * s, 9 * s, cfg.primaryColor, isArmored, isSymbiote, suitPat, 'boot', 1);

  ctx.save();
  ctx.translate(chest.x, chest.y + 8 * s);
  drawRealisticTorso(ctx, s, cfg.primaryColor, cfg.secondaryColor, cfg.accentColor, cfg.emblem, cfg.mask, isArmored, isBrute, isSymbiote, suitPat);
  ctx.restore();

  drawRealisticLimb(ctx, neck, rElb, 12 * s, 9.6 * s, cfg.primaryColor, isArmored, isSymbiote, suitPat, 'bicep');
  drawRealisticLimb(ctx, rElb, rHnd, 10.2 * s, 8.5 * s, cfg.secondaryColor, isArmored, isSymbiote, suitPat, 'glove', 1, cfg.accentColor);

  ctx.save();
  ctx.translate(head.x, head.y);
  drawRealisticHead(ctx, cfg.mask, 16.5 * s, cfg.primaryColor, cfg.secondaryColor, cfg.accentColor, 1, tex);
  ctx.restore();
}

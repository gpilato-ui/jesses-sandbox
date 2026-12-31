// High-Detail Realistic 2.5D Graphic-Novel Renderer for JESSE'S SANDBOX

const INK = '#0a0f1c';

// ---------- COLOR SHADING UTILITIES ----------
function hexToRgb(hex) {
  if (!hex || typeof hex !== 'string') return { r: 140, g: 140, b: 140 };
  if (hex.startsWith('rgb')) {
    const m = hex.match(/\d+/g);
    if (m && m.length >= 3) return { r: +m[0], g: +m[1], b: +m[2] };
  }
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h.padEnd(6, '0');
  const num = parseInt(full.slice(0, 6), 16);
  if (Number.isNaN(num)) return { r: 140, g: 140, b: 140 };
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function shadeHex(hex, factor) {
  // factor > 0 lightens toward white; factor < 0 darkens toward deep cool shadow
  const { r, g, b } = hexToRgb(hex);
  if (factor >= 0) {
    const nr = Math.round(r + (255 - r) * factor);
    const ng = Math.round(g + (255 - g) * factor);
    const nb = Math.round(b + (255 - b) * factor);
    return `rgb(${nr},${ng},${nb})`;
  }
  const f = 1 + factor;
  const nr = Math.max(0, Math.round(r * f));
  const ng = Math.max(0, Math.round(g * f));
  const nb = Math.max(0, Math.round(b * Math.min(1, f * 1.08)));
  return `rgb(${nr},${ng},${nb})`;
}

function rgba(hex, alpha) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

export class ComicRenderer {
  constructor() {
    this.view = { scale: 1, baseScale: 1, offX: 0, offY: 0, canvasW: 1200, canvasH: 700 };
    this.camera = { zoom: 1.0, panX: 0, panY: 0 };
  }

  _clampPan(canvasW, canvasH, world) {
    const baseScale = Math.min(canvasW / world.worldW, canvasH / world.worldH);
    const scale = baseScale * this.camera.zoom;
    const maxPanX = Math.max(0, (world.worldW * scale - canvasW) * 0.5 + 120);
    const maxPanY = Math.max(0, (world.worldH * scale - canvasH) * 0.5 + 120);
    if (this.camera.zoom <= 1.02) {
      this.camera.panX *= 0.8;
      this.camera.panY *= 0.8;
      if (Math.abs(this.camera.panX) < 0.5) this.camera.panX = 0;
      if (Math.abs(this.camera.panY) < 0.5) this.camera.panY = 0;
    } else {
      this.camera.panX = Math.max(-maxPanX, Math.min(maxPanX, this.camera.panX));
      this.camera.panY = Math.max(-maxPanY, Math.min(maxPanY, this.camera.panY));
    }
  }

  setZoom(nextZoom, pivotSX, pivotSY, world) {
    const clamped = Math.max(0.75, Math.min(2.4, nextZoom));
    if (pivotSX !== undefined && pivotSY !== undefined) {
      const before = this.screenToWorld(pivotSX, pivotSY);
      this.camera.zoom = clamped;
      const v = this.computeCamera(this.view.canvasW, this.view.canvasH, world);
      const afterSX = before.x * v.scale + v.offX;
      const afterSY = before.y * v.scale + v.offY;
      this.camera.panX += (pivotSX - afterSX);
      this.camera.panY += (pivotSY - afterSY);
    } else {
      this.camera.zoom = clamped;
    }
    if (clamped <= 1.02) {
      this.camera.panX = 0;
      this.camera.panY = 0;
    } else if (world) {
      this._clampPan(this.view.canvasW, this.view.canvasH, world);
    }
  }

  panBy(dx, dy, world) {
    if (this.camera.zoom <= 1.01) return;
    this.camera.panX += dx;
    this.camera.panY += dy;
    if (world) this._clampPan(this.view.canvasW, this.view.canvasH, world);
  }

  resetCamera() {
    this.camera.zoom = 1.0;
    this.camera.panX = 0;
    this.camera.panY = 0;
  }

  computeCamera(canvasW, canvasH, world) {
    const baseScale = Math.min(canvasW / world.worldW, canvasH / world.worldH);
    this._clampPan(canvasW, canvasH, world);
    const scale = baseScale * this.camera.zoom;
    const offX = (canvasW - world.worldW * scale) * 0.5 + this.camera.panX;
    const offY = (canvasH - world.worldH * scale) * 0.5 + this.camera.panY;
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

  render(ctx, canvasW, canvasH, world, uiState) {
    const view = this.computeCamera(canvasW, canvasH, world);
    ctx.save();
    // Clean backdrop fill for margins
    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, canvasW, canvasH);

    const shakeX = world.shake > 0.2 ? (Math.random() - 0.5) * world.shake * 1.3 : 0;
    const shakeY = world.shake > 0.2 ? (Math.random() - 0.5) * world.shake * 1.3 : 0;
    ctx.translate(view.offX + shakeX * view.scale, view.offY + shakeY * view.scale);
    ctx.scale(view.scale, view.scale);

    ctx.beginPath();
    ctx.rect(0, 0, world.worldW, world.worldH);
    ctx.clip();

    // 1. Atmospheric Arena Backdrop
    this._drawArenaBackdrop(ctx, world);

    // 2. Detailed Static Architecture & Steel Girders
    this._drawPlatforms(ctx, world);

    // 3. Grounded Contact Shadows (huge realism boost!)
    this._drawContactShadows(ctx, world);

    // 4. Portals & Black Holes
    this._drawPortals(ctx, world);
    this._drawBlackHoles(ctx, world);

    // 5. Ropes, Webs & Symbiote Tendrils
    this._drawRopesAndWelds(ctx, world);

    // 6. Realistic Shaded Props
    for (const p of world.props) {
      if (!p.dead) this._drawProp(ctx, p, world.time);
    }

    // 7. Large, Detailed Anatomical Superheroes
    for (const h of world.heroes) {
      this._drawHero(ctx, h, world.time, uiState.selectedHeroId === h.id, uiState.possessedHeroId === h.id);
    }

    // 8. Beams, Lightning, Projectiles, Shockwaves, Debris & Sparks
    this._drawBeamsAndLightning(ctx, world);
    this._drawProjectiles(ctx, world);
    this._drawShockwaves(ctx, world);
    this._drawParticles(ctx, world);

    // 9. Interactive Aim / Link Overlays
    this._drawInteractionOverlays(ctx, world, uiState);

    // 10. Refined Comic Impact Popups
    this._drawPopups(ctx, world);

    // 11. Subtle Atmospheric Vignette / Slow-Mo / Action Lines
    if (world.slowMo) {
      ctx.fillStyle = 'rgba(14, 165, 233, 0.1)';
      ctx.fillRect(0, 0, world.worldW, world.worldH);
    }
    if (world.speedLines > 0.02) {
      this._drawSpeedLines(ctx, world);
    }

    // Crisp frame edge
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, world.worldW - 6, world.worldH - 6);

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
      const s = h.renderScale || h.scale;
      const footY = Math.max(h.lFoot.y, h.rFoot.y);
      const gy = this._findGroundBelow(world, h.pelvis.x, footY - 12);
      if (gy !== null) {
        const height = Math.max(0, gy - footY);
        const fade = Math.max(0, 1 - height / 260);
        if (fade > 0.05) {
          const rx = (34 * s) * (0.65 + 0.35 * fade);
          const ry = (8 * s) * fade;
          const g = ctx.createRadialGradient(h.pelvis.x, gy + 2, 2, h.pelvis.x, gy + 2, rx);
          g.addColorStop(0, `rgba(0,0,0,${0.48 * fade})`);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.ellipse(h.pelvis.x, gy + 2, rx, Math.max(3, ry), 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    for (const p of world.props) {
      if (p.dead || p.isStaticLike) continue;
      const gy = this._findGroundBelow(world, p.x, p.y);
      if (gy !== null) {
        const height = Math.max(0, gy - (p.y + p.halfH));
        const fade = Math.max(0, 1 - height / 220);
        if (fade > 0.05) {
          ctx.fillStyle = `rgba(0,0,0,${0.36 * fade})`;
          ctx.beginPath();
          ctx.ellipse(p.x, gy + 2, p.halfW * (0.9 + 0.2 * fade), Math.max(3, 7 * fade), 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  _drawArenaBackdrop(ctx, world) {
    const W = world.worldW, H = world.worldH, t = world.time;

    if (world.arenaId === 'city') {
      // Rich realistic golden-hour sky
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#0f1f44');
      grad.addColorStop(0.32, '#2d4b7a');
      grad.addColorStop(0.62, '#c86049');
      grad.addColorStop(0.84, '#f59e42');
      grad.addColorStop(1, '#fde68a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Volumetric warm sun glow
      const sunX = W * 0.76, sunY = 230;
      const sunGlow = ctx.createRadialGradient(sunX, sunY, 18, sunX, sunY, 340);
      sunGlow.addColorStop(0, 'rgba(255, 252, 230, 0.96)');
      sunGlow.addColorStop(0.25, 'rgba(253, 212, 120, 0.65)');
      sunGlow.addColorStop(0.6, 'rgba(249, 115, 22, 0.22)');
      sunGlow.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = sunGlow;
      ctx.fillRect(0, 0, W, H);

      // Soft sunlit cumulus clouds
      drawSoftClouds(ctx, W, t * 8, 'rgba(255, 236, 209, 0.34)', 'rgba(138, 72, 82, 0.2)');

      // Distant atmospheric hazy skyscrapers (far parallax layer)
      const farBldgs = [
        [0, 290, 115], [105, 220, 130], [225, 320, 100], [320, 195, 140],
        [455, 270, 120], [570, 175, 150], [715, 250, 125], [835, 205, 145],
        [975, 285, 115], [1085, 185, 140], [1220, 260, 145]
      ];
      ctx.fillStyle = 'rgba(30, 41, 72, 0.55)';
      for (const [bx, by, bw] of farBldgs) {
        ctx.fillRect(bx, by, bw, H - by);
        // Spire / rooftop antenna
        if ((bx + bw) % 2 === 0) ctx.fillRect(bx + bw * 0.48, by - 36, 4, 36);
      }

      // Midground detailed skyscrapers with glass reflections & sunlit rim edges
      const midBldgs = [
        [20, 360, 130], [165, 285, 145], [330, 385, 115], [470, 260, 155],
        [650, 340, 135], [810, 235, 160], [995, 320, 140], [1160, 275, 165]
      ];
      for (const [bx, by, bw] of midBldgs) {
        const bg = ctx.createLinearGradient(bx, by, bx + bw, by);
        bg.addColorStop(0, '#162038');
        bg.addColorStop(0.75, '#1e2c4a');
        bg.addColorStop(1, '#475569'); // Warm sunlit right rim
        ctx.fillStyle = bg;
        ctx.fillRect(bx, by, bw, H - by);
        // Reflective glass window strips
        for (let wy = by + 20; wy < H - 100; wy += 26) {
          for (let wx = bx + 12; wx < bx + bw - 18; wx += 22) {
            const lit = ((wx * 7 + wy * 13) % 5) === 0;
            ctx.fillStyle = lit ? 'rgba(254, 240, 138, 0.62)' : 'rgba(148, 197, 255, 0.14)';
            ctx.fillRect(wx, wy, 13, 15);
          }
        }
        // Subtle rooftop AC box
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(bx + 18, by - 14, 34, 14);
      }

      // Subtle atmospheric street haze
      const haze = ctx.createLinearGradient(0, H - 240, 0, H - 60);
      haze.addColorStop(0, 'rgba(249, 158, 75, 0)');
      haze.addColorStop(1, 'rgba(253, 210, 148, 0.2)');
      ctx.fillStyle = haze;
      ctx.fillRect(0, H - 240, W, 180);
    } else if (world.arenaId === 'lab') {
      // Realistic high-tech Stark-style architectural test chamber
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#1e293b');
      grad.addColorStop(0.28, '#334155');
      grad.addColorStop(0.75, '#475569');
      grad.addColorStop(1, '#1e293b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Brushed metal architectural wall panels
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
      ctx.lineWidth = 2;
      for (let x = 136; x < W; x += 136) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
      }
      for (let y = 130; y < H; y += 130) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      }

      // Overhead recessed volumetric spotlights
      for (const lx of [280, W * 0.5, W - 280]) {
        const beam = ctx.createRadialGradient(lx, 0, 10, lx, 260, 320);
        beam.addColorStop(0, 'rgba(224, 242, 254, 0.35)');
        beam.addColorStop(0.5, 'rgba(148, 197, 255, 0.1)');
        beam.addColorStop(1, 'rgba(148, 197, 255, 0)');
        ctx.fillStyle = beam;
        ctx.fillRect(lx - 320, 0, 640, H);
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(lx - 45, 0, 90, 8);
      }

      // Central illuminated observation bay & subtle crest
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(W * 0.5 - 240, 185, 480, 220, 14);
      ctx.fill(); ctx.stroke();
      ctx.font = '800 44px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(226, 232, 240, 0.12)';
      ctx.fillText("JESSE'S HERO LAB", W * 0.5, 310);
      ctx.restore();
    } else if (world.arenaId === 'carrier') {
      // Realistic high-altitude daylight sky
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#073b73');
      grad.addColorStop(0.45, '#1d74b8');
      grad.addColorStop(0.82, '#7dd3fc');
      grad.addColorStop(1, '#e0f2fe');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      drawSoftClouds(ctx, W, t * 24, 'rgba(255, 255, 255, 0.85)', 'rgba(148, 184, 218, 0.45)');

      // Carrier bridge tower silhouette in background
      ctx.fillStyle = 'rgba(30, 41, 59, 0.45)';
      ctx.fillRect(W * 0.5 - 110, 240, 220, 450);
      ctx.fillStyle = 'rgba(186, 230, 253, 0.35)';
      ctx.fillRect(W * 0.5 - 88, 275, 176, 36);

      // Massive metallic underside propulsion turbines with glowing exhaust wash
      for (const tx of [280, W - 440]) {
        const tg = ctx.createLinearGradient(tx, H - 56, tx + 160, H - 56);
        tg.addColorStop(0, '#1e293b');
        tg.addColorStop(0.5, '#64748b');
        tg.addColorStop(1, '#0f172a');
        ctx.fillStyle = tg;
        ctx.fillRect(tx, H - 56, 160, 44);
        const wash = ctx.createLinearGradient(tx, H - 14, tx, H + 30);
        wash.addColorStop(0, 'rgba(56, 189, 248, 0.72)');
        wash.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = wash;
        ctx.fillRect(tx + 14, H - 14, 132, 46);
      }
    } else if (world.arenaId === 'moon') {
      // Deep space + subtle cosmic dust band
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#02040a');
      grad.addColorStop(0.65, '#091124');
      grad.addColorStop(1, '#182235');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Crisp multi-brightness starfield
      for (let i = 0; i < 110; i++) {
        const sx = (i * 211 + 37) % W;
        const sy = (i * 127 + 19) % (H - 120);
        const alpha = 0.35 + ((i * 19) % 10) * 0.065;
        ctx.fillStyle = `rgba(248,250,252,${alpha})`;
        const r = (i % 7 === 0) ? 2.1 : 1.1;
        ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
      }

      // Photoreal-inspired Shaded Earth rising!
      ctx.save();
      const ex = W * 0.78, ey = 205, er = 108;
      // Outer blue atmospheric halo
      const atmo = ctx.createRadialGradient(ex, ey, er * 0.9, ex, ey, er * 1.32);
      atmo.addColorStop(0, 'rgba(56, 189, 248, 0.65)');
      atmo.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = atmo;
      ctx.beginPath(); ctx.arc(ex, ey, er * 1.32, 0, Math.PI * 2); ctx.fill();

      ctx.beginPath(); ctx.arc(ex, ey, er, 0, Math.PI * 2); ctx.clip();
      const ocean = ctx.createRadialGradient(ex - 36, ey - 32, 16, ex, ey, er * 1.2);
      ocean.addColorStop(0, '#38bdf8');
      ocean.addColorStop(0.55, '#1d4ed8');
      ocean.addColorStop(1, '#0b1c48');
      ctx.fillStyle = ocean;
      ctx.fillRect(ex - er, ey - er, er * 2, er * 2);

      // Continents
      ctx.fillStyle = '#22a055';
      ctx.beginPath(); ctx.ellipse(ex - 28, ey - 20, 42, 26, -0.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(ex + 32, ey + 26, 36, 22, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#65a30d';
      ctx.beginPath(); ctx.ellipse(ex - 16, ey - 14, 24, 14, -0.2, 0, Math.PI * 2); ctx.fill();

      // Swirling translucent cloud bands
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.beginPath(); ctx.ellipse(ex - 10, ey - 42, 54, 10, 0.15, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(ex + 18, ey + 6, 62, 11, -0.1, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(ex - 24, ey + 44, 46, 9, 0.2, 0, Math.PI * 2); ctx.fill();

      // Day/night terminator crescent shadow
      const term = ctx.createRadialGradient(ex - 42, ey - 38, er * 0.45, ex + 26, ey + 26, er * 1.15);
      term.addColorStop(0, 'rgba(0,0,0,0)');
      term.addColorStop(0.68, 'rgba(2,6,23,0.12)');
      term.addColorStop(1, 'rgba(2,6,23,0.88)');
      ctx.fillStyle = term;
      ctx.fillRect(ex - er, ey - er, er * 2, er * 2);
      ctx.restore();

      // Distant lunar ridge silhouette
      ctx.fillStyle = '#253145';
      ctx.beginPath();
      ctx.moveTo(0, H - 64);
      ctx.quadraticCurveTo(W * 0.22, H - 155, W * 0.44, H - 90);
      ctx.quadraticCurveTo(W * 0.68, H - 175, W, H - 80);
      ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
    }
  }

  _drawPlatforms(ctx, world) {
    for (const p of world.platforms) {
      ctx.save();
      if (p.kind === 'girder') {
        // Realistic riveted steel I-beam girder
        const g = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
        g.addColorStop(0, '#f59e0b');
        g.addColorStop(0.3, '#b45309');
        g.addColorStop(0.75, '#92400e');
        g.addColorStop(1, '#451a03');
        ctx.fillStyle = g;
        ctx.fillRect(p.x, p.y, p.w, p.h);
        // Top & bottom flanges
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(p.x, p.y, p.w, 4);
        ctx.fillStyle = '#451a03';
        ctx.fillRect(p.x, p.y + p.h - 4, p.w, 4);
        // Diagonal steel truss webbing + rivets
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let x = p.x; x < p.x + p.w - 18; x += 28) {
          ctx.moveTo(x, p.y + 4); ctx.lineTo(x + 28, p.y + p.h - 4);
          ctx.moveTo(x + 28, p.y + 4); ctx.lineTo(x, p.y + p.h - 4);
        }
        ctx.stroke();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(p.x, p.y, p.w, p.h);
      } else if (p.kind === 'roof') {
        const g = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
        if (world.arenaId === 'carrier') {
          g.addColorStop(0, '#64748b'); g.addColorStop(0.25, '#475569'); g.addColorStop(1, '#1e293b');
        } else if (world.arenaId === 'moon') {
          g.addColorStop(0, '#94a3b8'); g.addColorStop(0.35, '#64748b'); g.addColorStop(1, '#334155');
        } else {
          g.addColorStop(0, '#475569'); g.addColorStop(0.2, '#334155'); g.addColorStop(1, '#1e293b');
        }
        ctx.fillStyle = g;
        ctx.fillRect(p.x, p.y, p.w, p.h);

        // Concrete parapet / carrier safety strip
        ctx.fillStyle = world.arenaId === 'carrier' ? '#eab308' : '#94a3b8';
        ctx.fillRect(p.x, p.y, p.w, 8);
        if (world.arenaId === 'carrier') {
          ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
          for (let rx = p.x + 50; rx < p.x + p.w - 70; rx += 96) {
            ctx.fillRect(rx, p.y + 18, 48, 6);
          }
        } else if (world.arenaId === 'city') {
          // Architectural brickwork / building facade windows
          ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
          for (let wy = p.y + 26; wy < p.y + p.h - 24; wy += 36) {
            for (let wx = p.x + 18; wx < p.x + p.w - 30; wx += 42) {
              ctx.fillRect(wx, wy, 26, 22);
              ctx.fillStyle = 'rgba(253, 224, 71, 0.28)';
              ctx.fillRect(wx + 2, wy + 2, 10, 18);
              ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
            }
          }
        }
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.strokeRect(p.x, p.y, p.w, p.h);
      } else {
        // Textured Asphalt Street / Metallic Lab Floor / Cratered Moon Regolith
        const g = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
        if (world.arenaId === 'moon') {
          g.addColorStop(0, '#94a3b8'); g.addColorStop(0.2, '#64748b'); g.addColorStop(1, '#334155');
        } else if (world.arenaId === 'lab') {
          g.addColorStop(0, '#475569'); g.addColorStop(0.18, '#334155'); g.addColorStop(1, '#0f172a');
        } else {
          g.addColorStop(0, '#334155'); g.addColorStop(0.16, '#1e293b'); g.addColorStop(1, '#0f172a');
        }
        ctx.fillStyle = g;
        ctx.fillRect(p.x, p.y, p.w, p.h);

        // Concrete curb / floor trim
        ctx.fillStyle = world.arenaId === 'lab' ? '#38bdf8' : '#94a3b8';
        ctx.fillRect(p.x, p.y, p.w, 6);

        if (world.arenaId === 'city') {
          // Road dashes
          ctx.fillStyle = '#eab308';
          for (let sx = 36; sx < p.w; sx += 96) ctx.fillRect(sx, p.y + 24, 48, 7);
        } else if (world.arenaId === 'moon') {
          // Crater shadows
          ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
          for (let cx = 75; cx < p.w; cx += 190) {
            ctx.beginPath(); ctx.ellipse(cx, p.y + 22, 34, 8, 0, 0, Math.PI * 2); ctx.fill();
          }
        }
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.w, p.y); ctx.stroke();
      }
      ctx.restore();
    }
  }

  _drawPortals(ctx, world) {
    for (const pt of world.portals) {
      ctx.save();
      ctx.translate(pt.x, pt.y);
      const pulse = 1 + Math.sin(world.time * 9) * 0.08;
      ctx.globalCompositeOperation = 'lighter';
      const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, pt.radius * 1.65 * pulse);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.4, pt.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(0, 0, pt.radius * 1.65 * pulse, 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';

      ctx.rotate(world.time * (pt.slot === 'A' ? 4 : -4));
      ctx.fillStyle = '#060a14';
      ctx.beginPath();
      ctx.ellipse(0, 0, pt.radius * 0.72, pt.radius * 0.96, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 7;
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.ellipse(0, 0, pt.radius * 0.56, pt.radius * 0.76, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawBlackHoles(ctx, world) {
    for (const bh of world.blackHoles) {
      ctx.save();
      ctx.translate(bh.x, bh.y);
      const t = world.time;
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(0, 0, 14, 0, 0, 125);
      g.addColorStop(0, 'rgba(56,189,248,0.9)');
      g.addColorStop(0.48, 'rgba(249,115,22,0.42)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, 125, 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';

      ctx.rotate(t * 7);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI * 0.5);
        ctx.beginPath();
        ctx.arc(0, 0, 38 + (i % 2) * 14, 0, Math.PI * 0.65);
        ctx.stroke();
      }
      ctx.fillStyle = '#020617';
      ctx.beginPath(); ctx.arc(0, 0, 27, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawRopesAndWelds(ctx, world) {
    for (const r of world.ropes) {
      const pa = world.getAnchorPos(r.a);
      const pb = world.getAnchorPos(r.b);
      if (!pa || !pb) continue;
      ctx.save();
      if (r.kind === 'tendril') {
        ctx.strokeStyle = '#020617';
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        const mx = (pa.x + pb.x) * 0.5 + Math.sin(world.time * 24 + r.id) * 16;
        const my = (pa.y + pb.y) * 0.5 + Math.cos(world.time * 20 + r.id) * 16;
        ctx.quadraticCurveTo(mx, my, pb.x, pb.y);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(248,250,252,0.65)';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (r.kind === 'web') {
        ctx.strokeStyle = 'rgba(15,23,42,0.55)';
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = 'rgba(15,23,42,0.6)';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(pb.x, pb.y, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
        ctx.strokeStyle = '#eab308';
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 5]);
        ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
      }
      ctx.restore();
    }

    for (const w of world.welds) {
      const pa = world.getAnchorPos(w.a);
      const pb = world.getAnchorPos(w.b);
      if (!pa || !pb) continue;
      ctx.save();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(pb.x, pb.y, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }

  _drawProp(ctx, p, time) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);

    if (p.material === 'glass') {
      // Realistic architectural skyscraper curtain-wall glass pane
      const g = ctx.createLinearGradient(-p.w / 2, -p.h / 2, p.w / 2, p.h / 2);
      g.addColorStop(0, 'rgba(186, 230, 253, 0.72)');
      g.addColorStop(0.5, 'rgba(56, 189, 248, 0.42)');
      g.addColorStop(1, 'rgba(14, 116, 144, 0.65)');
      ctx.fillStyle = g;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      // Specular reflection bands
      ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
      ctx.beginPath();
      ctx.moveTo(-p.w / 2 + 2, -p.h / 2 + 12);
      ctx.lineTo(p.w / 2 - 2, -p.h / 2 + 30);
      ctx.lineTo(p.w / 2 - 2, -p.h / 2 + 44);
      ctx.lineTo(-p.w / 2 + 2, -p.h / 2 + 26);
      ctx.closePath(); ctx.fill();
      // Aluminum frame mullion
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3;
      ctx.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h);
      if (p.hp < p.maxHp * 0.75) {
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-p.w * 0.4, -p.h * 0.2); ctx.lineTo(2, 0); ctx.lineTo(p.w * 0.4, p.h * 0.25);
        ctx.moveTo(2, 0); ctx.lineTo(-p.w * 0.3, p.h * 0.35);
        ctx.stroke();
      }
    } else if (p.material === 'concrete') {
      // Beveled architectural concrete slab
      const g = ctx.createLinearGradient(0, -p.h / 2, 0, p.h / 2);
      g.addColorStop(0, '#cbd5e1');
      g.addColorStop(0.25, '#94a3b8');
      g.addColorStop(1, '#475569');
      ctx.fillStyle = g;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.fillRect(-p.w / 2 + 2, -p.h / 2 + 2, p.w - 4, 4);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h);
      if (p.hp < p.maxHp * 0.65) {
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-p.w * 0.18, -p.h * 0.5); ctx.lineTo(2, 2); ctx.lineTo(p.w * 0.16, p.h * 0.5);
        ctx.stroke();
      }
    } else if (p.material === 'wood') {
      // Shaded shipping crate with planks & corner steel brackets
      const g = ctx.createLinearGradient(-p.w / 2, -p.h / 2, p.w / 2, p.h / 2);
      g.addColorStop(0, '#d97706'); g.addColorStop(0.5, '#b45309'); g.addColorStop(1, '#78350f');
      ctx.fillStyle = g;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.strokeRect(-p.w / 2 + 7, -p.h / 2 + 7, p.w - 14, p.h - 14);
      ctx.beginPath();
      ctx.moveTo(-p.w / 2 + 7, -p.h / 2 + 7); ctx.lineTo(p.w / 2 - 7, p.h / 2 - 7);
      ctx.moveTo(p.w / 2 - 7, -p.h / 2 + 7); ctx.lineTo(-p.w / 2 + 7, p.h / 2 - 7);
      ctx.stroke();
    } else if (p.material === 'explosive') {
      // Cylindrical shaded steel hazard drum
      const g = ctx.createLinearGradient(-p.w / 2, 0, p.w / 2, 0);
      g.addColorStop(0, '#7f1d1d'); g.addColorStop(0.32, '#ef4444');
      g.addColorStop(0.5, '#fca5a5'); g.addColorStop(0.75, '#dc2626'); g.addColorStop(1, '#450a0a');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.roundRect(-p.w / 2, -p.h / 2, p.w, p.h, 5); ctx.fill();
      // Hazard band
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-p.w / 2 + 1, -10, p.w - 2, 20);
      ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.roundRect(-p.w / 2, -p.h / 2, p.w, p.h, 5); ctx.stroke();
      // Ribbed barrel hoops
      ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-p.w / 2, -p.h * 0.28); ctx.lineTo(p.w / 2, -p.h * 0.28);
      ctx.moveTo(-p.w / 2, p.h * 0.28); ctx.lineTo(p.w / 2, p.h * 0.28);
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.font = '900 12px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('TNT', 0, 1);
    } else if (p.material === 'car') {
      // Realistic metallic painted city sedan/cab!
      const hw = p.w / 2, hh = p.h / 2;
      const bodyGrad = ctx.createLinearGradient(0, -hh, 0, hh);
      bodyGrad.addColorStop(0, shadeHex(p.carColor, 0.32));
      bodyGrad.addColorStop(0.45, p.carColor);
      bodyGrad.addColorStop(1, shadeHex(p.carColor, -0.45));

      // Upper cabin
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.moveTo(-hw + 22, -2);
      ctx.lineTo(-hw + 38, -hh);
      ctx.lineTo(hw - 36, -hh);
      ctx.lineTo(hw - 16, -2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();

      // Tinted reflective windshield & side windows
      const winGrad = ctx.createLinearGradient(0, -hh, 0, -4);
      winGrad.addColorStop(0, '#bae6fd'); winGrad.addColorStop(0.5, '#38bdf8'); winGrad.addColorStop(1, '#0f172a');
      ctx.fillStyle = winGrad;
      ctx.beginPath();
      ctx.moveTo(-hw + 29, -5);
      ctx.lineTo(-hw + 42, -hh + 5);
      ctx.lineTo(hw - 40, -hh + 5);
      ctx.lineTo(hw - 24, -5);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // Window pillar
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-4, -hh + 4); ctx.lineTo(-6, -4); ctx.stroke();

      // Sculpted lower chassis + chrome specular streak
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.roundRect(-hw, -4, p.w, hh + 2, 10);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.32)';
      ctx.fillRect(-hw + 8, 1, p.w - 16, 4);
      ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.roundRect(-hw, -4, p.w, hh + 2, 10); ctx.stroke();

      // Bumpers, headlights & taillights
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(hw - 9, 1, 8, 9);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-hw + 1, 1, 7, 9);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-hw - 2, hh - 9, 14, 7);
      ctx.fillRect(hw - 12, hh - 9, 14, 7);

      // Detailed tires & spoked alloy rims
      for (const wx of [-hw + 30, hw - 30]) {
        ctx.fillStyle = '#0b0f19';
        ctx.beginPath(); ctx.arc(wx, hh - 1, 15, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#334155'; ctx.lineWidth = 2; ctx.stroke();
        const rim = ctx.createRadialGradient(wx - 2, hh - 3, 1, wx, hh - 1, 8);
        rim.addColorStop(0, '#f8fafc'); rim.addColorStop(1, '#64748b');
        ctx.fillStyle = rim;
        ctx.beginPath(); ctx.arc(wx, hh - 1, 8, 0, Math.PI * 2); ctx.fill();
      }
    } else if (p.material === 'bounce') {
      const sy = 1 + p.bounceAnim * 0.45;
      ctx.scale(1, sy);
      const g = ctx.createLinearGradient(0, -p.h / 2, 0, p.h / 2);
      g.addColorStop(0, '#4ade80'); g.addColorStop(0.5, '#16a34a'); g.addColorStop(1, '#14532d');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.roundRect(-p.w / 2, -p.h / 2, p.w, p.h, 8); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(-p.w / 2 + 10, -p.h / 2 + 3, p.w - 20, 4);
      ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    } else if (p.material === 'thruster') {
      const g = ctx.createLinearGradient(0, -p.h / 2, 0, p.h / 2);
      g.addColorStop(0, '#f87171'); g.addColorStop(0.5, '#dc2626'); g.addColorStop(1, '#7f1d1d');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.roundRect(-p.w / 2, -p.h / 2, p.w, p.h, 6); ctx.fill();
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(-6, -p.h / 2 + 2, 16, p.h - 4);
      ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
      if (p.thrusterOn) {
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.moveTo(-p.w / 2, -8);
        ctx.lineTo(-p.w / 2 - 26 - Math.sin(time * 45) * 7, 0);
        ctx.lineTo(-p.w / 2, 8);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.moveTo(-p.w / 2, -4);
        ctx.lineTo(-p.w / 2 - 14 - Math.sin(time * 45) * 4, 0);
        ctx.lineTo(-p.w / 2, 4);
        ctx.closePath(); ctx.fill();
      }
    } else if (p.material === 'hammer') {
      // Detailed brushed-metal Uru Lightning Hammer!
      const hdl = ctx.createLinearGradient(-22, -4, -22, 4);
      hdl.addColorStop(0, '#b45309'); hdl.addColorStop(1, '#451a03');
      ctx.fillStyle = hdl;
      ctx.fillRect(-24, -4, 25, 8);
      ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.strokeRect(-24, -4, 25, 8);
      const uru = ctx.createLinearGradient(0, -15, 26, 15);
      uru.addColorStop(0, '#f8fafc'); uru.addColorStop(0.45, '#94a3b8'); uru.addColorStop(1, '#334155');
      ctx.fillStyle = uru;
      ctx.beginPath(); ctx.roundRect(-1, -15, 27, 30, 4); ctx.fill(); ctx.stroke();
      if (p.lightningCharged || p.returning) {
        ctx.strokeStyle = '#60a5fa'; ctx.lineWidth = 2.5;
        ctx.strokeRect(-3, -17, 31, 34);
      }
    } else if (p.material === 'shield') {
      // Brushed-metallic Vibranium Star Shield!
      const r = p.radius;
      ctx.fillStyle = '#b91c1c';
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.74, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#dc2626';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.52, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1e3a8a';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.35, 0, Math.PI * 2); ctx.fill();
      drawStar(ctx, 0, 0, 5, r * 0.29, r * 0.13, '#f8fafc');
      // Brushed specular highlight arc
      const sheen = ctx.createLinearGradient(-r, -r, r, r);
      sheen.addColorStop(0, 'rgba(255,255,255,0.45)');
      sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
      sheen.addColorStop(1, 'rgba(0,0,0,0.28)');
      ctx.fillStyle = sheen;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    } else if (p.isCircle) {
      const g = ctx.createRadialGradient(-p.radius * 0.3, -p.radius * 0.3, 3, 0, 0, p.radius);
      g.addColorStop(0, '#94a3b8'); g.addColorStop(0.5, '#334155'); g.addColorStop(1, '#0f172a');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    } else {
      const g = ctx.createLinearGradient(-p.w / 2, -p.h / 2, p.w / 2, p.h / 2);
      g.addColorStop(0, '#94a3b8'); g.addColorStop(0.5, '#475569'); g.addColorStop(1, '#1e293b');
      ctx.fillStyle = g;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h);
    }

    if (p.iceTimer > 0) {
      const ig = ctx.createLinearGradient(-p.halfW, -p.halfH, p.halfW, p.halfH);
      ig.addColorStop(0, 'rgba(224,242,254,0.72)'); ig.addColorStop(1, 'rgba(6,182,212,0.45)');
      ctx.fillStyle = ig;
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
      ctx.fillRect(-p.halfW - 6, -p.halfH - 6, p.halfW * 2 + 12, p.halfH * 2 + 12);
      ctx.strokeRect(-p.halfW - 6, -p.halfH - 6, p.halfW * 2 + 12, p.halfH * 2 + 12);
    } else if (p.frozen) {
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.5; ctx.setLineDash([6, 4]);
      ctx.strokeRect(-p.halfW - 4, -p.halfH - 4, p.halfW * 2 + 8, p.halfH * 2 + 8);
    }
    ctx.restore();
  }

  _drawHero(ctx, h, time, isSelected, isPossessed) {
    const s = h.renderScale || h.scale;
    const cfg = h.config;
    const n = h.nodes;
    const prim = h.hitFlash > 0 ? '#ffffff' : cfg.primaryColor;
    const sec = h.hitFlash > 0 ? '#fef08a' : cfg.secondaryColor;
    const acc = cfg.accentColor || '#38bdf8';
    const isArmored = cfg.mask === 'iron' || cfg.mask === 'bot' || cfg.mask === 'winged';
    const isBrute = cfg.mask === 'brute';

    ctx.save();

    // 1. Back Gear (Shaded Drapery Cape / Layered Tech Wings / Metallic Jetpack / Spikes)
    if (cfg.backGear === 'cape' && h.cape.length >= 4) {
      const c0 = h.cape[0], c1 = h.cape[1], c2 = h.cape[2], c3 = h.cape[h.cape.length - 1];
      const capeGrad = ctx.createLinearGradient(c0.x, c0.y, c3.x, c3.y);
      capeGrad.addColorStop(0, shadeHex(sec, 0.16));
      capeGrad.addColorStop(0.55, sec);
      capeGrad.addColorStop(1, shadeHex(sec, -0.45));
      ctx.beginPath();
      ctx.moveTo(c0.x, c0.y);
      ctx.quadraticCurveTo(c1.x, c1.y, c3.x - h.facing * 16 * s, c3.y + 10 * s);
      ctx.quadraticCurveTo(c2.x, c3.y + 16 * s, c3.x + h.facing * 12 * s, c3.y + 12 * s);
      ctx.quadraticCurveTo(c1.x + h.facing * 12 * s, c1.y + 10 * s, h.chest.x + h.facing * 4 * s, h.chest.y + 6 * s);
      ctx.closePath();
      ctx.fillStyle = capeGrad;
      ctx.fill();
      // Fold shadow line inside cape
      ctx.strokeStyle = shadeHex(sec, -0.55);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(c0.x, c0.y + 4 * s);
      ctx.quadraticCurveTo(c1.x - h.facing * 4 * s, c1.y + 4 * s, c3.x - h.facing * 2 * s, c3.y + 8 * s);
      ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(c0.x, c0.y);
      ctx.quadraticCurveTo(c1.x, c1.y, c3.x - h.facing * 16 * s, c3.y + 10 * s);
      ctx.lineTo(c3.x + h.facing * 12 * s, c3.y + 12 * s);
      ctx.stroke();
    } else if (cfg.backGear === 'wings') {
      ctx.save();
      ctx.translate(h.chest.x, h.chest.y - 5 * s);
      for (const dir of [-1, 1]) {
        const wg = ctx.createLinearGradient(0, -24 * s, dir * 48 * s, 14 * s);
        wg.addColorStop(0, shadeHex(acc, 0.35));
        wg.addColorStop(0.6, acc);
        wg.addColorStop(1, shadeHex(acc, -0.4));
        ctx.fillStyle = wg;
        ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(dir * 48 * s, -26 * s);
        ctx.lineTo(dir * 44 * s, -6 * s);
        ctx.lineTo(dir * 34 * s, 12 * s);
        ctx.lineTo(dir * 12 * s, 8 * s);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        // Wing feather ribs
        ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(dir * 6 * s, -2 * s); ctx.lineTo(dir * 40 * s, -16 * s);
        ctx.moveTo(dir * 8 * s, 3 * s); ctx.lineTo(dir * 34 * s, 2 * s);
        ctx.stroke();
      }
      ctx.restore();
    } else if (cfg.backGear === 'jetpack') {
      ctx.save();
      ctx.translate(h.chest.x - h.facing * 13 * s, h.chest.y);
      const jg = ctx.createLinearGradient(-8 * s, 0, 8 * s, 0);
      jg.addColorStop(0, shadeHex(sec, -0.4)); jg.addColorStop(0.45, shadeHex(sec, 0.25)); jg.addColorStop(1, shadeHex(sec, -0.35));
      ctx.fillStyle = jg;
      ctx.strokeStyle = INK; ctx.lineWidth = 2.3;
      ctx.beginPath(); ctx.roundRect(-8 * s, -14 * s, 16 * s, 28 * s, 4); ctx.fill(); ctx.stroke();
      // Nozzle vents
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-6 * s, 12 * s, 12 * s, 5 * s);
      if (h.hovering) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = acc;
        ctx.beginPath();
        ctx.moveTo(-6 * s, 16 * s);
        ctx.lineTo(0, 42 * s + Math.sin(time * 45) * 7);
        ctx.lineTo(6 * s, 16 * s);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(-3 * s, 16 * s);
        ctx.lineTo(0, 28 * s);
        ctx.lineTo(3 * s, 16 * s);
        ctx.closePath(); ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.restore();
    } else if (cfg.backGear === 'spikes') {
      ctx.fillStyle = prim; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(h.chest.x - h.facing * 9 * s, h.chest.y + i * 9 * s);
        ctx.lineTo(h.chest.x - h.facing * 29 * s, h.chest.y + (i * 14 - 10) * s);
        ctx.lineTo(h.chest.x - h.facing * 7 * s, h.chest.y + (i * 9 + 8) * s);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    }

    // 2. Back Leg & Back Arm (slightly darkened for authentic 2.5D depth!)
    const backArm = h.facing > 0 ? [1, 4, 5] : [1, 6, 7];
    const frontArm = h.facing > 0 ? [1, 6, 7] : [1, 4, 5];
    const legPrim = isBrute ? sec : sec;
    const bootCol = isBrute ? prim : prim;
    const backDark = -0.22;

    drawSculptedLimb(ctx, n[3], n[8], 13 * s, 10 * s, shadeHex(legPrim, backDark), isArmored);
    drawSculptedLimb(ctx, n[8], n[9], 10.5 * s, 8.5 * s, shadeHex(bootCol, backDark), isArmored, 'boot', h.facing);
    drawSculptedLimb(ctx, n[backArm[0]], n[backArm[1]], 11 * s, 9 * s, shadeHex(prim, backDark), isArmored);
    drawSculptedLimb(ctx, n[backArm[1]], n[backArm[2]], 9.5 * s, 8 * s, shadeHex(sec, backDark), isArmored, 'glove');

    // 3. Front Leg + Boot
    drawSculptedLimb(ctx, n[3], n[10], 13.5 * s, 10.5 * s, legPrim, isArmored, 'thigh');
    drawSculptedLimb(ctx, n[10], n[11], 11 * s, 8.8 * s, bootCol, isArmored, 'boot', h.facing);

    // 4. Sculpted Muscular / Armored Torso + Neck + Belt + Emblem!
    const torsoAng = Math.atan2(n[1].y - n[3].y, n[1].x - n[3].x) + Math.PI * 0.5;
    ctx.save();
    ctx.translate((n[2].x + n[3].x) * 0.5, (n[2].y + n[3].y) * 0.5 - 5 * s);
    ctx.rotate(torsoAng);
    drawSculptedTorso(ctx, s, prim, sec, acc, cfg.emblem, cfg.mask, isArmored, isBrute);
    ctx.restore();

    // 5. Front Arm + Shoulder Pauldron + Gauntlet/Fist
    drawSculptedLimb(ctx, n[frontArm[0]], n[frontArm[1]], 11.5 * s, 9.2 * s, prim, isArmored, 'bicep');
    drawSculptedLimb(ctx, n[frontArm[1]], n[frontArm[2]], 9.8 * s, 8.2 * s, sec, isArmored, 'glove', h.facing, acc);

    // 6. Detailed Sculpted Head & Contoured Mask/Helmet!
    const headAng = Math.atan2(n[0].y - n[1].y, n[0].x - n[1].x) + Math.PI * 0.5;
    ctx.save();
    ctx.translate(n[0].x, n[0].y);
    ctx.rotate(headAng);
    drawDetailedHead(ctx, cfg.mask, 16 * s, prim, sec, acc, h.facing);
    ctx.restore();

    // 7. Vibranium Shield Guard Energy Dome
    if (h.shieldGuardTimer > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(h.chest.x, h.chest.y, 48 * s, h.facing > 0 ? -1.05 : Math.PI - 1.05, h.facing > 0 ? 1.05 : Math.PI + 1.05);
      ctx.stroke();
      ctx.restore();
    }

    // 8. Faceted Ice Encasement Overlay
    if (h.iceTimer > 0) {
      ctx.save();
      const ig = ctx.createLinearGradient(h.chest.x - 36 * s, h.head.y - 20 * s, h.chest.x + 36 * s, h.pelvis.y + 60 * s);
      ig.addColorStop(0, 'rgba(224, 242, 254, 0.62)');
      ig.addColorStop(0.5, 'rgba(103, 232, 249, 0.42)');
      ig.addColorStop(1, 'rgba(8, 145, 178, 0.55)');
      ctx.fillStyle = ig;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(h.chest.x - 38 * s, h.head.y - 24 * s, 76 * s, 128 * s, 10);
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }

    // 9. Dizzy KO Stars
    if (h.koTimer > 0) {
      for (let i = 0; i < 3; i++) {
        const a = time * 5 + i * (Math.PI * 2 / 3);
        drawStar(ctx, h.head.x + Math.cos(a) * 26 * s, h.head.y - 26 * s + Math.sin(a) * 7, 5, 8, 3.5, '#facc15', INK, 1.5);
      }
    }

    // 10. Clean Selection Reticle + Nameplate & HP Bar
    if (isPossessed || isSelected || h.isBoss || h.hp < h.maxHp) {
      const topY = h.head.y - 32 * s;
      if (isPossessed || isSelected) {
        ctx.strokeStyle = isPossessed ? '#4ade80' : '#facc15';
        ctx.lineWidth = 2.8;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(h.chest.x, h.chest.y - 4 * s, 54 * s, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      const badgeColor = h.team === 'hero' ? '#2563eb' : (h.team === 'villain' ? '#dc2626' : '#64748b');
      ctx.font = '800 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const label = (isPossessed ? '🎮 ' : '') + h.name;
      const tw = ctx.measureText(label).width + 16;
      ctx.fillStyle = 'rgba(9, 13, 22, 0.88)';
      ctx.beginPath(); ctx.roundRect(h.head.x - tw * 0.5, topY - 19, tw, 19, 6); ctx.fill();
      ctx.strokeStyle = badgeColor; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(label, h.head.x, topY - 6);

      if (h.hp < h.maxHp || h.isBoss) {
        const bw = h.isBoss ? 92 : 58;
        const pct = Math.max(0, h.hp / h.maxHp);
        ctx.fillStyle = INK;
        ctx.fillRect(h.head.x - bw * 0.5, topY + 3, bw, 7);
        ctx.fillStyle = h.team === 'villain' ? '#ef4444' : '#22c55e';
        ctx.fillRect(h.head.x - bw * 0.5 + 1, topY + 4, (bw - 2) * pct, 5);
      }
    }

    if (h.frozen) {
      ctx.fillStyle = '#38bdf8';
      ctx.font = '900 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🧊 FROZEN', h.head.x, h.head.y - 44 * s);
    }

    ctx.restore();
  }

  _drawBeamsAndLightning(ctx, world) {
    ctx.save();
    for (const b of world.beams) {
      const alpha = Math.max(0, b.life / b.maxLife);
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.width * (0.7 + alpha * 0.65);
      ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
      ctx.strokeStyle = b.core;
      ctx.lineWidth = b.width * 0.4;
      ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
    }
    for (const arc of world.lightningArcs) {
      const alpha = Math.max(0, arc.life / arc.maxLife);
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = arc.color; ctx.lineWidth = 9;
      ctx.beginPath();
      arc.pts.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
      ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
  }

  _drawProjectiles(ctx, world) {
    ctx.save();
    for (const pr of world.projectiles) {
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(pr.x, pr.y, 2, pr.x, pr.y, pr.r * 2.2);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, pr.color); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r * 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r * 0.55, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  _drawShockwaves(ctx, world) {
    ctx.save();
    for (const sw of world.shockwaves) {
      const alpha = Math.max(0, sw.life / sw.maxLife);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = sw.lineWidth * alpha;
      ctx.beginPath(); ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  _drawParticles(ctx, world) {
    ctx.save();
    for (const pt of world.particles) {
      const alpha = Math.max(0, Math.min(1, pt.life / 0.4));
      ctx.globalAlpha = alpha;
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot);
      if (pt.shape === 'glow') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = pt.color;
        ctx.beginPath(); ctx.arc(0, 0, pt.size, 0, Math.PI * 2); ctx.fill();
      } else if (pt.shape === 'shard') {
        ctx.fillStyle = pt.color;
        ctx.strokeStyle = 'rgba(9,13,22,0.7)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-pt.size, -pt.size * 0.5);
        ctx.lineTo(pt.size, 0);
        ctx.lineTo(-pt.size * 0.3, pt.size);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
      } else {
        ctx.fillStyle = pt.color;
        ctx.fillRect(-pt.size * 0.5, -pt.size * 0.5, pt.size, pt.size);
      }
      ctx.restore();
    }
    ctx.restore();
  }

  _drawPopups(ctx, world) {
    ctx.save();
    for (const pp of world.popups) {
      const t = 1 - pp.life / pp.maxLife;
      const popScale = (t < 0.18 ? 0.5 + (t / 0.18) * 0.65 : 1.15 - (t - 0.18) * 0.25) * pp.scale * 0.9;
      const alpha = pp.life < 0.2 ? pp.life / 0.2 : 1;
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.translate(pp.x, pp.y);
      ctx.rotate(pp.rot);
      ctx.scale(popScale, popScale);
      drawStar(ctx, 0, 0, 9, 42, 26, pp.color, INK, 3);
      ctx.font = '900 20px Impact, "Arial Black", system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 4.5; ctx.strokeStyle = INK;
      ctx.strokeText(pp.text, 0, 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(pp.text, 0, 1);
      ctx.restore();
    }
    ctx.restore();
  }

  _drawSpeedLines(ctx, world) {
    const W = world.worldW, H = world.worldH;
    const cx = W * 0.5, cy = H * 0.5;
    ctx.save();
    ctx.globalAlpha = Math.min(0.4, world.speedLines);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + world.time * 0.6;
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
      ctx.lineWidth = 3.5;
      ctx.setLineDash([10, 7]);
      ctx.beginPath(); ctx.moveTo(dl.x1, dl.y1); ctx.lineTo(dl.x2, dl.y2); ctx.stroke();
      ctx.fillStyle = dl.color || '#facc15';
      ctx.beginPath(); ctx.arc(dl.x2, dl.y2, 7, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
}

// ---------- SOFT LAYERED CLOUDS ----------
function drawSoftClouds(ctx, W, offset, topCol, botCol) {
  ctx.save();
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 290 + offset * (0.7 + (i % 3) * 0.35)) % (W + 340)) - 170;
    const cy = 95 + (i % 3) * 145;
    const g = ctx.createLinearGradient(cx, cy - 44, cx, cy + 32);
    g.addColorStop(0, topCol);
    g.addColorStop(1, botCol);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, 38, 0, Math.PI * 2);
    ctx.arc(cx + 38, cy - 16, 48, 0, Math.PI * 2);
    ctx.arc(cx + 86, cy - 4, 42, 0, Math.PI * 2);
    ctx.arc(cx + 122, cy + 8, 30, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---------- ANATOMICAL SCULPTED LIMBS, TORSO & DETAILED HEADS ----------
function drawSculptedLimb(ctx, a, b, rStart, rEnd, color, isArmored = false, detail = null, facing = 1, glowAcc = null) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 0.001;
  const ang = Math.atan2(dy, dx);

  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(ang);

  const w1 = rStart * 0.56;
  const w2 = rEnd * 0.52;
  const midBulge = Math.max(w1, w2) * (detail === 'bicep' || detail === 'thigh' ? 1.15 : 1.04);

  // Volumetric 3-tone directional gradient across limb thickness
  const grad = ctx.createLinearGradient(0, -midBulge, 0, midBulge);
  grad.addColorStop(0, shadeHex(color, isArmored ? 0.42 : 0.25));
  grad.addColorStop(0.45, color);
  grad.addColorStop(1, shadeHex(color, -0.45));

  ctx.fillStyle = grad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;

  ctx.beginPath();
  ctx.moveTo(0, -w1);
  ctx.quadraticCurveTo(len * 0.45, -midBulge, len, -w2);
  ctx.arc(len, 0, w2, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.quadraticCurveTo(len * 0.45, midBulge, 0, w1);
  ctx.arc(0, 0, w1, Math.PI * 0.5, -Math.PI * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Metallic armor joint plate / specular ridge
  if (isArmored) {
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(len * 0.15, -midBulge * 0.65, len * 0.7, midBulge * 0.28);
  }

  // Detail caps: Shoulder pauldron / Gauntlet fist / Combat boot / Knee pad
  if (detail === 'bicep') {
    const padG = ctx.createRadialGradient(-2, -w1 * 0.5, 1, 0, 0, w1 * 1.25);
    padG.addColorStop(0, shadeHex(color, 0.38));
    padG.addColorStop(1, shadeHex(color, -0.35));
    ctx.fillStyle = padG;
    ctx.beginPath(); ctx.arc(0, 0, w1 * 1.12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (detail === 'glove') {
    // Gauntlet cuff + clenched fist
    ctx.fillStyle = shadeHex(color, -0.25);
    ctx.fillRect(len * 0.42, -w2 * 1.12, 3.5, w2 * 2.24);
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.roundRect(len - w2 * 0.7, -w2 * 1.15, w2 * 1.9, w2 * 2.3, w2 * 0.65); ctx.fill(); ctx.stroke();
    if (glowAcc && isArmored) {
      ctx.fillStyle = glowAcc;
      ctx.beginPath(); ctx.arc(len + w2 * 0.4, 0, w2 * 0.42, 0, Math.PI * 2); ctx.fill();
    }
  } else if (detail === 'thigh') {
    // Sculpted knee pad
    ctx.fillStyle = shadeHex(color, -0.22);
    ctx.beginPath(); ctx.ellipse(len, 0, w2 * 0.9, w2 * 1.08, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (detail === 'boot') {
    // Boot cuff + realistic combat boot foot with tread sole!
    ctx.fillStyle = shadeHex(color, -0.32);
    ctx.fillRect(len * 0.32, -w2 * 1.18, 4, w2 * 2.36);
    ctx.restore();
    // Draw foot horizontal/aligned to ground facing direction
    ctx.save();
    ctx.translate(b.x, b.y);
    const bootG = ctx.createLinearGradient(0, -w2, 0, w2);
    bootG.addColorStop(0, shadeHex(color, 0.28));
    bootG.addColorStop(1, shadeHex(color, -0.45));
    ctx.fillStyle = bootG;
    ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    ctx.beginPath();
    if (facing >= 0) {
      ctx.roundRect(-w2 * 1.1, -w2 * 0.65, w2 * 3.1, w2 * 1.55, [4, 7, 3, 3]);
    } else {
      ctx.roundRect(-w2 * 2.0, -w2 * 0.65, w2 * 3.1, w2 * 1.55, [7, 4, 3, 3]);
    }
    ctx.fill(); ctx.stroke();
    // Boot sole
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(facing >= 0 ? -w2 * 1.1 : -w2 * 2.0, w2 * 0.55, w2 * 3.1, w2 * 0.38);
    ctx.restore();
    return;
  }

  ctx.restore();
}

function drawSculptedTorso(ctx, s, prim, sec, acc, emblem, maskStyle, isArmored, isBrute) {
  const sw = (isBrute ? 21 : 18.5) * s; // broad athletic shoulders
  const ww = (isBrute ? 15 : 12.5) * s; // sculpted tapered waist
  const th = 22 * s;
  const bh = 20 * s;

  // Anatomical neck cylinder
  ctx.fillStyle = shadeHex(prim, -0.2);
  ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.fillRect(-5.5 * s, -th - 6 * s, 11 * s, 9 * s);
  ctx.strokeRect(-5.5 * s, -th - 6 * s, 11 * s, 9 * s);

  // Volumetric chest-to-waist gradient
  const tg = ctx.createLinearGradient(-sw, -th, sw, bh);
  tg.addColorStop(0, shadeHex(prim, isArmored ? 0.38 : 0.24));
  tg.addColorStop(0.45, prim);
  tg.addColorStop(1, shadeHex(prim, -0.45));

  ctx.fillStyle = tg;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-sw, -th + 3 * s);
  ctx.quadraticCurveTo(0, -th - 4 * s, sw, -th + 3 * s);
  ctx.lineTo(ww + 1 * s, 6 * s);
  ctx.lineTo(ww, bh);
  ctx.lineTo(-ww, bh);
  ctx.lineTo(-ww - 1 * s, 6 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Pectoral chest plating / muscle contour shading
  ctx.strokeStyle = shadeHex(prim, -0.42);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-sw * 0.72, -4 * s);
  ctx.quadraticCurveTo(-sw * 0.32, 1 * s, -1.5 * s, -2 * s);
  ctx.moveTo(sw * 0.72, -4 * s);
  ctx.quadraticCurveTo(sw * 0.32, 1 * s, 1.5 * s, -2 * s);
  // Abdominal definition
  ctx.moveTo(-ww * 0.45, 3 * s); ctx.lineTo(ww * 0.45, 3 * s);
  ctx.moveTo(-ww * 0.4, 8 * s); ctx.lineTo(ww * 0.4, 8 * s);
  ctx.stroke();

  // Specular metallic sheen on armored suits
  if (isArmored) {
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.moveTo(-sw * 0.72, -th + 5 * s);
    ctx.lineTo(sw * 0.35, -th + 5 * s);
    ctx.lineTo(sw * 0.15, -th + 11 * s);
    ctx.lineTo(-sw * 0.65, -th + 11 * s);
    ctx.closePath(); ctx.fill();
  }

  // Secondary suit collar / shoulder accent stripes
  if (maskStyle === 'spider' || maskStyle === 'cowl' || maskStyle === 'iron') {
    ctx.fillStyle = sec;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(-sw + 2 * s, -th + 5 * s);
    ctx.lineTo(-ww - 1 * s, 8 * s);
    ctx.lineTo(-ww + 3 * s, 8 * s);
    ctx.lineTo(-sw + 7 * s, -th + 5 * s);
    ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Tactical Utility Belt + Metallic Buckle
  const bg = ctx.createLinearGradient(-ww, 12 * s, ww, 19 * s);
  bg.addColorStop(0, shadeHex(sec, 0.2));
  bg.addColorStop(1, shadeHex(sec, -0.4));
  ctx.fillStyle = bg;
  ctx.fillRect(-ww - 0.5 * s, 11 * s, (ww * 2) + s, 7.5 * s);
  ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.strokeRect(-ww - 0.5 * s, 11 * s, (ww * 2) + s, 7.5 * s);
  // Center buckle
  ctx.fillStyle = acc;
  ctx.fillRect(-4.5 * s, 11.5 * s, 9 * s, 6.5 * s);
  ctx.strokeRect(-4.5 * s, 11.5 * s, 9 * s, 6.5 * s);

  // Chest Emblem (with emissive bloom for energy cores!)
  drawEmblem(ctx, emblem, 0, -7 * s, 9.5 * s, acc, sec);
}

function drawDetailedHead(ctx, style, r, prim, sec, acc, facing) {
  const isArmored = style === 'iron' || style === 'bot' || style === 'winged';
  const headBase = style === 'dummy' ? '#facc15' : prim;

  // Sculpted anatomical head & jawline silhouette (not a plain circle!)
  const hg = ctx.createRadialGradient(-facing * r * 0.25, -r * 0.35, r * 0.12, 0, 0, r * 1.18);
  hg.addColorStop(0, shadeHex(headBase, isArmored ? 0.45 : 0.28));
  hg.addColorStop(0.55, headBase);
  hg.addColorStop(1, shadeHex(headBase, -0.48));

  ctx.fillStyle = hg;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;

  ctx.beginPath();
  ctx.moveTo(0, -r * 1.05);
  ctx.bezierCurveTo(r * 0.98, -r * 1.05, r * 1.02, -r * 0.1, r * 0.78, r * 0.58);
  ctx.quadraticCurveTo(facing * r * 0.28, r * 1.12, 0, r * 1.06);
  ctx.quadraticCurveTo(-facing * r * 0.28, r * 1.12, -r * 0.78, r * 0.58);
  ctx.bezierCurveTo(-r * 1.02, -r * 0.1, -r * 0.98, -r * 1.05, 0, -r * 1.05);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const fx = facing * r * 0.24;

  if (style === 'spider') {
    // Subtle spider-web mask stitch lines
    ctx.strokeStyle = 'rgba(9, 13, 22, 0.34)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(fx, -r); ctx.lineTo(fx, r * 0.95);
    ctx.moveTo(-r * 0.8, -r * 0.2); ctx.quadraticCurveTo(fx, 0, r * 0.8, -r * 0.2);
    ctx.moveTo(-r * 0.7, r * 0.35); ctx.quadraticCurveTo(fx, r * 0.45, r * 0.7, r * 0.35);
    ctx.stroke();
    // Expressive glossy Spider-Verse lenses with reflection
    const lg = ctx.createLinearGradient(fx, -r * 0.45, fx + facing * r * 0.65, r * 0.1);
    lg.addColorStop(0, '#ffffff'); lg.addColorStop(0.7, '#e0f2fe'); lg.addColorStop(1, '#94a3b8');
    ctx.fillStyle = lg;
    ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(fx - facing * 2, -1);
    ctx.quadraticCurveTo(fx + facing * 6, -r * 0.62, fx + facing * r * 0.68, -r * 0.32);
    ctx.quadraticCurveTo(fx + facing * r * 0.52, r * 0.2, fx - facing * 2, -1);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (style === 'iron') {
    // Multi-plate beveled gold metallic faceplate + glowing optic slit
    const fg = ctx.createLinearGradient(fx - r * 0.4, -r * 0.7, fx + r * 0.5, r * 0.8);
    fg.addColorStop(0, shadeHex(sec, 0.42));
    fg.addColorStop(0.5, sec);
    fg.addColorStop(1, shadeHex(sec, -0.35));
    ctx.fillStyle = fg;
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(fx - facing * r * 0.35, -r * 0.68);
    ctx.lineTo(fx + facing * r * 0.52, -r * 0.58);
    ctx.lineTo(fx + facing * r * 0.62, r * 0.12);
    ctx.lineTo(fx + facing * r * 0.38, r * 0.84);
    ctx.lineTo(fx - facing * r * 0.22, r * 0.84);
    ctx.lineTo(fx - facing * r * 0.42, r * 0.1);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Glowing cyan optic slit with subtle bloom
    ctx.fillStyle = acc;
    ctx.fillRect(fx - facing * 1, -r * 0.18, facing * r * 0.52, 4.2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(fx, -r * 0.15, facing * r * 0.36, 2);
    // Chin vent line
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(fx - facing * 1, r * 0.52); ctx.lineTo(fx + facing * r * 0.38, r * 0.52);
    ctx.stroke();
  } else if (style === 'winged') {
    // Exposed heroic jaw/beard + brushed silver Norse helm & feathered wing
    ctx.fillStyle = '#eab68d';
    ctx.beginPath();
    ctx.arc(fx, r * 0.28, r * 0.62, 0, Math.PI);
    ctx.fill();
    // Metallic battle helmet dome
    const mg = ctx.createLinearGradient(-r, -r, r, 0);
    mg.addColorStop(0, '#f8fafc'); mg.addColorStop(0.5, '#94a3b8'); mg.addColorStop(1, '#334155');
    ctx.fillStyle = mg;
    ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(0, -r * 0.12, r * 0.96, Math.PI * 0.95, 0.05); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Detailed feathered side wing
    ctx.fillStyle = '#f1f5f9';
    ctx.beginPath();
    ctx.moveTo(-facing * r * 0.32, -r * 0.18);
    ctx.lineTo(-facing * r * 1.45, -r * 1.02);
    ctx.lineTo(-facing * r * 1.15, -r * 0.38);
    ctx.lineTo(-facing * r * 1.32, -r * 0.15);
    ctx.lineTo(-facing * r * 0.85, r * 0.18);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Glowing storm eye
    ctx.fillStyle = acc;
    ctx.beginPath(); ctx.arc(fx + facing * r * 0.22, -1, 3.2, 0, Math.PI * 2); ctx.fill();
  } else if (style === 'brute') {
    // Heavy angry brow, layered dark hair, glowing gamma eyes & fierce jaw
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(-r * 0.92, -r * 0.15);
    ctx.lineTo(-r * 0.75, -r * 0.98);
    ctx.lineTo(-r * 0.25, -r * 1.18);
    ctx.lineTo(r * 0.2, -r * 1.02);
    ctx.lineTo(r * 0.78, -r * 1.12);
    ctx.lineTo(r * 0.92, -r * 0.2);
    ctx.quadraticCurveTo(0, -r * 0.45, -r * 0.92, -r * 0.15);
    ctx.closePath(); ctx.fill();
    // Heavy brow shadow
    ctx.fillStyle = shadeHex(prim, -0.45);
    ctx.fillRect(fx - r * 0.2, -r * 0.28, r * 0.75, 4);
    // Glowing gamma eye
    ctx.fillStyle = acc;
    ctx.fillRect(fx + facing * 1, -r * 0.14, facing * 7, 3.5);
    // Gritted teeth / jaw line
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(fx, r * 0.35, facing * r * 0.42, 4.5);
    ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
    ctx.strokeRect(fx, r * 0.35, facing * r * 0.42, 4.5);
  } else if (style === 'cowl') {
    // Exposed jaw + chinstrap + forehead star + side wing relief
    ctx.fillStyle = '#eab68d';
    ctx.beginPath();
    ctx.arc(fx + facing * 2, r * 0.36, r * 0.56, -0.1, Math.PI + 0.1);
    ctx.fill(); ctx.stroke();
    // Helmet cheek/chinstrap
    ctx.fillStyle = prim;
    ctx.fillRect(-facing * r * 0.2, r * 0.15, facing * r * 0.35, r * 0.7);
    // Eyes
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(fx + facing * 2, -r * 0.15, facing * 7, 4);
    // Embossed star emblem on brow
    drawStar(ctx, fx + facing * 2, -r * 0.55, 5, 5, 2.2, '#ffffff');
  } else if (style === 'visor') {
    // Exposed jaw + sleek metallic ruby quartz visor with specular highlight!
    ctx.fillStyle = '#eab68d';
    ctx.beginPath(); ctx.arc(fx + facing * 2, r * 0.38, r * 0.55, 0, Math.PI); ctx.fill(); ctx.stroke();
    const vg = ctx.createLinearGradient(fx - r * 0.4, -r * 0.25, fx + r * 0.7, r * 0.1);
    vg.addColorStop(0, shadeHex(acc, 0.35)); vg.addColorStop(0.5, acc); vg.addColorStop(1, shadeHex(acc, -0.35));
    ctx.fillStyle = vg;
    ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(fx - r * 0.35, -r * 0.28, r * 1.05, r * 0.42, 4);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillRect(fx - r * 0.2, -r * 0.22, r * 0.65, 2.5);
  } else if (style === 'bot') {
    // Segmented chrome droid skull + glowing crimson scanner + jaw grille
    const vg = ctx.createLinearGradient(-r, -r, r, r);
    vg.addColorStop(0, '#e2e8f0'); vg.addColorStop(0.5, '#64748b'); vg.addColorStop(1, '#1e293b');
    ctx.fillStyle = vg;
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#090d16';
    ctx.fillRect(fx - r * 0.32, -r * 0.24, r * 0.96, r * 0.38);
    ctx.fillStyle = acc;
    ctx.fillRect(fx - r * 0.22, -r * 0.14, r * 0.78, r * 0.18);
    // Mechanical jaw vents
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(fx + facing * (i * 4.5 - 2), r * 0.38);
      ctx.lineTo(fx + facing * (i * 4.5 - 2), r * 0.72);
      ctx.stroke();
    }
  } else if (style === 'symbiote') {
    // Glossy liquid black specular highlight + swept jagged white eyes + fangs!
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath(); ctx.ellipse(-facing * r * 0.25, -r * 0.52, r * 0.38, r * 0.18, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(fx - facing * 2, 1);
    ctx.quadraticCurveTo(fx + facing * 6, -r * 0.78, fx + facing * r * 0.75, -r * 0.22);
    ctx.lineTo(fx + facing * r * 0.35, 3);
    ctx.closePath(); ctx.fill();
    // Ferocious jagged teeth
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(fx - facing * 2, r * 0.38);
    ctx.lineTo(fx + facing * r * 0.18, r * 0.65);
    ctx.lineTo(fx + facing * r * 0.35, r * 0.35);
    ctx.lineTo(fx + facing * r * 0.55, r * 0.65);
    ctx.lineTo(fx + facing * r * 0.68, r * 0.32);
    ctx.closePath(); ctx.fill();
  } else if (style === 'frost') {
    // Crystalline translucent ice spikes + glossy cyan sheen
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.moveTo(-r * 0.5, -r * 0.7); ctx.lineTo(-r * 0.2, -r * 1.35);
    ctx.lineTo(r * 0.1, -r * 0.85); ctx.lineTo(r * 0.45, -r * 1.25);
    ctx.lineTo(r * 0.65, -r * 0.65);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(fx, -r * 0.16, facing * 8, 4);
  } else if (style === 'dummy') {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r * 0.88, 0, Math.PI * 0.5); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r * 0.88, Math.PI, Math.PI * 1.5); ctx.fill();
  } else {
    // Classic / Mystic detailed face & glowing eyes
    ctx.fillStyle = '#eab68d';
    ctx.beginPath(); ctx.arc(fx + facing * 1, r * 0.12, r * 0.68, -0.3, Math.PI + 0.3); ctx.fill();
    ctx.fillStyle = acc;
    ctx.fillRect(fx, -r * 0.18, facing * 8, 4.2);
  }
}

function drawStar(ctx, cx, cy, spikes, outerR, innerR, fill, stroke = null, lw = 2) {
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
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

function drawEmblem(ctx, style, x, y, r, acc, sec) {
  if (!style || style === 'none') return;
  ctx.save();
  ctx.translate(x, y);
  if (style === 'arc') {
    // Glowing Arc Reactor with radial bloom!
    const g = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 1.45);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.4, acc); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = acc; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2); ctx.fill();
  } else if (style === 'star') {
    drawStar(ctx, 0, 0, 5, r * 0.92, r * 0.42, acc, INK, 1.6);
  } else if (style === 'bolt') {
    ctx.fillStyle = '#facc15'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(2, -r); ctx.lineTo(-r * 0.62, 1); ctx.lineTo(0, 1);
    ctx.lineTo(-2, r); ctx.lineTo(r * 0.62, -1); ctx.lineTo(0, -1);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (style === 'spider' || style === 'fang') {
    ctx.fillStyle = style === 'fang' ? acc : INK;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.4, r * 0.58, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = style === 'fang' ? acc : INK; ctx.lineWidth = 2;
    for (const s of [-1, 1]) {
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath(); ctx.moveTo(0, i * 2); ctx.lineTo(s * r * 0.95, i * r * 0.62); ctx.stroke();
      }
    }
  } else if (style === 'frost') {
    ctx.strokeStyle = acc; ctx.lineWidth = 2.4;
    for (let i = 0; i < 3; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath(); ctx.moveTo(-r * 0.85, 0); ctx.lineTo(r * 0.85, 0); ctx.stroke();
    }
  } else if (style === 'portal') {
    ctx.strokeStyle = acc; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.75, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = acc; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.85); ctx.lineTo(r * 0.82, 0); ctx.lineTo(0, r * 0.85); ctx.lineTo(-r * 0.82, 0);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

// ---------- LIVE ANIMATED HERO FORGE PREVIEW ----------
export function renderHeroPreview(ctx, w, h, cfg, time) {
  ctx.clearRect(0, 0, w, h);
  const grad = ctx.createRadialGradient(w * 0.5, h * 0.42, 18, w * 0.5, h * 0.5, w * 0.78);
  grad.addColorStop(0, '#1e3a6e');
  grad.addColorStop(1, '#080d18');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle floor spotlight & contact shadow
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath(); ctx.ellipse(w * 0.5, h * 0.88, 54, 11, 0, 0, Math.PI * 2); ctx.fill();

  const cx = w * 0.5;
  const cy = h * 0.54 + Math.sin(time * 3.2) * 3.5;
  const s = (cfg.scale || 1) * 1.15;
  const isArmored = cfg.mask === 'iron' || cfg.mask === 'bot' || cfg.mask === 'winged';
  const isBrute = cfg.mask === 'brute';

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

  // Back gear
  if (cfg.backGear === 'cape') {
    const cg = ctx.createLinearGradient(neck.x, neck.y, cx - 44 * s, cy + 50 * s);
    cg.addColorStop(0, shadeHex(cfg.secondaryColor, 0.2));
    cg.addColorStop(1, shadeHex(cfg.secondaryColor, -0.45));
    ctx.beginPath();
    ctx.moveTo(neck.x - 6 * s, neck.y);
    ctx.quadraticCurveTo(cx - 32 * s, cy + 12 * s, cx - 48 * s + Math.sin(time * 4.5) * 6, cy + 50 * s);
    ctx.lineTo(cx - 8 * s + Math.sin(time * 4.5 + 1) * 5, cy + 54 * s);
    ctx.lineTo(chest.x + 8 * s, chest.y);
    ctx.closePath();
    ctx.fillStyle = cg; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
  } else if (cfg.backGear === 'wings') {
    ctx.fillStyle = cfg.accentColor; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    for (const d of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(chest.x, chest.y);
      ctx.lineTo(chest.x + d * 54 * s, chest.y - 28 * s);
      ctx.lineTo(chest.x + d * 42 * s, chest.y + 14 * s);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  } else if (cfg.backGear === 'jetpack') {
    ctx.fillStyle = cfg.secondaryColor; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.roundRect(chest.x - 22 * s, chest.y - 14 * s, 16 * s, 28 * s, 4); ctx.fill(); ctx.stroke();
  }

  drawSculptedLimb(ctx, pelvis, lKnee, 13 * s, 10 * s, shadeHex(cfg.secondaryColor, -0.2), isArmored);
  drawSculptedLimb(ctx, lKnee, lFoot, 10.5 * s, 8.5 * s, shadeHex(cfg.primaryColor, -0.2), isArmored, 'boot', 1);
  drawSculptedLimb(ctx, neck, lElb, 11 * s, 9 * s, shadeHex(cfg.primaryColor, -0.2), isArmored);
  drawSculptedLimb(ctx, lElb, lHnd, 9.5 * s, 8 * s, shadeHex(cfg.secondaryColor, -0.2), isArmored, 'glove');
  drawSculptedLimb(ctx, pelvis, rKnee, 13.5 * s, 10.5 * s, cfg.secondaryColor, isArmored, 'thigh');
  drawSculptedLimb(ctx, rKnee, rFoot, 11 * s, 8.8 * s, cfg.primaryColor, isArmored, 'boot', 1);

  ctx.save();
  ctx.translate(chest.x, chest.y + 8 * s);
  drawSculptedTorso(ctx, s, cfg.primaryColor, cfg.secondaryColor, cfg.accentColor, cfg.emblem, cfg.mask, isArmored, isBrute);
  ctx.restore();

  drawSculptedLimb(ctx, neck, rElb, 11.5 * s, 9.2 * s, cfg.primaryColor, isArmored, 'bicep');
  drawSculptedLimb(ctx, rElb, rHnd, 9.8 * s, 8.2 * s, cfg.secondaryColor, isArmored, 'glove', 1, cfg.accentColor);

  ctx.save();
  ctx.translate(head.x, head.y);
  drawDetailedHead(ctx, cfg.mask, 16 * s, cfg.primaryColor, cfg.secondaryColor, cfg.accentColor, 1);
  ctx.restore();
}

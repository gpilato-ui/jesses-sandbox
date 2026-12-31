// Bold Spider-Verse / Comic-Book 2D Canvas Renderer

const INK = '#0b1020';

export class ComicRenderer {
  constructor() {
    this.halftonePattern = null;
    this.view = { scale: 1, offX: 0, offY: 0, canvasW: 1200, canvasH: 700 };
  }

  _ensureHalftone(ctx) {
    if (this.halftonePattern) return this.halftonePattern;
    const p = document.createElement('canvas');
    p.width = 14; p.height = 14;
    const pc = p.getContext('2d');
    pc.fillStyle = 'rgba(0,0,0,0.11)';
    pc.beginPath();
    pc.arc(4, 4, 2.1, 0, Math.PI * 2);
    pc.arc(11, 11, 2.1, 0, Math.PI * 2);
    pc.fill();
    this.halftonePattern = ctx.createPattern(p, 'repeat');
    return this.halftonePattern;
  }

  computeCamera(canvasW, canvasH, world) {
    // Fit the full arena cleanly into any iPad/phone/desktop aspect ratio
    const sx = canvasW / world.worldW;
    const sy = canvasH / world.worldH;
    const scale = Math.min(sx, sy);
    const offX = (canvasW - world.worldW * scale) * 0.5;
    const offY = (canvasH - world.worldH * scale) * 0.5;
    this.view = { scale, offX, offY, canvasW, canvasH };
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
    // Fill letterbox margins with deep comic ink
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, canvasW, canvasH);

    // Apply camera transform + micro screen-shake
    const shakeX = world.shake > 0.2 ? (Math.random() - 0.5) * world.shake * 1.4 : 0;
    const shakeY = world.shake > 0.2 ? (Math.random() - 0.5) * world.shake * 1.4 : 0;
    ctx.translate(view.offX + shakeX * view.scale, view.offY + shakeY * view.scale);
    ctx.scale(view.scale, view.scale);

    // Clip to arena frame
    ctx.beginPath();
    ctx.rect(0, 0, world.worldW, world.worldH);
    ctx.clip();

    // 1. Arena Backdrop
    this._drawArenaBackdrop(ctx, world);

    // 2. Static Platforms & Girders
    this._drawPlatforms(ctx, world);

    // 3. Portals & Black Holes
    this._drawPortals(ctx, world);
    this._drawBlackHoles(ctx, world);

    // 4. Ropes, Webs & Symbiote Tendrils
    this._drawRopesAndWelds(ctx, world);

    // 5. Destructible Props
    for (const p of world.props) {
      if (!p.dead) this._drawProp(ctx, p, world.time);
    }

    // 6. Active Superhero Ragdolls
    for (const h of world.heroes) {
      this._drawHero(ctx, h, world.time, uiState.selectedHeroId === h.id, uiState.possessedHeroId === h.id);
    }

    // 7. Projectiles, Beams, Lightning, Shockwaves, Particles
    this._drawBeamsAndLightning(ctx, world);
    this._drawProjectiles(ctx, world);
    this._drawShockwaves(ctx, world);
    this._drawParticles(ctx, world);

    // 8. Interactive Tool Aim / Drag Previews
    this._drawInteractionOverlays(ctx, world, uiState);

    // 9. Comic Onomatopoeia Starbursts (POW!, ZAP!, THWIP!, SMASH!)
    this._drawPopups(ctx, world);

    // 10. Action Speed Lines & Slow-Mo Tint
    if (world.slowMo) {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
      ctx.fillRect(0, 0, world.worldW, world.worldH);
    }
    if (world.speedLines > 0.02) {
      this._drawSpeedLines(ctx, world);
    }

    // Crisp comic panel border around arena
    ctx.strokeStyle = INK;
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, world.worldW - 8, world.worldH - 8);

    ctx.restore();
  }

  _drawArenaBackdrop(ctx, world) {
    const W = world.worldW, H = world.worldH, t = world.time;

    if (world.arenaId === 'city') {
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#0f2557');
      grad.addColorStop(0.42, '#c83e4d');
      grad.addColorStop(0.75, '#f97316');
      grad.addColorStop(1, '#fde047');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Comic sun disc
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(W * 0.78, 250, 96, 0, Math.PI * 2);
      ctx.fill();

      // Halftone texture overlay
      ctx.fillStyle = this._ensureHalftone(ctx);
      ctx.fillRect(0, 0, W, H * 0.55);

      // Far skyline silhouettes
      const buildings = [
        [20, 380, 120, 480], [150, 290, 140, 570], [310, 410, 110, 450],
        [440, 250, 150, 610], [620, 340, 130, 520], [790, 210, 170, 650],
        [990, 320, 140, 540], [1160, 260, 160, 600], [1340, 370, 130, 490], [1480, 280, 130, 580]
      ];
      ctx.fillStyle = '#172554';
      for (const [bx, by, bw, bh] of buildings) {
        ctx.fillRect(bx, by, bw, bh);
        // Glowing comic windows
        ctx.fillStyle = 'rgba(254, 240, 138, 0.45)';
        for (let wy = by + 22; wy < H - 120; wy += 32) {
          for (let wx = bx + 16; wx < bx + bw - 20; wx += 26) {
            if ((wx + wy) % 3 !== 0) ctx.fillRect(wx, wy, 12, 16);
          }
        }
        ctx.fillStyle = '#172554';
      }
    } else if (world.arenaId === 'lab') {
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#e2e8f0');
      grad.addColorStop(0.55, '#cbd5e1');
      grad.addColorStop(1, '#94a3b8');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Clean architectural bay panels
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.12)';
      ctx.lineWidth = 3;
      for (let x = 160; x < W; x += 160) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
      }
      for (let y = 150; y < H; y += 150) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      }
      // Giant Hero Lab crest in center wall
      ctx.save();
      ctx.translate(W * 0.5, H * 0.46);
      ctx.strokeStyle = 'rgba(37, 99, 235, 0.16)';
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.arc(0, 0, 195, 0, Math.PI * 2);
      ctx.stroke();
      ctx.font = '900 72px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(15, 23, 42, 0.08)';
      ctx.fillText("JESSE'S LAB", 0, 22);
      ctx.restore();
    } else if (world.arenaId === 'carrier') {
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#0284c7');
      grad.addColorStop(0.6, '#38bdf8');
      grad.addColorStop(1, '#bae6fd');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = this._ensureHalftone(ctx);
      ctx.fillRect(0, 0, W, H * 0.45);

      // Drifting comic clouds
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.strokeStyle = 'rgba(15,23,42,0.18)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 6; i++) {
        const cx = ((i * 330 + t * (28 + (i % 3) * 12)) % (W + 320)) - 160;
        const cy = 120 + (i % 3) * 240;
        ctx.beginPath();
        ctx.arc(cx, cy, 42, 0, Math.PI * 2);
        ctx.arc(cx + 38, cy - 12, 52, 0, Math.PI * 2);
        ctx.arc(cx + 84, cy, 40, 0, Math.PI * 2);
        ctx.fill();
      }
      // Carrier giant underside turbines
      ctx.fillStyle = '#334155';
      ctx.fillRect(360, H - 52, 160, 42);
      ctx.fillRect(W - 520, H - 52, 160, 42);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.fillRect(380, H - 14, 120, 40);
      ctx.fillRect(W - 500, H - 14, 120, 40);
    } else if (world.arenaId === 'moon') {
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#020617');
      grad.addColorStop(0.65, '#0f172a');
      grad.addColorStop(1, '#1e293b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Crisp stars
      ctx.fillStyle = '#f8fafc';
      for (let i = 0; i < 70; i++) {
        const sx = (i * 233) % W;
        const sy = (i * 137) % (H - 180);
        const sr = (i % 3 === 0) ? 2.5 : 1.4;
        ctx.fillRect(sx, sy, sr, sr);
      }

      // Vibrant comic Earth rising!
      ctx.save();
      ctx.translate(W * 0.78, 220);
      ctx.fillStyle = '#2563eb';
      ctx.beginPath(); ctx.arc(0, 0, 115, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath(); ctx.arc(-28, -18, 42, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(36, 24, 34, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 8;
      ctx.beginPath(); ctx.arc(0, 0, 118, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }

  _drawPlatforms(ctx, world) {
    for (const p of world.platforms) {
      ctx.save();
      if (p.kind === 'girder') {
        // Steel web-swing construction girder!
        ctx.fillStyle = '#d97706';
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.5;
        ctx.strokeRect(p.x, p.y, p.w, p.h);
        // Diagonal truss lines
        ctx.beginPath();
        for (let x = p.x; x < p.x + p.w - 18; x += 26) {
          ctx.moveTo(x, p.y);
          ctx.lineTo(x + 26, p.y + p.h);
          ctx.moveTo(x + 26, p.y);
          ctx.lineTo(x, p.y + p.h);
        }
        ctx.stroke();
      } else if (p.kind === 'roof') {
        ctx.fillStyle = world.arenaId === 'carrier' ? '#475569' : (world.arenaId === 'moon' ? '#64748b' : '#334155');
        ctx.fillRect(p.x, p.y, p.w, p.h);
        // Top highlight ledge
        ctx.fillStyle = world.arenaId === 'carrier' ? '#facc15' : '#94a3b8';
        ctx.fillRect(p.x, p.y, p.w, 10);
        // Runway stripes on carrier
        if (world.arenaId === 'carrier') {
          ctx.fillStyle = '#f8fafc';
          for (let rx = p.x + 60; rx < p.x + p.w - 80; rx += 110) {
            ctx.fillRect(rx, p.y + 20, 56, 8);
          }
        }
        ctx.strokeStyle = INK;
        ctx.lineWidth = 4;
        ctx.strokeRect(p.x, p.y, p.w, p.h);
      } else {
        // Street / Lab / Moon ground
        ctx.fillStyle = world.arenaId === 'moon' ? '#475569' : (world.arenaId === 'lab' ? '#334155' : '#1e293b');
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.fillStyle = world.arenaId === 'city' ? '#facc15' : (world.arenaId === 'lab' ? '#38bdf8' : '#94a3b8');
        if (world.arenaId === 'city') {
          for (let sx = 40; sx < p.w; sx += 110) ctx.fillRect(sx, p.y + 24, 54, 8);
        } else {
          ctx.fillRect(p.x, p.y, p.w, 8);
        }
        ctx.strokeStyle = INK;
        ctx.lineWidth = 4;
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
      // Outer glowing halo
      ctx.globalCompositeOperation = 'lighter';
      const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, pt.radius * 1.45 * pulse);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.45, pt.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, pt.radius * 1.45 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';

      // Spinning portal ring
      ctx.rotate(world.time * (pt.slot === 'A' ? 4 : -4));
      ctx.fillStyle = '#090d16';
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
      const g = ctx.createRadialGradient(0, 0, 14, 0, 0, 110);
      g.addColorStop(0, 'rgba(56,189,248,0.85)');
      g.addColorStop(0.5, 'rgba(249,115,22,0.35)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, 110, 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';

      ctx.rotate(t * 7);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI * 0.5);
        ctx.beginPath();
        ctx.arc(0, 0, 36 + (i % 2) * 14, 0, Math.PI * 0.65);
        ctx.stroke();
      }
      ctx.fillStyle = '#020617';
      ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff';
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
        // Jagged black & white symbiote tendril!
        ctx.strokeStyle = '#020617';
        ctx.lineWidth = 9;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        const mx = (pa.x + pb.x) * 0.5 + Math.sin(world.time * 24 + r.id) * 16;
        const my = (pa.y + pb.y) * 0.5 + Math.cos(world.time * 20 + r.id) * 16;
        ctx.quadraticCurveTo(mx, my, pb.x, pb.y);
        ctx.stroke();
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (r.kind === 'web') {
        // Crisp comic Spider-Web line + anchor splat!
        ctx.strokeStyle = INK;
        ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(pb.x, pb.y, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 3.5;
        ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
      }
      ctx.restore();
    }

    // Draw weld rivets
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
      ctx.fillStyle = 'rgba(125, 211, 252, 0.56)';
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      // Glossy diagonal comic reflection
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath();
      ctx.moveTo(-p.w / 2 + 3, -p.h / 2 + 10);
      ctx.lineTo(p.w / 2 - 3, -p.h / 2 + 28);
      ctx.lineTo(p.w / 2 - 3, -p.h / 2 + 42);
      ctx.lineTo(-p.w / 2 + 3, -p.h / 2 + 24);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 3;
      ctx.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h);
    } else if (p.material === 'concrete') {
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(-p.w / 2 + 3, -p.h / 2 + 3, p.w - 6, 7);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h);
      if (p.hp < p.maxHp * 0.65) {
        ctx.beginPath();
        ctx.moveTo(-p.w * 0.2, -p.h * 0.5);
        ctx.lineTo(0, 0);
        ctx.lineTo(p.w * 0.18, p.h * 0.5);
        ctx.stroke();
      }
    } else if (p.material === 'wood') {
      ctx.fillStyle = '#d97706';
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.beginPath();
      ctx.moveTo(-p.w / 2, -p.h / 2); ctx.lineTo(p.w / 2, p.h / 2);
      ctx.moveTo(p.w / 2, -p.h / 2); ctx.lineTo(-p.w / 2, p.h / 2);
      ctx.stroke();
    } else if (p.material === 'explosive') {
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-p.w / 2, -10, p.w, 20);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.fillStyle = INK;
      ctx.font = '900 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('TNT', 0, 1);
    } else if (p.material === 'car') {
      // Awesome comic city car!
      const hw = p.w / 2, hh = p.h / 2;
      // Lower chassis
      ctx.fillStyle = p.carColor;
      ctx.beginPath();
      ctx.roundRect(-hw, -4, p.w, hh + 2, 10);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.stroke();
      // Upper cabin
      ctx.beginPath();
      ctx.moveTo(-hw + 22, -4);
      ctx.lineTo(-hw + 38, -hh);
      ctx.lineTo(hw - 36, -hh);
      ctx.lineTo(hw - 18, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Windows
      ctx.fillStyle = '#bae6fd';
      ctx.beginPath();
      ctx.moveTo(-hw + 28, -7);
      ctx.lineTo(-hw + 41, -hh + 6);
      ctx.lineTo(hw - 40, -hh + 6);
      ctx.lineTo(hw - 26, -7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Headlight
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(hw - 10, 2, 9, 10);
      // Wheels
      for (const wx of [-hw + 30, hw - 30]) {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath(); ctx.arc(wx, hh - 2, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath(); ctx.arc(wx, hh - 2, 6, 0, Math.PI * 2); ctx.fill();
      }
    } else if (p.material === 'bounce') {
      const sy = 1 + p.bounceAnim * 0.45;
      ctx.scale(1, sy);
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.roundRect(-p.w / 2, -p.h / 2, p.w, p.h, 8);
      ctx.fill();
      ctx.fillStyle = '#bef264';
      ctx.fillRect(-p.w / 2 + 8, -p.h / 2 + 3, p.w - 16, 6);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.stroke();
    } else if (p.material === 'thruster') {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.roundRect(-p.w / 2, -p.h / 2, p.w, p.h, 6);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-6, -p.h / 2 + 3, 16, p.h - 6);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.stroke();
      // Nozzle flame
      if (p.thrusterOn) {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.moveTo(-p.w / 2, -7);
        ctx.lineTo(-p.w / 2 - 20 - Math.sin(time * 40) * 6, 0);
        ctx.lineTo(-p.w / 2, 7);
        ctx.closePath();
        ctx.fill();
      }
    } else if (p.material === 'hammer') {
      // Uru Lightning Hammer!
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-22, -4, 24, 8);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.strokeRect(-22, -4, 24, 8);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(0, -14, 24, 28);
      ctx.strokeRect(0, -14, 24, 28);
      if (p.lightningCharged || p.returning) {
        ctx.strokeStyle = '#60a5fa';
        ctx.lineWidth = 3;
        ctx.strokeRect(-2, -16, 28, 32);
      }
    } else if (p.material === 'shield') {
      // Vibranium Star Shield!
      const r = p.radius;
      ctx.fillStyle = '#dc2626';
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#dc2626';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1d4ed8';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2); ctx.fill();
      drawStar(ctx, 0, 0, 5, r * 0.28, r * 0.12, '#ffffff');
    } else if (p.isCircle) {
      ctx.fillStyle = '#334155';
      ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#64748b';
      ctx.beginPath(); ctx.arc(-p.radius * 0.28, -p.radius * 0.28, p.radius * 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.fillStyle = '#64748b';
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
      ctx.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h);
    }

    // Frozen / Ice Block overlays
    if (p.iceTimer > 0) {
      ctx.fillStyle = 'rgba(103, 232, 249, 0.52)';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.fillRect(-p.halfW - 6, -p.halfH - 6, p.halfW * 2 + 12, p.halfH * 2 + 12);
      ctx.strokeRect(-p.halfW - 6, -p.halfH - 6, p.halfW * 2 + 12, p.halfH * 2 + 12);
    } else if (p.frozen) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(-p.halfW - 4, -p.halfH - 4, p.halfW * 2 + 8, p.halfH * 2 + 8);
    }

    ctx.restore();
  }

  _drawHero(ctx, h, time, isSelected, isPossessed) {
    const s = h.scale;
    const cfg = h.config;
    const n = h.nodes;
    const prim = h.hitFlash > 0 ? '#ffffff' : cfg.primaryColor;
    const sec = h.hitFlash > 0 ? '#fef08a' : cfg.secondaryColor;
    const acc = cfg.accentColor || '#38bdf8';

    ctx.save();

    // 1. Back Gear (Cape / Wings / Jetpack / Spikes)
    if (cfg.backGear === 'cape') {
      ctx.beginPath();
      ctx.moveTo(h.cape[0].x, h.cape[0].y);
      ctx.lineTo(h.cape[1].x, h.cape[1].y);
      ctx.lineTo(h.cape[2].x, h.cape[2].y);
      ctx.lineTo(h.cape[3].x - h.facing * 12 * s, h.cape[3].y + 8 * s);
      ctx.lineTo(h.cape[3].x + h.facing * 10 * s, h.cape[3].y + 12 * s);
      ctx.lineTo(h.chest.x + h.facing * 4 * s, h.chest.y + 4 * s);
      ctx.closePath();
      ctx.fillStyle = sec;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.stroke();
    } else if (cfg.backGear === 'wings') {
      ctx.save();
      ctx.translate(h.chest.x, h.chest.y - 4 * s);
      ctx.fillStyle = acc;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(dir * 42 * s, -22 * s);
        ctx.lineTo(dir * 34 * s, 10 * s);
        ctx.lineTo(dir * 12 * s, 8 * s);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    } else if (cfg.backGear === 'jetpack') {
      ctx.save();
      ctx.translate(h.chest.x - h.facing * 11 * s, h.chest.y);
      ctx.fillStyle = sec;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-7 * s, -12 * s, 14 * s, 24 * s, 4);
      ctx.fill(); ctx.stroke();
      if (h.hovering) {
        ctx.fillStyle = acc;
        ctx.beginPath();
        ctx.moveTo(-5 * s, 12 * s);
        ctx.lineTo(0, 32 * s + Math.sin(time * 45) * 6);
        ctx.lineTo(5 * s, 12 * s);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    } else if (cfg.backGear === 'spikes') {
      ctx.fillStyle = prim;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(h.chest.x - h.facing * 8 * s, h.chest.y + i * 8 * s);
        ctx.lineTo(h.chest.x - h.facing * 26 * s, h.chest.y + (i * 12 - 8) * s);
        ctx.lineTo(h.chest.x - h.facing * 6 * s, h.chest.y + (i * 8 + 7) * s);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
      }
    }

    // 2. Back Arm & Back Leg
    const backArm = h.facing > 0 ? [1, 4, 5] : [1, 6, 7];
    const frontArm = h.facing > 0 ? [1, 6, 7] : [1, 4, 5];
    drawLimb(ctx, n[3], n[8], 13 * s, sec);
    drawLimb(ctx, n[8], n[9], 11 * s, prim);
    drawLimb(ctx, n[backArm[0]], n[backArm[1]], 11 * s, prim);
    drawLimb(ctx, n[backArm[1]], n[backArm[2]], 10 * s, sec);

    // 3. Front Leg
    drawLimb(ctx, n[3], n[10], 13 * s, sec);
    drawLimb(ctx, n[10], n[11], 11 * s, prim);

    // 4. Sculpted Hero Torso + Emblem!
    const torsoAng = Math.atan2(n[1].y - n[3].y, n[1].x - n[3].x) + Math.PI * 0.5;
    ctx.save();
    ctx.translate((n[2].x + n[3].x) * 0.5, (n[2].y + n[3].y) * 0.5 - 4 * s);
    ctx.rotate(torsoAng);
    ctx.fillStyle = prim;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-16 * s, -20 * s);
    ctx.lineTo(16 * s, -20 * s);
    ctx.lineTo(12 * s, 18 * s);
    ctx.lineTo(-12 * s, 18 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Belt
    ctx.fillStyle = sec;
    ctx.fillRect(-12 * s, 10 * s, 24 * s, 7 * s);
    ctx.strokeRect(-12 * s, 10 * s, 24 * s, 7 * s);

    // Chest Emblem
    drawEmblem(ctx, cfg.emblem, 0, -5 * s, 8.5 * s, acc, sec);
    ctx.restore();

    // 5. Front Arm & Hand
    drawLimb(ctx, n[frontArm[0]], n[frontArm[1]], 11 * s, prim);
    drawLimb(ctx, n[frontArm[1]], n[frontArm[2]], 10 * s, sec);

    // 6. Hero Head & Iconic Mask/Helmet!
    const headAng = Math.atan2(n[0].y - n[1].y, n[0].x - n[1].x) + Math.PI * 0.5;
    ctx.save();
    ctx.translate(n[0].x, n[0].y);
    ctx.rotate(headAng);
    drawHeadMask(ctx, cfg.mask, 15 * s, prim, sec, acc, h.facing);
    ctx.restore();

    // 7. Vibranium Shield Guard Arc
    if (h.shieldGuardTimer > 0) {
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(h.chest.x, h.chest.y, 44 * s, h.facing > 0 ? -1.0 : Math.PI - 1.0, h.facing > 0 ? 1.0 : Math.PI + 1.0);
      ctx.stroke();
      ctx.restore();
    }

    // 8. Ice Block Freeze Overlay
    if (h.iceTimer > 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(103, 232, 249, 0.48)';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(h.chest.x - 36 * s, h.head.y - 22 * s, 72 * s, 118 * s, 10);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 9. Dizzy KO Stars
    if (h.koTimer > 0) {
      for (let i = 0; i < 3; i++) {
        const a = time * 5 + i * (Math.PI * 2 / 3);
        drawStar(ctx, h.head.x + Math.cos(a) * 24 * s, h.head.y - 24 * s + Math.sin(a) * 7, 5, 8, 3.5, '#facc15');
      }
    }

    // 10. Selection / Possessed Reticle + Nameplate & HP bar
    if (isPossessed || isSelected || h.isBoss || h.hp < h.maxHp) {
      const topY = h.head.y - 30 * s;
      if (isPossessed || isSelected) {
        ctx.strokeStyle = isPossessed ? '#4ade80' : '#facc15';
        ctx.lineWidth = 3;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(h.chest.x, h.chest.y - 6 * s, 48 * s, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      // Team indicator + Name
      const badgeColor = h.team === 'hero' ? '#2563eb' : (h.team === 'villain' ? '#dc2626' : '#64748b');
      ctx.font = '900 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const label = (isPossessed ? '🎮 ' : '') + h.name;
      const tw = ctx.measureText(label).width + 16;
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.roundRect(h.head.x - tw * 0.5, topY - 18, tw, 18, 6);
      ctx.fill();
      ctx.strokeStyle = badgeColor;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(label, h.head.x, topY - 5);

      // HP Bar when damaged or Boss
      if (h.hp < h.maxHp || h.isBoss) {
        const bw = h.isBoss ? 84 : 54;
        const pct = Math.max(0, h.hp / h.maxHp);
        ctx.fillStyle = INK;
        ctx.fillRect(h.head.x - bw * 0.5, topY + 3, bw, 7);
        ctx.fillStyle = h.team === 'villain' ? '#ef4444' : '#22c55e';
        ctx.fillRect(h.head.x - bw * 0.5 + 1, topY + 4, (bw - 2) * pct, 5);
      }
    }

    if (h.frozen) {
      ctx.fillStyle = '#38bdf8';
      ctx.font = '900 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🧊 FROZEN', h.head.x, h.head.y - 42 * s);
    }

    ctx.restore();
  }

  _drawBeamsAndLightning(ctx, world) {
    ctx.save();
    for (const b of world.beams) {
      const alpha = Math.max(0, b.life / b.maxLife);
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';
      // Outer energy glow
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.width * (0.7 + alpha * 0.6);
      ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
      // White hot core
      ctx.strokeStyle = b.core;
      ctx.lineWidth = b.width * 0.42;
      ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
    }

    for (const arc of world.lightningArcs) {
      const alpha = Math.max(0, arc.life / arc.maxLife);
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = arc.color;
      ctx.lineWidth = 8;
      ctx.beginPath();
      arc.pts.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawProjectiles(ctx, world) {
    ctx.save();
    for (const pr of world.projectiles) {
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(pr.x, pr.y, 2, pr.x, pr.y, pr.r * 2.1);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.45, pr.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r * 2.1, 0, Math.PI * 2); ctx.fill();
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
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();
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
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.5;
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
      const popScale = (t < 0.18 ? 0.5 + (t / 0.18) * 0.65 : 1.15 - (t - 0.18) * 0.25) * pp.scale;
      const alpha = pp.life < 0.2 ? pp.life / 0.2 : 1;
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.translate(pp.x, pp.y);
      ctx.rotate(pp.rot);
      ctx.scale(popScale, popScale);

      // Comic jagged starburst behind text
      drawStar(ctx, 0, 0, 9, 44, 27, pp.color, INK, 3.5);
      ctx.font = '900 22px Impact, "Arial Black", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 5;
      ctx.strokeStyle = INK;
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
    ctx.globalAlpha = Math.min(0.45, world.speedLines);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + world.time * 0.6;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 560, cy + Math.sin(a) * 340);
      ctx.lineTo(cx + Math.cos(a) * 950, cy + Math.sin(a) * 600);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawInteractionOverlays(ctx, world, uiState) {
    if (uiState.dragLine) {
      const dl = uiState.dragLine;
      ctx.save();
      ctx.strokeStyle = dl.color || '#facc15';
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.moveTo(dl.x1, dl.y1);
      ctx.lineTo(dl.x2, dl.y2);
      ctx.stroke();
      ctx.fillStyle = dl.color || '#facc15';
      ctx.beginPath();
      ctx.arc(dl.x2, dl.y2, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

// ---------- SHARED HERO DRAWING PRIMITIVES (Also used by Hero Forge live preview!) ----------
function drawLimb(ctx, a, b, width, color) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = width + 5;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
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
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

function drawEmblem(ctx, style, x, y, r, acc, sec) {
  if (!style || style === 'none') return;
  ctx.save();
  ctx.translate(x, y);
  if (style === 'arc') {
    ctx.fillStyle = acc;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2); ctx.fill();
  } else if (style === 'star') {
    drawStar(ctx, 0, 0, 5, r * 0.9, r * 0.4, acc, INK, 1.8);
  } else if (style === 'bolt') {
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(2, -r); ctx.lineTo(-r * 0.6, 1); ctx.lineTo(0, 1);
    ctx.lineTo(-2, r); ctx.lineTo(r * 0.6, -1); ctx.lineTo(0, -1);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (style === 'spider' || style === 'fang') {
    ctx.fillStyle = style === 'fang' ? acc : INK;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.4, r * 0.58, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = style === 'fang' ? acc : INK;
    ctx.lineWidth = 2;
    for (const s of [-1, 1]) {
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(0, i * 2);
        ctx.lineTo(s * r * 0.95, i * r * 0.6);
        ctx.stroke();
      }
    }
  } else if (style === 'frost') {
    ctx.strokeStyle = acc;
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 3; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath(); ctx.moveTo(-r * 0.85, 0); ctx.lineTo(r * 0.85, 0); ctx.stroke();
    }
  } else if (style === 'portal') {
    ctx.strokeStyle = acc;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.75, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = acc;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.85); ctx.lineTo(r * 0.8, 0); ctx.lineTo(0, r * 0.85); ctx.lineTo(-r * 0.8, 0);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

function drawHeadMask(ctx, style, r, prim, sec, acc, facing) {
  ctx.fillStyle = style === 'brute' ? prim : (style === 'dummy' ? '#facc15' : prim);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const fx = facing * r * 0.28;

  if (style === 'spider') {
    // Iconic angular Spider-Verse lenses!
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(fx - 4, -2);
    ctx.lineTo(fx + facing * 10, -7);
    ctx.lineTo(fx + facing * 8, 2);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (style === 'iron') {
    // Gold faceplate + glowing eyes
    ctx.fillStyle = sec;
    ctx.beginPath();
    ctx.roundRect(fx - r * 0.45, -r * 0.55, r * 0.9, r * 1.1, 4);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = acc;
    ctx.fillRect(fx - 2, -r * 0.2, facing * 8, 4);
  } else if (style === 'winged') {
    // Norse winged helmet
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath(); ctx.arc(0, -r * 0.15, r * 0.96, Math.PI, 0); ctx.fill(); ctx.stroke();
    // Side wing
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(-facing * r * 0.4, -r * 0.2);
    ctx.lineTo(-facing * r * 1.35, -r * 0.95);
    ctx.lineTo(-facing * r * 0.9, r * 0.1);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = acc;
    ctx.beginPath(); ctx.arc(fx + facing * 3, -1, 3, 0, Math.PI * 2); ctx.fill();
  } else if (style === 'brute') {
    // Jagged dark hair + fierce brow
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, -r * 0.22, r * 0.96, Math.PI * 1.05, -0.05);
    ctx.fill();
    ctx.fillStyle = acc;
    ctx.fillRect(fx, -3, facing * 7, 3.5);
  } else if (style === 'visor' || style === 'bot') {
    // Glowing Laser / Drone Visor
    ctx.fillStyle = acc;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.fillRect(fx - r * 0.35, -4, r * 0.95, 7);
    ctx.strokeRect(fx - r * 0.35, -4, r * 0.95, 7);
  } else if (style === 'symbiote') {
    // Fierce curved white symbiote eye & fangs
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(fx - 3, 1);
    ctx.quadraticCurveTo(fx + facing * 6, -11, fx + facing * 12, -3);
    ctx.lineTo(fx + facing * 5, 2);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(fx - 2, 6);
    ctx.lineTo(fx + facing * 10, 5);
    ctx.lineTo(fx + facing * 6, 10);
    ctx.closePath();
    ctx.fill();
  } else if (style === 'dummy') {
    // Crash test quadrant symbol
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r * 0.88, 0, Math.PI * 0.5); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r * 0.88, Math.PI, Math.PI * 1.5); ctx.fill();
  } else {
    // Classic Hero Mask / Cowl
    ctx.fillStyle = acc;
    ctx.fillRect(fx - 1, -4, facing * 8, 4.5);
    if (style === 'cowl') {
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 10px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('★', 0, -r * 0.32);
    }
  }
}

// Live animated Hero Forge Preview Renderer
export function renderHeroPreview(ctx, w, h, cfg, time) {
  ctx.clearRect(0, 0, w, h);
  const grad = ctx.createRadialGradient(w * 0.5, h * 0.45, 16, w * 0.5, h * 0.5, w * 0.7);
  grad.addColorStop(0, '#1e3a8a');
  grad.addColorStop(1, '#0b1020');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle sunburst rays
  ctx.save();
  ctx.translate(w * 0.5, h * 0.52);
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.12)';
  ctx.lineWidth = 10;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + time * 0.3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 180, Math.sin(a) * 180);
    ctx.stroke();
  }
  ctx.restore();

  const cx = w * 0.5;
  const cy = h * 0.56 + Math.sin(time * 3.5) * 4;
  const s = (cfg.scale || 1) * 1.18;

  const head = { x: cx, y: cy - 52 * s };
  const neck = { x: cx, y: cy - 35 * s };
  const chest = { x: cx, y: cy - 18 * s };
  const pelvis = { x: cx, y: cy + 8 * s };
  const lElb = { x: cx - 22 * s, y: cy - 12 * s };
  const lHnd = { x: cx - 32 * s, y: cy + 6 * s + Math.sin(time * 3) * 3 };
  const rElb = { x: cx + 22 * s, y: cy - 16 * s };
  const rHnd = { x: cx + 38 * s, y: cy - 26 * s + Math.cos(time * 3) * 3 };
  const lKnee = { x: cx - 12 * s, y: cy + 30 * s };
  const lFoot = { x: cx - 16 * s, y: cy + 54 * s };
  const rKnee = { x: cx + 12 * s, y: cy + 30 * s };
  const rFoot = { x: cx + 16 * s, y: cy + 54 * s };

  // Cape
  if (cfg.backGear === 'cape') {
    ctx.beginPath();
    ctx.moveTo(neck.x - 6 * s, neck.y);
    ctx.lineTo(cx - 44 * s + Math.sin(time * 5) * 6, cy + 44 * s);
    ctx.lineTo(cx - 10 * s + Math.sin(time * 5 + 1) * 5, cy + 48 * s);
    ctx.lineTo(chest.x + 6 * s, chest.y);
    ctx.closePath();
    ctx.fillStyle = cfg.secondaryColor;
    ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  } else if (cfg.backGear === 'wings') {
    ctx.fillStyle = cfg.accentColor;
    ctx.strokeStyle = INK; ctx.lineWidth = 3;
    for (const d of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(chest.x, chest.y);
      ctx.lineTo(chest.x + d * 52 * s, chest.y - 26 * s);
      ctx.lineTo(chest.x + d * 40 * s, chest.y + 14 * s);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
  } else if (cfg.backGear === 'jetpack') {
    ctx.fillStyle = cfg.secondaryColor;
    ctx.strokeStyle = INK; ctx.lineWidth = 3;
    ctx.fillRect(chest.x - 20 * s, chest.y - 12 * s, 14 * s, 26 * s);
    ctx.strokeRect(chest.x - 20 * s, chest.y - 12 * s, 14 * s, 26 * s);
  }

  drawLimb(ctx, pelvis, lKnee, 13 * s, cfg.secondaryColor);
  drawLimb(ctx, lKnee, lFoot, 11 * s, cfg.primaryColor);
  drawLimb(ctx, neck, lElb, 11 * s, cfg.primaryColor);
  drawLimb(ctx, lElb, lHnd, 10 * s, cfg.secondaryColor);
  drawLimb(ctx, pelvis, rKnee, 13 * s, cfg.secondaryColor);
  drawLimb(ctx, rKnee, rFoot, 11 * s, cfg.primaryColor);

  // Torso
  ctx.save();
  ctx.translate(chest.x, chest.y + 8 * s);
  ctx.fillStyle = cfg.primaryColor;
  ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-17 * s, -22 * s); ctx.lineTo(17 * s, -22 * s);
  ctx.lineTo(13 * s, 18 * s); ctx.lineTo(-13 * s, 18 * s);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = cfg.secondaryColor;
  ctx.fillRect(-13 * s, 10 * s, 26 * s, 7 * s);
  ctx.strokeRect(-13 * s, 10 * s, 26 * s, 7 * s);
  drawEmblem(ctx, cfg.emblem, 0, -5 * s, 9 * s, cfg.accentColor, cfg.secondaryColor);
  ctx.restore();

  drawLimb(ctx, neck, rElb, 11 * s, cfg.primaryColor);
  drawLimb(ctx, rElb, rHnd, 10 * s, cfg.secondaryColor);

  ctx.save();
  ctx.translate(head.x, head.y);
  drawHeadMask(ctx, cfg.mask, 16 * s, cfg.primaryColor, cfg.secondaryColor, cfg.accentColor, 1);
  ctx.restore();
}

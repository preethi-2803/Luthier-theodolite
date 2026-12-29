(function (global) {
  'use strict';

  const LG = (global.LuthierGame = global.LuthierGame || {});
  const Draw = LG.Draw;

  /**
   * Detailed acoustic workshop background renderer with offscreen canvas caching.
   * Contains:
   * - Grand stone-and-timber acoustic vaults & overhead iron trusswork
   * - Recessed subterranean acoustic resonance chasms (with riveted trusses,
   *   brass grating catwalks, wrought-iron rails, and animated rising mist)
   * - Mid-ground left & right secondary luthier/calibration benches
   * - Decorative acoustic instruments (French horn, suspended violin body,
   *   recessed cello silhouette, upright psaltery, brass chime bell array, barometer)
   */
  class WorkshopEnvironment {
    constructor(config, assets, compat) {
      this.config = config;
      this.assets = assets;
      this.compat = compat;

      // Offscreen cache dimensions with bleed margin for parallax & wide displays
      this.padX = 120;
      this.padY = 60;
      this.cacheW = config.STAGE_WIDTH + this.padX * 2;
      this.cacheH = config.STAGE_HEIGHT + this.padY * 2;

      this._cacheCanvas = null;
      this._cacheReady = false;
      this._patterns = {};

      // Animated rising acoustic mist wisps in the subterranean chasms
      this.chasmMist = this._createChasmMist(14);
      this.stats = { cacheBuilds: 0, cacheHits: 0 };
    }

    _createChasmMist(count) {
      const list = [];
      for (let i = 0; i < count; i += 1) {
        const rightSide = i >= count / 2;
        const idx = rightSide ? i - count / 2 : i;
        list.push({
          baseX: rightSide ? 920 + idx * 46 : 70 + idx * 52,
          x: rightSide ? 920 + idx * 46 : 70 + idx * 52,
          y: 455 + (idx % 3) * 28,
          rx: 42 + (idx % 3) * 18,
          ry: 16 + (idx % 2) * 8,
          speed: 9 + (idx % 4) * 3.5,
          phase: i * 0.92,
          rightSide
        });
      }
      return list;
    }

    invalidate() {
      this._cacheReady = false;
    }

    update(dt, motionScale) {
      for (let i = 0; i < this.chasmMist.length; i += 1) {
        const m = this.chasmMist[i];
        m.y -= m.speed * dt * motionScale;
        m.x = m.baseX + Math.sin(m.y * 0.04 + m.phase) * 12;
        if (m.y < 410) {
          m.y = 548 + (i % 3) * 14;
        }
      }
    }

    _ensurePatterns(ctx) {
      if (this._patterns.stoneVault) return;
      const make = (name) => {
        const tex = this.assets.getTexture(name);
        return tex ? ctx.createPattern(tex, 'repeat') : null;
      };
      this._patterns.stoneVault = make('stoneVault');
      this._patterns.wainscotWood = make('wainscotWood');
      this._patterns.benchWood = make('benchWood');
      this._patterns.spruceGrain = make('spruceGrain');
    }

    _buildCache() {
      const canvas = this.compat.createOffscreenCanvas(this.cacheW, this.cacheH);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      this._ensurePatterns(ctx);
      ctx.save();
      ctx.translate(this.padX, this.padY);

      // 1. Subterranean vaulted masonry piers & central acoustic apse arch
      this._drawVaultArchitecture(ctx);

      // 2. Deep flanking acoustic resonance chasms + catwalk trusses
      this._drawChasm(ctx, -80, 432, 468, 160, false);
      this._drawChasm(ctx, 892, 432, 468, 160, true);

      // Subtle center under-bench chasm glow & iron grate peeking between legs
      this._drawCenterChasmArch(ctx);

      // 3. Recessed cello silhouette in far-left vault alcove
      this._drawRecessedAlcove(ctx, -20, 128, 92, 290, 'left');
      this._drawRecessedAlcove(ctx, 1208, 128, 92, 290, 'right');

      // 4. Decorative acoustic instruments tucked harmoniously in mid-ground
      this._drawDecorativeInstruments(ctx);

      // 5. Secondary mid-ground luthier & calibration workbenches overlooking chasms
      this._drawSideBenchLeft(ctx);
      this._drawSideBenchRight(ctx);

      // 6. Overhead iron roof truss beam tying the workshop architecture together
      this._drawOverheadTruss(ctx);

      ctx.restore();
      this._cacheCanvas = canvas;
      this._cacheReady = true;
      this.stats.cacheBuilds += 1;
    }

    renderStatic(ctx) {
      if (!this._cacheReady || !this._cacheCanvas) {
        this._buildCache();
      }
      if (this._cacheCanvas) {
        ctx.drawImage(this._cacheCanvas, -this.padX, -this.padY);
        this.stats.cacheHits += 1;
      }
    }

    renderChasmAtmosphere(ctx, time, resonanceEnergy) {
      const pulse = 0.85 + resonanceEnergy * 0.65;

      // Soft warm-verdigris updraft glow from left & right subterranean acoustic chasms
      const leftGlow = ctx.createRadialGradient(220, 520, 16, 220, 500, 210);
      leftGlow.addColorStop(0, `rgba(92, 182, 168, ${(0.12 * pulse).toFixed(3)})`);
      leftGlow.addColorStop(0.55, `rgba(42, 92, 98, ${(0.08 * pulse).toFixed(3)})`);
      leftGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = leftGlow;
      ctx.fillRect(-40, 380, 460, 190);

      const rightGlow = ctx.createRadialGradient(1060, 520, 16, 1060, 500, 210);
      rightGlow.addColorStop(0, `rgba(218, 152, 74, ${(0.11 * pulse).toFixed(3)})`);
      rightGlow.addColorStop(0.55, `rgba(82, 128, 126, ${(0.08 * pulse).toFixed(3)})`);
      rightGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = rightGlow;
      ctx.fillRect(860, 380, 460, 190);

      // Rising translucent acoustic mist ribbons
      for (let i = 0; i < this.chasmMist.length; i += 1) {
        const m = this.chasmMist[i];
        const fade = Math.max(0, Math.min(1, (m.y - 410) / 70));
        const alpha = (0.045 + Math.sin(time * 0.9 + m.phase) * 0.015) * fade * pulse;
        if (alpha <= 0.004) continue;
        ctx.fillStyle = m.rightSide
          ? `rgba(220, 194, 152, ${alpha.toFixed(3)})`
          : `rgba(146, 216, 204, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(m.x, m.y, m.rx, m.ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    _drawVaultArchitecture(ctx) {
      // Grand central vaulted stone sound-apse behind the organ pipes & theodolite
      const apseX = 640;
      const apseR = 278;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(apseX - apseR, 420);
      ctx.lineTo(apseX - apseR, 278);
      ctx.arc(apseX, 278, apseR, Math.PI, 0, false);
      ctx.lineTo(apseX + apseR, 420);
      ctx.closePath();

      const apseGrad = ctx.createRadialGradient(apseX, 290, 40, apseX, 290, apseR);
      apseGrad.addColorStop(0, '#1e2224');
      apseGrad.addColorStop(0.68, '#15181a');
      apseGrad.addColorStop(1, '#0e1011');
      ctx.fillStyle = apseGrad;
      ctx.fill();

      // Subtle stone masonry texture inside the vaulted recess
      if (this._patterns.stoneVault) {
        ctx.save();
        ctx.clip();
        ctx.globalAlpha = 0.42;
        ctx.fillStyle = this._patterns.stoneVault;
        ctx.fillRect(apseX - apseR, 0, apseR * 2, 430);
        ctx.restore();
      }

      // Stepped stone arch voussoirs rimming the central vault
      ctx.strokeStyle = '#3b2e22';
      ctx.lineWidth = 14;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(216, 171, 91, 0.24)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      // Structural masonry pilasters flanking the central sound-apse
      [350, 912].forEach((px) => {
        const g = ctx.createLinearGradient(px, 0, px + 24, 0);
        g.addColorStop(0, '#1c1510');
        g.addColorStop(0.35, '#3b2f24');
        g.addColorStop(0.75, '#2b221a');
        g.addColorStop(1, '#140f0b');
        ctx.fillStyle = g;
        ctx.fillRect(px, 24, 24, 412);

        // Riveted brass collar bands
        [104, 248, 396].forEach((by) => {
          ctx.fillStyle = Draw.createBrassGradient(ctx, px - 2, by, px + 26, by + 10, true);
          ctx.fillRect(px - 2, by, 28, 10);
          Draw.rivet(ctx, px + 5, by + 5, 1.8);
          Draw.rivet(ctx, px + 19, by + 5, 1.8);
        });
      });
    }

    _drawChasm(ctx, x, y, w, h, isRight) {
      ctx.save();

      // Deep chasm opening silhouette behind the workbench plane
      const abyssGrad = ctx.createLinearGradient(x, y, x, y + h);
      abyssGrad.addColorStop(0, '#070a0c');
      abyssGrad.addColorStop(0.42, isRight ? '#131819' : '#0f1d22');
      abyssGrad.addColorStop(0.85, isRight ? '#2a1f16' : '#163036');
      abyssGrad.addColorStop(1, isRight ? '#3b2615' : '#193b40');
      ctx.fillStyle = abyssGrad;
      ctx.fillRect(x, y, w, h);

      // Clip inside chasm pit to render perspective masonry walls & arches
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();

      if (this._patterns.stoneVault) {
        ctx.globalAlpha = 0.34;
        ctx.fillStyle = this._patterns.stoneVault;
        ctx.fillRect(x, y, w, h);
        ctx.globalAlpha = 1;
      }

      // Descending perspective stone vault ribs receding into abyss
      const centerX = isRight ? x + w * 0.42 : x + w * 0.58;
      for (let i = 0; i < 4; i += 1) {
        const inset = i * 32;
        const archY = y + 36 + i * 24;
        const archR = Math.max(40, w * 0.42 - inset * 0.9);
        ctx.strokeStyle = `rgba(12, 16, 18, ${(0.85 - i * 0.14).toFixed(2)})`;
        ctx.lineWidth = 10 - i * 1.6;
        ctx.beginPath();
        ctx.arc(centerX, archY + archR * 0.45, archR, Math.PI, 0, false);
        ctx.stroke();

        // Faint edge catchlight from subterranean lamps
        ctx.strokeStyle = isRight
          ? `rgba(218, 164, 90, ${(0.18 - i * 0.035).toFixed(3)})`
          : `rgba(116, 215, 196, ${(0.18 - i * 0.035).toFixed(3)})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      // Cross-chasm riveted iron truss girders
      const girderY = y + 62;
      ctx.fillStyle = '#25211e';
      ctx.fillRect(x, girderY, w, 10);
      ctx.strokeStyle = '#3f362c';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let gx = x; gx < x + w; gx += 34) {
        ctx.moveTo(gx, girderY + 10);
        ctx.lineTo(gx + 17, girderY + 34);
        ctx.lineTo(gx + 34, girderY + 10);
      }
      ctx.stroke();
      ctx.fillStyle = '#1b1815';
      ctx.fillRect(x, girderY + 34, w, 6);

      // Slatted brass acoustic grating bridge lip overlooking the pit
      ctx.fillStyle = '#352618';
      ctx.fillRect(x, y, w, 10);
      ctx.strokeStyle = 'rgba(216, 171, 91, 0.35)';
      ctx.lineWidth = 1;
      for (let gx = x; gx < x + w; gx += 12) {
        ctx.beginPath();
        ctx.moveTo(gx, y);
        ctx.lineTo(gx, y + 10);
        ctx.stroke();
      }

      // Wrought-iron safety balustrade across chasm background (clear of window sill)
      const railY = y - 2;
      const railSpans = isRight
        ? [[x, x + w]]
        : [
            [x, 70],
            [356, x + w]
          ];
      railSpans.forEach(([sx, ex]) => {
        if (ex <= sx) return;
        ctx.strokeStyle = '#1f1b17';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(sx, railY - 18);
        ctx.lineTo(ex, railY - 18);
        ctx.stroke();
        ctx.lineWidth = 1.8;
        for (let px = sx + 14; px < ex; px += 26) {
          ctx.beginPath();
          ctx.moveTo(px, railY - 18);
          ctx.lineTo(px, railY + 2);
          ctx.stroke();
        }
      });

      ctx.restore();
    }

    _drawCenterChasmArch(ctx) {
      // Dark curved acoustic resonance well shadow immediately behind center plinth & legs
      ctx.save();
      const grad = ctx.createRadialGradient(640, 468, 22, 640, 488, 260);
      grad.addColorStop(0, 'rgba(28, 62, 68, 0.34)');
      grad.addColorStop(0.58, 'rgba(8, 12, 14, 0.72)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(360, 412, 560, 120);

      // Diagonal iron support brackets under the foreground workbench overhanging the chasm
      [428, 520, 760, 852].forEach((bx) => {
        ctx.strokeStyle = '#2d241c';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(bx, 520);
        ctx.lineTo(bx + (bx < 640 ? -34 : 34), 426);
        ctx.stroke();
        Draw.rivet(ctx, bx, 514, 2.5);
      });
      ctx.restore();
    }

    _drawRecessedAlcove(ctx, x, y, w, h, side) {
      ctx.save();
      ctx.fillStyle = '#121314';
      this.compat.roundedRectPath(ctx, x, y, w, h, 36);
      ctx.fill();
      ctx.strokeStyle = '#382a1e';
      ctx.lineWidth = 4;
      ctx.stroke();

      if (side === 'left') {
        // Leaning bass-viol / cello silhouette tucked in shadow alcove
        ctx.globalAlpha = 0.65;
        Draw.violinBody(ctx, x + 46, y + 195, 1.38, 0.14, '#7c4d26');
        ctx.globalAlpha = 1;
      } else {
        // Tall slender copper organ reservoir cylinder in right alcove
        ctx.fillStyle = Draw.createCopperGradient(ctx, x + 22, y + 40, x + 68, y + 40);
        this.compat.roundedRectPath(ctx, x + 22, y + 58, 46, 210, 14);
        ctx.fill();
        ctx.strokeStyle = '#2b160c';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        [96, 168, 240].forEach((ry) => {
          ctx.fillStyle = Draw.createBrassGradient(ctx, x + 19, ry, x + 71, ry + 7, true);
          ctx.fillRect(x + 19, ry, 52, 7);
        });
      }
      ctx.restore();
    }

    _drawDecorativeInstruments(ctx) {
      // 1. Mounted coiled brass French horn between window and organ pipes
      Draw.frenchHorn(ctx, 412, 198, 0.92, -0.22);

      // 2. Unfinished arched violin soundboard hanging from brass drying hook
      ctx.save();
      ctx.strokeStyle = '#b98b3e';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(410, 296);
      ctx.lineTo(410, 326);
      ctx.stroke();
      Draw.violinBody(ctx, 410, 372, 0.88, -0.05, '#d6a56d');
      ctx.restore();

      // 3. Decorative upright psaltery/zither soundbox on right mid-wall
      Draw.psaltery(ctx, 874, 196, 0.92, 0.08);

      // 4. Tiered brass acoustic chime bell array (far right below sconce)
      const rackX = 1094;
      const rackY = 236;
      ctx.fillStyle = '#4a3119';
      this.compat.roundedRectPath(ctx, rackX, rackY, 108, 8, 3);
      ctx.fill();
      ctx.strokeStyle = '#241509';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      [
        { dx: 14, r: 9, h: 24 },
        { dx: 34, r: 10.5, h: 30 },
        { dx: 54, r: 12, h: 36 },
        { dx: 74, r: 10.5, h: 30 },
        { dx: 94, r: 9, h: 24 }
      ].forEach((b) => Draw.chimeBell(ctx, rackX + b.dx, rackY + 8, b.r, b.h));

      // 5. Wall-mounted antique brass acoustic barometer / hygrometer
      Draw.gauge(ctx, 1188, 136, 20, -Math.PI * 0.3);
      ctx.fillStyle = '#3b2415';
      this.compat.roundedRectPath(ctx, 1181, 159, 14, 22, 4);
      ctx.fill();
      Draw.rivet(ctx, 1188, 170, 2.2);
    }

    _drawSideBenchLeft(ctx) {
      const bx = 44;
      const by = 436;
      const bw = 326;

      // Cast-iron legs descending into the chasm ledge
      ctx.fillStyle = '#1b1a19';
      ctx.fillRect(bx + 18, by + 16, 12, 86);
      ctx.fillRect(bx + bw - 30, by + 16, 12, 86);
      ctx.strokeStyle = '#38322c';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(bx + 24, by + 76);
      ctx.lineTo(bx + bw - 24, by + 76);
      ctx.stroke();

      // Secondary bench walnut top slab
      ctx.fillStyle = this._patterns.benchWood || '#4f3320';
      this.compat.roundedRectPath(ctx, bx, by, bw, 20, 4);
      ctx.fill();
      ctx.strokeStyle = '#1f1208';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 222, 168, 0.14)';
      ctx.fillRect(bx + 4, by + 2, bw - 8, 3);

      // Stacked spruce & maple tonewood wedges
      [
        { x: 66, y: by - 10, w: 72, h: 10, c: '#c8955c' },
        { x: 74, y: by - 19, w: 66, h: 9, c: '#d8ab72' },
        { x: 82, y: by - 27, w: 58, h: 8, c: '#a46c3a' }
      ].forEach((pl) => {
        ctx.fillStyle = pl.c;
        ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
        ctx.strokeStyle = '#3b2210';
        ctx.lineWidth = 0.9;
        ctx.strokeRect(pl.x, pl.y, pl.w, pl.h);
      });

      // Tiny wooden hand plane
      ctx.fillStyle = '#6f4222';
      this.compat.roundedRectPath(ctx, 184, by - 12, 34, 12, 3);
      ctx.fill();
      ctx.fillStyle = '#9aa6ab';
      ctx.beginPath();
      ctx.moveTo(199, by - 10);
      ctx.lineTo(205, by - 24);
      ctx.lineTo(211, by - 22);
      ctx.lineTo(204, by - 10);
      ctx.closePath();
      ctx.fill();

      // Cluster of amber & verdigris varnish apothecary bottles
      [
        { x: 258, w: 12, h: 24, c: '#c97c32' },
        { x: 276, w: 14, h: 30, c: '#4c8e82' },
        { x: 296, w: 11, h: 20, c: '#a8532c' }
      ].forEach((j) => {
        ctx.fillStyle = j.c;
        this.compat.roundedRectPath(ctx, j.x, by - j.h, j.w, j.h, 3);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 244, 214, 0.35)';
        ctx.fillRect(j.x + 2, by - j.h + 4, 2.5, j.h - 8);
        ctx.fillStyle = '#2d1c0c';
        ctx.fillRect(j.x + 2, by - j.h - 5, j.w - 4, 5);
      });

      // Small luthier wooden stool tucked slightly under left bench edge
      ctx.fillStyle = '#3b2415';
      ctx.fillRect(108, by + 48, 54, 9);
      ctx.fillRect(114, by + 56, 6, 36);
      ctx.fillRect(150, by + 56, 6, 36);
    }

    _drawSideBenchRight(ctx) {
      const bx = 910;
      const by = 436;
      const bw = 326;

      // Cast-iron legs
      ctx.fillStyle = '#1b1a19';
      ctx.fillRect(bx + 18, by + 16, 12, 86);
      ctx.fillRect(bx + bw - 30, by + 16, 12, 86);
      ctx.strokeStyle = '#38322c';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(bx + 24, by + 76);
      ctx.lineTo(bx + bw - 24, by + 76);
      ctx.stroke();

      // Right calibration bench slab
      ctx.fillStyle = this._patterns.benchWood || '#4f3320';
      this.compat.roundedRectPath(ctx, bx, by, bw, 20, 4);
      ctx.fill();
      ctx.strokeStyle = '#1f1208';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 222, 168, 0.14)';
      ctx.fillRect(bx + 4, by + 2, bw - 8, 3);

      // Stacked leather acoustic ledger books
      [
        { x: 938, y: by - 10, w: 68, h: 10, c: '#5d261e' },
        { x: 944, y: by - 19, w: 62, h: 9, c: '#1f4247' },
        { x: 940, y: by - 27, w: 58, h: 8, c: '#4c341d' }
      ].forEach((bk) => {
        ctx.fillStyle = bk.c;
        ctx.fillRect(bk.x, bk.y, bk.w, bk.h);
        ctx.fillStyle = '#d9b56c';
        ctx.fillRect(bk.x + 6, bk.y + 2, 4, bk.h - 4);
      });

      // Glass bell jar housing a brass pyramid metronome
      const mx = 1054;
      ctx.fillStyle = '#3b2415';
      ctx.beginPath();
      ctx.moveTo(mx - 12, by);
      ctx.lineTo(mx - 4, by - 36);
      ctx.lineTo(mx + 4, by - 36);
      ctx.lineTo(mx + 12, by);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#d8ab5b';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(mx, by - 4);
      ctx.lineTo(mx + 7, by - 32);
      ctx.stroke();

      ctx.fillStyle = 'rgba(218, 240, 238, 0.12)';
      ctx.strokeStyle = 'rgba(220, 242, 238, 0.42)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(mx - 22, by);
      ctx.lineTo(mx - 22, by - 36);
      ctx.arc(mx, by - 36, 22, Math.PI, 0, false);
      ctx.lineTo(mx + 22, by);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Wound copper string spool reel
      const sx = 1138;
      ctx.fillStyle = Draw.createCopperGradient(ctx, sx - 18, by - 28, sx + 18, by);
      ctx.fillRect(sx - 18, by - 24, 36, 20);
      ctx.fillStyle = '#472c18';
      ctx.fillRect(sx - 22, by - 28, 44, 5);
      ctx.fillRect(sx - 22, by - 5, 44, 5);

      // Tiny antique brass balance scale
      const bx2 = 1200;
      ctx.strokeStyle = '#c89a4d';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(bx2, by);
      ctx.lineTo(bx2, by - 40);
      ctx.moveTo(bx2 - 18, by - 38);
      ctx.lineTo(bx2 + 18, by - 38);
      ctx.stroke();
      ctx.fillStyle = '#d8ab5b';
      ctx.beginPath();
      ctx.arc(bx2 - 18, by - 20, 7, 0, Math.PI, false);
      ctx.arc(bx2 + 18, by - 20, 7, 0, Math.PI, false);
      ctx.fill();
    }

    _drawOverheadTruss(ctx) {
      // Heavy riveted wrought-iron tie beam across the upper workshop ceiling
      const ty = 22;
      ctx.fillStyle = '#1c1816';
      ctx.fillRect(-120, ty, 1520, 14);
      ctx.strokeStyle = '#3a3026';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let x = -120; x < 1400; x += 48) {
        ctx.moveTo(x, ty + 14);
        ctx.lineTo(x + 24, ty);
        ctx.lineTo(x + 48, ty + 14);
      }
      ctx.stroke();

      for (let x = -60; x < 1360; x += 96) {
        Draw.rivet(ctx, x, ty + 7, 2);
      }
    }
  }

  LG.WorkshopEnvironment = WorkshopEnvironment;
})(window);

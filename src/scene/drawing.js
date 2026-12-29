(function (global) {
  'use strict';

  const LG = (global.LuthierGame = global.LuthierGame || {});

  /**
   * Reusable procedural steampunk & luthier vector drawing helpers.
   */
  const Draw = {
    createBrassGradient(ctx, x1, y1, x2, y2, darkEdge) {
      const g = ctx.createLinearGradient(x1, y1, x2, y2);
      g.addColorStop(0, darkEdge ? '#4a3113' : '#7b5521');
      g.addColorStop(0.28, '#d9ab59');
      g.addColorStop(0.5, '#f6db96');
      g.addColorStop(0.75, '#a87731');
      g.addColorStop(1, '#4c3212');
      return g;
    },

    createCopperGradient(ctx, x1, y1, x2, y2) {
      const g = ctx.createLinearGradient(x1, y1, x2, y2);
      g.addColorStop(0, '#4f2616');
      g.addColorStop(0.32, '#c8774b');
      g.addColorStop(0.54, '#e7a47b');
      g.addColorStop(0.78, '#914d2e');
      g.addColorStop(1, '#472112');
      return g;
    },

    createSteelGradient(ctx, x1, y1, x2, y2) {
      const g = ctx.createLinearGradient(x1, y1, x2, y2);
      g.addColorStop(0, '#3e4548');
      g.addColorStop(0.35, '#9ea9ae');
      g.addColorStop(0.52, '#dce4e6');
      g.addColorStop(0.8, '#6a7579');
      g.addColorStop(1, '#2f3538');
      return g;
    },

    rivet(ctx, x, y, r) {
      const radius = r || 2.5;
      const g = ctx.createRadialGradient(x - radius * 0.35, y - radius * 0.35, radius * 0.1, x, y, radius);
      g.addColorStop(0, '#f9e5a8');
      g.addColorStop(0.55, '#b8863c');
      g.addColorStop(1, '#3d280d');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    },

    /**
     * Precision spoked brass clockwork gear.
     */
    gear(ctx, opts) {
      const {
        x,
        y,
        outerR,
        teeth,
        angle,
        innerR = outerR * 0.72,
        hubR = outerR * 0.24,
        spokes = 5,
        fill = null,
        stroke = '#2b1b0a',
        alpha = 1
      } = opts;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle || 0);
      ctx.globalAlpha = alpha;

      const rootR = outerR * 0.87;
      const step = (Math.PI * 2) / teeth;

      // Outer toothed contour
      ctx.beginPath();
      for (let i = 0; i < teeth; i += 1) {
        const a0 = i * step;
        const a1 = a0 + step * 0.18;
        const a2 = a0 + step * 0.32;
        const a3 = a0 + step * 0.62;
        const a4 = a0 + step * 0.76;

        if (i === 0) {
          ctx.moveTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
        } else {
          ctx.lineTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
        }
        ctx.lineTo(Math.cos(a1) * rootR, Math.sin(a1) * rootR);
        ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
        ctx.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
        ctx.lineTo(Math.cos(a4) * rootR, Math.sin(a4) * rootR);
      }
      ctx.closePath();

      // Carve hollow window between innerR and hubR using evenodd fill
      if (spokes > 0 && innerR > hubR + 4) {
        const holeStep = (Math.PI * 2) / spokes;
        const pad = 0.18;
        for (let s = 0; s < spokes; s += 1) {
          const sa = s * holeStep + pad;
          const ea = (s + 1) * holeStep - pad;
          ctx.moveTo(Math.cos(sa) * innerR, Math.sin(sa) * innerR);
          ctx.arc(0, 0, innerR, sa, ea, false);
          ctx.arc(0, 0, hubR + 4, ea, sa, true);
          ctx.closePath();
        }
      }

      ctx.fillStyle = fill || Draw.createBrassGradient(ctx, -outerR, -outerR, outerR, outerR, true);
      ctx.fill('evenodd');
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = stroke;
      ctx.stroke();

      // Center rim bevel
      ctx.beginPath();
      ctx.arc(0, 0, innerR * 0.98, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 232, 170, 0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Axle nut
      ctx.beginPath();
      ctx.arc(0, 0, hubR * 0.65, 0, Math.PI * 2);
      ctx.fillStyle = '#4e3516';
      ctx.fill();
      ctx.strokeStyle = '#d4a657';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      Draw.rivet(ctx, 0, 0, Math.max(2, hubR * 0.28));
      ctx.restore();
    },

    /**
     * Etched violin-style acoustic f-hole.
     */
    fHole(ctx, x, y, scale, flip) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(flip ? -scale : scale, scale);
      ctx.fillStyle = '#1b0f08';
      ctx.strokeStyle = '#d9ab64';
      ctx.lineWidth = 0.8;

      ctx.beginPath();
      ctx.moveTo(3, -18);
      ctx.bezierCurveTo(-2, -16, -2, -4, 0, 0);
      ctx.bezierCurveTo(2, 5, 2, 16, -3, 18);
      ctx.bezierCurveTo(-1, 12, -3, 4, -3, 0);
      ctx.bezierCurveTo(-3, -6, 0, -14, 3, -18);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.arc(3.5, -17.5, 2.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(-3.5, 17.5, 2.8, 0, Math.PI * 2);
      ctx.fill();

      // Delicate inner notch
      ctx.fillRect(-5, -0.8, 4, 1.6);
      ctx.restore();
    },

    /**
     * Graduated vernier brass ring with etched degree marks.
     */
    graduatedRing(ctx, cx, cy, outerR, innerR, rotation, ticks) {
      ctx.save();
      ctx.translate(cx, cy);

      // Ring body
      ctx.beginPath();
      ctx.arc(0, 0, outerR, 0, Math.PI * 2);
      ctx.arc(0, 0, innerR, 0, Math.PI * 2, true);
      ctx.closePath();
      ctx.fillStyle = Draw.createBrassGradient(ctx, -outerR, -outerR, outerR, outerR, false);
      ctx.fill('evenodd');

      ctx.strokeStyle = '#3b260c';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, outerR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, innerR, 0, Math.PI * 2);
      ctx.stroke();

      // Specular bevel line
      ctx.strokeStyle = 'rgba(255, 240, 198, 0.52)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, outerR - 2.2, 0, Math.PI * 2);
      ctx.stroke();

      // Degree tick marks
      const count = ticks || 72;
      ctx.save();
      ctx.rotate(rotation || 0);
      for (let i = 0; i < count; i += 1) {
        const a = (i / count) * Math.PI * 2;
        const major = i % 6 === 0;
        const mid = i % 3 === 0;
        const r0 = innerR + 1.5;
        const r1 = major ? outerR - 2.5 : mid ? innerR + (outerR - innerR) * 0.62 : innerR + (outerR - innerR) * 0.4;
        ctx.strokeStyle = major ? '#231607' : 'rgba(35, 22, 7, 0.72)';
        ctx.lineWidth = major ? 1.5 : 0.9;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
        ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
        ctx.stroke();
      }
      ctx.restore();

      ctx.restore();
    },

    /**
     * Analog brass pressure/resonance gauge mounted on pipes.
     */
    gauge(ctx, x, y, r, needleAngle) {
      ctx.save();
      ctx.translate(x, y);

      // Outer bezel shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
      ctx.beginPath();
      ctx.arc(2, 3, r + 3, 0, Math.PI * 2);
      ctx.fill();

      // Brass bezel
      ctx.fillStyle = Draw.createBrassGradient(ctx, -r, -r, r, r, true);
      ctx.beginPath();
      ctx.arc(0, 0, r + 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2d1c0a';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Cream dial face
      ctx.fillStyle = '#ead9b7';
      ctx.beginPath();
      ctx.arc(0, 0, r - 2, 0, Math.PI * 2);
      ctx.fill();

      // Ticks
      for (let i = 0; i <= 10; i += 1) {
        const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
        const r0 = r - 7;
        const r1 = r - 3;
        ctx.strokeStyle = i >= 8 ? '#8c2f23' : '#2a2016';
        ctx.lineWidth = i % 2 === 0 ? 1.4 : 0.8;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
        ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
        ctx.stroke();
      }

      // Needle
      ctx.save();
      ctx.rotate(needleAngle);
      ctx.strokeStyle = '#1f1510';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(r - 6, 0);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#9c6f2f';
      ctx.beginPath();
      ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
      ctx.fill();

      // Glass sheen
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, r - 4, -Math.PI * 0.85, -Math.PI * 0.4);
      ctx.stroke();

      ctx.restore();
    },

    /**
     * Victorian riveted corner filigree bracket for the canvas frame.
     */
    cornerBracket(ctx, x, y, sx, sy) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(sx, sy);

      ctx.fillStyle = Draw.createBrassGradient(ctx, 0, 0, 56, 56, true);
      ctx.strokeStyle = '#241608';
      ctx.lineWidth = 1.2;

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(66, 0);
      ctx.lineTo(54, 12);
      ctx.lineTo(24, 12);
      ctx.quadraticCurveTo(12, 12, 12, 24);
      ctx.lineTo(12, 54);
      ctx.lineTo(0, 66);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Subtle inner scroll accent
      ctx.strokeStyle = 'rgba(255, 236, 178, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(6, 48);
      ctx.lineTo(6, 18);
      ctx.quadraticCurveTo(6, 6, 18, 6);
      ctx.lineTo(48, 6);
      ctx.stroke();

      Draw.rivet(ctx, 9, 9, 3);
      Draw.rivet(ctx, 42, 6.5, 2.1);
      Draw.rivet(ctx, 6.5, 42, 2.1);
      ctx.restore();
    },

    /**
     * Decorative suspended violin/cello soundboard body (carved bouts + f-holes + scroll).
     */
    violinBody(ctx, x, y, scale, rotation, tintHex) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rotation || 0);
      ctx.scale(scale || 1, scale || 1);

      // Soft shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.beginPath();
      ctx.ellipse(4, 18, 22, 34, 0, 0, Math.PI * 2);
      ctx.fill();

      // Neck & scroll
      ctx.fillStyle = '#3a2214';
      ctx.fillRect(-3.5, -52, 7, 36);
      ctx.beginPath();
      ctx.arc(0, -54, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d4a657';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Tuning pegs
      ctx.fillStyle = '#1b1109';
      ctx.fillRect(-10, -49, 20, 2.2);
      ctx.fillRect(-9, -43, 18, 2.2);

      // Upper & lower violin bouts
      const bodyGrad = ctx.createLinearGradient(-24, -10, 24, 38);
      bodyGrad.addColorStop(0, tintHex || '#cf9a62');
      bodyGrad.addColorStop(0.55, '#9d6634');
      bodyGrad.addColorStop(1, '#583416');
      ctx.fillStyle = bodyGrad;
      ctx.strokeStyle = '#2d190b';
      ctx.lineWidth = 1.6;

      ctx.beginPath();
      ctx.moveTo(0, -22);
      ctx.bezierCurveTo(22, -22, 22, 0, 12, 6);
      ctx.bezierCurveTo(8, 9, 10, 14, 16, 18);
      ctx.bezierCurveTo(28, 26, 26, 52, 0, 52);
      ctx.bezierCurveTo(-26, 52, -28, 26, -16, 18);
      ctx.bezierCurveTo(-10, 14, -8, 9, -12, 6);
      ctx.bezierCurveTo(-22, 0, -22, -22, 0, -22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Subtle inner purfling border
      ctx.strokeStyle = 'rgba(35, 20, 10, 0.55)';
      ctx.lineWidth = 0.9;
      ctx.save();
      ctx.scale(0.86, 0.9);
      ctx.translate(0, 2.2);
      ctx.stroke();
      ctx.restore();

      // Paired f-holes
      Draw.fHole(ctx, -9, 22, 0.55, false);
      Draw.fHole(ctx, 9, 22, 0.55, true);

      // Fingerboard & tailpiece
      ctx.fillStyle = '#1d140f';
      ctx.fillRect(-3.2, -32, 6.4, 38);
      ctx.beginPath();
      ctx.moveTo(-4, 34);
      ctx.lineTo(4, 34);
      ctx.lineTo(2, 50);
      ctx.lineTo(-2, 50);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    },

    /**
     * Decorative coiled brass French horn / acoustic collector horn.
     */
    frenchHorn(ctx, x, y, scale, rotation) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rotation || 0);
      ctx.scale(scale || 1, scale || 1);

      // Drop shadow
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(3, 4, 24, 0, Math.PI * 2);
      ctx.stroke();

      // Outer coiled brass tubing
      ctx.strokeStyle = Draw.createBrassGradient(ctx, -28, -28, 28, 28, false);
      ctx.lineWidth = 8.5;
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#3b240b';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, 28.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 19.8, 0, Math.PI * 2);
      ctx.stroke();

      // Inner loop
      ctx.strokeStyle = Draw.createBrassGradient(ctx, -14, -14, 14, 14, true);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(2, -1, 13, 0, Math.PI * 2);
      ctx.stroke();

      // Flared bell
      ctx.fillStyle = Draw.createBrassGradient(ctx, 10, 8, 44, 38, false);
      ctx.beginPath();
      ctx.moveTo(14, 16);
      ctx.quadraticCurveTo(30, 18, 42, 4);
      ctx.quadraticCurveTo(46, 22, 34, 38);
      ctx.quadraticCurveTo(18, 30, 10, 22);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#2d1c0a';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Bell interior dark throat
      ctx.fillStyle = '#3a220b';
      ctx.beginPath();
      ctx.ellipse(37, 21, 5, 13, 0.42, 0, Math.PI * 2);
      ctx.fill();

      // Valve keys
      ctx.fillStyle = '#e7c375';
      [-6, 0, 6].forEach((vx) => {
        ctx.fillRect(vx - 1.5, -18, 3, 14);
      });
      ctx.restore();
    },

    /**
     * Decorative upright wooden psaltery / zither soundbox with taut diagonal strings.
     */
    psaltery(ctx, x, y, scale, rotation) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rotation || 0);
      ctx.scale(scale || 1, scale || 1);

      // Shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
      ctx.beginPath();
      ctx.moveTo(-26, -34);
      ctx.lineTo(28, -16);
      ctx.lineTo(28, 36);
      ctx.lineTo(-26, 36);
      ctx.closePath();
      ctx.fill();

      // Soundboard trapezoid
      const g = ctx.createLinearGradient(-28, -36, 26, 34);
      g.addColorStop(0, '#c8955c');
      g.addColorStop(0.6, '#93602f');
      g.addColorStop(1, '#583516');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#2b180b';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-28, -36);
      ctx.lineTo(24, -18);
      ctx.lineTo(24, 34);
      ctx.lineTo(-28, 34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Circular rosette soundhole
      ctx.fillStyle = '#211309';
      ctx.beginPath();
      ctx.arc(-4, 6, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d9ab59';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Diagonal strings + tuning pins
      ctx.strokeStyle = 'rgba(245, 224, 168, 0.8)';
      ctx.lineWidth = 0.85;
      for (let i = 0; i < 8; i += 1) {
        const y0 = -28 + i * 7.6;
        const y1 = -12 + i * 5.6;
        ctx.beginPath();
        ctx.moveTo(-22, y0);
        ctx.lineTo(18, y1);
        ctx.stroke();
        Draw.rivet(ctx, -23, y0, 1.3);
        Draw.rivet(ctx, 19, y1, 1.3);
      }

      ctx.restore();
    },

    /**
     * Tiered brass acoustic chime bell hung on a crossbar.
     */
    chimeBell(ctx, x, y, radius, height) {
      ctx.save();
      ctx.translate(x, y);

      // Suspension chain/rod
      ctx.strokeStyle = '#8b6327';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 10);
      ctx.stroke();

      // Flared bell silhouette
      ctx.fillStyle = Draw.createBrassGradient(ctx, -radius, 10, radius, 10 + height, false);
      ctx.strokeStyle = '#2c1b09';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-radius * 0.42, 12);
      ctx.quadraticCurveTo(-radius * 0.52, 10 + height * 0.65, -radius, 10 + height);
      ctx.lineTo(radius, 10 + height);
      ctx.quadraticCurveTo(radius * 0.52, 10 + height * 0.65, radius * 0.42, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Lip rim & tiny clapper
      ctx.fillStyle = '#3b240b';
      ctx.beginPath();
      ctx.ellipse(0, 10 + height, radius, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f3d48b';
      ctx.beginPath();
      ctx.arc(0, 12 + height, Math.max(1.8, radius * 0.2), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    },

    /**
     * Riveted iron C-clamp gripping a workbench lip.
     */
    cClamp(ctx, x, y, scale) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale || 1, scale || 1);

      ctx.strokeStyle = Draw.createSteelGradient(ctx, -14, -10, 14, 28);
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(8, -12);
      ctx.lineTo(-10, -12);
      ctx.lineTo(-10, 24);
      ctx.lineTo(10, 24);
      ctx.stroke();

      // Threaded brass spindle
      ctx.fillStyle = Draw.createBrassGradient(ctx, 2, 14, 8, 42, true);
      ctx.fillRect(3, 14, 5, 28);
      ctx.fillStyle = '#d9ab59';
      ctx.fillRect(-5, 38, 21, 3.8);
      Draw.rivet(ctx, -5, 40, 2);
      Draw.rivet(ctx, 16, 40, 2);
      ctx.restore();
    }
  };

  LG.Draw = Draw;
})(window);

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
    }
  };

  LG.Draw = Draw;
})(window);

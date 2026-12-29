(function (global) {
  'use strict';

  const LG = (global.LuthierGame = global.LuthierGame || {});

  /**
   * Browser compatibility checks and lightweight Canvas 2D helpers.
   * Ensures graceful behavior across Chromium, Firefox, Safari, and older runtimes.
   */
  function detectCapabilities() {
    const testCanvas = document.createElement('canvas');
    const hasCanvas = !!(testCanvas && typeof testCanvas.getContext === 'function');
    let has2D = false;
    if (hasCanvas) {
      try {
        has2D = !!testCanvas.getContext('2d');
      } catch (_) {
        has2D = false;
      }
    }

    const audioCtor = global.AudioContext || global.webkitAudioContext || null;
    const reducedMotion =
      typeof global.matchMedia === 'function'
        ? global.matchMedia('(prefers-reduced-motion: reduce)').matches
        : false;

    const nowAvailable =
      typeof global.performance !== 'undefined' && typeof global.performance.now === 'function';

    return Object.freeze({
      canvas: hasCanvas,
      canvas2d: has2D,
      requestAnimationFrame: typeof global.requestAnimationFrame === 'function',
      resizeObserver: typeof global.ResizeObserver === 'function',
      pointerEvents: typeof global.PointerEvent !== 'undefined',
      webAudio: !!audioCtor,
      audioContextCtor: audioCtor,
      devicePixelRatio: Math.max(1, Number(global.devicePixelRatio) || 1),
      reducedMotion: !!reducedMotion,
      performanceNow: nowAvailable
    });
  }

  /**
   * Cross-browser rounded rectangle path helper (works even where ctx.roundRect is absent).
   */
  function roundedRectPath(ctx, x, y, w, h, r) {
    const radius = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  /**
   * Monotonic timestamp in milliseconds with Date.now fallback.
   */
  function nowMs() {
    if (typeof global.performance !== 'undefined' && typeof global.performance.now === 'function') {
      return global.performance.now();
    }
    return Date.now();
  }

  /**
   * Safe requestAnimationFrame / cancelAnimationFrame wrappers.
   */
  const raf =
    typeof global.requestAnimationFrame === 'function'
      ? (cb) => global.requestAnimationFrame(cb)
      : (cb) => global.setTimeout(() => cb(nowMs()), 1000 / 60);

  const caf =
    typeof global.cancelAnimationFrame === 'function'
      ? (id) => global.cancelAnimationFrame(id)
      : (id) => global.clearTimeout(id);

  /**
   * Safe offscreen canvas creator (uses standard <canvas> for broadest compatibility).
   */
  function createOffscreenCanvas(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width));
    canvas.height = Math.max(1, Math.round(height));
    return canvas;
  }

  LG.compat = {
    detectCapabilities,
    roundedRectPath,
    nowMs,
    raf,
    caf,
    createOffscreenCanvas
  };
})(window);

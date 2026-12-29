(function (global) {
  'use strict';

  const LG = (global.LuthierGame = global.LuthierGame || {});

  /**
   * Responsive, HiDPI-aware Canvas viewport manager.
   * Fits a virtual logical stage (1280x720) inside any screen aspect ratio using
   * "contain" scaling for interactive/HUD elements while exposing the full visible
   * logical bounds so the workshop backdrop renders seamlessly edge-to-edge.
   */
  class ViewportManager {
    constructor(canvas, container, config) {
      this.canvas = canvas;
      this.container = container;
      this.stageWidth = config.STAGE_WIDTH;
      this.stageHeight = config.STAGE_HEIGHT;
      this.maxDpr = config.MAX_DPR;

      this.cssWidth = this.stageWidth;
      this.cssHeight = this.stageHeight;
      this.dpr = 1;
      this.pixelWidth = this.stageWidth;
      this.pixelHeight = this.stageHeight;

      this.scale = 1;
      this.offsetX = 0;
      this.offsetY = 0;

      // Full visible area expressed in virtual logical coordinates
      this.visibleLeft = 0;
      this.visibleTop = 0;
      this.visibleRight = this.stageWidth;
      this.visibleBottom = this.stageHeight;
      this.visibleWidth = this.stageWidth;
      this.visibleHeight = this.stageHeight;

      this.ctx = canvas.getContext('2d', { alpha: false });
      this.resize();
    }

    resize() {
      const rect = this.container
        ? this.container.getBoundingClientRect()
        : { width: global.innerWidth, height: global.innerHeight };

      const w = Math.max(1, Math.floor(rect.width || global.innerWidth || this.stageWidth));
      const h = Math.max(1, Math.floor(rect.height || global.innerHeight || this.stageHeight));
      const dpr = Math.min(this.maxDpr, Math.max(1, Number(global.devicePixelRatio) || 1));

      this.cssWidth = w;
      this.cssHeight = h;
      this.dpr = dpr;
      this.pixelWidth = Math.max(1, Math.round(w * dpr));
      this.pixelHeight = Math.max(1, Math.round(h * dpr));

      if (this.canvas.width !== this.pixelWidth || this.canvas.height !== this.pixelHeight) {
        this.canvas.width = this.pixelWidth;
        this.canvas.height = this.pixelHeight;
      }

      // Fit logical stage inside viewport while keeping everything crisp and centered
      const scaleX = w / this.stageWidth;
      const scaleY = h / this.stageHeight;
      this.scale = Math.min(scaleX, scaleY);
      this.offsetX = (w - this.stageWidth * this.scale) * 0.5;
      this.offsetY = (h - this.stageHeight * this.scale) * 0.5;

      // Compute visible virtual bounds so backgrounds bleed edge-to-edge cleanly
      this.visibleLeft = -this.offsetX / this.scale;
      this.visibleTop = -this.offsetY / this.scale;
      this.visibleRight = this.visibleLeft + w / this.scale;
      this.visibleBottom = this.visibleTop + h / this.scale;
      this.visibleWidth = w / this.scale;
      this.visibleHeight = h / this.scale;
    }

    beginFrame() {
      const ctx = this.ctx;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.imageSmoothingEnabled = true;
      if ('imageSmoothingQuality' in ctx) {
        ctx.imageSmoothingQuality = 'high';
      }

      // Apply stage transform so all scene drawing operates in 1280x720 virtual coords
      ctx.save();
      ctx.translate(this.offsetX, this.offsetY);
      ctx.scale(this.scale, this.scale);
      return ctx;
    }

    endFrame() {
      this.ctx.restore();
    }

    /**
     * Converts client (viewport) coordinates into virtual logical coordinates.
     */
    clientToStage(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const localX = clientX - rect.left;
      const localY = clientY - rect.top;
      return {
        x: (localX - this.offsetX) / this.scale,
        y: (localY - this.offsetY) / this.scale
      };
    }

    /**
     * Returns normalized pointer coordinates relative to stage center (-1..1).
     */
    normalizeStagePoint(stageX, stageY) {
      const nx = (stageX - this.stageWidth * 0.5) / (this.stageWidth * 0.5);
      const ny = (stageY - this.stageHeight * 0.5) / (this.stageHeight * 0.5);
      return {
        nx: Math.max(-1, Math.min(1, nx)),
        ny: Math.max(-1, Math.min(1, ny))
      };
    }

    getSnapshot() {
      return {
        cssWidth: this.cssWidth,
        cssHeight: this.cssHeight,
        pixelWidth: this.pixelWidth,
        pixelHeight: this.pixelHeight,
        dpr: this.dpr,
        scale: Number(this.scale.toFixed(3)),
        offsetX: Math.round(this.offsetX),
        offsetY: Math.round(this.offsetY)
      };
    }
  }

  LG.ViewportManager = ViewportManager;
})(window);

(function (global) {
  'use strict';

  const LG = (global.LuthierGame = global.LuthierGame || {});

  /**
   * Asset Registry & Procedural Surface Generator.
   * Preloads any external sprites/textures/audio defined in assets/manifest.js,
   * and builds cached offscreen canvas textures (walnut grain, brushed brass,
   * aged plaster, blueprint parchment) so rendering stays crisp and fast.
   */
  class AssetManager {
    constructor(config, compat) {
      this.config = config;
      this.compat = compat;
      this.images = new Map();
      this.audioBuffers = new Map();
      this.textures = new Map();
      this.progress = 0;
      this.loadedCount = 0;
      this.totalCount = 0;
    }

    async loadAll(manifest, onProgress) {
      const images = (manifest && manifest.images) || [];
      const proceduralTasks = [
        ['wallPlaster', () => this._buildPlasterTexture(256, 256)],
        ['wainscotWood', () => this._buildWoodTexture(256, 256, '#372317', '#26170d', '#513421', true)],
        ['benchWood', () => this._buildWoodTexture(512, 160, '#5a3b25', '#342012', '#7a5233', false)],
        ['brushedBrass', () => this._buildBrushedBrassTexture(256, 128)],
        ['spruceGrain', () => this._buildWoodTexture(256, 128, '#c8955c', '#9e6b37', '#e0b67d', false)],
        ['parchment', () => this._buildParchmentTexture(256, 256)],
        ['filmGrain', () => this._buildGrainTexture(192, 192)],
        ['stoneVault', () => this._buildStoneVaultTexture(256, 256)]
      ];

      this.totalCount = images.length + proceduralTasks.length;
      this.loadedCount = 0;

      const tick = () => {
        this.loadedCount += 1;
        this.progress = this.totalCount > 0 ? this.loadedCount / this.totalCount : 1;
        if (typeof onProgress === 'function') {
          onProgress(this.progress, this.loadedCount, this.totalCount);
        }
      };

      // Generate procedural textures in short slices so the loading bar renders smoothly
      for (let i = 0; i < proceduralTasks.length; i += 1) {
        const [name, factory] = proceduralTasks[i];
        this.textures.set(name, factory());
        tick();
      }

      // Load optional external images declared in manifest
      const imgPromises = images.map((entry) =>
        this._loadImage(entry.key, entry.src)
          .catch(() => null)
          .finally(tick)
      );

      await Promise.all(imgPromises);
      this.progress = 1;
      return this;
    }

    _loadImage(key, src) {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          this.images.set(key, img);
          resolve(img);
        };
        img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
        img.src = src;
      });
    }

    getTexture(name) {
      return this.textures.get(name) || null;
    }

    getImage(key) {
      return this.images.get(key) || null;
    }

    _seeded(seed) {
      let s = seed >>> 0;
      return () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 4294967296;
      };
    }

    _buildPlasterTexture(w, h) {
      const c = this.compat.createOffscreenCanvas(w, h);
      const ctx = c.getContext('2d');
      const rng = this._seeded(1889);

      ctx.fillStyle = '#252626';
      ctx.fillRect(0, 0, w, h);

      // Soft mottled patina patches
      for (let i = 0; i < 90; i += 1) {
        const x = rng() * w;
        const y = rng() * h;
        const r = 14 + rng() * 38;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        const warm = rng() > 0.45;
        g.addColorStop(0, warm ? 'rgba(66, 54, 42, 0.16)' : 'rgba(22, 29, 34, 0.18)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Fine mineral speckle
      for (let i = 0; i < 1200; i += 1) {
        const x = rng() * w;
        const y = rng() * h;
        const alpha = 0.03 + rng() * 0.05;
        ctx.fillStyle = rng() > 0.5 ? `rgba(218, 198, 165, ${alpha})` : `rgba(8, 7, 6, ${alpha})`;
        ctx.fillRect(x, y, 1.5, 1.5);
      }

      return c;
    }

    _buildWoodTexture(w, h, baseHex, darkHex, lightHex, vertical) {
      const c = this.compat.createOffscreenCanvas(w, h);
      const ctx = c.getContext('2d');
      const rng = this._seeded(vertical ? 4412 : 9183);

      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, w, h);

      const count = vertical ? 85 : 70;
      for (let i = 0; i < count; i += 1) {
        const pos = rng() * (vertical ? w : h);
        const thickness = 0.7 + rng() * 2.4;
        const isLight = rng() > 0.52;
        ctx.strokeStyle = isLight ? lightHex : darkHex;
        ctx.globalAlpha = 0.16 + rng() * 0.22;
        ctx.lineWidth = thickness;

        ctx.beginPath();
        const waveAmp = 1.5 + rng() * 4.5;
        const waveFreq = 0.015 + rng() * 0.025;
        const phase = rng() * Math.PI * 2;
        if (vertical) {
          ctx.moveTo(pos, 0);
          for (let y = 0; y <= h; y += 16) {
            ctx.lineTo(pos + Math.sin(y * waveFreq + phase) * waveAmp, y);
          }
        } else {
          ctx.moveTo(0, pos);
          for (let x = 0; x <= w; x += 18) {
            ctx.lineTo(x, pos + Math.sin(x * waveFreq + phase) * waveAmp);
          }
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      if (vertical) {
        // Wainscot plank seam grooves
        for (let x = 64; x < w; x += 64) {
          ctx.fillStyle = 'rgba(10, 6, 3, 0.55)';
          ctx.fillRect(x, 0, 2, h);
          ctx.fillStyle = 'rgba(218, 165, 110, 0.1)';
          ctx.fillRect(x + 2, 0, 1, h);
        }
      }

      return c;
    }

    _buildBrushedBrassTexture(w, h) {
      const c = this.compat.createOffscreenCanvas(w, h);
      const ctx = c.getContext('2d');
      const rng = this._seeded(3321);

      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#8d6329');
      g.addColorStop(0.32, '#d8aa5a');
      g.addColorStop(0.55, '#f2d48b');
      g.addColorStop(0.8, '#9b6c2b');
      g.addColorStop(1, '#5e3e14');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 180; i += 1) {
        const y = rng() * h;
        ctx.strokeStyle = rng() > 0.5 ? 'rgba(255, 244, 204, 0.16)' : 'rgba(55, 34, 12, 0.15)';
        ctx.lineWidth = 0.6 + rng() * 0.8;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y + (rng() - 0.5) * 2);
        ctx.stroke();
      }
      return c;
    }

    _buildParchmentTexture(w, h) {
      const c = this.compat.createOffscreenCanvas(w, h);
      const ctx = c.getContext('2d');
      const rng = this._seeded(7704);

      ctx.fillStyle = '#e5d2ab';
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 55; i += 1) {
        const x = rng() * w;
        const y = rng() * h;
        const r = 12 + rng() * 44;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, rng() > 0.5 ? 'rgba(148, 112, 65, 0.12)' : 'rgba(252, 242, 218, 0.16)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      return c;
    }

    _buildGrainTexture(w, h) {
      const c = this.compat.createOffscreenCanvas(w, h);
      const ctx = c.getContext('2d');
      const rng = this._seeded(5551);
      for (let i = 0; i < 2400; i += 1) {
        const x = Math.floor(rng() * w);
        const y = Math.floor(rng() * h);
        const bright = rng() > 0.5;
        ctx.fillStyle = bright ? 'rgba(255, 240, 200, 0.032)' : 'rgba(0, 0, 0, 0.045)';
        ctx.fillRect(x, y, 1, 1);
      }
      return c;
    }

    _buildStoneVaultTexture(w, h) {
      const c = this.compat.createOffscreenCanvas(w, h);
      const ctx = c.getContext('2d');
      const rng = this._seeded(6247);

      ctx.fillStyle = '#181a1c';
      ctx.fillRect(0, 0, w, h);

      const rows = 8;
      const rowH = h / rows;
      for (let r = 0; r < rows; r += 1) {
        const y = r * rowH;
        const offset = (r % 2) * 32;
        for (let x = -offset; x < w; x += 64) {
          const shade = 24 + Math.floor(rng() * 14);
          const warm = Math.floor(rng() * 6);
          ctx.fillStyle = `rgb(${shade + warm}, ${shade + 2}, ${shade + 4})`;
          ctx.fillRect(x + 2, y + 2, 60, rowH - 4);

          // Top chamfer highlight
          ctx.fillStyle = 'rgba(214, 194, 160, 0.06)';
          ctx.fillRect(x + 2, y + 2, 60, 2);

          // Bottom shadow seam
          ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
          ctx.fillRect(x + 2, y + rowH - 4, 60, 2);
        }
      }

      // Fine mineral pitting
      for (let i = 0; i < 650; i += 1) {
        const x = rng() * w;
        const y = rng() * h;
        ctx.fillStyle = rng() > 0.5 ? 'rgba(200, 185, 155, 0.035)' : 'rgba(0, 0, 0, 0.08)';
        ctx.fillRect(x, y, 2, 2);
      }
      return c;
    }
  }

  LG.AssetManager = AssetManager;
})(window);

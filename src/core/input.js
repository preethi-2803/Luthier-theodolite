(function (global) {
  'use strict';

  const LG = (global.LuthierGame = global.LuthierGame || {});

  /**
   * Unified pointer (mouse/touch/pen) and keyboard input manager.
   * Coordinates are automatically mapped to the virtual stage (1280x720).
   */
  class InputManager {
    constructor(canvas, viewport, events, capabilities) {
      this.canvas = canvas;
      this.viewport = viewport;
      this.events = events;
      this.capabilities = capabilities;

      this.x = viewport.stageWidth * 0.5;
      this.y = viewport.stageHeight * 0.5;
      this.nx = 0;
      this.ny = 0;
      this.isDown = false;
      this.inside = false;
      this.cursor = 'default';

      this._bound = [];
      this._keys = new Set();
      this._bind();
    }

    _listen(target, type, handler, options) {
      target.addEventListener(type, handler, options);
      this._bound.push({ target, type, handler, options });
    }

    _updatePointer(clientX, clientY) {
      const pt = this.viewport.clientToStage(clientX, clientY);
      this.x = pt.x;
      this.y = pt.y;
      const norm = this.viewport.normalizeStagePoint(pt.x, pt.y);
      this.nx = norm.nx;
      this.ny = norm.ny;
      this.inside = true;
    }

    _bind() {
      const c = this.canvas;

      if (this.capabilities.pointerEvents) {
        this._listen(c, 'pointermove', (e) => {
          this._updatePointer(e.clientX, e.clientY);
          this.events.emit('input:move', { x: this.x, y: this.y, nx: this.nx, ny: this.ny });
        });

        this._listen(c, 'pointerdown', (e) => {
          if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
          this._updatePointer(e.clientX, e.clientY);
          this.isDown = true;
          this.events.emit('input:down', { x: this.x, y: this.y, pointerType: e.pointerType || 'mouse' });
        });

        this._listen(global, 'pointerup', (e) => {
          if (!this.isDown) return;
          this._updatePointer(e.clientX, e.clientY);
          this.isDown = false;
          this.events.emit('input:up', { x: this.x, y: this.y });
        });

        this._listen(c, 'pointerleave', () => {
          this.inside = false;
          this.events.emit('input:leave');
        });
      } else {
        // Fallback for older browsers without Pointer Events
        this._listen(c, 'mousemove', (e) => {
          this._updatePointer(e.clientX, e.clientY);
          this.events.emit('input:move', { x: this.x, y: this.y, nx: this.nx, ny: this.ny });
        });
        this._listen(c, 'mousedown', (e) => {
          if (e.button !== 0) return;
          this._updatePointer(e.clientX, e.clientY);
          this.isDown = true;
          this.events.emit('input:down', { x: this.x, y: this.y, pointerType: 'mouse' });
        });
        this._listen(global, 'mouseup', (e) => {
          if (!this.isDown) return;
          this._updatePointer(e.clientX, e.clientY);
          this.isDown = false;
          this.events.emit('input:up', { x: this.x, y: this.y });
        });
        this._listen(
          c,
          'touchstart',
          (e) => {
            if (!e.touches || !e.touches.length) return;
            const t = e.touches[0];
            this._updatePointer(t.clientX, t.clientY);
            this.isDown = true;
            this.events.emit('input:down', { x: this.x, y: this.y, pointerType: 'touch' });
          },
          { passive: true }
        );
        this._listen(
          c,
          'touchmove',
          (e) => {
            if (!e.touches || !e.touches.length) return;
            const t = e.touches[0];
            this._updatePointer(t.clientX, t.clientY);
            this.events.emit('input:move', { x: this.x, y: this.y, nx: this.nx, ny: this.ny });
          },
          { passive: true }
        );
        this._listen(global, 'touchend', () => {
          if (!this.isDown) return;
          this.isDown = false;
          this.events.emit('input:up', { x: this.x, y: this.y });
        });
      }

      this._listen(global, 'keydown', (e) => {
        if (e.repeat) return;
        this._keys.add(e.code || e.key);
        this.events.emit('input:keydown', {
          code: e.code || '',
          key: e.key || '',
          event: e
        });
      });

      this._listen(global, 'keyup', (e) => {
        this._keys.delete(e.code || e.key);
      });

      this._listen(global, 'blur', () => {
        this._keys.clear();
        this.isDown = false;
      });

      this._listen(
        c,
        'wheel',
        (e) => {
          e.preventDefault();
          this._updatePointer(e.clientX, e.clientY);
          this.events.emit('input:wheel', {
            deltaY: e.deltaY || 0,
            x: this.x,
            y: this.y
          });
        },
        { passive: false }
      );
    }

    setCursor(cursor) {
      if (this.cursor !== cursor) {
        this.cursor = cursor;
        this.canvas.style.cursor = cursor;
      }
    }

    isKeyDown(code) {
      return this._keys.has(code);
    }

    destroy() {
      this._bound.forEach(({ target, type, handler, options }) => {
        target.removeEventListener(type, handler, options);
      });
      this._bound.length = 0;
      this._keys.clear();
    }
  }

  LG.InputManager = InputManager;
})(window);

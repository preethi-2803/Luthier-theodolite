(function (global) {
  'use strict';

  const LG = (global.LuthierGame = global.LuthierGame || {});

  /**
   * Finite Game State Machine with smooth cross-transition support.
   */
  class StateManager {
    constructor(events) {
      this.events = events;
      this.states = new Map();
      this.currentName = null;
      this.previousName = null;
      this.current = null;
      this.elapsed = 0;
      this.transitionAlpha = 0;
      this._transitionDuration = 0.4;
      this._transitionTimer = 0;
    }

    register(name, handlers) {
      this.states.set(name, Object.assign({ onEnter() {}, onExit() {}, update() {}, render() {} }, handlers));
    }

    setState(name, params) {
      if (!this.states.has(name)) {
        throw new Error(`Unknown game state: "${name}"`);
      }
      if (this.currentName === name) return;

      const prev = this.current;
      const prevName = this.currentName;
      if (prev && typeof prev.onExit === 'function') {
        prev.onExit(name, params);
      }

      this.previousName = prevName;
      this.currentName = name;
      this.current = this.states.get(name);
      this.elapsed = 0;

      // Subtle brass-shadow fade pulse on visual transitions
      if (prevName && prevName !== 'BOOT') {
        this._transitionTimer = this._transitionDuration;
        this.transitionAlpha = 0.65;
      }

      if (typeof this.current.onEnter === 'function') {
        this.current.onEnter(prevName, params);
      }

      this.events.emit('state:change', { from: prevName, to: name, params: params || null });
    }

    update(dt, context) {
      this.elapsed += dt;
      if (this._transitionTimer > 0) {
        this._transitionTimer = Math.max(0, this._transitionTimer - dt);
        const ratio = this._transitionTimer / this._transitionDuration;
        this.transitionAlpha = ratio * ratio * 0.65;
      } else {
        this.transitionAlpha = 0;
      }

      if (this.current && typeof this.current.update === 'function') {
        this.current.update(dt, context, this.elapsed);
      }
    }

    render(ctx, viewport, context) {
      if (this.current && typeof this.current.render === 'function') {
        this.current.render(ctx, viewport, context, this.elapsed);
      }

      if (this.transitionAlpha > 0.005) {
        ctx.save();
        ctx.fillStyle = `rgba(15, 12, 10, ${this.transitionAlpha.toFixed(3)})`;
        ctx.fillRect(
          viewport.visibleLeft,
          viewport.visibleTop,
          viewport.visibleWidth,
          viewport.visibleHeight
        );
        ctx.restore();
      }
    }
  }

  LG.StateManager = StateManager;
})(window);

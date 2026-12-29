(function (global) {
  'use strict';

  const LG = (global.LuthierGame = global.LuthierGame || {});

  /**
   * Minimal pub/sub event bus for decoupled communication between game systems.
   */
  class EventBus {
    constructor() {
      this._listeners = new Map();
    }

    on(event, handler) {
      if (!this._listeners.has(event)) {
        this._listeners.set(event, new Set());
      }
      this._listeners.get(event).add(handler);
      return () => this.off(event, handler);
    }

    off(event, handler) {
      const set = this._listeners.get(event);
      if (set) {
        set.delete(handler);
        if (set.size === 0) {
          this._listeners.delete(event);
        }
      }
    }

    emit(event, payload) {
      const set = this._listeners.get(event);
      if (!set) return;
      set.forEach((handler) => {
        try {
          handler(payload);
        } catch (err) {
          console.error(`[EventBus] Error in listener for "${event}":`, err);
        }
      });
    }

    clear() {
      this._listeners.clear();
    }
  }

  LG.EventBus = EventBus;
})(window);

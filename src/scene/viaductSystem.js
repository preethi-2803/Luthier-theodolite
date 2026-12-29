(function (global) {
  'use strict';

  const LG = (global.LuthierGame = global.LuthierGame || {});

  /**
   * Straight Laser Viaduct Construction & Collision System.
   * Connects aligned resonant nodes across the workshop chasms while
   * validating line-of-sight against physical obstacles and duplicates.
   */
  class ViaductSystem {
    constructor(audio, events) {
      this.audio = audio;
      this.events = events;

      this.pendingNode = null;
      this.viaducts = []; // { from, to, createdAt, pulse }
      this.failedFlash = null; // { x1, y1, x2, y2, hitX, hitY, timer, reason }

      // Physical obstacles that block straight laser viaducts
      this.obstacles = [
        { id: 'theodolite-ring', label: 'Theodolite Ring', x: 640, y: 328, r: 96 },
        { id: 'theodolite-plinth', label: 'Soundboard Plinth', x: 640, y: 505, r: 78 },
        { id: 'baffle-left', label: 'Left Acoustic Baffle', x: 468, y: 245, r: 28 },
        { id: 'baffle-right', label: 'Right Acoustic Baffle', x: 840, y: 345, r: 22 }
      ];
    }

    clear() {
      this.pendingNode = null;
      this.viaducts.length = 0;
      this.failedFlash = null;
      this.events.emit('rig:announce', { label: 'Viaducts · Cleared' });
    }

    /**
     * Exact 2D line-segment vs circle intersection test.
     * Returns { hit: boolean, x: number, y: number } for the closest hit.
     */
    segmentCircleHit(x1, y1, x2, y2, cx, cy, r) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const lenSq = dx * dx + dy * dy;
      if (lenSq === 0) return { hit: false, x: x1, y: y1 };

      let t = ((cx - x1) * dx + (cy - y1) * dy) / lenSq;
      t = Math.max(0, Math.min(1, t));
      const closestX = x1 + t * dx;
      const closestY = y1 + t * dy;
      const distSq = (closestX - cx) * (closestX - cx) + (closestY - cy) * (closestY - cy);
      return {
        hit: distSq <= r * r,
        x: closestX,
        y: closestY
      };
    }

    /**
     * Checks whether a straight viaduct between nodeA and nodeB is valid.
     * Returns { ok: boolean, reason: string, hitX?: number, hitY?: number, obstacle?: object }
     */
    validateConnection(nodeA, nodeB) {
      if (!nodeA || !nodeB) {
        return { ok: false, reason: 'No aligned node selected' };
      }
      if (nodeA.id === nodeB.id) {
        return { ok: false, reason: 'Cannot connect a node to itself' };
      }

      // Duplicate check (undirected)
      const exists = this.viaducts.some(
        (v) =>
          (v.from.id === nodeA.id && v.to.id === nodeB.id) ||
          (v.from.id === nodeB.id && v.to.id === nodeA.id)
      );
      if (exists) {
        return { ok: false, reason: 'Viaduct already exists' };
      }

      // Obstacle collision check
      for (let i = 0; i < this.obstacles.length; i += 1) {
        const obs = this.obstacles[i];
        const res = this.segmentCircleHit(nodeA.x, nodeA.y, nodeB.x, nodeB.y, obs.x, obs.y, obs.r);
        if (res.hit) {
          return {
            ok: false,
            reason: `Blocked by ${obs.label}`,
            hitX: res.x,
            hitY: res.y,
            obstacle: obs
          };
        }
      }

      return { ok: true, reason: 'Clear' };
    }

    /**
     * Attempts to anchor or complete a straight laser viaduct at the given aligned node.
     * Returns { action: 'anchored' | 'connected' | 'failed', reason?: string }
     */
    activateNode(node) {
      if (!node) {
        this.events.emit('rig:announce', { label: 'Viaduct · Align scope to a node first' });
        return { action: 'failed', reason: 'No aligned node' };
      }

      if (!this.pendingNode) {
        this.pendingNode = node;
        this.audio.playBrassClick();
        this.events.emit('rig:announce', { label: `Anchor Set · ${node.label}` });
        return { action: 'anchored' };
      }

      if (this.pendingNode.id === node.id) {
        this.pendingNode = null;
        this.audio.playBrassClick();
        this.events.emit('rig:announce', { label: 'Anchor Cancelled' });
        return { action: 'cancelled' };
      }

      const check = this.validateConnection(this.pendingNode, node);
      if (!check.ok) {
        this.failedFlash = {
          x1: this.pendingNode.x,
          y1: this.pendingNode.y,
          x2: node.x,
          y2: node.y,
          hitX: check.hitX !== undefined ? check.hitX : (this.pendingNode.x + node.x) * 0.5,
          hitY: check.hitY !== undefined ? check.hitY : (this.pendingNode.y + node.y) * 0.5,
          timer: 1.15,
          reason: check.reason
        };
        this.pendingNode = null;
        this.audio.playBrassClick();
        this.events.emit('rig:announce', { label: `Viaduct Failed · ${check.reason}` });
        return { action: 'failed', reason: check.reason };
      }

      this.viaducts.push({
        from: this.pendingNode,
        to: node,
        pulse: 1.0,
        buildProgress: 0
      });
      const fromLabel = this.pendingNode.label;
      this.pendingNode = null;
      this.audio.playLaserViaduct();
      this.events.emit('rig:announce', { label: `Viaduct Linked · ${fromLabel} ↔ ${node.label}` });
      return { action: 'connected' };
    }

    update(dt) {
      for (let i = 0; i < this.viaducts.length; i += 1) {
        const v = this.viaducts[i];
        if (v.buildProgress < 1) {
          v.buildProgress = Math.min(1, v.buildProgress + dt * 4.5);
        }
        if (v.pulse > 0) {
          v.pulse = Math.max(0, v.pulse - dt * 1.4);
        }
      }
      if (this.failedFlash) {
        this.failedFlash.timer = Math.max(0, this.failedFlash.timer - dt);
        if (this.failedFlash.timer <= 0) {
          this.failedFlash = null;
        }
      }
    }

    render(ctx, time) {
      ctx.save();

      // 1. Render constructed straight laser viaducts with animated construction sweep
      for (let i = 0; i < this.viaducts.length; i += 1) {
        const v = this.viaducts[i];
        const { from, to, pulse } = v;
        const prog = v.buildProgress !== undefined ? v.buildProgress : 1;
        const curX = from.x + (to.x - from.x) * prog;
        const curY = from.y + (to.y - from.y) * prog;
        const shimmer = 0.72 + Math.sin(time * 4.5 + i) * 0.14 + pulse * 0.25;

        // Outer teal-gold laser glow
        ctx.strokeStyle = `rgba(116, 215, 196, ${(0.28 * shimmer).toFixed(3)})`;
        ctx.lineWidth = 8 + pulse * 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(curX, curY);
        ctx.stroke();

        // Crisp inner laser core
        ctx.strokeStyle = `rgba(245, 232, 184, ${(0.88 * shimmer).toFixed(3)})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(curX, curY);
        ctx.stroke();

        // Endpoint brass anchor rings
        [from, to].forEach((pt) => {
          ctx.fillStyle = '#7be6d2';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#f5d892';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 9, 0, Math.PI * 2);
          ctx.stroke();
        });
      }

      // 2. Render pending anchor highlight
      if (this.pendingNode) {
        const p = this.pendingNode;
        const r = 16 + Math.sin(time * 6) * 3;
        ctx.strokeStyle = 'rgba(245, 216, 146, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 3. Render failed collision flash
      if (this.failedFlash) {
        const f = this.failedFlash;
        const alpha = Math.min(1, f.timer * 1.2);
        ctx.strokeStyle = `rgba(235, 92, 74, ${(alpha * 0.75).toFixed(3)})`;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(f.x1, f.y1);
        ctx.lineTo(f.x2, f.y2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Collision X marker
        ctx.strokeStyle = `rgba(255, 130, 110, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(f.hitX - 10, f.hitY - 10);
        ctx.lineTo(f.hitX + 10, f.hitY + 10);
        ctx.moveTo(f.hitX + 10, f.hitY - 10);
        ctx.lineTo(f.hitX - 10, f.hitY + 10);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  LG.ViaductSystem = ViaductSystem;
})(window);

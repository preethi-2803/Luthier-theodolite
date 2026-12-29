(function (global) {
  'use strict';

  const LG = (global.LuthierGame = global.LuthierGame || {});
  const Draw = LG.Draw;

  /**
   * Soundboard-Fret Theodolite Rig with sliding fret carriage,
   * rotatable optical transit scope, and mouse/keyboard aiming controls.
   */
  class TheodoliteRig {
    constructor(compat, audio, events) {
      this.compat = compat;
      this.audio = audio;
      this.events = events;

      this.baseX = 640;
      this.baseY = 548;
      this.ringCy = 328;
      this.ringR = 116;

      // Repositionable fret carriage offset along soundboard rail [-64, +64]
      this.minFret = -64;
      this.maxFret = 64;
      this.fretOffset = 0;
      this.targetFretOffset = 0;

      // Rotatable transit scope angle (radians) [-1.25, +1.25]
      this.minAim = -1.25;
      this.maxAim = 1.25;
      this.defaultAim = -0.34;
      this.aimAngle = this.defaultAim;
      this.targetAimAngle = this.defaultAim;

      // Harmonic pendulum inside theodolite arch
      this.pendulumAngle = 0;
      this.pendulumVel = 0;

      // Drag interaction state ('aim' | 'fret' | null)
      this.dragMode = null;
      this.dragStartX = 0;
      this.dragStartFret = 0;
      this.dragStartAngle = 0;
      this.hoveredPart = null; // 'scope' | 'carriage' | 'pendulum' | null

      // Acoustic sight pulse & alignment state
      this.pulseAlpha = 0;
      this.aimedTarget = null;
      this.alignment = {
        status: 'SCANNING', // 'SCANNING' | 'ALIGNING' | 'LOCKED'
        quality: 0,
        angleErrorDeg: 180,
        targetAngleDeg: 0,
        node: null
      };
      this._lastLockedId = null;

      // Central pressure gauge (0..1) & critical redline state
      this.pressure = 0.12;
      this.pressureDifficulty = 1.0;
      this.lockToleranceDeg = 2.5;
      this.redlineThreshold = 0.75;
      this.overheated = false;
      this.cooldownTimer = 0;
      this.redlineCount = 0;

      // Resonant workshop targets for transit scope sighting
      this.sightTargets = [
        { id: 'pipes', label: 'Resonator Organ Pipes', x: 640, y: 145, r: 68 },
        { id: 'gear', label: 'Clockwork Regulator', x: 1005, y: 274, r: 62 },
        { id: 'chimes', label: 'Brass Chime Bells', x: 1148, y: 262, r: 54 },
        { id: 'fork', label: 'A440 Tuning Fork', x: 966, y: 472, r: 48 },
        { id: 'window', label: 'Arched Skylight', x: 221, y: 230, r: 80 },
        { id: 'chasm-left', label: 'Left Chasm Resonator', x: 250, y: 455, r: 52 },
        { id: 'chasm-right', label: 'Right Chasm Resonator', x: 1030, y: 455, r: 52 }
      ];

      this.viaducts = new LG.ViaductSystem(audio, events);
    }

    get carriageX() {
      return this.baseX + this.fretOffset;
    }

    get fretRatio() {
      return this.fretOffset / this.maxFret; // -1..1
    }

    get aimDegrees() {
      return Math.round((this.aimAngle * 180) / Math.PI);
    }

    reset() {
      this.targetFretOffset = 0;
      this.targetAimAngle = this.defaultAim;
      this.audio.playBrassClick();
      this.events.emit('rig:announce', { label: 'Theodolite Rig · Reset to Center' });
    }

    fireSightPulse() {
      if (this.overheated) {
        this.events.emit('rig:announce', { label: 'OVERHEATED · Venting Pressure' });
        return { action: 'overheated' };
      }
      this.pulseAlpha = 1;
      this.addPressure(0.14);
      if (this.alignment.status === 'LOCKED' && this.alignment.node) {
        return this.viaducts.activateNode(this.alignment.node);
      }
      this.audio.playBrassClick();
      this.events.emit('rig:announce', {
        label: `Transit Sight · ${this.aimDegrees}° · Fret ${Math.round(this.fretOffset)}`
      });
      return { action: 'pulse' };
    }

    addPressure(amount) {
      if (this.overheated) return;
      this.pressure = Math.min(1.05, Math.max(0, this.pressure + amount * this.pressureDifficulty));
      if (this.pressure >= 1.0) {
        this.pressure = 1.0;
        this.overheated = true;
        this.cooldownTimer = 1.8;
        this.redlineCount += 1;
        this.dragMode = null;
        this.viaducts.pendingNode = null;
        this.audio.playPressureWarning();
        this.events.emit('rig:announce', { label: 'CRITICAL REDLINE · Steam Venting!' });
      }
    }

    nudgePendulum() {
      this.pendulumVel += (this.pendulumAngle >= 0 ? -1 : 1) * 1.9;
      this.audio.playBrassClick();
      this.events.emit('rig:announce', { label: 'Harmonic Pendulum · Nudged' });
    }

    setFretOffset(offset) {
      this.targetFretOffset = Math.max(this.minFret, Math.min(this.maxFret, offset));
    }

    setAimAngle(angle) {
      this.targetAimAngle = Math.max(this.minAim, Math.min(this.maxAim, angle));
    }

    handleHover(stageX, stageY) {
      const cx = this.carriageX;
      const dxRing = stageX - cx;
      const dyRing = stageY - this.ringCy;
      const distRing = Math.hypot(dxRing, dyRing);

      if (distRing <= 52 && stageY > this.ringCy + 10) {
        this.hoveredPart = 'pendulum';
        return 'pendulum';
      }
      if (distRing <= this.ringR + 22) {
        this.hoveredPart = 'scope';
        return 'scope';
      }
      if (Math.abs(stageX - cx) <= 135 && stageY >= 460 && stageY <= 562) {
        this.hoveredPart = 'carriage';
        return 'carriage';
      }
      this.hoveredPart = null;
      return null;
    }

    handlePointerDown(stageX, stageY) {
      const part = this.handleHover(stageX, stageY);
      if (!part) return false;

      if (part === 'scope') {
        this.dragMode = 'aim';
        this.dragStartAngle = Math.atan2(stageY - this.ringCy, stageX - this.carriageX) - this.targetAimAngle;
        this.audio.playBrassClick();
        return true;
      }

      if (part === 'carriage') {
        this.dragMode = 'fret';
        this.dragStartX = stageX;
        this.dragStartFret = this.targetFretOffset;
        this.audio.playBrassClick();
        return true;
      }

      if (part === 'pendulum') {
        this.nudgePendulum();
        return true;
      }

      return false;
    }

    handlePointerMove(stageX, stageY) {
      if (this.dragMode === 'aim') {
        const pointerAngle = Math.atan2(stageY - this.ringCy, stageX - this.carriageX);
        this.setAimAngle(pointerAngle - this.dragStartAngle);
        return true;
      }
      if (this.dragMode === 'fret') {
        const deltaX = stageX - this.dragStartX;
        this.setFretOffset(this.dragStartFret + deltaX);
        return true;
      }
      return false;
    }

    handlePointerUp() {
      if (!this.dragMode) return false;
      const mode = this.dragMode;
      this.dragMode = null;
      if (mode === 'aim') {
        this.events.emit('rig:announce', { label: `Transit Scope · ${this.aimDegrees}°` });
      } else if (mode === 'fret') {
        this.events.emit('rig:announce', { label: `Fret Carriage · ${Math.round(this.fretOffset)} px` });
      }
      return true;
    }

    handleWheel(deltaY, stageX, stageY) {
      const part = this.handleHover(stageX, stageY);
      if (!part && !this.dragMode) return false;
      const step = (deltaY > 0 ? 1 : -1) * 0.05;
      this.setAimAngle(this.targetAimAngle + step);
      return true;
    }

    update(dt, input, time) {
      let operating = this.dragMode === 'aim' || this.dragMode === 'fret';

      // Continuous keyboard aiming & repositioning (locked out during redline venting)
      if (input && !this.overheated) {
        const fine = input.isKeyDown('ShiftLeft') || input.isKeyDown('ShiftRight') ? 0.28 : 1;
        const fretSpeed = 115 * fine;
        const aimSpeed = 1.45 * fine;

        if (input.isKeyDown('KeyA') || input.isKeyDown('ArrowLeft')) {
          this.setFretOffset(this.targetFretOffset - fretSpeed * dt);
          operating = true;
        }
        if (input.isKeyDown('KeyD') || input.isKeyDown('ArrowRight')) {
          this.setFretOffset(this.targetFretOffset + fretSpeed * dt);
          operating = true;
        }
        if (input.isKeyDown('KeyW') || input.isKeyDown('ArrowUp') || input.isKeyDown('KeyQ')) {
          this.setAimAngle(this.targetAimAngle - aimSpeed * dt);
          operating = true;
        }
        if (input.isKeyDown('KeyS') || input.isKeyDown('ArrowDown') || input.isKeyDown('KeyE')) {
          this.setAimAngle(this.targetAimAngle + aimSpeed * dt);
          operating = true;
        }
      }

      // Pressure dynamics: build during operation/viaduct load, vent when idle or overheated
      if (this.overheated) {
        this.cooldownTimer = Math.max(0, this.cooldownTimer - dt);
        this.pressure = Math.max(0.22, this.pressure - dt * 0.44);
        if (this.cooldownTimer <= 0) {
          this.overheated = false;
          this.events.emit('rig:announce', { label: 'Pressure Stabilized · Rig Ready' });
        }
      } else if (operating) {
        this.addPressure(dt * 0.34);
      } else {
        const bleed = Math.max(0.02, 0.09 - this.viaducts.viaducts.length * 0.015);
        this.pressure = Math.max(0.08, this.pressure - dt * bleed);
      }

      // Smooth frame-rate-independent damping
      const ease = 1 - Math.exp(-dt * 12);
      this.fretOffset += (this.targetFretOffset - this.fretOffset) * ease;
      this.aimAngle += (this.targetAimAngle - this.aimAngle) * ease;

      // Damped driven harmonic pendulum
      const k = 3.8;
      const damping = 0.22;
      const drive = Math.sin(time * 1.95) * 0.36;
      const accel = -k * this.pendulumAngle - damping * this.pendulumVel + drive;
      this.pendulumVel += accel * dt;
      this.pendulumAngle += this.pendulumVel * dt;

      if (this.pulseAlpha > 0) {
        this.pulseAlpha = Math.max(0, this.pulseAlpha - dt * 1.8);
      }

      // Update transit scope target lock along sighting ray
      this._updateSightTarget();
      this.viaducts.update(dt);
    }

    _updateSightTarget() {
      const ox = this.carriageX;
      const oy = this.ringCy;

      let best = null;
      let bestError = Infinity;
      let bestTargetAngle = 0;

      for (let i = 0; i < this.sightTargets.length; i += 1) {
        const t = this.sightTargets[i];
        const vx = t.x - ox;
        const vy = t.y - oy;
        const targetAngle = Math.atan2(vy, vx);
        // Shortest signed angular difference
        let diff = targetAngle - this.aimAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const absDeg = (Math.abs(diff) * 180) / Math.PI;

        if (absDeg <= 12 && absDeg < bestError) {
          best = t;
          bestError = absDeg;
          bestTargetAngle = (targetAngle * 180) / Math.PI;
        }
      }

      if (best) {
        const quality = Math.max(0, Math.min(1, 1 - bestError / 12));
        const status = bestError <= this.lockToleranceDeg ? 'LOCKED' : bestError <= 7.5 ? 'ALIGNING' : 'SCANNING';
        this.aimedTarget = best;
        this.alignment = {
          status,
          quality,
          angleErrorDeg: Number(bestError.toFixed(1)),
          targetAngleDeg: Number(bestTargetAngle.toFixed(1)),
          node: best
        };

        if (status === 'LOCKED' && this._lastLockedId !== best.id) {
          this._lastLockedId = best.id;
          this.events.emit('rig:announce', {
            label: `Node Locked · ${best.label} (${this.aimDegrees}°)`
          });
        } else if (status !== 'LOCKED') {
          this._lastLockedId = null;
        }
      } else {
        this.aimedTarget = null;
        this._lastLockedId = null;
        this.alignment = {
          status: 'SCANNING',
          quality: 0,
          angleErrorDeg: 180,
          targetAngleDeg: 0,
          node: null
        };
      }
    }

    render(ctx, sprucePattern, time, resonanceEnergy, strings) {
      const baseX = this.baseX;
      const baseY = this.baseY;
      const cx = this.carriageX;
      const ringCy = this.ringCy;
      const ringR = this.ringR;

      // 1. Grounded contact shadow beneath the soundboard plinth
      const shadow = ctx.createRadialGradient(baseX, baseY + 10, 40, baseX, baseY + 10, 224);
      shadow.addColorStop(0, 'rgba(0, 0, 0, 0.62)');
      shadow.addColorStop(0.65, 'rgba(0, 0, 0, 0.26)');
      shadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = shadow;
      ctx.beginPath();
      ctx.ellipse(baseX, baseY + 10, 224, 28, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Stepped Mahogany & Spruce Acoustic Soundbox Plinth (stationary base)
      const boxW = 320;
      const boxH = 54;
      const boxX = baseX - boxW * 0.5;
      const boxY = baseY - boxH;

      ctx.fillStyle = Draw.createBrassGradient(ctx, boxX - 8, baseY - 6, boxX + boxW + 8, baseY + 8, true);
      this.compat.roundedRectPath(ctx, boxX - 8, baseY - 6, boxW + 16, 16, 5);
      ctx.fill();
      ctx.strokeStyle = '#261708';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      const bodyGrad = ctx.createLinearGradient(0, boxY, 0, baseY);
      bodyGrad.addColorStop(0, '#6a3f22');
      bodyGrad.addColorStop(0.5, '#472816');
      bodyGrad.addColorStop(1, '#26140b');
      ctx.fillStyle = bodyGrad;
      this.compat.roundedRectPath(ctx, boxX, boxY, boxW, boxH, 7);
      ctx.fill();
      ctx.strokeStyle = '#1c0f07';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Arched spruce soundboard deck plate
      ctx.fillStyle = sprucePattern || '#c69158';
      this.compat.roundedRectPath(ctx, boxX + 16, boxY - 12, boxW - 32, 18, 6);
      ctx.fill();
      ctx.strokeStyle = '#4f2f14';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      // Inlaid brass fret-rail track & 9 notched fret markers along soundboard
      const railY = boxY - 6;
      ctx.fillStyle = '#2c1b0c';
      ctx.fillRect(baseX - 96, railY - 2, 192, 4);
      for (let i = -4; i <= 4; i += 1) {
        const fx = baseX + i * 20;
        ctx.fillStyle = i === 0 ? '#f6db96' : '#b8863c';
        ctx.fillRect(fx - 1, railY - 5, 2, 10);
      }

      // Flanking acoustic f-holes
      Draw.fHole(ctx, baseX - 114, boxY + 26, 0.85, false);
      Draw.fHole(ctx, baseX + 114, boxY + 26, 0.85, true);

      [boxX + 10, boxX + boxW - 10].forEach((rx) => {
        Draw.rivet(ctx, rx, boxY + 12, 2.4);
        Draw.rivet(ctx, rx, baseY - 14, 2.4);
      });

      // 3. Live Harmonic Resonance Scope Dial
      const scopeY = boxY + 27;
      ctx.fillStyle = Draw.createBrassGradient(ctx, baseX - 66, scopeY - 19, baseX + 66, scopeY + 19, false);
      this.compat.roundedRectPath(ctx, baseX - 66, scopeY - 19, 132, 38, 10);
      ctx.fill();
      ctx.strokeStyle = '#241608';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#0d2024';
      this.compat.roundedRectPath(ctx, baseX - 60, scopeY - 14, 120, 28, 7);
      ctx.fill();

      ctx.save();
      this.compat.roundedRectPath(ctx, baseX - 60, scopeY - 14, 120, 28, 7);
      ctx.clip();
      ctx.strokeStyle = 'rgba(116, 215, 196, 0.25)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(baseX - 60, scopeY);
      ctx.lineTo(baseX + 60, scopeY);
      ctx.stroke();

      const waveAmp = 3 + resonanceEnergy * 9.5;
      ctx.strokeStyle = '#7be6d2';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      for (let i = 0; i <= 60; i += 1) {
        const t = i / 60;
        const wx = baseX - 58 + t * 116;
        const env = Math.sin(t * Math.PI);
        const wy =
          scopeY +
          Math.sin(t * Math.PI * 5 + time * 7.5) * waveAmp * env +
          Math.sin(t * Math.PI * 11 - time * 10) * waveAmp * 0.28 * env;
        if (i === 0) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.stroke();
      ctx.restore();

      // 4. Sliding Fret Carriage Collar (moves with carriageX)
      const carriageHover = this.hoveredPart === 'carriage' || this.dragMode === 'fret';
      ctx.save();
      if (carriageHover) {
        ctx.shadowColor = 'rgba(246, 206, 118, 0.65)';
        ctx.shadowBlur = 12;
      }
      ctx.fillStyle = Draw.createBrassGradient(ctx, cx - 122, boxY - 14, cx + 122, boxY + 2, false);
      this.compat.roundedRectPath(ctx, cx - 122, boxY - 14, 244, 14, 4);
      ctx.fill();
      ctx.strokeStyle = '#2d1c0a';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.restore();
      Draw.rivet(ctx, cx - 110, boxY - 7, 2.5);
      Draw.rivet(ctx, cx + 110, boxY - 7, 2.5);

      // 5. Twin Swept Brass Trunnion Arch Arms (mounted on sliding carriage)
      ctx.strokeStyle = Draw.createBrassGradient(ctx, cx - 140, ringCy, cx + 140, boxY, false);
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 112, boxY - 10);
      ctx.quadraticCurveTo(cx - 148, boxY - 96, cx - ringR - 14, ringCy);
      ctx.moveTo(cx + 112, boxY - 10);
      ctx.quadraticCurveTo(cx + 148, boxY - 96, cx + ringR + 14, ringCy);
      ctx.stroke();

      ctx.strokeStyle = '#2e1d0b';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx - 112, boxY - 10);
      ctx.quadraticCurveTo(cx - 148, boxY - 96, cx - ringR - 14, ringCy);
      ctx.moveTo(cx + 112, boxY - 10);
      ctx.quadraticCurveTo(cx + 148, boxY - 96, cx + ringR + 14, ringCy);
      ctx.stroke();

      [cx - ringR - 18, cx + ringR + 18].forEach((kx) => {
        ctx.fillStyle = Draw.createBrassGradient(ctx, kx - 12, ringCy - 14, kx + 12, ringCy + 14, true);
        this.compat.roundedRectPath(ctx, kx - 12, ringCy - 14, 24, 28, 6);
        ctx.fill();
        ctx.strokeStyle = '#2b1b0a';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        Draw.rivet(ctx, kx, ringCy, 4);
      });

      // 6. Inner Harmonic Brass Pendulum
      ctx.save();
      ctx.translate(cx, ringCy);
      ctx.rotate(this.pendulumAngle);
      ctx.strokeStyle = Draw.createBrassGradient(ctx, -3, 0, 3, 98, false);
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 92);
      ctx.stroke();

      const bobGlow = this.hoveredPart === 'pendulum' ? 0.5 : 0.22;
      const bg = ctx.createRadialGradient(0, 92, 2, 0, 92, 34);
      bg.addColorStop(0, `rgba(246, 206, 118, ${bobGlow})`);
      bg.addColorStop(1, 'rgba(246, 206, 118, 0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(0, 92, 34, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = Draw.createBrassGradient(ctx, -18, 74, 18, 110, false);
      ctx.beginPath();
      ctx.arc(0, 92, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2b1b0a';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      Draw.rivet(ctx, 0, 92, 4.5);
      ctx.restore();

      // 7. Central Subtle Backlit Sound Halo
      const halo = ctx.createRadialGradient(cx, ringCy, 14, cx, ringCy, ringR - 14);
      halo.addColorStop(0, `rgba(116, 215, 196, ${(0.08 + resonanceEnergy * 0.16).toFixed(3)})`);
      halo.addColorStop(0.6, 'rgba(246, 190, 98, 0.06)');
      halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, ringCy, ringR - 14, 0, Math.PI * 2);
      ctx.fill();

      // 8. Hero Graduated Brass Theodolite Rings
      Draw.graduatedRing(ctx, cx, ringCy, ringR + 8, ringR - 10, 0, 72);
      Draw.graduatedRing(ctx, cx, ringCy, ringR - 20, ringR - 31, this.aimAngle * 1.4, 48);

      ctx.strokeStyle = 'rgba(220, 178, 96, 0.34)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - ringR + 32, ringCy);
      ctx.lineTo(cx + ringR - 32, ringCy);
      ctx.moveTo(cx, ringCy - ringR + 32);
      ctx.lineTo(cx, ringCy + ringR - 32);
      ctx.stroke();

      // 9. Collimated Transit Scope Sighting Beam & Target Reticle
      this.viaducts.render(ctx, time);
      this._renderSightBeam(ctx, cx, ringCy);
      this._renderCentralPressureGauge(ctx, baseX, 178, time);

      // 10. Rotating Optical Transit Scope Barrel
      ctx.save();
      ctx.translate(cx, ringCy);
      ctx.rotate(this.aimAngle);

      if (this.hoveredPart === 'scope' || this.dragMode === 'aim') {
        ctx.shadowColor = 'rgba(246, 206, 118, 0.6)';
        ctx.shadowBlur = 16;
      }

      const tubeGrad = Draw.createBrassGradient(ctx, 0, -24, 0, 24, false);
      ctx.fillStyle = tubeGrad;
      this.compat.roundedRectPath(ctx, -96, -18, 172, 36, 4);
      ctx.fill();
      ctx.strokeStyle = '#2d1c0a';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = Draw.createCopperGradient(ctx, 0, -26, 0, 26);
      ctx.beginPath();
      ctx.moveTo(72, -20);
      ctx.lineTo(116, -26);
      ctx.lineTo(116, 26);
      ctx.lineTo(72, 20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      const lensGrad = ctx.createLinearGradient(112, -22, 118, 22);
      lensGrad.addColorStop(0, '#9bf0df');
      lensGrad.addColorStop(0.5, '#2b6764');
      lensGrad.addColorStop(1, '#10292d');
      ctx.fillStyle = lensGrad;
      ctx.beginPath();
      ctx.ellipse(115, 0, 5, 22, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#3b2610';
      this.compat.roundedRectPath(ctx, -118, -12, 24, 24, 4);
      ctx.fill();
      ctx.strokeStyle = '#d9ac5e';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      [-48, 0, 44].forEach((bx) => {
        ctx.fillStyle = Draw.createBrassGradient(ctx, 0, -22, 0, 22, true);
        ctx.fillRect(bx - 5, -21, 10, 42);
        ctx.strokeStyle = '#2c1b09';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx - 5, -21, 10, 42);
      });

      ctx.shadowBlur = 0;
      ctx.fillStyle = Draw.createBrassGradient(ctx, -16, -16, 16, 16, false);
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#241608';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      Draw.rivet(ctx, 0, 0, 5.5);
      ctx.restore();

      // 11. Interactive Tensioned Harmonic Strings over Soundboard
      ctx.fillStyle = '#1b1109';
      this.compat.roundedRectPath(ctx, baseX - 72, 474, 144, 7, 2);
      ctx.fill();
      ctx.fillStyle = Draw.createBrassGradient(ctx, baseX - 72, 558, baseX + 72, 566, true);
      this.compat.roundedRectPath(ctx, baseX - 72, 558, 144, 8, 2);
      ctx.fill();

      for (let i = 0; i < strings.length; i += 1) {
        const s = strings[i];
        const vib = Math.sin(s.phase) * s.amp;
        const glow = s.hover || s.amp > 0.4;

        ctx.save();
        if (s.hazard) {
          ctx.shadowColor = 'rgba(255, 92, 74, 0.9)';
          ctx.shadowBlur = 10;
          ctx.strokeStyle = '#ff8a75';
        } else if (glow) {
          ctx.shadowColor = 'rgba(255, 224, 142, 0.85)';
          ctx.shadowBlur = 8;
          ctx.strokeStyle = '#fff0c2';
        } else {
          ctx.strokeStyle = '#e0b76e';
        }
        ctx.lineWidth = (s.hazard ? 3.2 : 2.6) - i * 0.35;
        ctx.beginPath();
        ctx.moveTo(s.x, 478);
        ctx.quadraticCurveTo(s.x + vib, 519, s.x, 560);
        ctx.stroke();
        ctx.restore();

        Draw.rivet(ctx, s.x, 477, 3.6);
      }

      // Arched brass crest finial atop the theodolite ring
      ctx.fillStyle = Draw.createBrassGradient(ctx, cx - 10, ringCy - ringR - 30, cx + 10, ringCy - ringR - 6, false);
      ctx.beginPath();
      ctx.moveTo(cx, ringCy - ringR - 30);
      ctx.lineTo(cx + 9, ringCy - ringR - 8);
      ctx.lineTo(cx - 9, ringCy - ringR - 8);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#2d1b0a';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    _renderSightBeam(ctx, ox, oy) {
      const dirX = Math.cos(this.aimAngle);
      const dirY = Math.sin(this.aimAngle);
      const startX = ox + dirX * 116;
      const startY = oy + dirY * 116;
      const isLocked = this.alignment.status === 'LOCKED';
      const isAligning = this.alignment.status === 'ALIGNING';
      const maxLen = this.aimedTarget
        ? Math.hypot(this.aimedTarget.x - ox, this.aimedTarget.y - oy)
        : 620;
      const endX = ox + dirX * maxLen;
      const endY = oy + dirY * maxLen;

      ctx.save();
      const beamAlpha = (isLocked ? 0.42 : isAligning ? 0.26 : 0.14) + this.pulseAlpha * 0.4;
      const beamColor = isLocked ? '123, 230, 210' : isAligning ? '245, 206, 118' : '123, 230, 210';
      const grad = ctx.createLinearGradient(startX, startY, endX, endY);
      grad.addColorStop(0, `rgba(${beamColor}, ${beamAlpha.toFixed(3)})`);
      grad.addColorStop(1, `rgba(${beamColor}, 0.03)`);
      ctx.strokeStyle = grad;
      ctx.lineWidth = (isLocked ? 2.2 : 1.5) + this.pulseAlpha * 2.0;
      if (!isLocked) ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Node alignment reticle & angular error arc
      if (this.aimedTarget) {
        const t = this.aimedTarget;
        const ringColor = isLocked
          ? `rgba(123, 230, 210, ${(0.75 + this.pulseAlpha * 0.25).toFixed(3)})`
          : 'rgba(245, 206, 118, 0.65)';
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = isLocked ? 2 : 1.5;
        ctx.beginPath();
        ctx.arc(t.x, t.y, 22, 0, Math.PI * 2);
        ctx.stroke();

        // Alignment quality arc
        ctx.strokeStyle = '#fff0c2';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(t.x, t.y, 27, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * this.alignment.quality);
        ctx.stroke();

        // Crosshairs
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(t.x - 30, t.y);
        ctx.lineTo(t.x - 15, t.y);
        ctx.moveTo(t.x + 15, t.y);
        ctx.lineTo(t.x + 30, t.y);
        ctx.moveTo(t.x, t.y - 30);
        ctx.lineTo(t.x, t.y - 15);
        ctx.moveTo(t.x, t.y + 15);
        ctx.lineTo(t.x, t.y + 30);
        ctx.stroke();

        // Angular delta readout
        ctx.font = '600 11px Consolas, "Courier New", monospace';
        ctx.fillStyle = isLocked ? '#9bf0df' : '#f5d892';
        ctx.textAlign = 'center';
        ctx.fillText(`Δ ${this.alignment.angleErrorDeg}°`, t.x, t.y + 42);
      }

      // Diegetic alignment telemetry pill
      const pct = Math.round(this.alignment.quality * 100);
      const nodeText = this.aimedTarget
        ? `${this.alignment.status}: ${this.aimedTarget.label} (${pct}%)`
        : 'SCANNING';
      const readout = `SCOPE ${this.aimDegrees}°  |  FRET ${Math.round(this.fretOffset)} px  |  ${nodeText}`;

      ctx.font = '600 12px Consolas, "Courier New", monospace';
      const rw = ctx.measureText(readout).width + 28;
      const rx = 640 - rw * 0.5;
      const ry = 54;
      ctx.fillStyle = 'rgba(20, 14, 10, 0.78)';
      this.compat.roundedRectPath(ctx, rx, ry, rw, 26, 13);
      ctx.fill();
      ctx.strokeStyle = isLocked ? 'rgba(123, 230, 210, 0.72)' : 'rgba(216, 171, 91, 0.52)';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      ctx.fillStyle = isLocked ? '#9bf0df' : '#f3e1bd';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(readout, 640, ry + 13.5);
      ctx.restore();
    }

    _renderCentralPressureGauge(ctx, gx, gy, time) {
      const inWarning = this.pressure >= this.redlineThreshold || this.overheated;
      const jitter = inWarning ? Math.sin(time * 34) * 0.06 : Math.sin(time * 2.5) * 0.015;
      const needleAngle = Math.PI * 0.75 + this.pressure * Math.PI * 1.5 + jitter;

      ctx.save();
      if (inWarning) {
        const pulse = 0.35 + Math.sin(time * 12) * 0.18;
        const glow = ctx.createRadialGradient(gx, gy, 10, gx, gy, 54);
        glow.addColorStop(0, `rgba(235, 78, 56, ${pulse.toFixed(3)})`);
        glow.addColorStop(1, 'rgba(235, 78, 56, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(gx, gy, 54, 0, Math.PI * 2);
        ctx.fill();
      }

      Draw.gauge(ctx, gx, gy, 25, needleAngle);

      const psi = Math.round(this.pressure * 100);
      const label = this.overheated ? 'VENTING!' : inWarning ? `REDLINE ${psi}%` : `${psi} PSI`;
      ctx.font = '700 10px Consolas, "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = this.overheated || inWarning ? '#ff9d8c' : '#e7d6b3';
      ctx.fillText(label, gx, gy + 36);
      ctx.restore();
    }
  }

  LG.TheodoliteRig = TheodoliteRig;
})(window);

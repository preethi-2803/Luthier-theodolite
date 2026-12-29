(function (global) {
  'use strict';

  const LG = (global.LuthierGame = global.LuthierGame || {});
  const Draw = LG.Draw;

  /**
   * Single-screen steampunk acoustic workshop scene.
   * Built entirely on the virtual 1280x720 stage with seamless full-bleed backdrop
   * rendering, subtle pointer parallax, animated clockwork & atmosphere, and
   * tactile acoustic hotspots (harmonic strings, tuning fork, oil lamp, gears).
   */
  class WorkshopScene {
    constructor(config, assets, compat, audio, events) {
      this.config = config;
      this.assets = assets;
      this.compat = compat;
      this.audio = audio;
      this.events = events;
      this.palette = config.PALETTE;

      this.time = 0;
      this.parallaxX = 0;
      this.parallaxY = 0;
      this.targetParallaxX = 0;
      this.targetParallaxY = 0;

      // Clockwork animation state
      this.gearAngle = 0;
      this.gearSpeedBoost = 0;
      this.pendulumAngle = 0;
      this.pendulumVel = 0;
      this.theodoliteSweep = 0;
      this.theodoliteTarget = 0;

      // Lamp warmth toggle
      this.lampLevel = 1.0;
      this.lampTarget = 1.0;

      // Interactive acoustic strings (G3, D4, A4, E5) with dynamic tension & hazard state
      this.strings = [
        { label: 'G', freq: 196.0, x: 589, amp: 0, phase: 0, hover: false, tension: 0.32, hazard: false },
        { label: 'D', freq: 293.66, x: 623, amp: 0, phase: 0, hover: false, tension: 0.36, hazard: false },
        { label: 'A', freq: 440.0, x: 657, amp: 0, phase: 0, hover: false, tension: 0.34, hazard: false },
        { label: 'E', freq: 659.25, x: 691, amp: 0, phase: 0, hover: false, tension: 0.38, hazard: false }
      ];
      this.activeHazards = [];

      // Tuning fork excitation
      this.forkEnergy = 0;
      this.forkPhase = 0;
      this.resonanceEnergy = 0.14;

      // Expanding acoustic sound rings
      this.ripples = [];

      // Ambient particles: dust motes & window steam wisps
      this.dust = this._createDustMotes(46);
      this.steam = this._createSteamWisps(9);

      // Interactive hit zones (stage coords)
      this.hoveredId = null;
      this.hotspots = [
        { id: 'lamp', label: 'Brass Oil Lamp', x: 325, y: 486, r: 62 },
        { id: 'fork', label: 'A440 Tuning Fork', x: 966, y: 500, r: 58 },
        { id: 'gear', label: 'Clockwork Regulator', x: 1005, y: 274, r: 68 },
        { id: 'pendulum', label: 'Harmonic Pendulum', x: 640, y: 400, r: 56 },
        { id: 'lens', label: 'Theodolite Sight', x: 640, y: 238, r: 74 }
      ];

      // Cached CanvasPattern references created lazily once ctx is ready
      this._patternsReady = false;
      this._patterns = {};
      this.environment = new LG.WorkshopEnvironment(config, assets, compat);
      this.rig = new LG.TheodoliteRig(compat, audio, events);
      this.lastInteractionLabel = '';
      this.lastInteractionTimer = 0;

      this.events.on('rig:announce', ({ label }) => this._announce(label));
    }

    _createDustMotes(count) {
      const list = [];
      for (let i = 0; i < count; i += 1) {
        const s = (i + 1) * 9301;
        const r1 = Math.abs(Math.sin(s * 0.17));
        const r2 = Math.abs(Math.cos(s * 0.31));
        const r3 = Math.abs(Math.sin(s * 0.53));
        list.push({
          x: 110 + r1 * 1020,
          y: 70 + r2 * 520,
          size: 1.0 + r3 * 2.1,
          speedX: 4 + r2 * 8,
          speedY: -2.5 + r1 * 5,
          alpha: 0.18 + r3 * 0.44,
          phase: r1 * Math.PI * 2
        });
      }
      return list;
    }

    _createSteamWisps(count) {
      const list = [];
      for (let i = 0; i < count; i += 1) {
        list.push({
          x: 130 + (i * 34) % 210,
          y: 360 - (i * 32) % 220,
          r: 22 + (i % 4) * 14,
          speed: 7 + (i % 3) * 4,
          phase: i * 1.15
        });
      }
      return list;
    }

    _ensurePatterns(ctx) {
      if (this._patternsReady) return;
      const make = (name) => {
        const tex = this.assets.getTexture(name);
        return tex ? ctx.createPattern(tex, 'repeat') : null;
      };
      this._patterns.wallPlaster = make('wallPlaster');
      this._patterns.wainscotWood = make('wainscotWood');
      this._patterns.benchWood = make('benchWood');
      this._patterns.spruceGrain = make('spruceGrain');
      this._patterns.parchment = make('parchment');
      this._patterns.filmGrain = make('filmGrain');
      this._patternsReady = true;
    }

    setPointer(nx, ny) {
      this.targetParallaxX = nx * this.config.PARALLAX_X;
      this.targetParallaxY = ny * this.config.PARALLAX_Y;
    }

    handleHover(stageX, stageY, interactive) {
      if (!interactive) {
        this.hoveredId = null;
        this.strings.forEach((s) => (s.hover = false));
        return null;
      }

      // Check harmonic strings first (narrow vertical strips over the soundboard)
      let hitString = null;
      if (stageY >= 472 && stageY <= 575) {
        for (let i = 0; i < this.strings.length; i += 1) {
          const s = this.strings[i];
          const hit = Math.abs(stageX - s.x) < 14;
          s.hover = hit;
          if (hit) hitString = s;
        }
      } else {
        this.strings.forEach((s) => (s.hover = false));
      }

      if (hitString) {
        this.hoveredId = `string:${hitString.label}`;
        return this.hoveredId;
      }

      const rigHover = this.rig.handleHover(stageX, stageY);
      if (rigHover) {
        this.hoveredId = `rig:${rigHover}`;
        return this.hoveredId;
      }

      for (let i = 0; i < this.hotspots.length; i += 1) {
        const hs = this.hotspots[i];
        const dx = stageX - hs.x;
        const dy = stageY - hs.y;
        if (dx * dx + dy * dy <= hs.r * hs.r) {
          this.hoveredId = hs.id;
          return hs.id;
        }
      }

      this.hoveredId = null;
      return null;
    }

    handleClick(stageX, stageY, interactive) {
      if (!interactive) return false;
      this.audio.unlock();

      // Pluck harmonic string
      if (stageY >= 470 && stageY <= 580) {
        for (let i = 0; i < this.strings.length; i += 1) {
          const s = this.strings[i];
          if (Math.abs(stageX - s.x) < 16) {
            this.pluckString(i);
            return true;
          }
        }
      }

      if (this.rig.handlePointerDown(stageX, stageY)) {
        return true;
      }

      for (let i = 0; i < this.hotspots.length; i += 1) {
        const hs = this.hotspots[i];
        const dx = stageX - hs.x;
        const dy = stageY - hs.y;
        if (dx * dx + dy * dy <= hs.r * hs.r) {
          this.activateHotspot(hs.id);
          return true;
        }
      }

      return false;
    }

    handlePointerMove(stageX, stageY) {
      return this.rig.handlePointerMove(stageX, stageY);
    }

    handlePointerUp() {
      return this.rig.handlePointerUp();
    }

    handleWheel(deltaY, stageX, stageY) {
      return this.rig.handleWheel(deltaY, stageX, stageY);
    }

    pluckString(index) {
      const s = this.strings[index];
      if (!s) return;
      s.amp = 6.5;
      s.phase = 0;
      if (s.hazard) {
        s.tension = 0.35;
        s.hazard = false;
        this._announce(`Hazard Cleared · String ${s.label} Tuned`);
      } else {
        s.tension = Math.min(1, s.tension + 0.14);
      }
      const tunedFreq = s.freq * (1 + this.rig.fretRatio * 0.12);
      this.resonanceEnergy = Math.min(1, this.resonanceEnergy + 0.36);
      this.ripples.push({
        x: s.x,
        y: 522,
        r: 10,
        maxR: 135,
        alpha: 0.65,
        color: 'rgba(245, 211, 132,'
      });
      this.audio.playPluck(tunedFreq, 0.24);
      if (!s.hazard) {
        this._announce(`String ${s.label} · ${Math.round(tunedFreq)} Hz`);
      }
    }

    activateHotspot(id) {
      if (id === 'lamp') {
        this.lampTarget = this.lampTarget > 0.6 ? 0.36 : 1.0;
        this.audio.playBrassClick();
        this._announce(this.lampTarget > 0.6 ? 'Oil Lamp · Bright Hearth' : 'Oil Lamp · Dusk Glow');
      } else if (id === 'fork') {
        this.forkEnergy = 1.0;
        this.resonanceEnergy = Math.min(1, this.resonanceEnergy + 0.55);
        this.ripples.push({
          x: 966,
          y: 472,
          r: 12,
          maxR: 165,
          alpha: 0.72,
          color: 'rgba(116, 215, 196,'
        });
        this.audio.playFork(440);
        this._announce('Tuning Fork · A440 Resonance');
      } else if (id === 'gear') {
        this.gearSpeedBoost = Math.min(2.6, this.gearSpeedBoost + 1.45);
        this.audio.playBrassClick();
        this._announce('Clockwork Regulator · Wound');
      } else if (id === 'pendulum') {
        this.pendulumVel += (this.pendulumAngle >= 0 ? -1 : 1) * 1.9;
        this.audio.playBrassClick();
        this._announce('Harmonic Pendulum · Nudged');
      } else if (id === 'lens') {
        this.theodoliteTarget = this.theodoliteTarget > 0.05 ? -0.22 : this.theodoliteTarget < -0.05 ? 0 : 0.24;
        this.audio.playBrassClick();
        this._announce('Theodolite Sight · Azimuth Adjusted');
      }
    }

    _announce(label) {
      this.lastInteractionLabel = label;
      this.lastInteractionTimer = 2.6;
      this.events.emit('workshop:interact', { label });
    }

    update(dt, reducedMotion, input) {
      const motionScale = reducedMotion ? 0.18 : 1;
      this.time += dt * motionScale;

      // Smooth pointer parallax easing
      const ease = 1 - Math.exp(-dt * 4.5);
      this.parallaxX += (this.targetParallaxX - this.parallaxX) * ease;
      this.parallaxY += (this.targetParallaxY - this.parallaxY) * ease;

      // Gear rotation with winding boost decay
      this.gearSpeedBoost = Math.max(0, this.gearSpeedBoost - dt * 0.55);
      this.gearAngle += dt * (0.22 + this.gearSpeedBoost) * motionScale;

      // Damped driven harmonic pendulum
      const k = 3.8;
      const damping = 0.22;
      const drive = Math.sin(this.time * 1.95) * 0.36;
      const accel = -k * this.pendulumAngle - damping * this.pendulumVel + drive;
      this.pendulumVel += accel * dt;
      this.pendulumAngle += this.pendulumVel * dt;

      // Smooth theodolite elevation/azimuth tracking
      this.theodoliteSweep += (this.theodoliteTarget - this.theodoliteSweep) * (1 - Math.exp(-dt * 3.2));

      // Smooth lamp intensity
      this.lampLevel += (this.lampTarget - this.lampLevel) * (1 - Math.exp(-dt * 4.0));

      // Update vibrating strings & dynamic dissonant tension hazards
      this.activeHazards.length = 0;
      const pressureLoad = this.rig ? this.rig.pressure * 0.28 : 0;
      for (let i = 0; i < this.strings.length; i += 1) {
        const s = this.strings[i];
        if (s.amp > 0.02) {
          s.phase += dt * (38 + i * 11);
          s.amp *= Math.exp(-dt * 2.15);
        } else {
          s.amp = 0;
        }

        // Dynamic tension drift + pressure coupling scaled by active challenge rate
        const tRate = this.tensionRate || 1.0;
        const drift = Math.sin(this.time * (0.9 + i * 0.37) + i * 1.7) * 0.08 * tRate * dt;
        s.tension = Math.max(0.15, Math.min(1, s.tension + drift + pressureLoad * tRate * dt * 0.25 - dt * 0.03));

        if (s.tension >= 0.82) {
          if (!s.hazard) {
            s.hazard = true;
            s.amp = Math.max(s.amp, 5.2);
            this._announce(`DISSONANT HAZARD · String ${s.label} · Rapid Reposition!`);
            // Force rapid rig repositioning away from the dissonant string
            if (this.rig) {
              const pushDir = s.x < 640 ? 1 : -1;
              this.rig.setFretOffset(this.rig.targetFretOffset + pushDir * 44);
            }
          }
          this.activeHazards.push(s.label);
        } else if (s.hazard && s.tension < 0.68) {
          s.hazard = false;
        }
      }

      // Tuning fork ring-down & cathode dial resonance decay
      this.forkEnergy *= Math.exp(-dt * 0.85);
      this.forkPhase += dt * 48;
      this.resonanceEnergy += (0.14 - this.resonanceEnergy) * (1 - Math.exp(-dt * 0.9));

      // Acoustic wave ripples
      for (let i = this.ripples.length - 1; i >= 0; i -= 1) {
        const rp = this.ripples[i];
        rp.r += dt * 118;
        rp.alpha *= Math.exp(-dt * 2.4);
        if (rp.r >= rp.maxR || rp.alpha < 0.02) {
          this.ripples.splice(i, 1);
        }
      }

      // Drifting sunlit dust motes
      for (let i = 0; i < this.dust.length; i += 1) {
        const m = this.dust[i];
        m.x += m.speedX * dt * motionScale;
        m.y += (m.speedY + Math.sin(this.time * 0.8 + m.phase) * 3) * dt * motionScale;
        if (m.x > 1180) m.x = 100;
        if (m.y < 55) m.y = 570;
        if (m.y > 580) m.y = 65;
      }

      // Distant window steam plumes
      for (let i = 0; i < this.steam.length; i += 1) {
        const st = this.steam[i];
        st.y -= st.speed * dt * motionScale;
        st.x += Math.sin(this.time * 0.45 + st.phase) * 5 * dt * motionScale;
        if (st.y < 60) {
          st.y = 395;
          st.x = 125 + ((i * 39) % 215);
        }
      }

      if (this.environment) {
        this.environment.update(dt, motionScale);
      }

      if (this.rig) {
        this.rig.update(dt, input, this.time);
      }

      if (this.lastInteractionTimer > 0) {
        this.lastInteractionTimer = Math.max(0, this.lastInteractionTimer - dt);
      }
    }

    render(ctx, viewport, stateName) {
      this._ensurePatterns(ctx);

      const pX = this.parallaxX;
      const pY = this.parallaxY;

      // 1. Full-bleed edge-to-edge workshop wall background (zero dead black bars)
      this._renderBackWall(ctx, viewport, pX * 0.2, pY * 0.2);

      // 2. Arched mullioned dusk window & skyline (deep parallax layer)
      ctx.save();
      ctx.translate(pX * 0.35, pY * 0.35);
      this._renderWindow(ctx);
      ctx.restore();

      // 2b. Cached detailed acoustic vaults, subterranean chasms, side benches & decorative instruments
      if (this.environment) {
        ctx.save();
        ctx.translate(pX * 0.44, pY * 0.44);
        this.environment.renderStatic(ctx);
        this.environment.renderChasmAtmosphere(ctx, this.time, this.resonanceEnergy);
        ctx.restore();
      }

      // 3. Copper acoustic conduits, resonator pipes, blueprint & wall clockwork
      ctx.save();
      ctx.translate(pX * 0.52, pY * 0.52);
      this._renderAcousticPipes(ctx);
      this._renderFramedBlueprint(ctx);
      this._renderWallGears(ctx);
      this._renderToolRack(ctx);
      this._renderWallSconce(ctx);
      ctx.restore();

      // 4. Master walnut workbench extending seamlessly past left/right edges
      ctx.save();
      ctx.translate(pX * 0.78, pY * 0.78);
      this._renderWorkbench(ctx, viewport);
      this._renderBenchPropsLeft(ctx);
      this._renderBenchPropsRight(ctx);
      this._renderTheodoliteHero(ctx);
      this._renderRipples(ctx);
      ctx.restore();

      // 5. Volumetric light shafts, dust motes & warm lighting atmosphere
      this._renderAtmosphere(ctx, viewport, pX, pY);

      // 6. Diegetic riveted brass corner frame (viewport-anchored inside safe edges)
      this._renderFrameBrackets(ctx, viewport);

      // 7. Subtle interaction badge inside workshop state
      if (stateName === 'WORKSHOP' && this.lastInteractionTimer > 0.01) {
        this._renderInteractionToast(ctx);
      }
    }

    _renderBackWall(ctx, viewport, px, py) {
      const left = viewport.visibleLeft - 30;
      const top = viewport.visibleTop - 30;
      const w = viewport.visibleWidth + 60;
      const h = viewport.visibleHeight + 60;

      // Upper aged slate plaster
      const wallGrad = ctx.createLinearGradient(0, top, 0, 560);
      wallGrad.addColorStop(0, '#181c1f');
      wallGrad.addColorStop(0.55, '#262422');
      wallGrad.addColorStop(1, '#31251b');
      ctx.fillStyle = wallGrad;
      ctx.fillRect(left, top, w, h);

      if (this._patterns.wallPlaster) {
        ctx.save();
        ctx.translate(px, py);
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = this._patterns.wallPlaster;
        ctx.fillRect(left - px, top - py, w, 540 - top);
        ctx.restore();
      }

      // Soft ambient golden bounce on center wall behind the theodolite
      const centerGlow = ctx.createRadialGradient(640, 320, 40, 640, 320, 520);
      centerGlow.addColorStop(0, 'rgba(218, 152, 76, 0.14)');
      centerGlow.addColorStop(0.6, 'rgba(130, 82, 42, 0.06)');
      centerGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = centerGlow;
      ctx.fillRect(left, top, w, h);

      // Wainscoting lower timber paneling
      const wainTop = 415;
      ctx.fillStyle = '#2d1c12';
      ctx.fillRect(left, wainTop, w, viewport.visibleBottom - wainTop + 40);

      if (this._patterns.wainscotWood) {
        ctx.save();
        ctx.translate(px, py);
        ctx.globalAlpha = 0.65;
        ctx.fillStyle = this._patterns.wainscotWood;
        ctx.fillRect(left - px, wainTop, w, 240);
        ctx.restore();
      }

      // Chair rail molding
      const railGrad = ctx.createLinearGradient(0, wainTop - 6, 0, wainTop + 14);
      railGrad.addColorStop(0, '#69472b');
      railGrad.addColorStop(0.35, '#462c1a');
      railGrad.addColorStop(1, '#1c1109');
      ctx.fillStyle = railGrad;
      ctx.fillRect(left, wainTop - 6, w, 18);

      // Crown molding shadow band near top
      const crown = ctx.createLinearGradient(0, 0, 0, 46);
      crown.addColorStop(0, 'rgba(10, 7, 5, 0.72)');
      crown.addColorStop(1, 'rgba(10, 7, 5, 0)');
      ctx.fillStyle = crown;
      ctx.fillRect(left, 0, w, 46);
    }

    _renderWindow(ctx) {
      const wx = 92;
      const wy = 78;
      const ww = 258;
      const wh = 344;
      const archR = ww * 0.5;
      const archCy = wy + archR;

      // Deep wall recess shadow
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(wx - 16, wy + wh);
      ctx.lineTo(wx - 16, archCy);
      ctx.arc(wx + archR, archCy, archR + 16, Math.PI, 0, false);
      ctx.lineTo(wx + ww + 16, wy + wh);
      ctx.closePath();
      ctx.fillStyle = '#18110c';
      ctx.fill();
      ctx.strokeStyle = '#5c3e26';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Clip inside arched glass opening
      ctx.beginPath();
      ctx.moveTo(wx, wy + wh);
      ctx.lineTo(wx, archCy);
      ctx.arc(wx + archR, archCy, archR, Math.PI, 0, false);
      ctx.lineTo(wx + ww, wy + wh);
      ctx.closePath();
      ctx.clip();

      // Dusk sky gradient (Prussian teal fading to amber dusk horizon)
      const sky = ctx.createLinearGradient(wx, wy, wx, wy + wh);
      sky.addColorStop(0, '#132430');
      sky.addColorStop(0.45, '#24414c');
      sky.addColorStop(0.76, '#76583d');
      sky.addColorStop(1, '#dfa15c');
      ctx.fillStyle = sky;
      ctx.fillRect(wx, wy, ww, wh);

      // Faint crescent dusk light disc
      const moonGrad = ctx.createRadialGradient(wx + 195, wy + 130, 4, wx + 195, wy + 130, 68);
      moonGrad.addColorStop(0, 'rgba(255, 236, 185, 0.72)');
      moonGrad.addColorStop(0.4, 'rgba(255, 200, 130, 0.2)');
      moonGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = moonGrad;
      ctx.beginPath();
      ctx.arc(wx + 195, wy + 130, 68, 0, Math.PI * 2);
      ctx.fill();

      // Distant Victorian clocktower & rooftops silhouette
      ctx.fillStyle = '#18242a';
      ctx.beginPath();
      ctx.moveTo(wx, wy + wh);
      ctx.lineTo(wx, wy + 275);
      ctx.lineTo(wx + 38, wy + 255);
      ctx.lineTo(wx + 72, wy + 255);
      ctx.lineTo(wx + 78, wy + 210);
      ctx.lineTo(wx + 94, wy + 185);
      ctx.lineTo(wx + 110, wy + 210);
      ctx.lineTo(wx + 116, wy + 270);
      ctx.lineTo(wx + 168, wy + 270);
      ctx.lineTo(wx + 178, wy + 235);
      ctx.lineTo(wx + 215, wy + 235);
      ctx.lineTo(wx + 225, wy + 280);
      ctx.lineTo(wx + ww, wy + 265);
      ctx.lineTo(wx + ww, wy + wh);
      ctx.closePath();
      ctx.fill();

      // Tiny lit amber window specks in distant tower
      ctx.fillStyle = 'rgba(255, 204, 118, 0.75)';
      ctx.beginPath();
      ctx.arc(wx + 94, wy + 222, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(wx + 188, wy + 250, 5, 7);
      ctx.fillRect(wx + 201, wy + 250, 5, 7);

      // Slowly rising translucent steam wisps outside window
      for (let i = 0; i < this.steam.length; i += 1) {
        const st = this.steam[i];
        const g = ctx.createRadialGradient(st.x, st.y, 0, st.x, st.y, st.r);
        g.addColorStop(0, 'rgba(235, 224, 205, 0.14)');
        g.addColorStop(1, 'rgba(235, 224, 205, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Iron mullions & leaded arch ribs
      ctx.strokeStyle = '#1b140f';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(wx + archR, wy);
      ctx.lineTo(wx + archR, wy + wh);
      ctx.moveTo(wx, wy + 180);
      ctx.lineTo(wx + ww, wy + 180);
      ctx.moveTo(wx, wy + 292);
      ctx.lineTo(wx + ww, wy + 292);
      ctx.stroke();

      // Radial fanlight spokes in arch
      ctx.lineWidth = 4;
      for (let i = 1; i < 4; i += 1) {
        const a = Math.PI + (i / 4) * Math.PI;
        ctx.beginPath();
        ctx.moveTo(wx + archR, archCy);
        ctx.lineTo(wx + archR + Math.cos(a) * archR, archCy + Math.sin(a) * archR);
        ctx.stroke();
      }

      // Faint glass reflection streak
      ctx.fillStyle = 'rgba(255, 240, 210, 0.08)';
      ctx.beginPath();
      ctx.moveTo(wx + 24, wy + 40);
      ctx.lineTo(wx + 58, wy + 40);
      ctx.lineTo(wx + 12, wy + 260);
      ctx.lineTo(wx - 10, wy + 260);
      ctx.closePath();
      ctx.fill();

      ctx.restore();

      // Beveled wooden window sill
      const sillGrad = ctx.createLinearGradient(0, wy + wh - 2, 0, wy + wh + 18);
      sillGrad.addColorStop(0, '#8a603b');
      sillGrad.addColorStop(0.5, '#4c321d');
      sillGrad.addColorStop(1, '#1d120a');
      ctx.fillStyle = sillGrad;
      this.compat.roundedRectPath(ctx, wx - 24, wy + wh - 2, ww + 48, 20, 4);
      ctx.fill();
      ctx.strokeStyle = '#1b1109';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    _renderAcousticPipes(ctx) {
      // Overhead copper acoustic conduit running across top back wall
      const pipeY = 64;
      const pipeGrad = Draw.createCopperGradient(ctx, 0, pipeY, 0, pipeY + 18);
      ctx.fillStyle = pipeGrad;
      ctx.fillRect(360, pipeY, 920, 18);

      // Vertical feed pipe near right wall
      const vPipeGrad = Draw.createCopperGradient(ctx, 1140, 0, 1158, 0);
      ctx.fillStyle = vPipeGrad;
      ctx.fillRect(1140, pipeY, 18, 390);

      // Brass pipe flanges with tiny rivets
      [410, 640, 870, 1080].forEach((fx) => {
        ctx.fillStyle = Draw.createBrassGradient(ctx, fx, pipeY - 4, fx + 12, pipeY + 22, true);
        this.compat.roundedRectPath(ctx, fx, pipeY - 4, 12, 26, 2);
        ctx.fill();
        ctx.strokeStyle = '#2d1b0a';
        ctx.lineWidth = 1;
        ctx.stroke();
        Draw.rivet(ctx, fx + 6, pipeY + 2, 1.8);
        Draw.rivet(ctx, fx + 6, pipeY + 16, 1.8);
      });

      // Set of hanging brass acoustic resonator organ pipes (upper center)
      const pipeSpecs = [
        { x: 468, h: 175, w: 22 },
        { x: 498, h: 145, w: 20 },
        { x: 526, h: 122, w: 18 },
        { x: 552, h: 102, w: 16 },
        { x: 716, h: 102, w: 16 },
        { x: 740, h: 122, w: 18 },
        { x: 766, h: 145, w: 20 },
        { x: 794, h: 175, w: 22 }
      ];

      pipeSpecs.forEach((p, idx) => {
        const y = 78;
        // Soft drop shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
        ctx.fillRect(p.x + 5, y + 6, p.w, p.h);

        // Pipe cylinder
        const pulse = this.resonanceEnergy > 0.2 ? Math.sin(this.time * 12 + idx) * 0.04 : 0;
        ctx.fillStyle = Draw.createBrassGradient(ctx, p.x, y, p.x + p.w, y, false);
        ctx.fillRect(p.x, y, p.w, p.h);

        // Subtle warm resonance gleam when strings/fork vibrate
        if (this.resonanceEnergy > 0.2) {
          ctx.fillStyle = `rgba(255, 224, 150, ${(this.resonanceEnergy * 0.12 + pulse).toFixed(3)})`;
          ctx.fillRect(p.x, y, p.w, p.h);
        }

        // Acoustic mouth cutout near bottom
        ctx.fillStyle = '#22160a';
        ctx.beginPath();
        ctx.moveTo(p.x + 2, y + p.h - 28);
        ctx.lineTo(p.x + p.w - 2, y + p.h - 28);
        ctx.lineTo(p.x + p.w * 0.5, y + p.h - 42);
        ctx.closePath();
        ctx.fill();

        // Conical lower foot
        ctx.fillStyle = Draw.createBrassGradient(ctx, p.x, y + p.h, p.x + p.w, y + p.h, true);
        ctx.beginPath();
        ctx.moveTo(p.x, y + p.h - 24);
        ctx.lineTo(p.x + p.w, y + p.h - 24);
        ctx.lineTo(p.x + p.w * 0.62, y + p.h);
        ctx.lineTo(p.x + p.w * 0.38, y + p.h);
        ctx.closePath();
        ctx.fill();

        // Bracket strap
        ctx.fillStyle = '#5a3a19';
        ctx.fillRect(p.x - 2, y + 36, p.w + 4, 5);
      });

      // Horizontal brass pipe brace
      ctx.fillStyle = '#4e3315';
      ctx.fillRect(460, 114, 364, 5);

      // Analog pressure/resonance gauge mounted on right copper conduit
      const needle = -Math.PI * 0.6 + this.resonanceEnergy * Math.PI * 1.15 + Math.sin(this.time * 2.1) * 0.04;
      Draw.gauge(ctx, 1149, 178, 22, needle);
    }

    _renderFramedBlueprint(ctx) {
      const bx = 574;
      const by = 118;
      const bw = 132;
      const bh = 96;

      // Drop shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
      ctx.fillRect(bx + 6, by + 7, bw, bh);

      // Walnut outer frame
      ctx.fillStyle = '#3b2415';
      this.compat.roundedRectPath(ctx, bx - 7, by - 7, bw + 14, bh + 14, 3);
      ctx.fill();
      ctx.strokeStyle = '#9b7236';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Blueprint paper surface
      ctx.fillStyle = '#183745';
      ctx.fillRect(bx, by, bw, bh);

      // Technical grid
      ctx.strokeStyle = 'rgba(155, 220, 232, 0.14)';
      ctx.lineWidth = 0.7;
      for (let gx = bx + 12; gx < bx + bw; gx += 12) {
        ctx.beginPath();
        ctx.moveTo(gx, by);
        ctx.lineTo(gx, by + bh);
        ctx.stroke();
      }
      for (let gy = by + 12; gy < by + bh; gy += 12) {
        ctx.beginPath();
        ctx.moveTo(bx, gy);
        ctx.lineTo(bx + bw, gy);
        ctx.stroke();
      }

      // Theodolite elevation schematic
      const cx = bx + bw * 0.5;
      const cy = by + bh * 0.52;
      ctx.strokeStyle = 'rgba(182, 234, 244, 0.78)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(cx, cy, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 38, cy);
      ctx.lineTo(cx + 38, cy);
      ctx.moveTo(cx, cy - 34);
      ctx.lineTo(cx, cy + 34);
      ctx.stroke();

      // Acoustic wave diagram overlay
      ctx.strokeStyle = 'rgba(246, 210, 128, 0.7)';
      ctx.beginPath();
      for (let i = 0; i <= 40; i += 1) {
        const t = i / 40;
        const px = bx + 14 + t * (bw - 28);
        const py = cy + Math.sin(t * Math.PI * 4) * 14 * Math.sin(t * Math.PI);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      Draw.rivet(ctx, bx - 2, by - 2, 1.8);
      Draw.rivet(ctx, bx + bw + 2, by - 2, 1.8);
      Draw.rivet(ctx, bx - 2, by + bh + 2, 1.8);
      Draw.rivet(ctx, bx + bw + 2, by + bh + 2, 1.8);
    }

    _renderWallGears(ctx) {
      const hovered = this.hoveredId === 'gear';

      // Soft brass mounting plate shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.beginPath();
      ctx.arc(1008, 278, 60, 0, Math.PI * 2);
      ctx.fill();

      // Hover glow cue
      if (hovered) {
        const g = ctx.createRadialGradient(1005, 274, 24, 1005, 274, 86);
        g.addColorStop(0, 'rgba(246, 200, 108, 0.34)');
        g.addColorStop(1, 'rgba(246, 200, 108, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(1005, 274, 86, 0, Math.PI * 2);
        ctx.fill();
      }

      // Main driven gear
      Draw.gear(ctx, {
        x: 1005,
        y: 274,
        outerR: 56,
        teeth: 16,
        angle: this.gearAngle,
        spokes: 6
      });

      // Meshing companion pinion (counter-rotating)
      Draw.gear(ctx, {
        x: 941,
        y: 318,
        outerR: 28,
        teeth: 9,
        angle: -this.gearAngle * (16 / 9) + 0.35,
        spokes: 4,
        fill: Draw.createCopperGradient(ctx, -28, -28, 28, 28)
      });

      // Tiny upper escapement gear
      Draw.gear(ctx, {
        x: 1054,
        y: 222,
        outerR: 22,
        teeth: 8,
        angle: -this.gearAngle * 2 + 0.1,
        spokes: 3
      });
    }

    _renderToolRack(ctx) {
      // Pegged walnut rack on mid-left wall
      const rx = 388;
      const ry = 286;
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.fillRect(rx + 4, ry + 5, 134, 16);

      ctx.fillStyle = '#472d1b';
      this.compat.roundedRectPath(ctx, rx, ry, 134, 14, 3);
      ctx.fill();
      ctx.strokeStyle = '#20130a';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Brass pegs
      [408, 444, 480, 508].forEach((px) => Draw.rivet(ctx, px, ry + 7, 3));

      // Hanging brass calipers
      ctx.save();
      ctx.translate(408, ry + 9);
      ctx.strokeStyle = '#d4a657';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-18, 26, -6, 58);
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(18, 26, 6, 58);
      ctx.stroke();
      Draw.rivet(ctx, 0, 2, 3.2);
      ctx.restore();

      // Hanging gouge chisel
      ctx.save();
      ctx.translate(444, ry + 8);
      ctx.fillStyle = '#6c4223';
      this.compat.roundedRectPath(ctx, -5, 4, 10, 32, 4);
      ctx.fill();
      ctx.fillStyle = '#d4a657';
      ctx.fillRect(-4, 34, 8, 5);
      ctx.fillStyle = Draw.createSteelGradient(ctx, -3, 39, 3, 39);
      ctx.fillRect(-3, 39, 6, 36);
      ctx.restore();

      // Hanging brass protractor / compass arc
      ctx.save();
      ctx.translate(480, ry + 26);
      ctx.strokeStyle = '#d9ac5e';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, 17, Math.PI, 0, false);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -17);
      ctx.lineTo(0, 0);
      ctx.stroke();
      ctx.restore();

      // Hanging fine violin bow (slight angle)
      ctx.save();
      ctx.translate(508, ry + 9);
      ctx.rotate(0.06);
      ctx.fillStyle = '#5c3119';
      ctx.fillRect(-2, 0, 4, 112);
      ctx.strokeStyle = '#efe1c4';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(3, 8);
      ctx.lineTo(3, 104);
      ctx.stroke();
      ctx.restore();
    }

    _renderWallSconce(ctx) {
      const sx = 1094;
      const sy = 152;
      const flicker = 0.94 + Math.sin(this.time * 7.3) * 0.04 + Math.sin(this.time * 13.1) * 0.02;

      // Brass wall plate & arm
      ctx.fillStyle = Draw.createBrassGradient(ctx, sx - 12, sy - 20, sx + 12, sy + 20, true);
      this.compat.roundedRectPath(ctx, sx - 10, sy - 22, 20, 44, 6);
      ctx.fill();
      ctx.strokeStyle = '#2d1c0a';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.strokeStyle = '#c89a4d';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(sx - 6, sy + 2);
      ctx.quadraticCurveTo(sx - 34, sy + 8, sx - 36, sy - 16);
      ctx.stroke();

      // Edison bulb glow
      const gx = sx - 36;
      const gy = sy - 28;
      const glow = ctx.createRadialGradient(gx, gy, 3, gx, gy, 155 * flicker);
      glow.addColorStop(0, 'rgba(255, 240, 190, 0.58)');
      glow.addColorStop(0.28, 'rgba(246, 178, 82, 0.24)');
      glow.addColorStop(1, 'rgba(246, 178, 82, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(gx, gy, 155 * flicker, 0, Math.PI * 2);
      ctx.fill();

      // Brass glass hood shade
      ctx.fillStyle = Draw.createBrassGradient(ctx, gx - 24, gy - 22, gx + 24, gy - 2, false);
      ctx.beginPath();
      ctx.moveTo(gx - 26, gy - 6);
      ctx.quadraticCurveTo(gx, gy - 32, gx + 26, gy - 6);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#33200b';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Glass bulb & warm filament
      ctx.fillStyle = 'rgba(255, 244, 204, 0.85)';
      ctx.beginPath();
      ctx.ellipse(gx, gy, 8, 11, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    _renderWorkbench(ctx, viewport) {
      const left = viewport.visibleLeft - 60;
      const w = viewport.visibleWidth + 120;
      const topY = 516;
      const edgeY = 574;

      // Top slab surface (perspective-flattened master workbench)
      const topGrad = ctx.createLinearGradient(0, topY, 0, edgeY);
      topGrad.addColorStop(0, '#462c1a');
      topGrad.addColorStop(0.45, '#5d3c25');
      topGrad.addColorStop(1, '#4c301d');
      ctx.fillStyle = topGrad;
      ctx.fillRect(left, topY, w, edgeY - topY);

      if (this._patterns.benchWood) {
        ctx.save();
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = this._patterns.benchWood;
        ctx.fillRect(left, topY, w, edgeY - topY);
        ctx.restore();
      }

      // Soft warm specular strip along rear edge catch-light
      ctx.fillStyle = 'rgba(255, 214, 152, 0.14)';
      ctx.fillRect(left, topY, w, 4);

      // Thick beveled walnut front apron
      const frontGrad = ctx.createLinearGradient(0, edgeY, 0, edgeY + 170);
      frontGrad.addColorStop(0, '#6e492e');
      frontGrad.addColorStop(0.14, '#482d1b');
      frontGrad.addColorStop(0.32, '#2d1b10');
      frontGrad.addColorStop(1, '#120b07');
      ctx.fillStyle = frontGrad;
      ctx.fillRect(left, edgeY, w, viewport.visibleBottom - edgeY + 60);

      // Brass inlay trim rail along front face
      ctx.fillStyle = Draw.createBrassGradient(ctx, 0, edgeY + 18, 0, edgeY + 26, true);
      ctx.fillRect(left, edgeY + 18, w, 6);

      // Subtle drawer seams
      [420, 860].forEach((dx) => {
        ctx.strokeStyle = 'rgba(10, 6, 3, 0.6)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(dx, edgeY + 26);
        ctx.lineTo(dx, edgeY + 135);
        ctx.stroke();
      });

      // Center brass cup pull handle
      const hx = 640;
      const hy = edgeY + 66;
      ctx.fillStyle = Draw.createBrassGradient(ctx, hx - 32, hy - 10, hx + 32, hy + 16, true);
      this.compat.roundedRectPath(ctx, hx - 34, hy - 10, 68, 22, 8);
      ctx.fill();
      ctx.strokeStyle = '#241608';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#1b1109';
      this.compat.roundedRectPath(ctx, hx - 20, hy - 2, 40, 10, 5);
      ctx.fill();
      Draw.rivet(ctx, hx - 27, hy + 1, 2.2);
      Draw.rivet(ctx, hx + 27, hy + 1, 2.2);

      // Left & right brass corner apron rivets
      [180, 320, 960, 1100].forEach((rx) => Draw.rivet(ctx, rx, edgeY + 21, 2));

      // Iron & brass C-clamps gripping the cantilevered workbench lip
      Draw.cClamp(ctx, 178, edgeY + 2, 0.92);
      Draw.cClamp(ctx, 1044, edgeY + 2, 0.92);

      // Subtle spruce wood shavings curls resting near the left bench edge
      ctx.save();
      ctx.strokeStyle = 'rgba(222, 174, 114, 0.65)';
      ctx.lineWidth = 2;
      [
        { x: 64, y: topY + 28, r: 7 },
        { x: 78, y: topY + 34, r: 5.5 },
        { x: 468, y: topY + 40, r: 6 },
        { x: 484, y: topY + 34, r: 4.5 }
      ].forEach((c) => {
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.r, 0.2, Math.PI * 1.55);
        ctx.stroke();
      });
      ctx.restore();
    }

    _renderBenchPropsLeft(ctx) {
      // Unrolled parchment blueprint draft on left workbench
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.moveTo(118, 540);
      ctx.lineTo(395, 535);
      ctx.lineTo(418, 570);
      ctx.lineTo(98, 572);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = this._patterns.parchment || '#e3cfab';
      ctx.beginPath();
      ctx.moveTo(122, 532);
      ctx.lineTo(386, 529);
      ctx.lineTo(408, 566);
      ctx.lineTo(100, 568);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#8b6f47';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      // Drawn geometric arcs on parchment
      ctx.strokeStyle = 'rgba(66, 46, 26, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(238, 549, 44, 11, -0.04, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(155, 550);
      ctx.lineTo(360, 547);
      ctx.stroke();

      // Curled parchment scroll tube on far left
      ctx.fillStyle = '#c8af80';
      this.compat.roundedRectPath(ctx, 88, 525, 22, 46, 8);
      ctx.fill();
      ctx.strokeStyle = '#6d5330';
      ctx.stroke();
      ctx.restore();

      // Brass oil lamp (interactive)
      const lx = 325;
      const ly = 540;
      const hovered = this.hoveredId === 'lamp';
      const flicker = (0.94 + Math.sin(this.time * 9.2) * 0.045) * this.lampLevel;

      // Grounded shadow
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(lx + 4, ly + 8, 42, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      // Warm pool on workbench & surrounding space
      if (this.lampLevel > 0.1) {
        const halo = ctx.createRadialGradient(lx, ly - 64, 6, lx, ly - 48, 220 * flicker);
        halo.addColorStop(0, `rgba(255, 232, 168, ${(0.48 * this.lampLevel).toFixed(3)})`);
        halo.addColorStop(0.32, `rgba(244, 168, 66, ${(0.22 * this.lampLevel).toFixed(3)})`);
        halo.addColorStop(1, 'rgba(244, 168, 66, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(lx, ly - 48, 220 * flicker, 0, Math.PI * 2);
        ctx.fill();
      }

      if (hovered) {
        ctx.strokeStyle = 'rgba(255, 222, 142, 0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(lx, ly + 4, 46, 13, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Stepped brass base & oil reservoir
      ctx.fillStyle = Draw.createBrassGradient(ctx, lx - 34, ly - 32, lx + 34, ly + 8, true);
      ctx.beginPath();
      ctx.ellipse(lx, ly, 34, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(lx - 26, ly - 2);
      ctx.quadraticCurveTo(lx - 30, ly - 30, lx - 14, ly - 36);
      ctx.lineTo(lx + 14, ly - 36);
      ctx.quadraticCurveTo(lx + 30, ly - 30, lx + 26, ly - 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#33200c';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Wick collar
      ctx.fillStyle = Draw.createBrassGradient(ctx, lx - 16, ly - 44, lx + 16, ly - 34, false);
      this.compat.roundedRectPath(ctx, lx - 15, ly - 46, 30, 12, 3);
      ctx.fill();
      ctx.stroke();

      // Animated flame inside glass chimney
      const flameH = 26 * flicker;
      const fg = ctx.createRadialGradient(lx, ly - 56, 2, lx, ly - 60, flameH);
      fg.addColorStop(0, '#fffdf0');
      fg.addColorStop(0.45, '#ffcb5b');
      fg.addColorStop(1, 'rgba(235, 118, 28, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.ellipse(lx, ly - 62, 11 * flicker, flameH * 0.72, Math.sin(this.time * 11) * 0.08, 0, Math.PI * 2);
      ctx.fill();

      // Blown glass chimney
      ctx.fillStyle = 'rgba(255, 244, 220, 0.14)';
      ctx.strokeStyle = 'rgba(255, 238, 200, 0.48)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(lx - 13, ly - 46);
      ctx.bezierCurveTo(lx - 24, ly - 66, lx - 12, ly - 88, lx - 10, ly - 108);
      ctx.lineTo(lx + 10, ly - 108);
      ctx.bezierCurveTo(lx + 12, ly - 88, lx + 24, ly - 66, lx + 13, ly - 46);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Small rosin dish next to lamp
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.ellipse(422, 548, 22, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = Draw.createBrassGradient(ctx, 402, 536, 442, 550, true);
      ctx.beginPath();
      ctx.ellipse(422, 544, 20, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#9e6224';
      ctx.beginPath();
      ctx.ellipse(422, 542, 13, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    _renderBenchPropsRight(ctx) {
      // Wooden resonator block + interactive A440 tuning fork
      const fx = 966;
      const fy = 532;
      const hovered = this.hoveredId === 'fork';

      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.44)';
      ctx.fillRect(fx - 44, fy + 16, 98, 12);

      // Resonator block
      ctx.fillStyle = '#4c301c';
      this.compat.roundedRectPath(ctx, fx - 42, fy - 4, 84, 26, 3);
      ctx.fill();
      ctx.strokeStyle = '#1f1208';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = '#1a0f08';
      this.compat.roundedRectPath(ctx, fx - 26, fy + 4, 52, 12, 2);
      ctx.fill();

      // Hover glow
      if (hovered || this.forkEnergy > 0.08) {
        const strength = hovered ? 0.34 : this.forkEnergy * 0.42;
        const g = ctx.createRadialGradient(fx, fy - 46, 6, fx, fy - 46, 76);
        g.addColorStop(0, `rgba(116, 215, 196, ${strength.toFixed(3)})`);
        g.addColorStop(1, 'rgba(116, 215, 196, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(fx, fy - 46, 76, 0, Math.PI * 2);
        ctx.fill();
      }

      // Vibrating steel tuning fork
      const vib = Math.sin(this.forkPhase) * this.forkEnergy * 3.2;
      ctx.save();
      ctx.translate(fx, fy - 4);
      ctx.strokeStyle = Draw.createSteelGradient(ctx, -18, 0, 18, 0);
      ctx.lineWidth = 5.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Stem
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -24);
      ctx.stroke();

      // Prongs (subtle double-image ghost when vibrating)
      const drawProngs = (offset, alpha) => {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.moveTo(-14 - offset, -84);
        ctx.lineTo(-14, -36);
        ctx.quadraticCurveTo(-14, -22, 0, -22);
        ctx.quadraticCurveTo(14, -22, 14, -36);
        ctx.lineTo(14 + offset, -84);
        ctx.stroke();
        ctx.restore();
      };

      if (this.forkEnergy > 0.05) {
        drawProngs(-vib, 0.35);
      }
      drawProngs(vib, 1);
      ctx.restore();

      // Glass acoustic vacuum tube with glowing filament (far right)
      const tx = 1096;
      const ty = 540;
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(tx + 3, ty + 8, 28, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Warm filament glow
      const tubeGlow = ctx.createRadialGradient(tx, ty - 42, 4, tx, ty - 42, 85);
      tubeGlow.addColorStop(0, 'rgba(255, 198, 108, 0.34)');
      tubeGlow.addColorStop(1, 'rgba(255, 198, 108, 0)');
      ctx.fillStyle = tubeGlow;
      ctx.beginPath();
      ctx.arc(tx, ty - 42, 85, 0, Math.PI * 2);
      ctx.fill();

      // Brass socket base
      ctx.fillStyle = Draw.createBrassGradient(ctx, tx - 22, ty - 16, tx + 22, ty + 4, true);
      this.compat.roundedRectPath(ctx, tx - 22, ty - 16, 44, 22, 4);
      ctx.fill();
      ctx.strokeStyle = '#2b1b0a';
      ctx.stroke();

      // Glass dome
      ctx.fillStyle = 'rgba(218, 240, 236, 0.14)';
      ctx.strokeStyle = 'rgba(220, 242, 238, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(tx - 18, ty - 16);
      ctx.lineTo(tx - 18, ty - 64);
      ctx.arc(tx, ty - 64, 18, Math.PI, 0, false);
      ctx.lineTo(tx + 18, ty - 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Internal filament coil
      ctx.strokeStyle = '#ffd57b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tx - 6, ty - 16);
      ctx.lineTo(tx - 6, ty - 56);
      ctx.quadraticCurveTo(tx, ty - 68, tx + 6, ty - 56);
      ctx.lineTo(tx + 6, ty - 16);
      ctx.stroke();

      // Small magnifying loupe lying near front right
      ctx.save();
      ctx.translate(866, 548);
      ctx.rotate(-0.2);
      ctx.strokeStyle = Draw.createBrassGradient(ctx, -20, -20, 20, 20, true);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 9, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(170, 226, 220, 0.25)';
      ctx.fill();
      ctx.fillStyle = '#4e2f1a';
      ctx.fillRect(16, -2.5, 28, 5);
      ctx.restore();
    }

    _renderTheodoliteHero(ctx) {
      if (this.rig) {
        this.rig.render(ctx, this._patterns.spruceGrain, this.time, this.resonanceEnergy, this.strings);
      }
    }

    _unusedOldHeroSkip() {
      const cx = 640;
      const baseY = 548;

      // Grounded contact shadow beneath the entire instrument plinth
      const shadow = ctx.createRadialGradient(cx, baseY + 10, 40, cx, baseY + 10, 220);
      shadow.addColorStop(0, 'rgba(0, 0, 0, 0.62)');
      shadow.addColorStop(0.65, 'rgba(0, 0, 0, 0.26)');
      shadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = shadow;
      ctx.beginPath();
      ctx.ellipse(cx, baseY + 10, 220, 28, 0, 0, Math.PI * 2);
      ctx.fill();

      // === Stepped Mahogany & Spruce Acoustic Soundbox Plinth ===
      const boxW = 310;
      const boxH = 54;
      const boxX = cx - boxW * 0.5;
      const boxY = baseY - boxH;

      // Lower brass skirt trim
      ctx.fillStyle = Draw.createBrassGradient(ctx, boxX - 8, baseY - 6, boxX + boxW + 8, baseY + 8, true);
      this.compat.roundedRectPath(ctx, boxX - 8, baseY - 6, boxW + 16, 16, 5);
      ctx.fill();
      ctx.strokeStyle = '#261708';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Main mahogany body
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

      // Arched spruce soundboard deck plate on top of plinth
      ctx.fillStyle = this._patterns.spruceGrain || '#c69158';
      this.compat.roundedRectPath(ctx, boxX + 18, boxY - 12, boxW - 36, 18, 6);
      ctx.fill();
      ctx.strokeStyle = '#4f2f14';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      // Flanking acoustic f-holes on the plinth face
      Draw.fHole(ctx, cx - 108, boxY + 26, 0.85, false);
      Draw.fHole(ctx, cx + 108, boxY + 26, 0.85, true);

      // Tiny brass corner escutcheons & rivets
      [boxX + 10, boxX + boxW - 10].forEach((rx) => {
        Draw.rivet(ctx, rx, boxY + 12, 2.4);
        Draw.rivet(ctx, rx, baseY - 14, 2.4);
      });

      // === Live Harmonic Resonance Scope Dial (inlaid center of plinth) ===
      const scopeX = cx;
      const scopeY = boxY + 27;
      ctx.fillStyle = Draw.createBrassGradient(ctx, scopeX - 66, scopeY - 19, scopeX + 66, scopeY + 19, false);
      this.compat.roundedRectPath(ctx, scopeX - 66, scopeY - 19, 132, 38, 10);
      ctx.fill();
      ctx.strokeStyle = '#241608';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Recessed dark teal glass screen
      ctx.fillStyle = '#0d2024';
      this.compat.roundedRectPath(ctx, scopeX - 60, scopeY - 14, 120, 28, 7);
      ctx.fill();

      // Live harmonic waveform shimmer
      ctx.save();
      this.compat.roundedRectPath(ctx, scopeX - 60, scopeY - 14, 120, 28, 7);
      ctx.clip();
      ctx.strokeStyle = 'rgba(116, 215, 196, 0.25)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(scopeX - 60, scopeY);
      ctx.lineTo(scopeX + 60, scopeY);
      ctx.stroke();

      const waveAmp = 3 + this.resonanceEnergy * 9.5;
      ctx.strokeStyle = '#7be6d2';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      for (let i = 0; i <= 60; i += 1) {
        const t = i / 60;
        const wx = scopeX - 58 + t * 116;
        const env = Math.sin(t * Math.PI);
        const wy =
          scopeY +
          Math.sin(t * Math.PI * 5 + this.time * 7.5) * waveAmp * env +
          Math.sin(t * Math.PI * 11 - this.time * 10) * waveAmp * 0.28 * env;
        if (i === 0) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.stroke();
      ctx.restore();

      // === Twin Swept Brass Trunnion Arch Arms ===
      const ringCy = 328;
      const ringR = 116;

      ctx.strokeStyle = Draw.createBrassGradient(ctx, cx - 140, ringCy, cx + 140, boxY, false);
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 118, boxY - 4);
      ctx.quadraticCurveTo(cx - 152, boxY - 96, cx - ringR - 14, ringCy);
      ctx.moveTo(cx + 118, boxY - 4);
      ctx.quadraticCurveTo(cx + 152, boxY - 96, cx + ringR + 14, ringCy);
      ctx.stroke();

      ctx.strokeStyle = '#2e1d0b';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx - 118, boxY - 4);
      ctx.quadraticCurveTo(cx - 152, boxY - 96, cx - ringR - 14, ringCy);
      ctx.moveTo(cx + 118, boxY - 4);
      ctx.quadraticCurveTo(cx + 152, boxY - 96, cx + ringR + 14, ringCy);
      ctx.stroke();

      // Left & right trunnion knurled thumbscrew knobs
      [cx - ringR - 18, cx + ringR + 18].forEach((kx) => {
        ctx.fillStyle = Draw.createBrassGradient(ctx, kx - 12, ringCy - 14, kx + 12, ringCy + 14, true);
        this.compat.roundedRectPath(ctx, kx - 12, ringCy - 14, 24, 28, 6);
        ctx.fill();
        ctx.strokeStyle = '#2b1b0a';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        Draw.rivet(ctx, kx, ringCy, 4);
      });

      // === Inner Harmonic Brass Pendulum (interactive) ===
      ctx.save();
      ctx.translate(cx, ringCy);
      ctx.rotate(this.pendulumAngle);

      // Rod
      ctx.strokeStyle = Draw.createBrassGradient(ctx, -3, 0, 3, 98, false);
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 92);
      ctx.stroke();

      // Pendulum bob disc
      const bobGlow = this.hoveredId === 'pendulum' ? 0.5 : 0.22;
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

      // === Central Subtle Backlit Sound Halo ===
      const halo = ctx.createRadialGradient(cx, ringCy, 14, cx, ringCy, ringR - 14);
      halo.addColorStop(0, `rgba(116, 215, 196, ${(0.08 + this.resonanceEnergy * 0.16).toFixed(3)})`);
      halo.addColorStop(0.6, 'rgba(246, 190, 98, 0.06)');
      halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, ringCy, ringR - 14, 0, Math.PI * 2);
      ctx.fill();

      // === Hero Graduated Brass Theodolite Rings ===
      // Outer static ring
      Draw.graduatedRing(ctx, cx, ringCy, ringR + 8, ringR - 10, 0, 72);
      // Inner counter-drifting vernier ring
      Draw.graduatedRing(ctx, cx, ringCy, ringR - 20, ringR - 31, this.theodoliteSweep * 1.4, 48);

      // Hairline brass crosshairs inside ring
      ctx.strokeStyle = 'rgba(220, 178, 96, 0.34)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - ringR + 32, ringCy);
      ctx.lineTo(cx + ringR - 32, ringCy);
      ctx.moveTo(cx, ringCy - ringR + 32);
      ctx.lineTo(cx, ringCy + ringR - 32);
      ctx.stroke();

      // === Rotating Optical Theodolite Barrel (interactive) ===
      ctx.save();
      ctx.translate(cx, ringCy);
      ctx.rotate(-0.34 + this.theodoliteSweep + Math.sin(this.time * 0.4) * 0.04);

      if (this.hoveredId === 'lens') {
        ctx.shadowColor = 'rgba(246, 206, 118, 0.55)';
        ctx.shadowBlur = 18;
      }

      // Main telescope tube
      const tubeGrad = Draw.createBrassGradient(ctx, 0, -24, 0, 24, false);
      ctx.fillStyle = tubeGrad;
      this.compat.roundedRectPath(ctx, -96, -18, 172, 36, 4);
      ctx.fill();
      ctx.strokeStyle = '#2d1c0a';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Flared objective lens hood (pointing toward skylight)
      ctx.fillStyle = Draw.createCopperGradient(ctx, 0, -26, 0, 26);
      ctx.beginPath();
      ctx.moveTo(72, -20);
      ctx.lineTo(116, -26);
      ctx.lineTo(116, 26);
      ctx.lineTo(72, 20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glass teal lens glint
      const lensGrad = ctx.createLinearGradient(112, -22, 118, 22);
      lensGrad.addColorStop(0, '#9bf0df');
      lensGrad.addColorStop(0.5, '#2b6764');
      lensGrad.addColorStop(1, '#10292d');
      ctx.fillStyle = lensGrad;
      ctx.beginPath();
      ctx.ellipse(115, 0, 5, 22, 0, 0, Math.PI * 2);
      ctx.fill();

      // Eyepiece assembly (rear left)
      ctx.fillStyle = '#3b2610';
      this.compat.roundedRectPath(ctx, -118, -12, 24, 24, 4);
      ctx.fill();
      ctx.strokeStyle = '#d9ac5e';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      // Decorative stepped brass bands
      [-48, 0, 44].forEach((bx) => {
        ctx.fillStyle = Draw.createBrassGradient(ctx, 0, -22, 0, 22, true);
        ctx.fillRect(bx - 5, -21, 10, 42);
        ctx.strokeStyle = '#2c1b09';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx - 5, -21, 10, 42);
      });

      // Center pivot axle boss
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

      // === Interactive Tensioned Harmonic Strings over Soundboard ===
      // Strings bridge from front deck (y: 562) up to the base of the ring arch (y: 472)
      // Rendered neatly in front of the plinth edge so they read immediately as playable!
      ctx.fillStyle = '#1b1109';
      this.compat.roundedRectPath(ctx, cx - 72, 474, 144, 7, 2);
      ctx.fill();
      ctx.fillStyle = Draw.createBrassGradient(ctx, cx - 72, 558, cx + 72, 566, true);
      this.compat.roundedRectPath(ctx, cx - 72, 558, 144, 8, 2);
      ctx.fill();

      for (let i = 0; i < this.strings.length; i += 1) {
        const s = this.strings[i];
        const vib = Math.sin(s.phase) * s.amp;
        const glow = s.hover || s.amp > 0.4;

        ctx.save();
        if (glow) {
          ctx.shadowColor = 'rgba(255, 224, 142, 0.85)';
          ctx.shadowBlur = 8;
        }
        ctx.strokeStyle = glow ? '#fff0c2' : '#e0b76e';
        ctx.lineWidth = 2.6 - i * 0.35;
        ctx.beginPath();
        ctx.moveTo(s.x, 478);
        ctx.quadraticCurveTo(s.x + vib, 519, s.x, 560);
        ctx.stroke();
        ctx.restore();

        // Tuning pegs at top bar
        Draw.rivet(ctx, s.x, 477, 3.6);
      }

      // Small arched brass crest finial atop the theodolite ring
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

    _renderRipples(ctx) {
      for (let i = 0; i < this.ripples.length; i += 1) {
        const rp = this.ripples[i];
        ctx.save();
        ctx.strokeStyle = `${rp.color}${rp.alpha.toFixed(3)})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    _renderAtmosphere(ctx, viewport, pX, pY) {
      // Diagonal volumetric dusk sunbeam streaming from the arched window across the theodolite
      ctx.save();
      ctx.translate(pX * 0.6, pY * 0.6);
      const beam = ctx.createLinearGradient(150, 95, 760, 580);
      beam.addColorStop(0, 'rgba(246, 198, 120, 0.16)');
      beam.addColorStop(0.55, 'rgba(240, 184, 98, 0.08)');
      beam.addColorStop(1, 'rgba(240, 184, 98, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(105, 110);
      ctx.lineTo(350, 110);
      ctx.lineTo(940, 620);
      ctx.lineTo(340, 620);
      ctx.closePath();
      ctx.fill();

      // Sunlit floating dust motes
      for (let i = 0; i < this.dust.length; i += 1) {
        const m = this.dust[i];
        const twinkle = 0.72 + Math.sin(this.time * 1.8 + m.phase) * 0.28;
        ctx.fillStyle = `rgba(255, 232, 178, ${(m.alpha * twinkle).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Dim warmth modifier when oil lamp is lowered
      if (this.lampLevel < 0.95) {
        const dim = (1 - this.lampLevel) * 0.26;
        ctx.fillStyle = `rgba(12, 14, 18, ${dim.toFixed(3)})`;
        ctx.fillRect(viewport.visibleLeft, viewport.visibleTop, viewport.visibleWidth, viewport.visibleHeight);
      }

      // Subtle film grain texture for painterly warmth
      if (this._patterns.filmGrain) {
        ctx.save();
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = this._patterns.filmGrain;
        ctx.fillRect(viewport.visibleLeft, viewport.visibleTop, viewport.visibleWidth, viewport.visibleHeight);
        ctx.restore();
      }

      // Edge-to-edge warm obsidian vignette
      const cx = this.config.STAGE_WIDTH * 0.5;
      const cy = this.config.STAGE_HEIGHT * 0.46;
      const outerR = Math.max(viewport.visibleWidth, viewport.visibleHeight) * 0.74;
      const vig = ctx.createRadialGradient(cx, cy, outerR * 0.42, cx, cy, outerR);
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(1, 'rgba(10, 7, 5, 0.58)');
      ctx.fillStyle = vig;
      ctx.fillRect(viewport.visibleLeft, viewport.visibleTop, viewport.visibleWidth, viewport.visibleHeight);
    }

    _renderFrameBrackets(ctx, viewport) {
      const l = viewport.visibleLeft + 10;
      const t = viewport.visibleTop + 10;
      const r = viewport.visibleRight - 10;
      const b = viewport.visibleBottom - 10;

      // Delicate inner hairline brass border
      ctx.strokeStyle = 'rgba(214, 168, 86, 0.22)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(l + 6, t + 6, r - l - 12, b - t - 12);

      Draw.cornerBracket(ctx, l, t, 0.85, 0.85);
      Draw.cornerBracket(ctx, r, t, -0.85, 0.85);
      Draw.cornerBracket(ctx, l, b, 0.85, -0.85);
      Draw.cornerBracket(ctx, r, b, -0.85, -0.85);
    }

    _renderInteractionToast(ctx) {
      const alpha = Math.min(1, this.lastInteractionTimer * 1.4);
      const text = this.lastInteractionLabel;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '600 13px Georgia, "Times New Roman", serif';
      const tw = ctx.measureText(text).width;
      const bw = tw + 36;
      const bh = 30;
      const bx = (this.config.STAGE_WIDTH - bw) * 0.5;
      const by = 648;

      ctx.fillStyle = 'rgba(24, 16, 11, 0.84)';
      this.compat.roundedRectPath(ctx, bx, by, bw, bh, 15);
      ctx.fill();
      ctx.strokeStyle = 'rgba(216, 171, 91, 0.65)';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      ctx.fillStyle = '#f3e1bd';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, this.config.STAGE_WIDTH * 0.5, by + bh * 0.5 + 0.5);
      ctx.restore();
    }
  }

  LG.WorkshopScene = WorkshopScene;
})(window);

(function (global) {
  'use strict';

  const LG = (global.LuthierGame = global.LuthierGame || {});

  /**
   * Main HTML5 Canvas game bootstrapper & lifecycle coordinator.
   * Connects compatibility layer, HiDPI viewport, input, assets, state machine,
   * audio engine, workshop scene, and lightweight HTML HUD overlays.
   */
  class Game {
    constructor() {
      this.config = LG.CONFIG;
      this.statesEnum = LG.GAME_STATES;
      this.compat = LG.compat;
      this.capabilities = this.compat.detectCapabilities();

      this.stageEl = document.getElementById('stage');
      this.canvas = document.getElementById('game-canvas');
      this.hudLayer = document.getElementById('hud-layer');
      this.loadingOverlay = document.getElementById('loading-overlay');
      this.loadingFill = document.getElementById('loading-bar-fill');
      this.loadingText = document.getElementById('loading-status');
      this.titleOverlay = document.getElementById('title-overlay');
      this.pauseOverlay = document.getElementById('pause-overlay');
      this.winOverlay = document.getElementById('win-overlay');
      this.loseOverlay = document.getElementById('lose-overlay');
      this.workshopHud = document.getElementById('workshop-hud');
      this.stateBadge = document.getElementById('state-badge');
      this.errorOverlay = document.getElementById('error-overlay');
      this.errorMessage = document.getElementById('error-message');

      this.btnEnter = document.getElementById('btn-enter');
      this.btnPause = document.getElementById('btn-pause');
      this.btnResume = document.getElementById('btn-resume');
      this.btnRestart = document.getElementById('btn-restart');
      this.btnTitle = document.getElementById('btn-title');
      this.btnWinRestart = document.getElementById('btn-win-restart');
      this.btnWinTitle = document.getElementById('btn-win-title');
      this.btnLoseRestart = document.getElementById('btn-lose-restart');
      this.btnLoseTitle = document.getElementById('btn-lose-title');
      this.btnMute = document.getElementById('btn-mute');
      this.btnDebug = document.getElementById('btn-debug');
      this.btnLevels = document.getElementById('btn-levels');
      this.btnTitleLevels = document.getElementById('btn-title-levels');
      this.btnCloseLevels = document.getElementById('btn-close-levels');
      this.btnHowToPlay = document.getElementById('btn-how-to-play');
      this.btnCloseHowTo = document.getElementById('btn-close-howto');
      this.btnHowToPrev = document.getElementById('btn-howto-prev');
      this.btnHowToNext = document.getElementById('btn-howto-next');
      this.btnHowToStart = document.getElementById('btn-howto-start');
      this.howToPageIndicator = document.getElementById('howto-page-indicator');
      this.howToPageTitle = document.getElementById('howto-page-title');
      this.howToPageBody = document.getElementById('howto-page-body');
      this.howToPageIndex = 0;
      this.howToPages = [
        {
          title: '1 · Aim & Reposition',
          body: 'Drag the transit scope or press W/S, Q/E, or ↑/↓ to aim. Drag the fret carriage or press A/D / ←/→ to reposition. Hold Shift for fine precision.'
        },
        {
          title: '2 · Laser Viaducts',
          body: 'Lock onto a resonant node (LOCKED) and press SPACE to set an anchor, then lock a second node and press SPACE to link across chasms. Avoid baffles!'
        },
        {
          title: '3 · Pressure & Tension',
          body: 'Watch the central pressure gauge (REDLINE) and pluck dissonant strings (1–4 or click) to relieve active tension hazards before rupture.'
        }
      ];
      this.levelSelectOverlay = document.getElementById('level-select-overlay');
      this.howToPlayOverlay = document.getElementById('how-to-play-overlay');
      this.levelList = document.getElementById('level-list');

      this.hudPressureFill = document.getElementById('hud-pressure-fill');
      this.hudPressureVal = document.getElementById('hud-pressure-val');
      this.hudTensionFill = document.getElementById('hud-tension-fill');
      this.hudTensionVal = document.getElementById('hud-tension-val');
      this.hudProgressFill = document.getElementById('hud-progress-fill');
      this.hudProgressVal = document.getElementById('hud-progress-val');
      this.hudAlignDot = document.getElementById('hud-align-dot');
      this.hudAlignText = document.getElementById('hud-align-text');
      this.tutorialBanner = document.getElementById('tutorial-banner');
      this.tutorialTitle = document.getElementById('tutorial-title');
      this.tutorialText = document.getElementById('tutorial-text');

      this.events = new LG.EventBus();
      this.tutorial = new LG.TutorialManager(this.events);
      this.audio = new LG.AudioEngine(this.capabilities, this.events);
      this.assets = new LG.AssetManager(this.config, this.compat);
      this.state = new LG.StateManager(this.events);

      this.viewport = null;
      this.input = null;
      this.scene = null;

      this.rafId = null;
      this.lastTimestamp = 0;
      this.running = false;
      this.showDebug = false;
      this.fps = 60;
      this._fpsSamples = [];
      this._resizeObserver = null;
      this._frameCount = 0;

      this._init();
    }

    _showFatalError(message) {
      if (this.errorMessage) this.errorMessage.textContent = message;
      if (this.errorOverlay) this.errorOverlay.hidden = false;
      if (this.loadingOverlay) this.loadingOverlay.hidden = true;
    }

    _init() {
      if (!this.canvas || !this.capabilities.canvas2d) {
        this._showFatalError(
          'HTML5 Canvas 2D is not supported in this browser. Please update your browser to view Luthier Theodolite.'
        );
        return;
      }

      try {
        this.viewport = new LG.ViewportManager(this.canvas, this.stageEl, this.config);
        this.input = new LG.InputManager(this.canvas, this.viewport, this.events, this.capabilities);
        this.scene = new LG.WorkshopScene(this.config, this.assets, this.compat, this.audio, this.events);
      } catch (err) {
        console.error('[Game] Initialization error:', err);
        this._showFatalError(`Unable to initialize graphics context: ${err.message}`);
        return;
      }

      this._registerStates();
      this._bindEvents();
      this._bindResize();

      this.state.setState(this.statesEnum.BOOT);
      this.state.setState(this.statesEnum.LOADING);
      this._startLoop();
    }

    _registerStates() {
      const S = this.statesEnum;

      this.state.register(S.BOOT, {
        onEnter: () => {
          this._syncOverlays(S.BOOT);
        }
      });

      this.state.register(S.LOADING, {
        onEnter: () => {
          this._syncOverlays(S.LOADING);
          this._beginAssetLoad();
        },
        render: (ctx, viewport) => {
          ctx.fillStyle = this.config.PALETTE.shadowDeep;
          ctx.fillRect(
            viewport.visibleLeft,
            viewport.visibleTop,
            viewport.visibleWidth,
            viewport.visibleHeight
          );
        }
      });

      this.state.register(S.TITLE, {
        onEnter: () => {
          this.input.setCursor('default');
          this._syncOverlays(S.TITLE);
        },
        update: (dt) => {
          this.scene.setPointer(this.input.nx * 0.55, this.input.ny * 0.55);
          this.scene.handleHover(0, 0, false);
          this.scene.update(dt, this.capabilities.reducedMotion);
        },
        render: (ctx, viewport) => {
          this.scene.render(ctx, viewport, S.TITLE);
          // Gentle dim behind title typography so contrast stays crisp
          ctx.save();
          const grad = ctx.createLinearGradient(0, 0, 0, this.config.STAGE_HEIGHT);
          grad.addColorStop(0, 'rgba(12, 9, 7, 0.34)');
          grad.addColorStop(0.5, 'rgba(12, 9, 7, 0.16)');
          grad.addColorStop(1, 'rgba(12, 9, 7, 0.52)');
          ctx.fillStyle = grad;
          ctx.fillRect(
            viewport.visibleLeft,
            viewport.visibleTop,
            viewport.visibleWidth,
            viewport.visibleHeight
          );
          ctx.restore();
        }
      });

      this.state.register(S.WORKSHOP, {
        onEnter: () => {
          this._syncOverlays(S.WORKSHOP);
        },
        update: (dt) => {
          this.scene.setPointer(this.input.nx, this.input.ny);
          const hovered = this.input.inside
            ? this.scene.handleHover(this.input.x, this.input.y, true)
            : this.scene.handleHover(-999, -999, false);
          this.input.setCursor(this.scene.rig.dragMode ? 'grabbing' : hovered ? 'pointer' : 'default');
          this.scene.update(dt, this.capabilities.reducedMotion, this.input);
        },
        render: (ctx, viewport) => {
          this.scene.render(ctx, viewport, S.WORKSHOP);
        }
      });

      this.state.register(S.PAUSED, {
        onEnter: () => {
          this.input.setCursor('default');
          this._syncOverlays(S.PAUSED);
        },
        update: () => {},
        render: (ctx, viewport) => {
          this.scene.render(ctx, viewport, S.PAUSED);
          ctx.save();
          ctx.fillStyle = 'rgba(14, 10, 8, 0.58)';
          ctx.fillRect(viewport.visibleLeft, viewport.visibleTop, viewport.visibleWidth, viewport.visibleHeight);
          ctx.restore();
        }
      });

      this.state.register(S.WIN, {
        onEnter: () => {
          this.input.setCursor('default');
          this._syncOverlays(S.WIN);
        },
        render: (ctx, viewport) => {
          this.scene.render(ctx, viewport, S.WIN);
        }
      });

      this.state.register(S.LOSE, {
        onEnter: () => {
          this.input.setCursor('default');
          this._syncOverlays(S.LOSE);
        },
        render: (ctx, viewport) => {
          this.scene.render(ctx, viewport, S.LOSE);
        }
      });
    }

    async _beginAssetLoad() {
      const updateUI = (progress) => {
        const pct = Math.round(progress * 100);
        if (this.loadingFill) this.loadingFill.style.width = `${pct}%`;
        if (this.loadingText) this.loadingText.textContent = `Calibrating workshop instruments… ${pct}%`;
      };

      try {
        await this.assets.loadAll(LG.ASSET_MANIFEST, updateUI);
      } catch (err) {
        console.warn('[Game] Non-fatal asset load warning:', err);
      }

      // Brief settle so the player perceives a deliberate brass calibration boot
      global.setTimeout(() => {
        if (this.state.currentName === this.statesEnum.LOADING) {
          this.state.setState(this.statesEnum.TITLE);
        }
      }, 240);
    }

    _syncOverlays(stateName) {
      const S = this.statesEnum;
      if (this.loadingOverlay) this.loadingOverlay.hidden = stateName !== S.LOADING;
      if (this.titleOverlay) this.titleOverlay.hidden = stateName !== S.TITLE;
      if (this.pauseOverlay) this.pauseOverlay.hidden = stateName !== S.PAUSED;
      if (this.winOverlay) this.winOverlay.hidden = stateName !== S.WIN;
      if (this.loseOverlay) this.loseOverlay.hidden = stateName !== S.LOSE;
      if (this.workshopHud) this.workshopHud.hidden = stateName !== S.WORKSHOP && stateName !== S.PAUSED;
      if (this.tutorialBanner) this.tutorialBanner.hidden = stateName !== S.WORKSHOP;
      if (this.stateBadge) this.stateBadge.textContent = stateName;
      if (this.btnPause) {
        this.btnPause.setAttribute('aria-pressed', stateName === S.PAUSED ? 'true' : 'false');
        this.btnPause.textContent = stateName === S.PAUSED ? 'Resume' : 'Pause';
      }
      document.body.setAttribute('data-state', stateName.toLowerCase());
    }

    _bindEvents() {
      const S = this.statesEnum;

      if (this.btnEnter) {
        this.btnEnter.addEventListener('click', () => {
          this.audio.unlock();
          this.audio.playEnterChime();
          this.state.setState(S.WORKSHOP);
        });
      }

      if (this.btnPause) {
        this.btnPause.addEventListener('click', () => {
          this.audio.unlock();
          this.audio.playBrassClick();
          this.togglePause();
        });
      }

      if (this.btnResume) {
        this.btnResume.addEventListener('click', () => {
          this.audio.unlock();
          this.audio.playBrassClick();
          this.state.setState(S.WORKSHOP);
        });
      }

      [this.btnRestart, this.btnWinRestart, this.btnLoseRestart].forEach((btn) => {
        if (btn) btn.addEventListener('click', () => this.restartWorkshop());
      });

      [this.btnTitle, this.btnWinTitle, this.btnLoseTitle].forEach((btn) => {
        if (btn) {
          btn.addEventListener('click', () => {
            this.audio.unlock();
            this.audio.playBrassClick();
            this.state.setState(S.TITLE);
          });
        }
      });

      if (this.btnMute) {
        this.btnMute.addEventListener('click', () => {
          const muted = this.audio.toggleMute();
          this.btnMute.textContent = muted ? 'Sound: Off' : 'Sound: On';
          this.btnMute.setAttribute('aria-pressed', muted ? 'true' : 'false');
        });
      }

      if (this.btnDebug) {
        this.btnDebug.addEventListener('click', () => {
          this.showDebug = !this.showDebug;
          this.btnDebug.setAttribute('aria-pressed', this.showDebug ? 'true' : 'false');
        });
      }

      [this.btnLevels, this.btnTitleLevels].forEach((btn) => {
        if (btn) {
          btn.addEventListener('click', () => {
            this.audio.unlock();
            this.audio.playBrassClick();
            this._renderLevelSelect();
            if (this.levelSelectOverlay) this.levelSelectOverlay.hidden = false;
          });
        }
      });

      if (this.btnHowToPlay) {
        this.btnHowToPlay.addEventListener('click', () => {
          this.audio.unlock();
          this.audio.playBrassClick();
          this.howToPageIndex = 0;
          this._renderHowToPage();
          if (this.howToPlayOverlay) this.howToPlayOverlay.hidden = false;
        });
      }

      if (this.btnHowToPrev) {
        this.btnHowToPrev.addEventListener('click', () => {
          this.audio.playBrassClick();
          this.howToPageIndex = Math.max(0, this.howToPageIndex - 1);
          this._renderHowToPage();
        });
      }

      if (this.btnHowToNext) {
        this.btnHowToNext.addEventListener('click', () => {
          this.audio.playBrassClick();
          this.howToPageIndex = Math.min(this.howToPages.length - 1, this.howToPageIndex + 1);
          this._renderHowToPage();
        });
      }

      if (this.btnHowToStart) {
        this.btnHowToStart.addEventListener('click', () => {
          this.audio.unlock();
          this.audio.playEnterChime();
          if (this.howToPlayOverlay) this.howToPlayOverlay.hidden = true;
          this.restartWorkshop();
        });
      }

      if (this.btnCloseHowTo) {
        this.btnCloseHowTo.addEventListener('click', () => {
          this.audio.playBrassClick();
          if (this.howToPlayOverlay) this.howToPlayOverlay.hidden = true;
        });
      }

      if (this.btnCloseLevels) {
        this.btnCloseLevels.addEventListener('click', () => {
          if (this.levelSelectOverlay) this.levelSelectOverlay.hidden = true;
        });
      }

      // Canvas interaction forwarding
      this.events.on('input:down', (pt) => {
        if (this.state.currentName === S.WORKSHOP) {
          this.scene.handleClick(pt.x, pt.y, true);
        }
      });

      this.events.on('input:move', (pt) => {
        if (this.state.currentName === S.WORKSHOP) {
          this.scene.handlePointerMove(pt.x, pt.y);
        }
      });

      this.events.on('input:up', () => {
        if (this.state.currentName === S.WORKSHOP) {
          this.scene.handlePointerUp();
        }
      });

      this.events.on('input:wheel', (e) => {
        if (this.state.currentName === S.WORKSHOP) {
          this.scene.handleWheel(e.deltaY, e.x, e.y);
        }
      });

      // Keyboard shortcuts
      this.events.on('input:keydown', ({ code, event }) => {
        if (code === 'F3' || code === 'Backquote') {
          if (event) event.preventDefault();
          this.showDebug = !this.showDebug;
          if (this.btnDebug) {
            this.btnDebug.setAttribute('aria-pressed', this.showDebug ? 'true' : 'false');
          }
          return;
        }
        if (code === 'Escape' || code === 'KeyP') {
          if (this.state.currentName === S.WORKSHOP || this.state.currentName === S.PAUSED) {
            this.togglePause();
          }
          return;
        }
        if (code === 'Enter' || code === 'Space') {
          if (this.state.currentName === S.TITLE) {
            if (event) event.preventDefault();
            this.audio.unlock();
            this.audio.playEnterChime();
            this.state.setState(S.WORKSHOP);
          }
        }
        if (code === 'KeyM') {
          const muted = this.audio.toggleMute();
          if (this.btnMute) {
            this.btnMute.textContent = muted ? 'Sound: Off' : 'Sound: On';
            this.btnMute.setAttribute('aria-pressed', muted ? 'true' : 'false');
          }
        }
        // Number keys 1-4 pluck G/D/A/E strings inside Workshop mode
        if (this.state.currentName === S.WORKSHOP) {
          if (code === 'KeyR') {
            this.audio.unlock();
            this.scene.rig.reset();
            return;
          }
          if (code === 'KeyC') {
            this.audio.unlock();
            this.scene.rig.viaducts.clear();
            return;
          }
          if (code === 'Space') {
            if (event) event.preventDefault();
            this.audio.unlock();
            this.scene.rig.fireSightPulse();
            return;
          }
          const idx = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(code);
          if (idx >= 0) {
            this.audio.unlock();
            this.scene.pluckString(idx);
          }
        }
      });

      // Keep tab switching tidy
      document.addEventListener('visibilitychange', () => {
        if (document.hidden && this.state.currentName === S.WORKSHOP) {
          this.lastTimestamp = 0;
        }
      });
    }

    _bindResize() {
      const handleResize = () => {
        if (this.viewport) this.viewport.resize();
      };

      global.addEventListener('resize', handleResize);
      global.addEventListener('orientationchange', handleResize);

      if (this.capabilities.resizeObserver && this.stageEl) {
        this._resizeObserver = new global.ResizeObserver(handleResize);
        this._resizeObserver.observe(this.stageEl);
      }
    }

    restartWorkshop() {
      this.audio.unlock();
      this.audio.playBrassClick();
      this.tutorial.reset();
      if (this.scene && this.scene.rig) {
        this.scene.rig.reset();
        this.scene.rig.viaducts.clear();
        this.scene.rig.pressure = 0.12;
        this.scene.rig.overheated = false;
        this.scene.rig.redlineCount = 0;
      }
      this.state.setState(this.statesEnum.WORKSHOP);
    }

    togglePause() {
      const S = this.statesEnum;
      if (this.state.currentName === S.WORKSHOP) {
        this.state.setState(S.PAUSED);
      } else if (this.state.currentName === S.PAUSED) {
        this.state.setState(S.WORKSHOP);
      }
    }

    _startLoop() {
      if (this.running) return;
      this.running = true;
      this.lastTimestamp = this.compat.nowMs();

      const tick = (ts) => {
        if (!this.running) return;
        const now = typeof ts === 'number' ? ts : this.compat.nowMs();
        const rawDt = this.lastTimestamp ? (now - this.lastTimestamp) / 1000 : this.config.FIXED_STEP;
        this.lastTimestamp = now;
        const dt = Math.min(this.config.MAX_DT, Math.max(0.001, rawDt));

        // Track smoothed FPS
        this._fpsSamples.push(1 / dt);
        if (this._fpsSamples.length > 24) this._fpsSamples.shift();
        if (this._frameCount % 6 === 0) {
          const sum = this._fpsSamples.reduce((a, b) => a + b, 0);
          this.fps = Math.round(sum / this._fpsSamples.length);
        }

        try {
          this.state.update(dt, this);
          if (this.state.currentName === this.statesEnum.WORKSHOP) {
            this.tutorial.update(this.scene.rig);
            const diff = this.tutorial.getDifficulty();
            if (this.scene.rig) {
              this.scene.rig.pressureDifficulty = diff.pressureDifficulty;
              this.scene.rig.lockToleranceDeg = diff.lockToleranceDeg;
              if (this.scene.rig.redlineCount >= 3) {
                this.state.setState(this.statesEnum.LOSE);
              } else if (this.tutorial.completed) {
                this.state.setState(this.statesEnum.WIN);
              }
            }
            this.scene.tensionRate = diff.tensionRate;
            this._updateHudTelemetry();
          }
          const ctx = this.viewport.beginFrame();
          this.state.render(ctx, this.viewport, this);
          if (this.showDebug) {
            this._renderDebugHud(ctx, this.viewport);
          }
          this.viewport.endFrame();
          this._frameCount += 1;
        } catch (err) {
          console.error('[Game] Frame loop error:', err);
          this.running = false;
          this._showFatalError(`Render error: ${err.message}`);
          return;
        }

        this.rafId = this.compat.raf(tick);
      };

      this.rafId = this.compat.raf(tick);
    }

    _renderHowToPage() {
      const page = this.howToPages[this.howToPageIndex];
      if (!page) return;
      if (this.howToPageIndicator) {
        this.howToPageIndicator.textContent = `${this.howToPageIndex + 1} / ${this.howToPages.length}`;
      }
      if (this.howToPageTitle) this.howToPageTitle.textContent = page.title;
      if (this.howToPageBody) this.howToPageBody.textContent = page.body;
      if (this.btnHowToPrev) this.btnHowToPrev.disabled = this.howToPageIndex === 0;
      if (this.btnHowToNext) this.btnHowToNext.disabled = this.howToPageIndex === this.howToPages.length - 1;
    }

    _renderLevelSelect() {
      if (!this.levelList) return;
      this.levelList.innerHTML = '';
      this.tutorial.challenges.forEach((ch, idx) => {
        const unlocked = this.tutorial.isLevelUnlocked(idx);
        const done = this.tutorial.completedLevels.has(idx);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'brass-btn level-item';
        btn.disabled = !unlocked;
        btn.textContent = `${ch.title} — ${done ? 'Completed' : unlocked ? 'Unlocked' : 'Locked'}`;
        btn.addEventListener('click', () => {
          if (this.tutorial.selectLevel(idx, this.scene && this.scene.rig)) {
            if (this.levelSelectOverlay) this.levelSelectOverlay.hidden = true;
          }
        });
        this.levelList.appendChild(btn);
      });
    }

    _updateHudTelemetry() {
      if (!this.scene || !this.scene.rig) return;
      const rig = this.scene.rig;
      const psi = Math.round(rig.pressure * 100);
      const pressureDanger = rig.overheated || rig.pressure >= rig.redlineThreshold;

      if (this.hudPressureFill) {
        this.hudPressureFill.style.width = `${psi}%`;
        this.hudPressureFill.classList.toggle('is-danger', pressureDanger);
      }
      if (this.hudPressureVal) {
        this.hudPressureVal.textContent = rig.overheated ? 'VENTING!' : `${psi} PSI`;
      }

      let maxTension = 0;
      for (let i = 0; i < this.scene.strings.length; i += 1) {
        if (this.scene.strings[i].tension > maxTension) {
          maxTension = this.scene.strings[i].tension;
        }
      }
      const tensionPct = Math.round(maxTension * 100);
      const hasHazard = this.scene.activeHazards && this.scene.activeHazards.length > 0;
      if (this.hudTensionFill) {
        this.hudTensionFill.style.width = `${tensionPct}%`;
        this.hudTensionFill.classList.toggle('is-danger', hasHazard);
      }
      if (this.hudTensionVal) {
        this.hudTensionVal.textContent = hasHazard
          ? `HAZARD ${this.scene.activeHazards.join(',')}`
          : `${tensionPct}%`;
      }

      const links = rig.viaducts.viaducts.length;
      const goal = 6;
      const progPct = Math.min(100, Math.round((links / goal) * 100));
      if (this.hudProgressFill) this.hudProgressFill.style.width = `${progPct}%`;
      if (this.hudProgressVal) this.hudProgressVal.textContent = `${links} / ${goal}`;

      if (this.hudAlignDot) this.hudAlignDot.setAttribute('data-status', rig.alignment.status);
      if (this.hudAlignText) {
        this.hudAlignText.textContent = rig.alignment.node
          ? `${rig.alignment.status}: ${rig.alignment.node.label}`
          : rig.alignment.status;
      }

      const step = this.tutorial.getCurrentStep();
      if (this.tutorialTitle) this.tutorialTitle.textContent = step.title;
      if (this.tutorialText) this.tutorialText.textContent = step.instruction;
    }

    _renderDebugHud(ctx, viewport) {
      const vp = viewport.getSnapshot();
      const lines = [
        `STATE   : ${this.state.currentName}`,
        `FPS     : ${this.fps}  (Frames: ${this._frameCount})`,
        `STAGE   : ${this.config.STAGE_WIDTH}x${this.config.STAGE_HEIGHT}`,
        `VIEW    : ${vp.cssWidth}x${vp.cssHeight} @ ${vp.dpr}x DPR`,
        `BUFFER  : ${vp.pixelWidth}x${vp.pixelHeight} (scale ${vp.scale})`,
        `POINTER : ${Math.round(this.input.x)}, ${Math.round(this.input.y)}`,
        `AUDIO   : ${this.capabilities.webAudio ? (this.audio.muted ? 'muted' : 'ready') : 'unavailable'}`,
        `COMPAT  : rAF=${this.capabilities.requestAnimationFrame} RO=${this.capabilities.resizeObserver} PE=${this.capabilities.pointerEvents}`
      ];

      const x = viewport.visibleLeft + 24;
      const y = viewport.visibleTop + 66;
      const w = 310;
      const h = lines.length * 17 + 18;

      ctx.save();
      ctx.fillStyle = 'rgba(14, 10, 8, 0.84)';
      this.compat.roundedRectPath(ctx, x, y, w, h, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(216, 171, 91, 0.58)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.font = '12px Consolas, "Courier New", monospace';
      ctx.fillStyle = '#f3d48b';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      lines.forEach((line, i) => {
        ctx.fillText(line, x + 12, y + 10 + i * 17);
      });
      ctx.restore();
    }

    getDiagnostics() {
      return {
        version: this.config.VERSION,
        state: this.state.currentName,
        frameCount: this._frameCount,
        fps: this.fps,
        viewport: this.viewport ? this.viewport.getSnapshot() : null,
        capabilities: this.capabilities,
        assetsLoaded: this.assets.loadedCount,
        assetsTotal: this.assets.totalCount,
        textures: Array.from(this.assets.textures.keys()),
        environmentCache:
          this.scene && this.scene.environment ? this.scene.environment.stats : null,
        running: this.running
      };
    }

    destroy() {
      this.running = false;
      if (this.rafId !== null) this.compat.caf(this.rafId);
      if (this._resizeObserver) this._resizeObserver.disconnect();
      if (this.input) this.input.destroy();
      this.events.clear();
    }
  }

  function bootstrap() {
    if (LG.instance) return;
    LG.instance = new Game();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})(window);

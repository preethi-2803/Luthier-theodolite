(function (global) {
  'use strict';

  const LG = (global.LuthierGame = global.LuthierGame || {});
  const STORAGE_KEY = 'luthier_theodolite_progress_v1';

  /**
   * Guided Tutorial, 5-Level Challenge Progression, Unlocking & Save Persistence.
   */
  class TutorialManager {
    constructor(events) {
      this.events = events;
      this.steps = [
        {
          id: 'aim',
          title: 'Step 1/3 · Aim & Align',
          instruction: 'Rotate the transit scope (W/S or drag ring) to lock onto Clockwork Regulator.'
        },
        {
          id: 'anchor',
          title: 'Step 2/3 · Set Anchor',
          instruction: 'Press SPACE to anchor the laser viaduct at Clockwork Regulator.'
        },
        {
          id: 'connect',
          title: 'Step 3/3 · Cross-Chasm Link',
          instruction: 'Aim at Brass Chime Bells and press SPACE to complete the viaduct.'
        }
      ];

      this.challenges = [
        {
          id: 'chasm-resonance',
          title: 'Challenge 1 · Chasm Resonance',
          instruction: 'Link 2 laser viaducts across the workshop while managing active string tension.',
          targetLinks: 2,
          pressureDifficulty: 1.15,
          tensionRate: 1.15,
          lockToleranceDeg: 3.0
        },
        {
          id: 'grand-network',
          title: 'Challenge 2 · Grand Acoustic Network',
          instruction: 'Link 3 laser viaducts under high pressure load and dissonant hazards!',
          targetLinks: 3,
          pressureDifficulty: 1.35,
          tensionRate: 1.4,
          lockToleranceDeg: 2.7
        },
        {
          id: 'abyssal-convergence',
          title: 'Challenge 3 · Abyssal Convergence',
          instruction: 'Link 4 multi-chasm viaducts around acoustic baffles under extreme pressure!',
          targetLinks: 4,
          pressureDifficulty: 1.6,
          tensionRate: 1.7,
          lockToleranceDeg: 2.4
        },
        {
          id: 'harmonic-masterwork',
          title: 'Challenge 4 · Harmonic Masterwork',
          instruction: 'Link 5 connected chasm viaducts while surviving peak string tension!',
          targetLinks: 5,
          pressureDifficulty: 1.85,
          tensionRate: 2.05,
          lockToleranceDeg: 2.1
        },
        {
          id: 'grand-symphony',
          title: 'Final Level · Grand Theodolite Symphony',
          instruction: 'Link 6 complex node viaducts across chasms while surviving redline & tension hazards!',
          targetLinks: 6,
          pressureDifficulty: 2.15,
          tensionRate: 2.4,
          lockToleranceDeg: 1.8
        }
      ];

      this.stepIndex = 0;
      this.challengeIndex = -1;
      this.completed = false;
      this.unlockedLevel = 0; // 0..4 (maps to challenges[0..4])
      this.completedLevels = new Set();
      this.bestRecords = {}; // { [levelIndex]: { links, completedAt } }

      this._loadProgress();
    }

    _loadProgress() {
      try {
        if (typeof global.localStorage === 'undefined') return;
        const raw = global.localStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        const data = JSON.parse(raw);
        if (typeof data.unlockedLevel === 'number') {
          this.unlockedLevel = Math.max(0, Math.min(this.challenges.length - 1, data.unlockedLevel));
        }
        if (Array.isArray(data.completedLevels)) {
          data.completedLevels.forEach((idx) => {
            if (typeof idx === 'number') this.completedLevels.add(idx);
          });
        }
        if (data.bestRecords && typeof data.bestRecords === 'object') {
          this.bestRecords = data.bestRecords;
        }
      } catch (_) {}
    }

    _saveProgress() {
      try {
        if (typeof global.localStorage === 'undefined') return;
        global.localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            unlockedLevel: this.unlockedLevel,
            completedLevels: Array.from(this.completedLevels),
            bestRecords: this.bestRecords
          })
        );
      } catch (_) {}
    }

    isLevelUnlocked(index) {
      return index >= 0 && index < this.challenges.length && index <= this.unlockedLevel;
    }

    selectLevel(index, rig) {
      if (!this.isLevelUnlocked(index)) return false;
      this.challengeIndex = index;
      this.completed = false;
      if (rig) {
        rig.viaducts.clear();
        rig.pressure = 0.12;
        rig.overheated = false;
      }
      this.events.emit('level:selected', { index, level: this.challenges[index] });
      return true;
    }

    reset() {
      this.stepIndex = 0;
      this.challengeIndex = -1;
      this.completed = false;
    }

    getDifficulty() {
      if (this.challengeIndex >= 0 && this.challengeIndex < this.challenges.length) {
        const ch = this.challenges[this.challengeIndex];
        return {
          pressureDifficulty: ch.pressureDifficulty,
          tensionRate: ch.tensionRate,
          lockToleranceDeg: ch.lockToleranceDeg
        };
      }
      return { pressureDifficulty: 1.0, tensionRate: 1.0, lockToleranceDeg: 3.0 };
    }

    getCurrentStep() {
      if (this.completed) {
        return {
          id: 'done',
          title: 'Atelier Mastered',
          instruction: 'All multi-node acoustic challenges complete! Free-play workshop unlocked.'
        };
      }
      if (this.challengeIndex >= 0) {
        return this.challenges[this.challengeIndex];
      }
      return this.steps[this.stepIndex];
    }

    update(rig) {
      if (this.completed || !rig) return;

      if (this.challengeIndex < 0) {
        const step = this.steps[this.stepIndex];
        if (!step) return;
        if (step.id === 'aim') {
          if (rig.alignment.status === 'LOCKED' && rig.alignment.node && rig.alignment.node.id === 'gear') {
            this.stepIndex = 1;
            this.events.emit('tutorial:step', { step: this.getCurrentStep() });
          }
        } else if (step.id === 'anchor') {
          if (rig.viaducts.pendingNode && rig.viaducts.pendingNode.id === 'gear') {
            this.stepIndex = 2;
            this.events.emit('tutorial:step', { step: this.getCurrentStep() });
          }
        } else if (step.id === 'connect') {
          if (rig.viaducts.viaducts.length >= 1) {
            this.challengeIndex = 0;
            this.events.emit('tutorial:step', { step: this.getCurrentStep() });
          }
        }
      } else {
        const ch = this.challenges[this.challengeIndex];
        if (ch && rig.viaducts.viaducts.length >= ch.targetLinks) {
          this.completedLevels.add(this.challengeIndex);
          const links = rig.viaducts.viaducts.length;
          const prev = this.bestRecords[this.challengeIndex];
          if (!prev || links >= prev.links) {
            this.bestRecords[this.challengeIndex] = {
              links,
              pressurePct: Math.round(rig.pressure * 100)
            };
          }
          if (this.challengeIndex + 1 < this.challenges.length) {
            this.unlockedLevel = Math.max(this.unlockedLevel, this.challengeIndex + 1);
            this._saveProgress();
            this.challengeIndex += 1;
            this.events.emit('challenge:advance', { challenge: this.getCurrentStep() });
          } else {
            this._saveProgress();
            this.completed = true;
            this.events.emit('tutorial:complete', { step: this.getCurrentStep() });
          }
        }
      }
    }
  }

  LG.TutorialManager = TutorialManager;
})(window);

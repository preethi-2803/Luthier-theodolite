(function (global) {
  'use strict';

  const LG = (global.LuthierGame = global.LuthierGame || {});

  /**
   * Guided Tutorial Level introducing basic aiming, alignment,
   * and simple cross-chasm laser viaduct construction.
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
      this.stepIndex = 0;
      this.completed = false;
    }

    reset() {
      this.stepIndex = 0;
      this.completed = false;
    }

    getCurrentStep() {
      if (this.completed) {
        return {
          id: 'done',
          title: 'Tutorial Complete',
          instruction: 'Workshop ready! Link nodes across chasms and watch your pressure.'
        };
      }
      return this.steps[this.stepIndex];
    }

    update(rig) {
      if (this.completed || !rig) return;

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
          this.completed = true;
          this.events.emit('tutorial:complete', { step: this.getCurrentStep() });
        }
      }
    }
  }

  LG.TutorialManager = TutorialManager;
})(window);

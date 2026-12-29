(function (global) {
  'use strict';

  const LG = (global.LuthierGame = global.LuthierGame || {});

  LG.GAME_STATES = Object.freeze({
    BOOT: 'BOOT',
    LOADING: 'LOADING',
    TITLE: 'TITLE',
    WORKSHOP: 'WORKSHOP',
    PAUSED: 'PAUSED',
    WIN: 'WIN',
    LOSE: 'LOSE'
  });

  LG.CONFIG = Object.freeze({
    TITLE: 'Luthier Theodolite',
    SUBTITLE: 'Acoustic & Horological Atelier',
    VERSION: '0.1.0',

    // Virtual logical stage (16:9). Artwork extends past these bounds seamlessly.
    STAGE_WIDTH: 1280,
    STAGE_HEIGHT: 720,

    // Cap pixel ratio to keep frame rates silky on ultra-DPI displays.
    MAX_DPR: 2,

    // Simulation timing bounds (seconds)
    MAX_DT: 0.05,
    FIXED_STEP: 1 / 60,

    // Subtle pointer parallax limits in logical pixels
    PARALLAX_X: 16,
    PARALLAX_Y: 9,

    // Palette tokens — warm Victorian brass, walnut, spruce, dusk teal & amber gaslight
    PALETTE: Object.freeze({
      obsidian: '#0f0c0a',
      shadowDeep: '#14100d',
      wallUpper: '#1f2326',
      wallMid: '#2a2a29',
      wallWarm: '#332922',
      wainscotDark: '#231710',
      wainscotMid: '#372317',
      wainscotHighlight: '#503421',

      skyTop: '#162833',
      skyMid: '#2b434e',
      skyHorizon: '#8a5f3b',
      skyGlow: '#e8a85e',

      brassBright: '#f3d48b',
      brassLight: '#d8ab5b',
      brassMid: '#b07f38',
      brassDark: '#6b491c',
      brassShadow: '#3f2a0f',

      copperLight: '#cf8054',
      copperMid: '#9a5434',
      copperDark: '#5b2e1c',

      verdigris: '#4f867b',
      verdigrisSoft: '#70a599',

      spruceLight: '#d6a56d',
      spruceMid: '#b07a42',
      spruceDark: '#6f4722',

      walnutTop: '#563924',
      walnutMid: '#3e2718',
      walnutDark: '#26170d',
      walnutEdge: '#6e4a2f',

      parchment: '#e7d6b3',
      parchmentShade: '#c8b288',
      blueprintBg: '#1c3b4a',
      blueprintLine: '#a8dbe5',

      lampCore: '#fff3cd',
      lampAmber: '#f6b352',
      lampGlow: 'rgba(246, 179, 82, 0.28)',
      gaslightTeal: '#74d7c4',

      ink: '#1d1611',
      textLight: '#f3e7cf',
      textMuted: '#bfab8a'
    })
  });
})(window);

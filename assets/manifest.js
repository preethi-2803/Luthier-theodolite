(function (global) {
  'use strict';

  const LG = (global.LuthierGame = global.LuthierGame || {});

  /**
   * Declarative Asset Manifest.
   * Procedural canvas textures (plaster, walnut, spruce, brushed brass, parchment,
   * film grain) are generated automatically inside AssetManager.
   * Add external PNG/WebP/SVG images or audio files here as the project grows.
   */
  LG.ASSET_MANIFEST = {
    version: '0.1.0',
    images: [
      // Example:
      // { key: 'theodolite_overlay', src: 'assets/sprites/theodolite_overlay.png' }
    ],
    audio: [
      // Example:
      // { key: 'workshop_ambience', src: 'assets/audio/workshop_ambience.ogg' }
    ]
  };
})(window);

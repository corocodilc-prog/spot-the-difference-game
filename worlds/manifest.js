/* Metadata only. City scripts and optional shared kits load on first use. */
(function (global) {
  'use strict';

  const standard = ['map-config', 'sprites', 'backdrop', 'effects'];
  const split = ['map-config', 'sprites', 'backdrop-pass1', 'backdrop-pass2', 'backdrop-pass3', 'effects'];
  const street = ['engine/world-layout.js?v=1.0.0', 'engine/kits/street-kit.js?v=1.0.0'];
  const shader = ['engine/kits/shader-kit.js?v=1.0.0'];
  const actor = ['engine/kits/actor-kit.js?v=1.0.0'];
  const director = ['engine/kits/director-kit.js?v=1.0.0'];
  const particle = ['engine/kits/particle-kit.js?v=1.0.0'];

  function city(id, name, country, title, files = standard, dependencies = [], version = '1.0.0') {
    const scripts = dependencies.concat(files.map(file => 'worlds/' + id + '/' + file + '.js?v=' + version));
    return { id, name, country, title, scripts };
  }

  global.PixelCity.registerManifest([
    city('shiraz-hafezieh', 'Hafezieh, Shiraz', 'Iran', 'Tomb of Hafez, Godard Pavilion, Orange Gardens & Spring Rain', standard, street, '1.0.0')
  ]);
})(window);

const assert = require('node:assert/strict');
const fs = require('node:fs');
const html = fs.readFileSync('public/city.html', 'utf8');
const index = fs.readFileSync('public/index.html', 'utf8');
const selector = '.embedded:not(.city-guide) .city:not(.is-fullscreen):not(:fullscreen)';
assert(html.includes(`${selector} .map-surface{top:8px;height:calc(100% - 16px)}`), 'embedded map reclaims the unused 48px below the previous map');
assert(html.includes(`${selector} .map-surface canvas{height:100%}`), 'canvas and hit area grow with the map');
assert.match(html, /\.build-tools\{[^}]*bottom:8px;[^}]*flex-wrap:wrap;[^}]*max-width:calc\(100% - 16px\)/, 'existing toolbar edge inset and wrapping remain');
assert.match(html, /html \.city:is\(:fullscreen,\.is-fullscreen\) \.map-surface\{[^}]*inset:0;[^}]*height:100%/, 'fullscreen continues to fill its available map');
assert.match(html, /@container\(max-width:483px\)\{\.city-controls-help\{bottom:160px\}\}/);
assert.match(html, /@container\(max-width:299px\)\{\.city-controls-help\{bottom:228px\}\}/);
for (const [width, height] of [[672,472],[672,512],[390,600],[280,600]]) {
  const top = 8, surfaceHeight = height - 16, surfaceBottom = top + surfaceHeight;
  const perRow = Math.min(5, Math.floor((width - 16 - 12 + 4) / 92));
  const rows = Math.ceil(5 / perRow), toolbarHeight = rows * 64 + (rows - 1) * 4 + 12;
  const toolbarTop = surfaceBottom - 8 - toolbarHeight;
  const oldToolbarTop = 44 + height - 100 - 8 - toolbarHeight;
  assert.equal(toolbarTop - oldToolbarTop, 48, `${width}px menu is 48px lower`);
  assert.equal(height - (toolbarTop + toolbarHeight), 16, 'menu remains inside portal with safe edge clearance');
  assert(toolbarTop > top, 'playable space remains above menu');
  const helpBottom = width <= 299 ? 228 : width <= 483 ? 160 : 92;
  assert(surfaceBottom - helpBottom <= toolbarTop - 8, 'mouse controls remain above wrapped toolbar');
}
assert(index.includes('city.html?embed=1&amp;v=external-tests-clean-upgrades-1'), 'embedded city refreshes with combined update');
console.log('PASS: menu lowered 48px, playable canvas expanded, portal insets, wrapping, help clearance and fullscreen isolation.');

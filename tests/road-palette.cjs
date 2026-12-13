// Keep every playable road variant aligned with the approved illustration.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {readFileSync: read} = fs;
const rendererSource = read('public/city-road-renderer.js', 'utf8');
const engineSource = read('public/city.js', 'utf8');
const illustration = read('public/assets/city-preview.svg', 'utf8');
const approved = JSON.parse(illustration.match(/<metadata id="prototype-asset-sources">([\s\S]*?)<\/metadata>/)[1]).layout;
const scope = {};
vm.runInNewContext(read('public/city-rules.js', 'utf8') + '\n' + rendererSource, scope);
const N = 8, index = 27, adjacent = [index - N, index + 1, index + N, index - 1];
const cells = Array.from({length: N * N}, (_, i) => ({r: Math.floor(i / N), c: i % N, owned: true, terrain: 'grass'}));
const state = {cells};
const strokes = [], fills = [], stack = [];
const ctx = {
  strokeStyle: '', lineWidth: 1, dash: [], fillStyle: '',
  save() { stack.push({strokeStyle: this.strokeStyle, lineWidth: this.lineWidth, dash: this.dash, fillStyle: this.fillStyle}); },
  restore() { Object.assign(this, stack.pop()); },
  setLineDash(dash) { this.dash = dash; },
  beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, ellipse() {}, bezierCurveTo() {},
  stroke() { strokes.push({color: this.strokeStyle, width: this.lineWidth, dash: [...this.dash]}); },
  fill() { fills.push(this.fillStyle); }
};
const renderer = scope.StudyCityControllers.cityRoadRenderer({N, Rules: scope.StudyCityRules, ctx, getState: () => state, poly: (_points, color) => fills.push(color)});
assert.equal(renderer.palette.surface, approved.roadSurfaceColor);
assert.equal(renderer.palette.edge, approved.roadEdgeColor);
assert.equal(renderer.palette.marking, approved.markingColor);
assert.equal(renderer.palette.markingWidth, approved.markingWidth);
assert(Object.isFrozen(renderer.palette));
const p = {x: 0, y: 0}, diamond = [[0, -22], [44, 0], [0, 22], [-44, 0]];
function verifyMarkings(draw, name, minimum = 1) {
  strokes.length = 0;
  const before = JSON.stringify(state);
  draw();
  assert(strokes.length >= minimum, name + ' draws the expected markings');
  for (const stroke of strokes) {
    assert.equal(stroke.color, approved.markingColor, name + ' uses subdued markings');
    assert.equal(stroke.width, approved.markingWidth, name + ' uses fine markings');
  }
  assert.equal(JSON.stringify(state), before, name + ' never alters the saved city');
  assert.equal(stack.length, 0, name + ' restores canvas state');
}
// All connectivity masks: isolated, capped ends, both straight axes, four turns,
// all T-junction orientations, and crossroads.
for (let mask = 0; mask < 16; mask++) {
  cells.forEach(cell => { cell.terrain = 'grass'; delete cell.building; });
  cells[index].terrain = 'road';
  adjacent.forEach((i, d) => { if (mask & (1 << d)) cells[i].terrain = 'road'; });
  strokes.length = 0; fills.length = 0;
  renderer.roadSurface(index, p, diamond);
  assert.deepEqual(fills, [approved.roadSurfaceColor]);
  assert(strokes.every(stroke => stroke.color === approved.roadEdgeColor));
  verifyMarkings(() => renderer.roadMarkings(index, p), 'connectivity ' + mask);
}
// Four-lane straight roads on both axes, including both sides of each divider.
for (const axis of ['c', 'r']) for (const side of [0, 1]) {
  verifyMarkings(() => renderer.roadMarkings(index, p, {axis, side}), `wide ${axis}/${side}`, side ? 1 : 3);
}
// Curved lane markings and double centre lines in every elbow orientation.
for (const ports of [[0, 1], [1, 2], [2, 3], [3, 0]]) {
  verifyMarkings(() => renderer.roadCornerMarkings({kind: 'bend', r: 2, c: 2, ports}), 'wide bend ' + ports, 4);
  assert.equal(strokes.filter(stroke => stroke.dash.length).length, 2);
  assert.equal(strokes.filter(stroke => !stroke.dash.length).length, 2);
}
// A road surrounded by buildings uses the same palette for its turning circle.
adjacent.forEach(i => { cells[i].terrain = 'grass'; cells[i].building = {plots: [i]}; });
verifyMarkings(() => renderer.roadMarkings(index, p), 'isolated turning circle');
// The shared engine serves tutorial, embedded, full-screen, and direct city views.
// Joined surface fill and drag-to-place feedback must use this same palette.
assert.match(engineSource, /ctx\.fillStyle = roadRenderer\.palette\.surface/);
assert.match(engineSource, /road \? roadRenderer\.palette\.surface \+ '80'/);
assert.match(engineSource, /ctx\.strokeStyle = roadRenderer\.palette\.marking/);
assert.match(engineSource, /ctx\.lineWidth = roadRenderer\.palette\.markingWidth/);
assert(!/#858b91|#737b83/i.test(rendererSource + engineSource), 'old road colors cannot leak into another render pass');
assert.match(read('public/city.html', 'utf8'), /src="city-road-renderer\.js\?/);
assert.match(read('public/index.html', 'utf8'), /src="city\.html\?embed=1/);
console.log('PASS: approved soft road palette across 16 connectivity masks, wide roads on both axes, all four wide bends, turning circles, joined fills and placement previews, without saved-city changes.');

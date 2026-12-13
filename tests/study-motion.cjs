const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

function harness(rate = 1) {
  let time = 0, id = 0, studyPage = true, resetting = false;
  const frames = new Map(), listeners = new Map(), mediaListeners = new Map();
  const media = {matches: false, addEventListener: (k, f) => mediaListeners.set(k, f), removeEventListener: k => mediaListeners.delete(k)};
  let draws = [], current, stateStack = [], transform;
  const ctx = {
    clearRect() {draws = [];},
    save() {stateStack.push(transform); transform = {};}, restore() {transform = stateStack.pop();},
    translate(x, y) {if (transform.x === undefined) Object.assign(transform, {x, y});},
    rotate() {}, scale() {}, fill() {draws.push({...transform, alpha: this.globalAlpha, color: this.fillStyle});}, stroke() {}
  };
  const document = {
    hidden: false,
    addEventListener: (k, f) => listeners.set(k, f), removeEventListener: k => listeners.delete(k),
    createElement() {return current = {className: '', attrs: {}, isConnected: true, setAttribute(k, v) {this.attrs[k] = v;}, getContext: () => ctx, remove() {this.isConnected = false;}};}
  };
  const context = {document, matchMedia: () => media, Path2D: class {constructor(value) {this.value = value;}}};
  for (const file of ['app-state', 'study-session', 'study-motion']) vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../public', file + '.js'), 'utf8'), context);
  const C = context.StudyCityControllers, s = C.appState().initialState();
  Object.assign(s, {state: 'Study', rate, websites: ['docs.google.com']});
  const motion = C.studyMotion({s, document, isStudyPage: () => studyPage, isResetting: () => resetting,
    now: () => time, requestFrame: f => {frames.set(++id, f); return id;}, cancelFrame: id => frames.delete(id)});
  let oldRemoved = 0, appended = 0;
  const panel = {querySelector: () => ({append() {appended++;}})}, surface = {querySelector: () => ({remove() {oldRemoved++;}})};
  const mount = () => motion.mount(panel, surface);
  mount();
  function step(ms = 1000 / 120) {time += ms; const callbacks = [...frames.values()]; frames.clear(); callbacks.forEach(f => f(time)); return draws;}
  function run(ms) {const end = time + ms; while (time < end - .001) step(Math.min(1000 / 120, end - time)); return draws;}
  return {s, C, motion, document, media, listeners, mediaListeners, frames, mount, step, run, current: () => current, draws: () => draws,
    studyPage(value) {studyPage = value; motion.update();}, resetting(value) {resetting = value; motion.update();}, time: () => time};
}

// There is one smooth rise per individual launch, no idle/secondary bounce.
for (const rate of [1, 1.5, 2, 4, 8]) {
  const h = harness(rate); let bounces = 0, wasRest = true, particles = 0;
  const steps = 240 + 1;
  for (let i = 0; i < steps; i++) {
    const draw = h.step(), main = draw.at(-1), rest = Math.abs(main.y - 65) < .0001;
    if (wasRest && !rest) bounces++;
    wasRest = rest; particles = draw.length - 1;
    assert.equal(h.frames.size, 1, 'exactly one animation frame chain');
    assert(draw.every(d => d.color === '#9A4D0F'));
  }
  assert.equal(particles, rate * 2, `${rate}× launches individual particles at live rate`);
  assert.equal(bounces, particles, `${rate}× exactly one bounce per launch`);
  h.s.panelOpen = false; h.motion.update(); assert.equal(h.frames.size, 0); assert.equal(h.draws().length, 1);
  h.run(5000); h.s.panelOpen = true; h.motion.update(); h.step(); assert.equal(h.draws().length, 1, 'no hidden backlog');
  h.motion.destroy(); assert.equal(h.listeners.size, 0); assert.equal(h.mediaListeners.size, 0); assert.equal(h.frames.size, 0);
}
const h = harness();
h.run(500); h.s.rate = 1.5; h.motion.update(); h.run(1000 / 3); h.step();
assert.equal(h.draws().length, 2, 'fractional progress survives live multiplier change');
h.studyPage(false); assert.equal(h.frames.size, 0); assert.equal(h.draws().length, 1);
h.studyPage(true); h.run(680); assert.equal(h.draws().length, 2);
h.document.hidden = true; h.listeners.get('visibilitychange')(); assert.equal(h.frames.size, 0);
h.run(5000); h.document.hidden = false; h.listeners.get('visibilitychange')(); h.step(); assert.equal(h.draws().length, 1);
h.media.matches = true; h.mediaListeners.get('change')(); assert.equal(h.frames.size, 0); assert.equal(h.draws().length, 1);
h.media.matches = false; h.mediaListeners.get('change')(); assert.equal(h.frames.size, 1);
h.resetting(true); assert.equal(h.frames.size, 0); h.resetting(false);
h.step(5000); assert.equal(h.draws().length, 1, 'stalled frame does not create a burst');
const old = h.current(); h.mount(); assert.equal(old.isConnected, false); assert.equal(h.frames.size, 1); assert.equal(h.listeners.size, 1);
for (const state of ['Away', 'Warning', 'Paused']) {
  h.s.state = state; h.mount(); assert.equal(h.frames.size, 0, state + ' never animates brick earning'); assert.equal(h.listeners.size, 0);
}
h.s.state = 'Study'; h.mount(); h.s.studyLeft = 0; h.motion.update(); assert.equal(h.frames.size, 0);

// Animation never writes the bank: preserve accelerated 10 × combo/minute
// economy while the approved decorative cadence remains 1 × combo/second.
for (const rate of [1, 1.5, 2, 4, 8]) {
  const h = harness(rate); let credits = 0;
  const session = h.C.studySession({s: h.s, game: () => ({creditBricks: n => credits += n, completeStudyBlock() {}}), nextRate: () => rate,
    route(state) {h.s.state = state; h.mount();}, render: h.mount, update: h.motion.update, captureNotes() {}, isStudyPage: () => true, isResetting: () => false});
  h.run(2000); assert.equal(credits, 0);
  session.tickSeconds(2); assert.equal(credits, 20 * rate); assert.equal(h.s.earned, credits);
  h.motion.update(); h.motion.update(); assert.equal(credits, 20 * rate, 'repaint cannot create credits');
  session.finishStudy(); assert.equal(h.frames.size, 0);
}
console.log('PASS: 1×/1.5×/2×/4×/8× individual launches and 1:1 single bounces, live fractional carry, economy unchanged, hidden/reopen/tab pause, reduced motion, reset, stalled frames, remount and completion cleanup.');

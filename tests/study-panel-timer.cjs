const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const context = {};
for (const file of ['app-state', 'study-session', 'browser-navigation', 'app-view']) {
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../public', file + '.js'), 'utf8'), context);
}
const C = context.StudyCityControllers, s = C.appState().initialState();
Object.assign(s, {websites: ['docs.google.com'], studyDuration: 8});
let bricks = 500, blocks = 0, receipts = 0, resetting = false;
const browser = C.browserNavigation({s, captureNotes() {}, render() {}});
const session = C.studySession({
  s, game: () => ({creditBricks: n => bricks += n, completeStudyBlock: () => blocks++}),
  nextRate: () => s.rate * 2,
  route: (state, open = true) => {s.state = state; s.panelOpen = open;},
  captureNotes() {}, render() {}, update() {}, isStudyPage: browser.isStudyPage,
  isResetting: () => resetting, onStudyComplete: () => receipts++
});
session.startConfiguredStudy();
assert.equal(s.panelOpen, true);
session.tickSeconds(2);
assert.equal(s.studyLeft, 360, 'study starts counting before the first minimise');
assert.equal(bricks, 520);
session.minimise(); session.tickSeconds(1);
session.reopen(); session.tickSeconds(1);
assert.equal(s.studyLeft, 240, 'opening and closing never reset or pause the block');
assert.equal(bricks, 540);
browser.navigate('YouTube'); session.tickSeconds(2);
assert.equal(s.state, 'Away'); assert.equal(s.studyLeft, 240); assert.equal(bricks, 540);
browser.navigate('Study'); session.tickSeconds(1);
assert.equal(s.panelOpen, true); assert.equal(s.studyLeft, 180);
resetting = true; session.tickSeconds(1); resetting = false;
assert.equal(s.studyLeft, 180, 'reset guard still holds');
session.tickSeconds(3);
assert.equal(s.state, 'City'); assert.equal(s.panelOpen, false); assert.equal(s.studyCompletionNotice, true);
assert.equal(bricks, 580); assert.equal(s.lastEarned, 80);
assert.equal(blocks, 1); assert.equal(receipts, 1);
session.tickSeconds(5); session.finishStudy();
assert.equal(bricks, 580); assert.equal(blocks, 1); assert.equal(receipts, 1);
session.resumeStudy(true); session.tickSeconds(1);
assert.equal(s.panelOpen, true); assert.equal(s.earned, 20); assert.equal(bricks, 600);
browser.navigate('YouTube');
session.handleClick({has: () => false, contains: name => name === 'Screen actions/Count'});
session.tickSeconds(1); assert.equal(s.earned, 40, 'temporarily allowed websites also earn while open');

// Every combo uses the same base, including fast-forward and resets.
for (const combo of [1, 2, 4, 8]) {
  s.rate = combo;
  session.resumeStudy();
  const before = bricks;
  session.tickSeconds(1);
  assert.equal(bricks - before, 10 * combo);
  session.finishStudy();
  assert.equal(s.lastEarned, 8 * 10 * combo);
  assert.equal(bricks - before, 8 * 10 * combo);
}
s.state = 'Warning'; session.expireReminder();
assert.equal(s.rate, 1);
session.resumeStudy(); session.tickSeconds(1);
assert.equal(s.earned, 10, 'lost combo returns to 10 bricks per minute');

for (const variant of [null, 'resumed1', 'resumedBoosted', 'counted']) {
  const state = C.appState().initialState();
  Object.assign(state, {state: 'Study', studyVariant: variant === 'counted' ? null : variant});
  if (variant === 'counted') state.counted.add('docs.google.com');
  const text = ['Study timer paused', 'Minimise to earn'].map(textContent => ({textContent}));
  const panel = {style: {left: '1088px'}, dataset: {}, querySelectorAll: () => text, replaceWith() {}};
  const panelPause = {}, toolbarPause = {}, glow = {}, toolbar = {querySelectorAll: () => []};
  const tutorial = {remove() {this.removed = true;}};
  const view = C.appView({
    s: state, T: {study: ''}, surface: {firstElementChild: {children: [panel]}}, cityFrame: {},
    one: name => name === 'First minimise explainer · spotlight and explicit close' ? tutorial : null,
    all: (name, root) => name === 'Paused' ? [root === toolbar ? toolbarPause : panelPause] : name === 'Minimise pulsing glow' ? [glow] : [],
    named: name => name === 'Toolbar timer' ? [toolbar] : [], dom: () => panel, label() {},
    game: () => null, screenKeys: {Study: 'study'}, captureNotes() {}, browserContent() {},
    setupBrowser() {}, setupInputs() {}, renderPopup() {}, scheduleSave() {}, renderBricksGuide() {}
  });
  view.render();
  assert.equal(text[0].textContent, 'Study time remaining');
  assert.equal(text[1].textContent, 'Earning bricks');
  assert.equal(panelPause.hidden, true); assert.equal(toolbarPause.hidden, true);
  assert.equal(tutorial.removed, true); assert.equal(glow.hidden, true);
}
console.log('PASS: open-panel timer, minimise/reopen continuity, distraction guard, resumed and counted tabs, one completion reward, and study panel labels.');

// The road-blocked action must still accept a real click to show its explanation.
{
  const state = C.appState().initialState();
  Object.assign(state, {state: 'City', cityFrom: 'Intro', cityIntroComplete: true});
  let blocked = true;
  const panel = {style: {left: '768px'}, querySelectorAll: () => []};
  const done = {style: {}, attrs: {}, querySelectorAll: () => [{textContent: 'Continue to study setup'}],
    setAttribute(name, value) {this.attrs[name] = value;}};
  const view = C.appView({s: state, T: {city: ''}, surface: {firstElementChild: {children: [panel]}}, cityFrame: {},
    one: name => name === 'Done' ? done : null, all: () => [], named: () => [], label() {},
    game: () => ({snapshot: () => ({bricks: 500}), hasBlockedPlans: () => blocked}),
    screenKeys: {City: 'city'}, captureNotes() {}, browserContent() {}, setupBrowser() {}, setupInputs() {},
    renderPopup() {}, scheduleSave() {}, renderBricksGuide() {}});
  view.render();
  assert.equal(done.disabled, false, 'native disabled must not swallow blocked Continue clicks');
  assert.equal(done.attrs['aria-disabled'], 'true'); assert.equal(done.style.opacity, '.5');
  blocked = false; view.update();
  assert.equal(done.attrs['aria-disabled'], 'false'); assert.equal(done.style.opacity, '');
}

// Rate labels show bricks, while combo labels stay multipliers.
for (const combo of [1, 2, 4, 8]) {
  const state = C.appState().initialState();
  Object.assign(state, {state: 'Break', rate: combo});
  const current = {textContent: '1'}, next = {textContent: '2'}, live = {textContent: '1'};
  const currentBox = {querySelectorAll: () => [current]}, nextBox = {querySelectorAll: () => [next]};
  const panel = {style: {left: '1088px'}, querySelectorAll: () => []};
  const view = C.appView({s: state, T: {}, surface: {firstElementChild: {children: [panel]}}, cityFrame: {},
    one: () => null, all: () => [], named: name => name === 'Current rate' ? [currentBox] : name === 'Return on time' ? [nextBox] : name === 'Bricks per study minute' ? [live] : [],
    label: (el, value) => el.textContent = value, nextRate: () => Math.min(8, state.rate * 2),
    game: () => null, screenKeys: {}, captureNotes() {}, setupBrowser() {}, setupInputs() {}, renderPopup() {}, scheduleSave() {}, renderBricksGuide() {}});
  view.render();
  assert.equal(current.textContent, 10 * combo);
  assert.equal(next.textContent, 10 * Math.min(8, combo * 2));
  state.state = 'Study'; view.update();
  assert.equal(live.textContent, String(10 * combo));
}

assert.match(require("node:fs").readFileSync("public/app.css", "utf8"), /\[data-node-id="4121:9226"\]\{width:max-content!important;min-width:5ch;white-space:nowrap;word-break:normal;font-variant-numeric:tabular-nums/);

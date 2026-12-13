const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
function element(tag = 'div') {
  const classes = new Set();
  return {tag, style: {}, dataset: {}, attrs: {}, children: [], events: {}, classList: {add(name) {classes.add(name);}, remove(name) {classes.delete(name);}, contains(name) {return classes.has(name);}},
    setAttribute(k, v) { this.attrs[k] = v; }, append(el) { this.children.push(el); },
    addEventListener(k, fn) { this.events[k] = fn; }, focus() { this.focused = true; },
    remove() { this.removed = true; },
    querySelector(selector) { return this.children.find(x => selector.startsWith('.') ? x.className === selector.slice(1) : x.tag === selector) || this.children.map(x => x.querySelector(selector)).find(Boolean); }
  };
}
const document = {createElement: element, getElementById: () => null};
let saved = null;
let now = 0, frameId = 0, reduceMotion = false;
const frames = new Map();
function frameAt(time) {now = time; const jobs = [...frames.values()]; frames.clear(); jobs.forEach(fn => fn(time));}
const context = {document, setTimeout() {}, clearTimeout() {}, performance: {now: () => now},
  requestAnimationFrame: fn => {frames.set(++frameId, fn); return frameId;}, cancelAnimationFrame: id => frames.delete(id),
  matchMedia: () => ({matches: reduceMotion}),
  fetch: async () => ({ok: true, json: async () => ({save: saved})})};
for (const file of ['app-state', 'app-view', 'reward-scene', 'reward-controller', 'study-session', 'save-controller']) {
  vm.runInNewContext(fs.readFileSync(path.join(root, 'public', file + '.js'), 'utf8'), context);
}
const C = context.StudyCityControllers, defaults = C.appState(), s = defaults.initialState();
let bricks = 0, blocks = 0;
const game = {snapshot: () => ({bricks}), creditBricks: n => { bricks += n; }, completeStudyBlock: () => { blocks++; },
  exportState: () => ({bricks}), restoreState: value => { bricks = value.bricks; return true; }};
const stage = element(), surface = element(), cityFrame = element();
let uiScale = .5, bankX = 35;
const rect = (x, y, width, height) => ({left: 400 + x * uiScale, top: 46 + y * uiScale, width: width * uiScale, height: height * uiScale});
const bankLabel = element('p'), bankIcon = element('img'), bank = element();
const iconWrapper = {getBoundingClientRect: () => rect(bankX, 131.5, 28, 23)};
bank.append(bankIcon); bank.append(bankLabel);
bank.querySelector = selector => selector === 'p' ? bankLabel : selector === 'img' ? bankIcon : iconWrapper;
cityFrame.getBoundingClientRect = () => rect(24, 180, 672, 512);
const panel = {offsetLeft: 768, offsetTop: 92, offsetWidth: 720, offsetHeight: 796,
  getBoundingClientRect: () => rect(0, 0, 720, 796), querySelector: () => bank};
const rewards = C.rewards({s, game: () => game, stage, surface, cityFrame, getPanel: () => panel,
  render: () => { surface.inert = cityFrame.inert = false; rewards.sync(); }});
Object.assign(s, {state: 'City', cityFrom: 'Intro', cityIntroComplete: true});
rewards.tutorialComplete(); rewards.tutorialComplete();
assert.equal(bricks, 500, 'the tutorial grants exactly one additional 500');
assert.equal(s.pendingReward.amount, 500);
rewards.sync();
const overlay = stage.children.at(-1);
assert.equal(overlay.style.left, '768px'); assert.equal(overlay.style.width, '720px');
assert(surface.inert && cityFrame.inert, 'city and underlying browser cannot receive input');
rewards.sync(); assert.equal(stage.children.at(-1), overlay, 'camera/input updates never restart the animation');
assert.equal(overlay.attrs['aria-modal'], 'true');
assert.match(overlay.attrs['aria-label'], /500 bricks added/);
const layers = overlay.querySelector('.reward-scene').children;
const action = overlay.querySelector('button');
assert.equal(action.disabled, true, 'the reward action waits for its Figma reveal');
overlay.events.keydown({key: 'Tab', preventDefault() {}});
assert(overlay.focused && !action.focused, 'the invisible action cannot receive keyboard focus');
assert.equal(layers.filter(x => x.dataset.rewardLayer?.startsWith('Landing brick')).length, 7);
assert(!layers.some(x => /^Balance|^Study City$/.test(x.dataset.rewardLayer)), 'the real header and bank are reused without duplicates');
assert.equal(overlay.querySelector('.reward-backdrop').style.top, '180px', 'reward background covers only the map, leaving the bank visible');
assert.equal(layers.find(x => x.dataset.rewardLayer === 'Reward 500').textContent, '+500');
assert.equal(bankLabel.textContent, '0', 'bank waits for actual arrivals');
frameAt(2399);
const firstFlight = overlay.children.find(x => x.dataset.rewardLayer === 'Collect brick 1');
assert(Math.abs(parseFloat(firstFlight.style.left) + parseFloat(firstFlight.style.width) / 2 - 49) < .01, 'the flight lands on the real icon at a scaled viewport');
assert(Math.abs(parseFloat(firstFlight.style.top) + parseFloat(firstFlight.style.height) / 2 - 143) < .5);
assert.equal(bankLabel.textContent, '0'); assert(!bankIcon.classList.contains('is-collecting-reward'));
// Retarget an in-progress flight after the app's viewport/layout changes.
uiScale = .75; bankX = 95; rewards.position();
assert(Math.abs(parseFloat(firstFlight.style.left) + parseFloat(firstFlight.style.width) / 2 - 109) < .01);
frameAt(2400); assert.equal(bankLabel.textContent, '71'); assert.equal(rewards.displayBalance(), 71);
bank.dataset.name = 'City/Bricks';
const view = C.appView({s, game: () => game, named: name => name === '/Bricks' ? [bank] : [],
  label: (_, text) => {bankLabel.textContent = text;}, getDisplayBalance: () => rewards.displayBalance()});
view.update(); assert.equal(bankLabel.textContent, '71', 'normal app updates preserve the in-progress native bank count');
assert(bankIcon.classList.contains('is-collecting-reward'), 'arrival bounces the existing icon');
assert(!bank.classList.contains('is-collecting-reward'), 'the number and entire bank do not bounce');
frameAt(2850); assert.equal(bankLabel.textContent, '500'); assert.equal(bricks, 500, 'visual collection does not credit the balance again');
assert.equal(action.disabled, true);
frameAt(2950); assert.equal(action.disabled, false, 'action becomes available as the Figma reveal starts');
frameAt(3200); assert.equal(frames.size, 0, 'the animation stops after one play');
overlay.events.keydown({key: 'Tab', preventDefault() {}});
assert(overlay.querySelector('button').focused, 'keyboard stays on the reward action');

const persistence = C.saveController({s, game: () => game, ...defaults, cityGuideStep: () => 8,
  surface, cityFrame, stage: {setAttribute() {}, removeAttribute() {}}, resetButton: {}, captureNotes() {},
  render() {}, renderBricksGuide() {}, resetClock() {}});
(async () => {
  saved = JSON.parse(JSON.stringify(persistence.savePayload()));
  Object.assign(s, defaults.initialState());
  await persistence.loadSave();
  assert.equal(s.state, 'City'); assert.equal(s.cityFrom, 'Intro');
  assert(s.tutorialRewardClaimed); assert.equal(s.pendingReward.amount, 500);
  rewards.tutorialComplete(); assert.equal(bricks, 500, 'reload cannot re-credit the gift');
  rewards.dismiss(); assert.equal(s.pendingReward, null);
  assert(!bankIcon.classList.contains('is-collecting-reward')); assert(!bank.classList.contains('reward-bank-receiving'));
  const session = C.studySession({s, game: () => game, nextRate: () => s.rate * 2,
    route: (state, open = true) => { s.state = state; s.panelOpen = open; }, captureNotes() {}, render() {}, update() {}, isStudyPage: () => true,
    isResetting: () => false, onStudyComplete: amount => rewards.studyComplete(amount)});
  Object.assign(s, {cityIntroPending: false, panelOpen: false});
  session.resumeStudy(false, false); s.panelOpen = false;
  session.tickSeconds(10); assert.equal(bricks, 600); assert.equal(s.pendingReward, null);
  session.finishStudy(); assert.equal(s.state, 'City'); assert.equal(bricks, 750);
  assert.equal(s.pendingReward.amount, 250, 'receipt includes both elapsed and remaining study minutes');
  session.finishStudy(); assert.equal(bricks, 750); assert.equal(blocks, 1);
  saved = JSON.parse(JSON.stringify(persistence.savePayload()));
  Object.assign(s, defaults.initialState()); await persistence.loadSave();
  assert.equal(bricks, 750); assert.equal(s.state, 'City'); assert.equal(s.cityFrom, null);
  assert.equal(s.pendingReward.amount, 250, 'refresh retains the receipt without crediting study again');
  assert.equal(s.panelOpen, false, 'refresh never opens the city for a study receipt');
  assert.equal(s.studyCompletionNotice, false, 'refresh does not replay the transient notification');
  rewards.dismiss(); s.state = 'Break'; session.showCity();
  assert.equal(s.pendingReward, null, 'opening an existing break does not repeat earnings');
  session.resumeStudy(true, false); s.panelOpen = false;
  session.tickSeconds(25); assert.equal(bricks, 1250); assert.equal(s.pendingReward.amount, 500);
  assert.equal(blocks, 2, 'natural completion and fast-forward use the same receipt flow');
  assert.equal(s.panelOpen, false); session.reopen();
  rewards.sync();
  const studyLayers = stage.children.at(-1).querySelector('.reward-scene').children;
  assert.equal(studyLayers.find(x => x.dataset.rewardLayer === 'Reward 500').textContent, '+500');
  assert.equal(bankLabel.textContent, '750');
  frameAt(now + 2850); assert.equal(bankLabel.textContent, '1250');
  assert(!studyLayers.some(x => ['Tutorial complete', 'Completion pill'].includes(x.dataset.rewardLayer)), 'study rewards omit the completion badge');
  delete saved.settings.tutorialRewardClaimed; delete saved.settings.pendingReward;
  await persistence.loadSave(); assert(s.tutorialRewardClaimed, 'older completed tutorials are not granted the gift retroactively');
  assert.equal(s.pendingReward, null); assert.equal(s.state, 'Ended');
  rewards.sync(); assert.equal(frames.size, 0, 'leaving/resetting the popup cancels pending frames');
  reduceMotion = true; s.state = 'City'; s.panelOpen = true;
  rewards.studyComplete(25); rewards.sync();
  assert.equal(stage.children.at(-1).querySelector('button').disabled, false, 'reduced motion makes the settled action available immediately');
  assert.equal(bankLabel.textContent, '750'); assert.equal(frames.size, 0);
  assert(!bankIcon.classList.contains('is-collecting-reward'), 'reduced motion presents the final bank without bounce or flights');
  rewards.dismiss(); reduceMotion = false;
  const {validSave} = await import(path.join(root, 'server/validation.js'));
  const payload = persistence.savePayload();
  payload.game = {bricks: 540, infiniteBricks: false, blocks: 0, maxLevel: 3,
    cells: Array.from({length: 64}, (_, i) => ({r: Math.floor(i / 8), c: i % 8,
      owned: i === 27, terrain: 'blank', building: null, pending: null}))};
  for (const receipt of [{kind: 'tutorial', amount: 500, balanceAfter: 540}, {kind: 'study', amount: 37, balanceAfter: 577}, null]) {
    payload.settings.pendingReward = receipt; assert(validSave(payload));
  }
  for (const receipt of [{kind: 'other', amount: 500, balanceAfter: 540}, {kind: 'tutorial', amount: 499, balanceAfter: 540},
    {kind: 'study', amount: -1, balanceAfter: 540}, {kind: 'study', amount: 2.5, balanceAfter: 540},
    {kind: 'study', amount: 5, balanceAfter: '540'}]) {
    payload.settings.pendingReward = receipt; assert(!validSave(payload), 'invalid reward receipts cannot be saved');
  }
  console.log('PASS: one-time tutorial gift, live balances, both study completion paths, repeated clicks, reload receipts, no double credit, manual break visits, keyboard and contained overlay.');
})().catch(error => {console.error(error); process.exitCode = 1;});

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function controllers(extra = {}) {
  const context = {...extra};
  for (const file of ['app-state', 'app-view', 'browser-navigation', 'save-controller']) {
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../public', file + '.js'), 'utf8'), context);
  }
  return context.StudyCityControllers;
}

// Exercise the actual rendering boundary, including the browser-content callback.
{
  const panel = {style: {left: '1088px'}, querySelectorAll: () => [], append() {}};
  const document = {createElement: () => ({})};
  const modules = controllers({document});
  const s = modules.appState().initialState();
  const root = {children: [panel]};
  let browserReplaced = 0, setupRendered = 0, guideRendered = 0;
  const web = {replaceWith(value) {assert.equal(value, 'browser'); browserReplaced++;}};
  const view = modules.appView({
    s, T: {'screen-4104-11351': 'template'}, surface: {firstElementChild: root}, cityFrame: {},
    one: name => name === 'Google Chrome · web content' ? web : null,
    all: () => [], named: () => [], dom() {}, label() {},
    game: () => ({snapshot: () => ({bricks: 80})}),
    screenKeys: modules.appState().screenKeys, fmt() {}, nextRate: () => 2,
    captureNotes() {}, browserContent: () => 'browser', setupBrowser() {},
    setupInputs() {setupRendered++;}, renderPopup() {}, scheduleSave() {},
    renderBricksGuide() {guideRendered++;}
  });
  view.render();
  assert.equal(browserReplaced, 1);
  assert.equal(view.panel, panel);
  assert.equal(setupRendered, 1);
  assert.equal(guideRendered, 1);
  assert.equal(s.balance, 80);
}

// Navigation changes productivity state without resetting the active study block.
{
  const modules = controllers();
  const s = modules.appState().initialState(), shown = [];
  const view = modules.appView({
    s, T: {}, surface: {firstElementChild: {children: []}}, cityFrame: {},
    one: () => null, all: () => [], named: () => [],
    game: () => ({snapshot: () => ({bricks: 15}), setCityWelcome: active => shown.push(active)}),
    screenKeys: modules.appState().screenKeys, captureNotes() {}, setupBrowser() {},
    setupInputs() {}, renderPopup() {}, scheduleSave() {}, renderBricksGuide() {}
  });
  Object.assign(s, {state: 'City', cityFrom: 'Intro', cityIntroComplete: false, panelOpen: true});
  view.render(); assert.equal(shown.at(-1), false, 'the welcome is hidden during the guide');
  s.cityIntroComplete = true; view.render(); assert.equal(shown.at(-1), true, 'finishing the guide shows the real city message');
  s.panelOpen = false; view.render(); assert.equal(shown.at(-1), false);
  s.panelOpen = true; view.render(); assert.equal(shown.at(-1), true, 'reopening the initial city keeps the explanation');
  s.state = 'Setup'; view.render(); assert.equal(shown.at(-1), false, 'study setup removes the city message');
  Object.assign(s, {state: 'City', cityFrom: 'Break'}); view.render(); assert.equal(shown.at(-1), false, 'later city visits do not repeat it');
}

// Navigation changes productivity state without resetting the active study block.
{
  const modules = controllers();
  const s = modules.appState().initialState();
  Object.assign(s, {state: 'Study', panelOpen: false, studyLeft: 1200, rate: 4, websites: ['docs.google.com']});
  const browser = modules.browserNavigation({s, captureNotes() {}, render() {}});
  browser.navigate('YouTube');
  assert.equal(s.state, 'Away');
  assert.equal(s.awayLeft, 60);
  assert.equal(s.studyLeft, 1200);
  browser.navigate('Study');
  assert.equal(s.state, 'Study');
  assert.equal(s.studyVariant, 'resumedBoosted');
  assert.equal(s.rate, 4);
  s.counted.add('youtube.com');
  browser.navigate('Video');
  assert.equal(s.state, 'Study', 'a temporarily allowed website stays productive');
  assert.equal(browser.isStudyPage(), true);
  s.state = 'City'; s.cityFrom = 'Intro'; s.cityIntroComplete = true;
  browser.navigate('YouTube');
  assert.equal(s.state, 'City', 'navigation cannot advance the completed tutorial city');
}

const deferred = () => {
  let resolve;
  const promise = new Promise(done => resolve = done);
  return {promise, resolve};
};
async function saveQueue() {
  const pendingTimers = new Map();
  let timerID = 0, delayGate = null, failLoad = false;
  const writes = [], errors = new Map();
  const document = {
    getElementById: id => errors.get(id),
    createElement: () => ({style: {}, append() {}, remove() {errors.delete(this.id);}})
  };
  const modules = controllers({
    document, performance: {now: () => 0},
    setTimeout(callback, delay) {
      const id = ++timerID;
      if (delay === 25) queueMicrotask(callback);
      else pendingTimers.set(id, callback);
      return id;
    },
    clearTimeout: id => pendingTimers.delete(id),
    fetch: async (url, options) => {
      if (!options) return {ok: !failLoad, json: async () => ({save: null})};
      writes.push(JSON.parse(options.body));
      if (delayGate) {const gate = delayGate; delayGate = null; await gate.promise;}
      return {ok: true};
    }
  });
  const defaults = modules.appState(), s = defaults.initialState();
  let city = {bricks: 80, cells: []}, resetCount = 0;
  const game = {
    exportState: () => city,
    reset() {resetCount++; city = {bricks: 25, cells: []};}
  };
  const surface = {}, cityFrame = {}, resetButton = {};
  const stage = {setAttribute() {}, removeAttribute() {}, append(node) {errors.set(node.id, node);}};
  const save = modules.saveController({
    s, game: () => game, ...defaults, cityGuideStep: () => 8,
    surface, cityFrame, stage, resetButton, captureNotes() {}, render() {}, renderBricksGuide() {}, resetClock() {}
  });
  failLoad = true;
  await save.loadSave();
  assert.equal(save.loaded, false);
  assert.equal(surface.inert, true);
  assert(errors.has('saveError'));
  failLoad = false;
  await save.loadSave();
  assert.equal(save.loaded, true);
  assert.equal(surface.inert, false);
  assert(!errors.has('saveError'));

  delayGate = deferred();
  const firstGate = delayGate;
  const first = save.save();
  s.notes = 'latest edit'; city.bricks = 90;
  await save.save();
  assert.equal(writes.length, 1, 'writes never overlap');
  firstGate.resolve(); await first;
  assert.equal(pendingTimers.size, 1, 'coalesce edits made during a write');
  const followup = [...pendingTimers.values()][0]; pendingTimers.clear(); await followup();
  assert.equal(writes.length, 2);
  assert.equal(writes[1].notes, 'latest edit');
  assert.equal(writes[1].game.bricks, 90);

  delayGate = deferred();
  const resetGate = delayGate;
  const oldWrite = save.save();
  const resetting = save.resetPrototype();
  assert.equal(resetCount, 0, 'reset waits for the older write');
  assert.equal(save.resetting, true);
  resetGate.resolve(); await oldWrite; await resetting;
  assert.equal(resetCount, 1);
  assert.equal(writes.at(-1).game.bricks, 25, 'the final persisted snapshot is the reset city');
  assert.equal(writes.at(-1).notes, null);
  assert.equal(save.resetting, false);
  assert.equal(resetButton.disabled, false);
  save.flush();
  assert.equal(writes.at(-1).game.bricks, 25);
}
saveQueue().then(() => console.log('PASS: view callbacks, productivity navigation, load failure/retry, serialized saves, latest edits, reset ordering and pagehide snapshot.')).catch(error => {console.error(error); process.exitCode = 1;});

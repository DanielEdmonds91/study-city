const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const context = {};
for (const name of ['app-state', 'browser-navigation', 'study-session', 'setup-controls', 'save-controller', 'study-motion']) {
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../public', name + '.js'), 'utf8'), context);
}
const C = context.StudyCityControllers;
function harness(websites) {
  const s = C.appState().initialState();
  s.websites = [...websites];
  let credits = 0;
  const browser = C.browserNavigation({s, captureNotes() {}, render() {}});
  const session = C.studySession({s, game: () => ({creditBricks: n => credits += n, completeStudyBlock() {}}),
    nextRate: () => Math.min(8, s.rate * 2), route: state => s.state = state, captureNotes() {}, render() {}, update() {}, isStudyPage: browser.isStudyPage, isResetting: () => false});
  return {s, browser, session, credits: () => credits};
}
for (const websites of [[], ['figma.com'], ['docs.google.com'], ['canvas.aut.ac.nz', 'figma.com']]) {
  const {s, browser, session, credits} = harness(websites);
  session.startConfiguredStudy();
  assert.equal(browser.isStudyPage(), true);
  session.tickSeconds(3);
  assert.equal(s.studyLeft, 22 * 60); assert.equal(credits(), 30);
  assert.deepEqual(s.websites, websites, 'automatic tab never edits user-chosen websites');
  assert.equal(s.counted.size, 0, 'no hidden counted-tab migration');
  session.minimise(); session.tickSeconds(1); session.reopen(); session.tickSeconds(1);
  assert.equal(s.studyLeft, 20 * 60); assert.equal(credits(), 50);
  browser.navigate('YouTube'); assert.equal(s.state, 'Away'); assert.equal(browser.isStudyPage(), false);
  session.tickSeconds(3); assert.equal(s.studyLeft, 20 * 60); assert.equal(credits(), 50);
  browser.navigate('Study'); assert.equal(s.state, 'Study'); session.tickSeconds(1);
  assert.equal(s.studyLeft, 19 * 60); assert.equal(credits(), 60);
  for (const rate of [1, 1.5, 2, 4, 8]) {
    s.rate = rate; session.resumeStudy(); const before = credits(); session.tickSeconds(1);
    assert.equal(credits() - before, 10 * rate); assert.equal(s.studyLeft, 24 * 60);
  }
  browser.navigate('Newtab'); assert.equal(browser.isStudyPage(), false);
  // The automatic exception is the built-in Study tab, not every URL or tab.
  s.page = 'Study'; s.activeTab = 'Newtab';
  assert.equal(browser.isStudyPage(), websites.includes('docs.google.com'));
  s.websites.push('youtube.com'); browser.navigate('YouTube'); assert.equal(browser.isStudyPage(), true);
  s.websites.pop(); s.counted.add('youtube.com'); assert.equal(browser.isStudyPage(), true);
}

// Fresh setup can proceed with just the automatically included tab; duration
// validation remains in place and no additional website is silently persisted.
{
  const s = C.appState().initialState(); s.state = 'Setup';
  const button = {setAttribute() {}}; let starts = 0;
  const setup = C.setupControls({s, named: () => [button], parseCustomDuration: C.appState().parseCustomDuration,
    route: state => s.state = state, startStudy: () => starts++});
  const click = () => setup.handleClick({has: () => false, contains: n => n === 'Screen actions/Start', chain: []});
  setup.updateSetupContinue(); assert.equal(button.disabled, false); click(); assert.equal(s.state, 'SetupTimes');
  s.studyDraft = ''; setup.updateSetupContinue(); assert.equal(button.disabled, true); click(); assert.equal(starts, 0);
  s.studyDraft = null; setup.updateSetupContinue(); assert.equal(button.disabled, false); click(); assert.equal(starts, 1);
  assert.equal(s.websites.length, 0);
}

// An older saved setup that selected another website reloads unchanged, then
// starts earning on Study notes. API calls are mocked; production is untouched.
(async () => {
  const h = harness([]), element = {setAttribute() {}, removeAttribute() {}};
  const saved = {game: {}, settings: {websites: ['figma.com'], studyDuration: 25, breakDuration: 5, configured: true}, notes: null};
  context.document = {getElementById: () => null};
  context.fetch = async () => ({ok: true, json: async () => ({save: saved})});
  context.performance = {now: () => 0};
  const persistence = C.saveController({s: h.s, game: () => ({restoreState: () => true}), initialState: C.appState().initialState,
    validDuration: C.appState().validDuration, durationPresets: C.appState().durationPresets,
    surface: {...element}, cityFrame: {...element}, stage: {...element}, resetButton: {}, render() {}, renderBricksGuide() {}});
  await persistence.loadSave(); assert.equal(h.s.state, 'Ended');
  assert.deepEqual(h.s.websites, ['figma.com']);
  h.session.startConfiguredStudy(); h.session.tickSeconds(1); assert.equal(h.s.studyLeft, 1440); assert.equal(h.credits(), 10);
  console.log('PASS: automatic prototype Study notes for fresh/older saves, no extra-site requirement, duration validation, timer/earnings at all multipliers, minimise/reopen, return/resume, and unchanged distraction/site/count rules.');
})().catch(error => {console.error(error); process.exitCode = 1;});

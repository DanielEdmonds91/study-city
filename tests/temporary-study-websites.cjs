const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const context = {};
for (const file of ['app-state', 'browser-navigation', 'study-session', 'save-controller']) {
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../public', file + '.js'), 'utf8'), context);
}
const C = context.StudyCityControllers;
const defaults = C.appState();
const noop = () => {};
const action = name => ({has: value => value === name, contains: value => name.includes(value)});
const countAction = () => action('Ver 5/02 Buttons and inputs/Screen actions/Count');

function harness(overrides = {}) {
  const s = Object.assign(defaults.initialState(), {websites: ['figma.com'], notes: 'Keep my notes'}, overrides);
  const stats = {bricks: 500, credits: [], blocks: 0, receipts: 0, routes: []};
  const game = {
    creditBricks(amount) {stats.bricks += amount; stats.credits.push(amount);},
    completeStudyBlock() {stats.blocks++;},
    exportState: () => ({bricks: stats.bricks}),
    restoreState(saved) {stats.bricks = saved.bricks; return true;}
  };
  const browser = C.browserNavigation({s, captureNotes: noop, render: noop});
  const session = C.studySession({s, game: () => game,
    nextRate: () => Math.min(8, s.rate * 2),
    route(state, open = true) {s.state = state; s.panelOpen = open; stats.routes.push(state);},
    captureNotes: noop, render: noop, update: noop,
    isStudyPage: browser.isStudyPage, isResetting: () => false,
    onStudyComplete() {stats.receipts++;}
  });
  const persistent = {setAttribute: noop, removeAttribute: noop};
  const save = C.saveController({s, game: () => game, ...defaults, cityGuideStep: () => 0,
    surface: {...persistent}, cityFrame: {...persistent}, stage: {...persistent}, resetButton: {},
    captureNotes: noop, render: noop, renderBricksGuide: noop, resetClock: noop});
  return {s, browser, session, save, stats};
}
function retained(h) {
  const {s, stats} = h;
  return {studyLeft: s.studyLeft, earned: s.earned, rate: s.rate,
    bricks: stats.bricks, credits: stats.credits.length, blocks: stats.blocks, receipts: stats.receipts,
    notes: s.notes, websites: [...s.websites], page: s.page, activeTab: s.activeTab};
}
function approve(h) {
  assert.equal(h.session.handleClick(countAction(h.s.state)), true);
  assert.equal(h.s.state, 'Study');
  assert.equal(h.browser.isStudyPage(), true);
}

// Website identity comes from the current page, never the tab's label.
assert.equal(typeof C.studyWebsiteHost, 'function');
for (const [page, expected] of [['Study', 'docs.google.com'], ['YouTube', 'youtube.com'], ['Video', 'youtube.com'],
  ['Newtab', null], ['Unknown', null], ['', null], [null, null], [undefined, null]]) {
  assert.equal(C.studyWebsiteHost({page, activeTab: 'YouTube'}), expected, String(page));
}
for (const [websites, page, expected] of [
  [['google.com'], 'Study', true], [['docs.google.com'], 'Study', true],
  [['youtube.com'], 'Video', true], [['tube.com'], 'YouTube', false],
  [['notyoutube.com'], 'YouTube', false], [[], 'YouTube', false]
]) {
  const {s, browser} = harness({websites, page, activeTab: 'Newtab'});
  assert.equal(browser.isStudyPage(), expected, 'permanent saved-domain matching remains unchanged');
  s.counted.add('youtube.com');
  assert.equal(browser.isStudyPage(), expected || page !== 'Study');
}
{
  const {s, browser} = harness({page: 'YouTube', activeTab: 'YouTube'});
  s.counted.add('YouTube');
  assert.equal(browser.isStudyPage(), false, 'legacy tab IDs cannot grant a website allowance');
  s.counted.add('com');
  assert.equal(browser.isStudyPage(), false, 'temporary allowances are exact hosts, not parent domains');
  s.counted.add('youtube.com');
  assert.equal(browser.isStudyPage(), true);
  s.page = 'Newtab';
  assert.equal(browser.isStudyPage(), false, 'an unknown page is not allowed by reusing an approved tab');
}

// Approving at every distraction stage keeps the exact timer, rate and earned
// balance. Waiting away is never retrospectively rewarded or given its bonus back.
for (const state of ['Away', 'Warning', 'Paused']) for (const page of ['YouTube', 'Video']) {
  const h = harness({rate: 4});
  const {s, browser, session, stats} = h;
  session.startConfiguredStudy();
  session.tickSeconds(2);
  browser.navigate(page);
  session.tickSeconds(state === 'Away' ? 11 : state === 'Warning' ? 65 : 120);
  assert.equal(s.state, state);
  assert.equal(s.rate, state === 'Paused' ? 1 : 4);
  assert.equal(stats.bricks, 580, 'time away never earned');
  const before = retained(h);
  approve(h);
  assert.deepEqual(retained(h), before, state + ' approval preserves the current study session');
  assert.deepEqual([...s.counted], ['youtube.com']);
  assert.equal(s.awayLeft, 0, 'stale away countdown is cleared');
  assert.equal(s.reminderLeft, 0, 'stale warning countdown is cleared');
  assert.equal(s.studyVariant, null);
  assert.equal(s.panelOpen, true);
  assert.equal(session.handleClick(countAction(state)), false, 'double-clicking a stale action has no effect');
  assert.deepEqual(retained(h), before);
  session.tickSeconds(1);
  assert.equal(s.studyLeft, before.studyLeft - 60);
  assert.equal(s.earned, before.earned + 10 * before.rate);
  assert.equal(stats.bricks, before.bricks + 10 * before.rate, 'only subsequent study time earns');
  assert.equal(s.rate, before.rate, 'approval never restores a lost bonus');
}

// Unknown pages and clicks from outside a distraction prompt cannot grant access.
for (const state of ['Away', 'Warning', 'Paused']) for (const page of ['Newtab', 'Unknown']) {
  const h = harness({state, page, activeTab: 'YouTube', studyLeft: 937, earned: 42, rate: 2});
  const before = retained(h);
  h.session.handleClick(countAction(state));
  assert.equal(h.s.state, state);
  assert.equal(h.s.counted.size, 0);
  assert.deepEqual(retained(h), before);
  assert.equal(h.browser.isStudyPage(), false);
}
for (const state of ['Onboarding', 'Setup', 'Study', 'City', 'Break', 'Return', 'Extended', 'Recovered', 'Ended']) {
  const h = harness({state, page: 'YouTube', activeTab: 'YouTube'});
  assert.equal(h.session.handleClick(countAction('Away')), false, state + ' ignores a stale Count action');
  assert.equal(h.s.state, state);
  assert.equal(h.s.counted.size, 0);
}

// Host approval survives minimise/reopen, another tab, same-site video navigation,
// and a temporary distraction pause in the same block. It does not follow a tab
// to a different host, and the second host can be approved independently.
{
  const h = harness({rate: 4});
  const {s, browser, session} = h;
  session.startConfiguredStudy(); browser.navigate('YouTube'); approve(h);
  session.minimise(); assert.equal(s.panelOpen, false); session.tickSeconds(1);
  session.reopen(); assert.equal(s.panelOpen, true); session.tickSeconds(1);
  assert.deepEqual([...s.counted], ['youtube.com']);
  assert.equal(s.earned, 80);
  browser.navigate('Video');
  assert.equal(s.state, 'Study');
  browser.navigate('YouTube', true, 'Newtab');
  assert.equal(s.state, 'Study', 'same website is allowed in another tab');
  browser.navigate('Study', true, 'Newtab');
  assert.equal(s.state, 'Away', 'an unapproved different host in that tab still prompts');
  assert.equal(browser.isStudyPage(), false);
  approve(h);
  assert.deepEqual([...s.counted].sort(), ['docs.google.com', 'youtube.com']);
  browser.navigate('Newtab');
  assert.equal(s.state, 'Away');
  session.tickSeconds(120);
  assert.equal(s.state, 'Paused'); assert.equal(s.rate, 1);
  assert.deepEqual([...s.counted].sort(), ['docs.google.com', 'youtube.com'], 'temporary pause is not a new block');
  const before = retained(h);
  browser.navigate('Video');
  assert.equal(s.state, 'Study'); assert.equal(s.rate, 1);
  assert.equal(s.studyLeft, before.studyLeft); assert.equal(s.earned, before.earned);
  session.tickSeconds(1);
  assert.equal(s.earned, before.earned + 10);
  assert.deepEqual(s.websites, ['figma.com']);
}

// Every true session boundary invalidates allowances. Both natural completion and
// fast-forward completion do so before the break, without duplicate rewards.
for (const boundary of ['natural completion', 'Skip ahead', 'finishStudy', 'startConfiguredStudy', 'resumeStudy', 'End-session', 'Restart']) {
  const h = harness({studyDuration: 2});
  const {s, browser, session, stats} = h;
  session.startConfiguredStudy(); browser.navigate('Video'); approve(h);
  s.counted.add('docs.google.com');
  if (boundary === 'natural completion') session.tickSeconds(2);
  else if (['Skip ahead', 'End-session', 'Restart'].includes(boundary)) session.handleClick(action(boundary));
  else session[boundary]();
  assert.equal(s.counted.size, 0, boundary + ' immediately discards the temporary allowance');
  assert.deepEqual(s.websites, ['figma.com'], boundary + ' preserves permanent website settings');
  if (['natural completion', 'Skip ahead', 'finishStudy'].includes(boundary)) {
    assert.equal(s.state, 'City'); assert.equal(s.cityFrom, 'Break');
    assert.equal(stats.blocks, 1); assert.equal(stats.receipts, 1); assert.equal(stats.bricks, 520);
    session.finishStudy(); assert.equal(stats.blocks, 1); assert.equal(stats.bricks, 520);
    session.resumeStudy(true);
  } else if (boundary === 'End-session') {
    assert.equal(s.state, 'Ended');
    session.startConfiguredStudy();
  } else if (boundary === 'Restart') {
    assert.equal(s.state, 'Setup');
    session.startConfiguredStudy();
  }
  browser.navigate('Video');
  assert.equal(s.state, 'Away', boundary + ' requires fresh website approval next time');
  assert.equal(browser.isStudyPage(), false);
}

// Removing temporary approval does not remove an independently saved website.
{
  const h = harness({websites: ['youtube.com', 'figma.com']});
  h.s.counted.add('youtube.com');
  h.session.startConfiguredStudy();
  assert.equal(h.s.counted.size, 0);
  h.browser.navigate('Video');
  assert.equal(h.s.state, 'Study');
  assert.equal(h.browser.isStudyPage(), true);
  assert.deepEqual(h.s.websites, ['youtube.com', 'figma.com']);
}

// Saved city/settings contain only permanent choices, and a fresh load cannot
// import transient approvals even if an older payload carried an extra field.
(async () => {
  const h = harness();
  h.session.startConfiguredStudy(); h.browser.navigate('YouTube'); approve(h);
  const saved = h.save.savePayload();
  assert.deepEqual(saved.settings.websites, ['figma.com']);
  assert.equal(Object.hasOwn(saved, 'counted'), false);
  assert.equal(Object.hasOwn(saved.settings, 'counted'), false);
  assert.equal(JSON.stringify(saved).includes('youtube.com'), false);
  saved.settings.counted = ['youtube.com'];
  context.document = {getElementById: () => null};
  context.performance = {now: () => 0};
  context.fetch = async () => ({ok: true, json: async () => ({save: saved})});
  const reloaded = harness();
  await reloaded.save.loadSave();
  assert.equal(reloaded.save.loaded, true);
  assert.equal(reloaded.s.state, 'Ended');
  assert.equal(reloaded.s.counted.size, 0);
  assert.deepEqual(reloaded.s.websites, ['figma.com']);
  reloaded.session.startConfiguredStudy(); reloaded.browser.navigate('YouTube');
  assert.equal(reloaded.s.state, 'Away');
  assert.equal(reloaded.browser.isStudyPage(), false);
  console.log('PASS: temporary exact-host approval from every distraction stage; no retroactive earnings or bonus restoration; same-block continuity; invalid/stale actions; all session reset boundaries; permanent settings and reload isolation.');
})().catch(error => {console.error(error); process.exitCode = 1;});

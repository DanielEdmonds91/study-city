const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('./helpers/source.cjs').appSource();

// Exercise the shipped app interval, navigation and session controllers together.
// Only rendering and initial network loading are replaced: advancing the fake
// monotonic clock still goes through app.js's real 250 ms timer callback.
function harness() {
  let now = 0;
  const intervals = [];
  const stats = {bricks: 500, completions: 0};
  const game = {
    creditBricks(amount) {stats.bricks += amount;},
    completeStudyBlock() {stats.completions++;},
    snapshot: () => ({bricks: stats.bricks})
  };
  const element = () => ({style: {}, addEventListener() {}, querySelectorAll: () => [],
    setAttribute() {}, removeAttribute() {}});
  const elements = Object.fromEntries(['screenSurface', 'stage', 'cityFrame', 'popupLayer', 'resetPrototype']
    .map(id => [id, element()]));
  elements.cityFrame.contentWindow = {studyCity: game};
  const context = {
    window: {FIGMA_TEMPLATES: {}},
    document: {getElementById: id => elements[id], addEventListener() {}},
    performance: {now: () => now}, innerWidth: 1512, innerHeight: 982,
    addEventListener() {}, setTimeout() {}, clearTimeout() {}, URL,
    setInterval(callback, milliseconds) {intervals.push({callback, milliseconds});}
  };
  const bootstrap = 'render();loadSave();';
  assert(source.includes(bootstrap), 'test harness must replace the known startup boundary');
  vm.runInNewContext(source.replace(bootstrap,
    'render = () => {}; renderBricksGuide = () => {}; update = () => {}; window.test = {s, session, browser};'), context);
  const timers = intervals.filter(timer => timer.milliseconds === 250);
  assert.equal(timers.length, 1, 'use the app clock, not the advance test API');
  const {s, session, browser} = context.window.test;
  Object.assign(s, {rate: 4, studyDuration: 999, notes: 'Keep these notes', websites: ['figma.com']});
  session.startConfiguredStudy();
  return {s, session, browser, stats,
    time(milliseconds) {assert(milliseconds >= now); now = milliseconds;},
    dispatch(milliseconds) {assert(milliseconds >= now); now = milliseconds; timers[0].callback();}
  };
}

function unchangedStudy(h, original) {
  assert.equal(h.s.studyLeft, original.studyLeft, 'distraction never advances study time');
  assert.equal(h.s.earned, original.earned, 'distraction never earns bricks');
  assert.equal(h.stats.bricks, original.bricks, 'distraction never changes the balance');
  assert.equal(h.stats.completions, 0);
  assert.equal(h.s.notes, 'Keep these notes');
  assert.deepEqual(Array.from(h.s.websites), ['figma.com']);
}

// An exact minute starts when the user leaves, not at the page's previous
// whole-second tick. This also covers a delayed interval before navigation.
for (const start of [0, 750, 90750]) {
  const h = harness(), {s, browser} = h;
  h.time(start); browser.navigate('YouTube');
  const original = {studyLeft: s.studyLeft, earned: s.earned, bricks: h.stats.bricks};
  assert.equal(s.state, 'Away'); assert.equal(s.awayLeft, 60); assert.equal(s.rate, 4);
  h.dispatch(start + 59000);
  assert.equal(s.state, 'Away'); assert.equal(s.awayLeft, 1); assert.equal(s.rate, 4);
  h.dispatch(start + 59999);
  assert.equal(s.state, 'Away', 'the first screen must last the full minute');
  h.dispatch(start + 60000);
  assert.equal(s.state, 'Warning'); assert.equal(s.reminderLeft, 60); assert.equal(s.rate, 4);
  h.dispatch(start + 119000);
  assert.equal(s.state, 'Warning'); assert.equal(s.reminderLeft, 1); assert.equal(s.rate, 4);
  h.dispatch(start + 119999);
  assert.equal(s.state, 'Warning', 'the warning must also last its full minute');
  assert.equal(s.rate, 4);
  h.dispatch(start + 120000);
  assert.equal(s.state, 'Paused'); assert.equal(s.reminderLeft, 0); assert.equal(s.rate, 1);
  unchangedStudy(h, original);
}

// Repeated 250 ms dispatches and one delayed callback produce the same two
// unaccelerated minutes. Re-rendering, minimising, reopening and browsing within
// distraction cannot reset or bypass either deadline.
for (const mode of ['regular polling', 'delayed callback']) {
  const h = harness(), {s, browser, session} = h;
  h.time(750); browser.navigate('YouTube');
  if (mode === 'regular polling') {
    for (let elapsed = 250; elapsed <= 120000; elapsed += 250) {
      h.dispatch(750 + elapsed);
      if (elapsed === 30000 || elapsed === 90000) {
        const remaining = s.state === 'Away' ? s.awayLeft : s.reminderLeft;
        session.minimise(); session.reopen(); browser.navigate('Video');
        assert.equal(s.state === 'Away' ? s.awayLeft : s.reminderLeft, remaining);
      }
      if (elapsed < 60000) assert.equal(s.state, 'Away');
      else if (elapsed < 120000) {assert.equal(s.state, 'Warning'); assert.equal(s.rate, 4);}
    }
  } else h.dispatch(120750);
  assert.equal(s.state, 'Paused'); assert.equal(s.rate, 1);
  assert.equal(s.studyLeft, 999 * 60); assert.equal(s.earned, 0);
}

// Return and this-session website allowance cancel the pending distraction
// flow at both important boundaries, without retrospective earnings or a later
// stale multiplier loss. A fresh departure starts a fresh full minute.
for (const interruption of ['return', 'allow website']) for (const elapsed of [59000, 119000]) {
  const h = harness(), {s, session, browser, stats} = h;
  const start = 750;
  h.time(start); browser.navigate('Video'); h.dispatch(start + elapsed);
  const before = {studyLeft: s.studyLeft, earned: s.earned, bricks: stats.bricks};
  if (interruption === 'return') browser.navigate('Study');
  else {
    assert.equal(session.handleClick({has: () => false, contains: name => name === 'Screen actions/Count'}), true);
    assert.deepEqual(Array.from(s.counted), ['youtube.com']);
    assert.equal(s.awayLeft, 0); assert.equal(s.reminderLeft, 0);
    assert.equal(s.page, 'Video', 'allowance preserves the current page');
  }
  assert.equal(s.state, 'Study'); assert.equal(s.rate, 4);
  unchangedStudy(h, before);
  h.dispatch(start + 122000);
  assert.equal(s.state, 'Study'); assert.equal(s.rate, 4, 'the cancelled warning never expires later');
  const studySeconds = (122000 - elapsed) / 1000;
  assert.equal(s.studyLeft, before.studyLeft - studySeconds * 60);
  assert.equal(s.earned, before.earned + studySeconds * 40);
  assert.equal(stats.bricks, before.bricks + studySeconds * 40);
  h.time(start + 122750); browser.navigate('Newtab');
  h.dispatch(start + 182749); assert.equal(s.state, 'Away'); assert.equal(s.rate, 4);
  h.dispatch(start + 182750); assert.equal(s.state, 'Warning'); assert.equal(s.reminderLeft, 60);
}

// Expired allowance resumes at 1x, never restoring the lost multiplier. Keep
// the prototype's existing study and break acceleration independent of this fix.
{
  const h = harness(), {s, session, browser} = h;
  h.dispatch(1000); assert.equal(s.studyLeft, 998 * 60); assert.equal(s.earned, 40);
  h.time(1750); browser.navigate('YouTube'); h.dispatch(121750);
  assert.equal(s.state, 'Paused'); assert.equal(s.rate, 1);
  session.handleClick({has: () => false, contains: name => name === 'Screen actions/Count'});
  h.dispatch(122750); assert.equal(s.rate, 1); assert.equal(s.earned, 50);
  Object.assign(s, {state: 'Break', breakLeft: 300});
  h.dispatch(123750); assert.equal(s.breakLeft, 295, 'break remains accelerated 5x');
}

console.log('PASS: app wall-clock 59/60/119/120-second boundaries, off-grid and delayed navigation, polling/catch-up, return and temporary allowances, unchanged study/break acceleration.');

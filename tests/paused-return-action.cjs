const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ctx = {window: {}};
for (const file of ['app-state', 'study-session', 'design-templates']) {
  vm.runInNewContext(fs.readFileSync('public/' + file + '.js', 'utf8'), ctx);
}
const C = ctx.StudyCityControllers;
const {initialState, screenKeys} = C.appState();
const templates = ctx.window.FIGMA_TEMPLATES;
function buttonFor(state, copy) {
  const match = [...templates[screenKeys[state]].matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)]
    .find(m => m[2].replace(/<[^>]*>/g, ' ').includes(copy));
  assert(match, state + ' exports ' + copy);
  const name = match[1].match(/data-name="([^"]+)"/)?.[1];
  assert(name, state + ' action has a target');
  return {has: exact => name === exact, contains: part => name.includes(part)};
}
function fixture(state, rate = 1) {
  const s = initialState();
  Object.assign(s, {state, rate, page: 'Video', activeTab: 'YouTube', studyLeft: 937, earned: 42});
  const credits = [], routes = [];
  const session = C.studySession({
    s, game: () => ({creditBricks: amount => credits.push(amount)}),
    nextRate: () => s.rate * 2,
    route(next) {s.state = next; routes.push(next);},
    captureNotes() {}, render() {}, update() {},
    isStudyPage: () => s.page === 'Study', isResetting: () => false
  });
  return {s, session, credits, routes};
}
const pausedReturn = buttonFor('Paused', 'Return to study');
const skip = {has: name => name === 'Skip ahead', contains: () => false};

// Reproduce the live report using the real Paused template button target.
{
  const {s, session, credits, routes} = fixture('Away', 4);
  session.handleClick(skip);
  assert.equal(s.state, 'Warning');
  session.handleClick(skip);
  assert.equal(s.state, 'Paused');
  assert.equal(s.rate, 1);
  session.tickSeconds(2);
  assert.equal(s.studyLeft, 937, 'paused time is retained');
  assert.equal(credits.length, 0, 'paused time earns nothing');
  assert.equal(session.handleClick(pausedReturn), true, 'actual Paused Return button is handled');
  assert.equal(s.state, 'Study');
  assert.equal(s.page, 'Study');
  assert.equal(s.activeTab, 'Study');
  assert.equal(s.studyVariant, 'resumed1');
  assert.equal(s.rate, 1, 'no bonus is restored after warning expiry');
  assert.equal(s.studyLeft, 937, 'return does not restart the session');
  assert.equal(s.earned, 42, 'return does not alter prior earnings');
  assert.equal(credits.length, 0, 'return does not grant a payout');
  assert.deepEqual(routes, ['Warning', 'Paused', 'Study']);
  assert.equal(session.handleClick(pausedReturn), false, 'a repeated stale Paused action is ignored');
  session.tickSeconds(1);
  assert.equal(s.studyLeft, 877);
  assert.equal(credits[0], 10, 'normal base-rate earning resumes');
}

// Existing Recover/Continue targets retain their original rate and timer rules.
for (const state of ['Away', 'Warning']) {
  for (const rate of [1, 4]) {
    const {s, session, credits} = fixture(state, rate);
    assert.equal(session.handleClick(buttonFor(state, 'Return to study')), true);
    assert.equal(s.state, state === 'Warning' && rate > 1 ? 'Recovered' : 'Study');
    assert.equal(s.rate, rate);
    assert.equal(s.studyLeft, 937);
    assert.equal(s.earned, 42);
    assert.equal(credits.length, 0);
    if (s.state === 'Recovered') {
      assert.equal(session.handleClick(buttonFor('Recovered', 'Continue studying')), true);
      assert.equal(s.state, 'Study');
      assert.equal(s.studyLeft, 937);
    }
  }
}
for (const state of ['Study', 'Away', 'Warning', 'City', 'Return', 'Extended']) {
  const {s, session} = fixture(state);
  assert.equal(session.handleClick(pausedReturn), false, 'Paused Resume target is scoped to Paused');
  assert.equal(s.state, state);
}
console.log('PASS: actual Paused Resume button returns to study after Away/Warning expiry without resetting time, restoring a bonus or paying bricks; Recover/Continue and paused mechanics are unchanged.');

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const context = {};
for (const file of ['app-state', 'study-session', 'app-view']) vm.runInNewContext(fs.readFileSync('public/' + file + '.js', 'utf8'), context);
const C = context.StudyCityControllers;
function harness(overrides = {}) {
  const s = Object.assign(C.appState().initialState(), {
    state: 'City', cityFrom: 'Break', panelOpen: true, breakLeft: 120, rate: 2,
    studyCompletionNotice: true, notes: 'Keep my study notes',
    pendingReward: {kind: 'study', amount: 500, balanceAfter: 750}
  }, overrides);
  let credits = 0, completions = 0, blocked = false, hints = 0, routes = 0;
  const session = C.studySession({s,
    game: () => ({creditBricks: n => credits += n, completeStudyBlock: () => completions++,
      hasBlockedPlans: () => blocked, showBlockedRoadHint: () => hints++}),
    nextRate: () => Math.min(8, s.rate * 2),
    route(state, open = true) {s.state = state; s.panelOpen = open; routes++;},
    captureNotes() {}, render() {}, update() {}, isStudyPage: () => true, isResetting: () => false});
  const click = name => session.handleClick({has: n => n === name, contains: () => false});
  return {s, session, click, block: value => blocked = value, stats: () => ({credits, completions, hints, routes})};
}
for (const panelOpen of [false, true]) for (const page of ['Study', 'YouTube']) {
  const {s, session, stats} = harness({panelOpen, page, activeTab: page, breakLeft: 5});
  session.tickSeconds(1);
  assert.equal(s.state, 'Return', 'natural expiry opens the existing reminder');
  assert.equal(s.panelOpen, true, 'expiry opens the takeover even when the city is closed');
  assert.equal(s.cityFrom, null); assert.equal(s.breakLeft, 0); assert.equal(s.reminderLeft, 60);
  assert.equal(s.page, page); assert.equal(s.activeTab, page); assert.equal(s.rate, 2);
  assert.equal(s.studyCompletionNotice, false); assert.equal(s.pendingReward.amount, 500);
  assert.equal(s.notes, 'Keep my study notes');
  session.tickSeconds(7); assert.equal(s.reminderLeft, 53);
  session.finishBreak(); assert.equal(s.reminderLeft, 53, 'duplicate completion cannot restart the deadline');
  assert.equal(stats().credits, 0); assert.equal(stats().completions, 0);
}
for (const legacy of [false, true]) {
  const {s, click} = harness(legacy ? {state: 'Break', cityFrom: null} : {});
  click(legacy ? 'Early' : 'Done');
  assert.equal(s.state, 'Study', 'existing early Return to study still resumes immediately');
  assert.equal(s.rate, 4);
}
{
  const {s, session, click, stats} = harness({breakLeft: 5, page: 'YouTube'});
  session.tickSeconds(1); session.tickSeconds(10); session.minimise(); session.tickSeconds(5);
  assert.equal(s.state, 'Return'); assert.equal(s.panelOpen, false); assert.equal(s.reminderLeft, 45);
  session.reopen(); assert.equal(s.reminderLeft, 45); assert.equal(s.panelOpen, true);
  session.showCity(); session.tickSeconds(5);
  assert.equal(s.state, 'City'); assert.equal(s.cityFrom, 'Return'); assert.equal(s.reminderLeft, 40);
  click('Done'); assert.equal(s.state, 'Return'); assert.equal(s.reminderLeft, 40);
  click('Return'); assert.equal(s.state, 'Study'); assert.equal(s.rate, 4); assert.equal(s.panelOpen, false);
  assert.equal(stats().credits, 0, 'only a real study tick earns bricks');
}
{
  const {s, session, click, stats, block} = harness({breakLeft: 5});
  block(true); click('Done'); assert.equal(s.state, 'City'); assert.equal(stats().hints, 1);
  session.tickSeconds(1); assert.equal(s.state, 'Return', 'roadless plans do not prevent natural expiry');
  session.tickSeconds(60);
  assert.equal(s.state, 'City'); assert.equal(s.cityFrom, 'Extended'); assert.equal(s.rate, 1);
  assert.equal(stats().credits, 0, 'expiry preserves the existing base-rate choice without auto-starting study');
  block(false); click('Done'); assert.equal(s.state, 'Study'); assert.equal(s.rate, 1);
}
{
  const {s, session} = harness({breakLeft: 5});
  session.tickSeconds(1); session.minimise();
  assert.equal(s.state, 'Study', 'existing reminder Minimise on the Study page remains unchanged');
  assert.equal(s.rate, 4); assert.equal(s.panelOpen, false);
}
const view = fs.readFileSync('public/app-view.js', 'utf8'), css = fs.readFileSync('public/app.css', 'utf8');
for (const rate of [1, 2, 4, 8]) {
  const s = Object.assign(C.appState().initialState(), {state: 'Return', panelOpen: false, rate});
  const heading = {}, paragraphs = [{}, {}];
  const copy = {querySelectorAll: () => paragraphs};
  const bonus = {querySelector: selector => selector.includes('9407') ? heading : copy};
  const editSlots = [{textContent:'placeholder'}, {textContent:'Edit city'}];
  const edit = {querySelectorAll: () => editSlots};
  const panel = {style: {left: '1088px'}, querySelectorAll: () => []};
  const appView = C.appView({s, T: {}, surface: {firstElementChild: {children: [panel]}}, cityFrame: {},
    one: () => null, all: () => [], named: name => name === 'Return bonus' ? [bonus] : name === 'Edit city' ? [edit] : [], game: () => null,
    screenKeys: {}, captureNotes() {}, setupBrowser() {}, setupInputs() {}, renderPopup() {}, scheduleSave() {}, renderBricksGuide() {}});
  appView.render();
  assert.equal(editSlots[0].textContent,'');
  assert.equal(editSlots[1].textContent,'Edit city (+1 minute to break)');
  assert.equal(heading.textContent, rate === 8 ? 'Return to study. Keep your 8× rate.' : 'Return to study. Double your rate.');
  assert.equal(paragraphs[0].textContent, rate === 8
    ? 'Resume studying before the countdown ends to keep earning at 8×.'
    : 'Resume studying before the countdown ends to earn bricks twice as fast.');
  assert.equal(paragraphs[1].textContent, 'If time runs out, your earning rate resets to 1×.');
}
assert(view.includes("takeover.className = 'return-reminder-takeover'"));
assert(view.includes("takeover.setAttribute('aria-modal', 'true')"));
assert(view.includes("child.inert = true"));
assert(view.includes("if (minimise) panel.append(minimise)"));
assert(view.includes("testControls.inert = !!returnTakeover"));
assert(view.includes("event.key !== 'Tab'"));
assert(css.includes('.return-reminder-takeover{position:absolute;inset:0;'));
assert(css.includes('.return-reminder-takeover #studyPanel{position:absolute!important;left:1088px!important;top:92px!important;'), 'Return reminder stays at the standard side-panel anchor');
assert(!view.includes('requestFullscreen'));
console.log('PASS: natural break expiry, fresh visible 60-second reminder, no duplicate/reset/auto-study, unchanged early-return/minimise behavior, reopen/edit-city continuity, explicit return, timeout, rewards/notes, and full-app takeover accessibility.');
// The explicit Edit city action grants a new break minute rather than letting
// the return deadline invisibly expire behind the city.
for (const rate of [1,2,4,8]) {
  const {s,session,click,stats}=harness({state:'Return',cityFrom:null,reminderLeft:17,rate});
  assert(session.handleClick({has:()=>false,contains:n=>n==='Screen actions/Edit city'}));
  assert.equal(s.state,'City');assert.equal(s.cityFrom,'Break');assert.equal(s.breakLeft,60);
  assert.equal(s.rate,rate);assert.equal(s.reminderLeft,60);assert.equal(stats().credits,0);
  session.tickSeconds(11);assert.equal(s.state,'City');assert.equal(s.breakLeft,5);assert.equal(s.rate,rate);
  session.tickSeconds(1);assert.equal(s.state,'Return');assert.equal(s.reminderLeft,60);assert.equal(s.panelOpen,true);
  session.tickSeconds(59);assert.equal(s.rate,rate);
  // Repeating the explicitly offered action grants another minute, with no new limit.
  session.handleClick({has:()=>false,contains:n=>n==='Screen actions/Edit city'});
  assert.equal(s.breakLeft,60);assert.equal(s.rate,rate);assert.equal(stats().credits,0);
}
assert(view.includes('Edit city (+1 minute to break)'));
assert(view.includes("p.textContent === 'Your bricks and buildings stay saved.'"));
console.log('PASS: Edit city grants one break minute, preserves the rate/rewards, then opens a fresh reminder; repeated use is consistent.');

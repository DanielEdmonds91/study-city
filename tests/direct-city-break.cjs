const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const ctx = {};
for (const file of ['app-state', 'study-session', 'app-view']) vm.runInNewContext(fs.readFileSync('public/' + file + '.js', 'utf8'), ctx);
const C = ctx.StudyCityControllers, s = C.appState().initialState();
let blocked = false, hints = 0;
const routes = [];
const session = C.studySession({s, game: () => ({creditBricks(){}, completeStudyBlock(){}, hasBlockedPlans: () => blocked, showBlockedRoadHint: () => hints++}),
 nextRate: () => Math.min(8, s.rate * 2), route(state, open = true){routes.push(state); s.state = state; s.panelOpen = open;},
 captureNotes(){}, render(){}, update(){}, isStudyPage: () => true, isResetting: () => false});
const click = name => session.handleClick({has: n => n === name, contains: () => false});
session.startConfiguredStudy(); session.finishStudy();
assert.equal(s.state, 'City'); assert.equal(s.panelOpen, false); assert.equal(s.studyCompletionNotice, true);
session.tickSeconds(1); assert.equal(s.breakLeft, 295);
session.reopen(); assert.equal(s.state, 'City'); assert.equal(s.cityFrom, 'Break');
session.tickSeconds(1); session.minimise(); session.tickSeconds(1); session.reopen();
assert.equal(s.breakLeft, 285); assert.equal(s.cityFrom, 'Break'); assert.equal(s.panelOpen, true);
blocked = true; click('Done'); assert.equal(s.state, 'City'); assert.equal(hints, 1);
blocked = false; click('Done'); assert.equal(s.state, 'Study'); assert.equal(s.rate, 2);
session.finishStudy(); session.reopen(); session.finishBreak(); assert.equal(s.cityFrom, null);
assert.equal(s.state, 'Return'); assert.equal(s.panelOpen, true); click('Return'); assert.equal(s.state, 'Study'); assert.equal(s.rate, 4); assert.equal(s.panelOpen, false);
session.finishStudy(); session.tickSeconds(120); assert.equal(s.cityFrom, 'Extended'); assert.equal(s.rate, 1); assert.equal(s.panelOpen, true);
assert.equal(s.state, 'City'); assert.equal(s.cityFrom, 'Extended'); click('Done'); assert.equal(s.state, 'Study'); assert.equal(s.rate, 1);
// An already-open reminder expiring also resolves to the builder without a separate extended panel.
Object.assign(s, {state: 'Return', panelOpen: true, reminderLeft: 1}); session.tickSeconds(1);
assert.equal(s.state, 'City'); assert.equal(s.cityFrom, 'Extended'); assert.equal(s.panelOpen, true);
click('End-session'); assert.equal(s.state, 'Ended');
for (const phase of ['Break', 'Extended']) {
 Object.assign(s, {state: phase, panelOpen: false}); session.reopen();
 assert.equal(s.state, 'City'); assert.equal(s.cityFrom, phase); assert.equal(s.panelOpen, true);
}
Object.assign(s, {state: 'City', cityFrom: 'Intro'}); click('Done'); assert.equal(s.state, 'Setup');
assert(!routes.includes('Break')); assert(!routes.includes('Extended'));
const view = fs.readFileSync('public/app-view.js', 'utf8');
assert(view.includes("end.dataset.name = 'End-session'")); assert(view.includes("end.textContent = 'End entire study session'"));
assert(!view.includes("'Return to break'")); assert(view.includes("'Back to break reminder'")); assert(view.includes("'Resume studying · 1×'"));
console.log('PASS: direct builder entry, immediate/continuous hidden and visible countdown, early resume, return reminder, extended base-rate resume, legacy entry points, end session, and unchanged onboarding.');

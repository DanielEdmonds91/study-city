const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const context = {URL};
for (const file of ['app-state', 'setup-controls', 'study-session']) {
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../public', file + '.js'), 'utf8'), context);
}
const modules = context.StudyCityControllers;
const defaults = modules.appState();
const s = defaults.initialState();
Object.assign(s, {state: 'Setup', cityIntroComplete: true});
let earned = 0;
const route = state => s.state = state;
const session = modules.studySession({
  s, game: () => ({creditBricks(n) {earned += n;}, completeStudyBlock() {}}),
  nextRate: () => Math.min(8, s.rate * 2), route,
  captureNotes() {}, render() {}, update() {},
  isStudyPage: () => true, isResetting: () => false
});
const input = {value: '', focus() {}, setCustomValidity() {}, reportValidity() {}, addEventListener() {}};
const setup = modules.setupControls({
  s, surface: {querySelector: () => input},
  one: () => null, all: () => [], named: () => [], label() {}, document: {},
  getPanel: () => null, dom() {}, ...defaults,
  scheduleSave() {}, render() {}, navigate() {}, route,
  startStudy: () => session.startConfiguredStudy()
});
function press(name, data = {}) {
  return setup.handleClick({has: value => value === name, contains: value => name.includes(value), chain: [{dataset: data}]});
}
press('Screen actions/Start');
assert.equal(s.state, 'SetupTimes', 'the built-in Study notes tab permits setup without an additional website');
press('Setup back');
input.value = 'https://docs.google.com/document/123';
setup.addWebsite(); setup.addWebsite();
assert.deepEqual(Array.from(s.websites), ['docs.google.com'], 'normalize URLs and prevent duplicates');
press('Screen actions/Start');
assert.equal(s.state, 'SetupTimes');
press('30 min option', {durationGroup: 'Study-duration', duration: '30'});
press('10 min option', {durationGroup: 'Break-duration', duration: '10'});
session.tickSeconds(60);
assert.equal(earned, 0, 'setup does not earn bricks');
press('Setup back');
assert.equal(s.state, 'Setup');
assert.equal(s.studyDuration, 30);
assert.equal(s.breakDuration, 10);
press('Screen actions/Start'); press('Screen actions/Start');
assert.equal(s.state, 'Study');
assert.equal(s.studyLeft, 1800);
assert.equal(s.breakLeft, 600);
assert.equal(s.cityIntroPending, false);
assert.equal(press('Screen actions/Start'), false, 'setup actions are scoped to setup screens');
session.handleClick({has: name => name === 'End-session', contains: () => false});
session.handleClick({has: name => name === 'Restart', contains: () => false});
assert.equal(s.state, 'Setup');
press('Screen actions/Start'); press('Screen actions/Start');
assert.equal(s.state, 'Study');
assert.equal(s.studyLeft, 1500);
assert.equal(s.breakLeft, 300);
console.log('PASS: website validation, two setup steps, Back preserves times, no setup earnings, first and returning sessions.');

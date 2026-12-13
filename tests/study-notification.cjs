const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
class Element {
  constructor(tag = 'div') {this.tagName = tag; this.children = []; this.attrs = {}; this.events = {}; this.style = {setProperty(k, v) {this[k] = v;}}; this.offsetWidth = 280; this.offsetHeight = 84;}
  append(...nodes) {nodes.forEach(node => {node.parent = this; this.children.push(node);});}
  remove() {if (this.parent) this.parent.children = this.parent.children.filter(child => child !== this);}
  setAttribute(k, v) {this.attrs[k] = v;}
  addEventListener(k, f) {this.events[k] = f;}
  focus() {throw Error('Notification must not steal focus');}
}
const context = {document: {createElement: tag => new Element(tag)}};
for (const file of ['app-state', 'study-session', 'browser-navigation', 'study-notification', 'app-view']) vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../public', file + '.js'), 'utf8'), context);
const C = context.StudyCityControllers;
function harness(panelOpen = true, factor = 1) {
  const s = C.appState().initialState(); Object.assign(s, {state: 'Study', panelOpen, studyDuration: 2, studyLeft: 120});
  let credits = 0, blocks = 0, routes = 0, renders = 0, receipts = 0, stopped = 0;
  const stage = new Element(); stage.offsetWidth = 1512;
  stage.getBoundingClientRect = () => ({left: 0, top: 0, width: 1512 * factor, height: 982 * factor});
  const anchor = {getBoundingClientRect: () => ({left: 1295 * factor, right: 1415 * factor, bottom: 80 * factor, width: 120 * factor})};
  const surface = {querySelector: () => anchor};
  const panel = {hidden: !panelOpen, style: {left: '1088px'}, querySelectorAll: () => []};
  let notices, session;
  const controls = [{hidden: false}], cityFrame = {hidden: true};
  // The production view retains its panel; initialise it through a minimal render.
  const viewContext = {s, T: {study: ''}, surface: {firstElementChild: {children: [panel]}}, cityFrame,
    one: () => null, all: () => controls, named: () => [], game: () => null, screenKeys: {Study: 'study'},
    captureNotes() {}, browserContent() {}, setupBrowser() {}, setupInputs() {}, renderPopup() {}, scheduleSave() {}, renderBricksGuide() {},
    studyMotion: {mount() {}, update() {}, destroy: () => stopped++}};
  const actualView = C.appView(viewContext); actualView.render();
  const browser = C.browserNavigation({s, captureNotes() {}, render: () => {renders++; notices.sync();}});
  notices = C.studyNotification({s, stage, surface, onOpen: () => session.reopen()});
  session = C.studySession({s, game: () => ({creditBricks: n => credits += n, completeStudyBlock: () => blocks++}), nextRate: () => Math.min(8, s.rate * 2),
    route(state, open = true) {routes++; s.state = state; s.panelOpen = open; renders++; notices.sync();},
    captureNotes() {}, render() {renders++; notices.sync();}, update: () => notices.sync(), isStudyPage: browser.isStudyPage, isResetting: () => false,
    onStudyComplete(amount) {receipts++; s.pendingReward = {kind: 'study', amount, balanceAfter: credits}; actualView.studyCompleted();}});
  return {s, stage, panel, cityFrame, browser, session, notices, stats: () => ({credits, blocks, routes, renders, receipts, stopped})};
}
for (const initiallyOpen of [false, true]) for (const scale of [1, 999 / 1512, 390 / 1512]) {
  const h = harness(initiallyOpen, scale); const {s, session, stage, notices} = h;
  const originalPage = s.page, originalTab = s.activeTab;
  session.tickSeconds(2);
  assert.equal(s.state, 'City'); assert.equal(s.panelOpen, false); assert.equal(h.panel.hidden, true); assert.equal(h.cityFrame.hidden, true);
  assert.equal(s.page, originalPage); assert.equal(s.activeTab, originalTab);
  assert.deepEqual(h.stats(), {credits: 20, blocks: 1, routes: 0, renders: 0, receipts: 1, stopped: 1}, 'completion does not rebuild the document or refocus it');
  assert.equal(stage.children.length, 1); const notice = stage.children[0];
  assert.equal(notice.children[0].children[0].textContent, 'Time for a break!');
  assert.equal(notice.children[0].children[1].textContent, 'Study session complete. Open Study City.');
  assert.equal(notice.attrs.role, 'status'); assert.equal(notice.attrs['aria-live'], 'polite');
  assert(parseFloat(notice.style.left) >= 0); assert((parseFloat(notice.style.left) + notice.offsetWidth) * scale <= 1512 * scale);
  assert(parseFloat(notice.style.top) >= 80); assert(parseFloat(notice.style.top) + notice.offsetHeight < 982);
  const breakLeft = s.breakLeft; session.tickSeconds(40); session.finishStudy(); notices.sync(); notices.sync();
  assert.equal(s.breakLeft, breakLeft - 200, 'the break starts immediately while the city stays closed');
  assert.equal(h.stats().credits, 20); assert.equal(h.stats().blocks, 1); assert.equal(stage.children[0], notice, 'no duplicate or replay on updates');
  notice.children[1].events.click({stopPropagation() {}}); notices.sync(); assert.equal(stage.children.length, 0); assert.equal(s.panelOpen, false);
  session.reopen(); assert.equal(s.panelOpen, true); assert.equal(s.studyCompletionNotice, false); assert.equal(s.pendingReward.amount, 20);
  s.pendingReward = null;
  session.minimise(); assert.equal(s.state, 'City'); assert.equal(s.panelOpen, false);
  session.tickSeconds(12); assert.equal(s.breakLeft, breakLeft - 260, 'leaving the city retains the running break timer');
  s.pendingReward = null; session.resumeStudy(); session.finishStudy(); assert.equal(stage.children.length, 1);
  stage.children[0].children[0].events.click({stopPropagation() {}});
  assert.equal(stage.children.length, 0); assert.equal(s.panelOpen, true); assert.equal(s.studyCompletionNotice, false);
  assert.equal(h.stats().blocks, 2); assert.equal(h.stats().credits, 40);
}
{
  const h = harness(); h.browser.navigate('YouTube'); h.session.tickSeconds(2); assert.equal(h.stage.children.length, 0); assert.equal(h.stats().credits, 0);
  h.browser.navigate('Study'); h.session.tickSeconds(2); assert.equal(h.stage.children.length, 1);
  h.browser.navigate('YouTube'); assert.equal(h.stage.children.length, 1, 'notification remains available without taking over browser navigation');
  h.s.state = 'Ended'; h.notices.sync(); assert.equal(h.stage.children.length, 0);
}

// Rerendered City/Away templates use a Reopen Study City button, rather than
// the active-study toolbar timer. Keep the notification anchored there too.
{
  const s = {state: 'City', panelOpen: false, studyCompletionNotice: true};
  const stage = new Element(); stage.offsetWidth = 1512;
  stage.getBoundingClientRect = () => ({left: 0, top: 0, width: 1512, height: 982});
  const anchor = {getBoundingClientRect: () => ({left: 1347, right: 1383, bottom: 80, width: 36})};
  const surface = {querySelector: selector => selector.includes('/Reopen Study City') ? anchor : null};
  const notice = C.studyNotification({s, stage, surface, onOpen() {}});
  notice.sync(); assert.equal(stage.children.length, 1); assert.equal(stage.children[0].hidden, false);
  notice.sync(); assert.equal(stage.children.length, 1);
}
const css = fs.readFileSync(path.join(__dirname, '../public/app.css'), 'utf8');
const noticeCss = css.slice(css.indexOf('/* A quiet completion notice'));
assert(!/animation\s*:|transition\s*:/.test(noticeCss), 'static notification is also reduced-motion safe');
console.log('PASS: hidden/open-panel completion preserves document/focus, one anchored break notice, desktop/small viewport geometry, dismiss/manual open/repeated blocks, unchanged rewards and break timing, distraction, cleanup and reduced motion.');

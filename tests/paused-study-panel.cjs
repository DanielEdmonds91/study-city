const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {Element} = require('./helpers/template-dom.cjs');
const context = {window: {}, document: {createElement: tag => new Element(tag), getElementById: () => null}};
for (const file of ['design-templates', 'app-state', 'browser-navigation', 'study-session', 'app-view']) {
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../public', file + '.js'), 'utf8'), context);
}
const C = context.StudyCityControllers, T = context.window.FIGMA_TEMPLATES;
const {initialState, screenKeys} = C.appState();
const noop = () => {};
const fmt = n => String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
function harness(overrides) {
  const s = Object.assign(initialState(), {studyLeft: 937, earned: 42, awayLeft: 34, reminderLeft: 21,
    panelOpen: true, tutorial: false, page: 'Video', activeTab: 'YouTube', notes: 'Keep my notes'}, overrides);
  const surface = new Element();
  let view, bricks = 500;
  const all = (name, root = surface) => root.querySelectorAll('[data-name]').filter(e => e.dataset.name === name);
  const one = (name, root = surface) => all(name, root)[0];
  const named = (part, root = surface) => root.querySelectorAll('[data-name]').filter(e => e.dataset.name.includes(part));
  const dom = key => {const wrapper = new Element(); wrapper.innerHTML = T[key]; return wrapper.firstElementChild;};
  const game = {snapshot: () => ({bricks}), creditBricks: n => bricks += n, completeStudyBlock: noop};
  const browser = C.browserNavigation({s, captureNotes: noop, render: () => view.render()});
  const session = C.studySession({s, game: () => game, nextRate: () => Math.min(8, s.rate * 2),
    route(state, open = true) {s.state = state; s.panelOpen = open; view.render();},
    captureNotes: noop, render: () => view.render(), update: () => view.update(),
    isStudyPage: browser.isStudyPage, isResetting: () => false});
  view = C.appView({s, T, surface, cityFrame: {}, one, all, named, dom,
    label(element, text) {const p = element?.tagName === 'P' ? element : element?.querySelector('p'); if (p) p.textContent = text;},
    game: () => game, screenKeys, fmt, nextRate: () => Math.min(8, s.rate * 2), captureNotes: noop,
    browserContent: () => new Element(), setupBrowser: noop, setupInputs: noop, renderPopup: noop,
    scheduleSave: noop, renderBricksGuide: noop});
  view.render();
  const buttons = suffix => view.panel.querySelectorAll('button').filter(e => e.dataset.name?.endsWith(suffix));
  const click = button => session.handleClick({has: name => button.dataset.name === name, contains: part => button.dataset.name.includes(part)});
  return {s, view, session, browser, buttons, click, bricks: () => bricks};
}

// These are real exported templates passed through the real view controller,
// not prebuilt replacement panels. The warning countdown stays separate from
// the frozen Study countdown, and no active earning copy/artwork leaks through.
for (const state of ['Away', 'Paused']) for (const rate of state === 'Paused' ? [1] : [1, 4]) {
  const h = harness({state, rate});
  const {s, view, session, browser, buttons, click} = h;
  const verifyPaused = () => {
    const panel = view.panel;
    assert.equal(panel.classList.contains('study-paused-panel'), true, state + ' reuses the Study panel');
    assert.equal(panel.querySelectorAll('.session-timer-card--study').length, 1);
    assert.equal(panel.querySelector('.session-timer-badge').textContent, 'Study paused');
    assert.equal(panel.querySelector('.session-timer-value').textContent, '15:37');
    assert.equal(panel.querySelector('.session-timer-label').textContent, 'Study time remaining');
    assert.equal(panel.querySelectorAll('.study-active-icon').length, 1);
    assert.equal(panel.querySelector('.session-timer-icon').src, 'assets/study-paused.svg?v=paused-study-1');
    assert.equal(panel.querySelector('.session-timer-icon').attrs['aria-hidden'], 'true');
    assert.equal(panel.querySelector('.session-timer-badge').attrs.role, 'heading');
    assert.equal(panel.querySelectorAll('.study-paused-brick').length, 1);
    assert.equal(panel.querySelectorAll('canvas').length, 0);
    assert(panel.textContent.includes('Brick earning paused'));
    assert(panel.textContent.includes(`Resume to earn ${rate * 10} bricks per minute.`));
    assert(!panel.textContent.includes('You are earning'));
    assert(panel.textContent.includes('YouTube is not on your study list.'));
    assert.equal(buttons('Screen actions/Count').length, 1);
    const count = buttons('Screen actions/Count')[0];
    assert.equal(count.tagName, 'BUTTON'); assert.equal(count.type, 'button');
    assert(count.textContent.includes('I’m using this for study'));
    assert.equal(count.querySelector('small').textContent, 'youtube.com · For this study session');
    assert.equal(buttons('Screen actions/Recover').length, 1);
    assert.equal(buttons('End-session').length, 1);
    assert.equal(buttons('Browse').length, state === 'Warning' ? 1 : 0);
  };
  verifyPaused(); view.update(); view.update(); verifyPaused();
  const status = view.panel.querySelector('.distraction-status-copy');
  assert.equal(status.attrs.role, 'status');
  if (state === 'Away') {
    assert(status.textContent.startsWith(rate > 1
      ? 'Return to study now to keep your brick earning rate.'
      : 'Return to study now to start earning bricks again.'));
    assert(status.textContent.endsWith(' 00:34'));
    assert(!status.textContent.includes('Reminder in'));
    assert(!status.textContent.includes('panel'));
  }
  if (state === 'Warning' && rate > 1) assert(status.textContent.includes('00:21'));
  if (state === 'Paused' || rate === 1 && state === 'Warning') assert(status.textContent.includes('base rate'));
  session.tickSeconds(2); verifyPaused();
  assert.equal(s.studyLeft, 937); assert.equal(s.earned, 42); assert.equal(h.bricks(), 500);
  if (state === 'Away') assert(status.textContent.includes('00:32'));
  if (state === 'Warning' && rate > 1) assert(status.textContent.includes('00:19'));
  session.minimise(); assert.equal(view.panel.hidden, true);
  session.reopen(); assert.equal(view.panel.hidden, false); verifyPaused();
  assert.equal(click(buttons('Screen actions/Count')[0]), true);
  assert.equal(s.state, 'Study'); assert.equal(s.rate, rate);
  assert.equal(s.studyLeft, 937); assert.equal(s.earned, 42); assert.equal(h.bricks(), 500);
  assert.equal(view.panel.querySelector('.session-timer-badge').textContent, 'Study session active');
  assert(view.panel.textContent.includes('youtube.com counts for this study session only.'));
  assert.equal(view.panel.querySelectorAll('.study-paused-brick').length, 0);
  assert.equal(buttons('Screen actions/Count').length, 0);
  session.tickSeconds(1);
  assert.equal(s.studyLeft, 877); assert.equal(h.bricks(), 500 + rate * 10);
  browser.navigate('YouTube'); assert.equal(s.state, 'Study');
  assert(view.panel.textContent.includes('youtube.com counts for this study session only.'));
}


// The later warning is deliberately the existing, distinct multiplier countdown,
// not another frozen Study timer. Approval remains available in this second phase.
for (const rate of [1, 4]) {
  const h = harness({state: 'Warning', rate});
  const panel = h.view.panel;
  assert.equal(panel.classList.contains('study-paused-panel'), false);
  assert.equal(panel.querySelector('.session-timer-card--study'), null);
  const countdown = panel.querySelector('[data-name="Countdown display"]');
  assert(countdown, 'the original countdown is inside the panel so minimise hides it');
  assert(countdown.textContent.includes('00:21'));
  assert(panel.textContent.includes(rate > 1 ? 'Your 4× earning rate is paused' : 'Your study time and earning are paused'));
  assert.equal(h.buttons('Screen actions/Count').length, 1);
  assert.equal(h.buttons('Browse').length, 1);
  h.session.tickSeconds(2);
  assert(countdown.textContent.includes('00:19'));
  assert.equal(h.s.studyLeft, 937); assert.equal(h.s.earned, 42); assert.equal(h.bricks(), 500);
  h.session.minimise(); assert.equal(h.view.panel.hidden, true);
  h.session.reopen(); assert.equal(h.view.panel.hidden, false);
  assert.equal(h.click(h.buttons('Screen actions/Count')[0]), true);
  assert.equal(h.s.state, 'Study'); assert.equal(h.s.rate, rate);
  assert.equal(h.s.studyLeft, 937); assert.equal(h.s.reminderLeft, 0);
  assert(h.view.panel.textContent.includes('youtube.com counts for this study session only.'));
}

// Unknown pages have no misleading approval button; the primary route remains
// usable. Check its actual rendered target at all three distraction stages.
for (const state of ['Away', 'Warning', 'Paused']) {
  const h = harness({state, rate: 1, page: 'Newtab', activeTab: 'YouTube'});
  assert.equal(h.buttons('Screen actions/Count').length, 0);
  if (state !== 'Warning') assert(h.view.panel.textContent.includes('This page is not a study website.'));
  assert.equal(h.click(h.buttons('Screen actions/Recover')[0]), true);
  assert.equal(h.s.state, 'Study'); assert.equal(h.s.page, 'Study'); assert.equal(h.s.activeTab, 'Study');
  assert.equal(h.s.counted.size, 0); assert.equal(h.s.studyLeft, 937); assert.equal(h.s.earned, 42);
  assert.equal(h.bricks(), 500); assert.equal(h.s.notes, 'Keep my notes');
}
console.log('PASS: actual Away/Paused Study-panel reuse, distinct Warning countdown, shared frozen timer, independent reminders, static paused artwork, exact-host scoped action, minimise/reopen, rendered approval/return targets and unknown-page gating.');

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const source = require('./helpers/source.cjs').appSource();

function makeClassList() {
  const set = new Set();
  return {
    add(c) { set.add(c); },
    remove(c) { set.delete(c); },
    toggle(c, force) {
      if (force === undefined) {
        if (set.has(c)) set.delete(c); else set.add(c);
        return set.has(c);
      }
      if (force) set.add(c); else set.delete(c);
      return !!force;
    },
    contains(c) { return set.has(c); }
  };
}

function makeElement(id = '') {
  const attrs = {};
  const listeners = {};
  const el = {
    id,
    style: {},
    dataset: {},
    attrs,
    listeners,
    hidden: false,
    disabled: false,
    offsetHeight: 0,
    offsetWidth: 0,
    classList: makeClassList(),
    setAttribute(k, v) { attrs[k] = String(v); },
    getAttribute(k) { return attrs[k]; },
    removeAttribute(k) { delete attrs[k]; },
    addEventListener(type, fn) { listeners[type] = fn; },
    querySelectorAll() { return []; },
    querySelector() { return null; },
    closest() { return null; },
    append() {},
    remove() {},
    getBoundingClientRect() { return {left: 0, top: 0, width: 1512, height: 982}; }
  };
  return el;
}

function createAppHarness(width, height) {
  const ids = [
    'screenSurface', 'stage', 'cityFrame', 'popupLayer', 'resetPrototype',
    'prototypeTestControls', 'responsiveBar', 'respTabStudy', 'respTabYoutube',
    'respTogglePanel', 'respToggleView'
  ];
  const elements = Object.fromEntries(ids.map(id => [id, makeElement(id)]));
  elements.prototypeTestControls.offsetHeight = 50;
  elements.responsiveBar.offsetHeight = 46;
  elements.cityFrame.contentWindow = {
    studyCity: {
      snapshot: () => ({bricks: 25, infiniteBricks: false}),
      exportState: () => ({bricks: 25, cells: []}),
      restoreState: () => true,
      creditBricks() {},
      completeStudyBlock() {},
      setCityWelcome() {},
      hasBlockedPlans: () => false
    }
  };
  const body = {classList: makeClassList()};
  const listeners = {};
  const ctx = {
    window: {FIGMA_TEMPLATES: {}},
    document: {
      body,
      getElementById: id => elements[id] || null,
      addEventListener() {},
      createElement: () => makeElement()
    },
    performance: {now: () => 0},
    innerWidth: width,
    innerHeight: height,
    addEventListener(type, fn) { (listeners[type] ??= []).push(fn); },
    setInterval() {},
    setTimeout() {},
    clearTimeout() {},
    URL,
    fetch: async () => ({ok: true, json: async () => ({save: null})})
  };
  const patched = source.replace(
    'render();loadSave();',
    'render=()=>{syncResponsiveBar();scale();};update=()=>{syncResponsiveBar();};window.test={s,scale,syncResponsiveBar,navigate,route,reopen,minimise};scale();'
  );
  assert.notEqual(patched, source, 'appSource patch hook matched');
  vm.runInNewContext(patched, ctx);
  return {ctx, elements, listeners, body, ...ctx.window.test};
}

function parseTransform(stage) {
  const scale = Number(stage.style.transform.match(/scale\(([^)]+)\)/)[1]);
  const left = parseFloat(stage.style.left);
  const top = parseFloat(stage.style.top);
  return {scale, left, top, clipPath: stage.style.clipPath || ''};
}

function parseClip(clipPath) {
  const m = clipPath.match(/inset\(([\d.]+)px ([\d.]+)px ([\d.]+)px ([\d.]+)px/);
  assert(m, 'expected inset clipPath, got: ' + clipPath);
  const top = Number(m[1]), right = Number(m[2]), bottom = Number(m[3]), left = Number(m[4]);
  return {
    cropX: left,
    cropY: top,
    cropW: 1512 - left - right,
    cropH: 982 - top - bottom
  };
}

// 1. Desktop and laptop viewports keep the full simulated browser centered above the compact dock.
for (const [vw, vh] of [[1920, 1080], [1440, 800], [1280, 720], [999, 731]]) {
  const h = createAppHarness(vw, vh);
  const {scale, left, top, clipPath} = parseTransform(h.elements.stage);
  assert.equal(h.elements.responsiveBar.hidden, true, `top bar hidden at ${vw}x${vh}`);
  assert.equal(h.body.classList.contains('viewport-focused'), false);
  assert.equal(clipPath, '');
  assert(left >= 0 && left + 1512 * scale <= vw + 0.05, `fits horizontally at ${vw}x${vh}`);
  assert(top >= 0 && top + 982 * scale <= vh - (50 + 24) + 0.05, `stays above bottom dock at ${vw}x${vh}`);
}

// 2. Tablet & mobile viewports focus on the active panel or web tab, and scale up legibly.
for (const [vw, vh] of [[768, 1024], [390, 844], [320, 568], [844, 390]]) {
  const h = createAppHarness(vw, vh);
  assert.equal(h.elements.responsiveBar.hidden, false, `top bar visible at ${vw}x${vh}`);
  assert.equal(h.body.classList.contains('viewport-focused'), true);
  assert.equal(h.body.classList.contains('viewport-focused-web'), false);

  // Onboarding / narrow panel state (cropW = 448).
  const narrow = parseTransform(h.elements.stage);
  const narrowClip = parseClip(narrow.clipPath);
  assert.equal(narrowClip.cropW, 448);
  assert(narrow.left + 1512 * narrow.scale <= vw + 0.05, `narrow panel right fits ${vw}x${vh}`);
  assert(narrow.top + (narrowClip.cropY + narrowClip.cropH) * narrow.scale <= vh - 74 + 0.05, `narrow panel clears bottom dock at ${vw}x${vh}`);
  if (vw === 390 && vh === 844) {
    assert(narrow.scale > 0.8, `390x844 panel scale (${narrow.scale}) is >3x desktop shrink (390/1512=0.258)`);
  }

  // Study state with Prototype controls (Skip ahead) visible -> cropH = 906.
  h.s.state = 'Study';
  h.s.panelOpen = true;
  h.scale();
  const studyClip = parseClip(h.elements.stage.style.clipPath);
  assert.equal(studyClip.cropW, 448);
  assert.equal(studyClip.cropH, 906);

  // Expanded City state -> cropW = 768, cropH = 828.
  h.s.state = 'City';
  h.s.panelOpen = true;
  h.scale();
  const city = parseTransform(h.elements.stage);
  const cityClip = parseClip(city.clipPath);
  assert.equal(cityClip.cropW, 768);
  assert.equal(cityClip.cropH, 828);
  assert(city.left + 1512 * city.scale <= vw + 0.05, `city panel right fits ${vw}x${vh}`);
  if (vw === 768 && vh === 1024) assert.equal(city.scale, 1, 'iPad shows City at full 100% scale');
  if (vw === 390 && vh === 844) assert(city.scale > 0.5, 'iPhone renders City >50% scale');

  // Minimised Study Notes & YouTube states -> viewport-focused-web + live bar labels.
  h.s.state = 'Study';
  h.s.panelOpen = false;
  h.s.page = 'Study';
  h.s.studyLeft = 24 * 60;
  h.scale();
  h.syncResponsiveBar();
  assert.equal(h.body.classList.contains('viewport-focused-web'), true);
  assert.equal(parseClip(h.elements.stage.style.clipPath).cropW, 768);
  assert.equal(h.elements.respTabStudy.getAttribute('aria-pressed'), 'true');
  assert.equal(h.elements.respTogglePanel.textContent, 'Study · 24m');

  h.s.page = 'YouTube';
  h.scale();
  h.syncResponsiveBar();
  assert.equal(parseClip(h.elements.stage.style.clipPath).cropW, 980);
  assert.equal(h.elements.respTabYoutube.getAttribute('aria-pressed'), 'true');

  // Break ready notice highlights the panel toggle button.
  h.s.state = 'City';
  h.s.studyCompletionNotice = true;
  h.syncResponsiveBar();
  assert.equal(h.elements.respTogglePanel.textContent, 'Break ready!');
  assert.equal(h.elements.respTogglePanel.classList.contains('is-attention'), true);

  // Full view toggle zooms out to full 1512x982 stage and toggles back cleanly.
  const barClick = h.elements.responsiveBar.listeners.click;
  h.elements.respToggleView.dataset.respAction = 'view';
  barClick({target: {closest: () => h.elements.respToggleView}});
  assert.equal(h.s.forceFullView, true);
  assert.equal(h.elements.stage.style.clipPath, '');
  assert.equal(h.elements.respToggleView.textContent, 'Focus view');
  assert.equal(h.elements.respToggleView.getAttribute('aria-pressed'), 'true');

  barClick({target: {closest: () => h.elements.respToggleView}});
  assert.equal(h.s.forceFullView, false);
  assert.notEqual(h.elements.stage.style.clipPath, '');
  assert.equal(h.elements.respToggleView.textContent, 'Full view');
  assert.equal(h.elements.respToggleView.getAttribute('aria-pressed'), 'false');
}

// 3. CSS & HTML contracts check.
const css = fs.readFileSync(path.join(root, 'public/app.css'), 'utf8');
assert(css.includes('100dvh'));
assert(css.includes('.responsive-bar'));
assert(css.includes('body.viewport-focused-web'));
assert(css.includes('body.city-fullscreen #responsiveBar{display:none!important}'));

console.log('PASS: desktop centering, compact dock, focused mobile/tablet crops, live responsive bar, and Full view toggle.');

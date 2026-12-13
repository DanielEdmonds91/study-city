const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {DatabaseSync} = require('node:sqlite');

const root = path.resolve(__dirname, '..');

function loadControllers(extra = {}) {
  const context = {...extra};
  for (const file of ['app-state', 'setup-controls', 'save-controller']) {
    vm.runInNewContext(fs.readFileSync(path.join(root, 'public', file + '.js'), 'utf8'), context);
  }
  return context.StudyCityControllers;
}

function makeMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: key => map.has(key) ? map.get(key) : null,
    setItem: (key, value) => { map.set(String(key), String(value)); },
    removeItem: key => { map.delete(key); },
    _map: map
  };
}

function makeEnv(fetchImpl, localStorage) {
  const errors = new Map();
  const document = {
    getElementById: id => errors.get(id) || null,
    createElement: () => ({
      style: {},
      append() {},
      remove() { errors.delete(this.id); }
    })
  };
  const C = loadControllers({
    document,
    performance: {now: () => 0},
    setTimeout: cb => { queueMicrotask(cb); return 1; },
    clearTimeout() {},
    crypto: {randomUUID: () => '11111111-2222-4333-8444-555555555555'},
    localStorage,
    fetch: fetchImpl
  });
  const defaults = C.appState();
  const s = defaults.initialState();
  let bricks = 25;
  let resetCount = 0;
  const game = {
    exportState: () => ({bricks, cells: []}),
    restoreState: state => {
      if (!state || typeof state.bricks !== 'number') return false;
      bricks = state.bricks;
      return true;
    },
    reset() {
      resetCount++;
      bricks = 25;
    }
  };
  const surface = {};
  const cityFrame = {};
  const resetButton = {};
  const stage = {
    setAttribute() {},
    removeAttribute() {},
    append(node) { errors.set(node.id, node); }
  };
  const save = C.saveController({
    s,
    game: () => game,
    ...defaults,
    cityGuideStep: () => 8,
    surface,
    cityFrame,
    stage,
    resetButton,
    captureNotes() {},
    render() {},
    renderBricksGuide() {},
    resetClock() {}
  });
  return {C, s, save, surface, cityFrame, resetButton, errors, setBricks: v => { bricks = v; }, getBricks: () => bricks, getResetCount: () => resetCount};
}

(async () => {
  // 1. Static hosting localStorage fallback on HTTP 404.
  {
    const store = makeMemoryStorage();
    const env = makeEnv(async () => ({ok: false, status: 404, headers: {get: () => 'text/html'}}), store);
    await env.save.loadSave();
    assert.equal(env.save.loaded, true);
    assert.equal(env.surface.inert, false);
    assert.equal(env.cityFrame.inert, false);
    assert.equal(env.resetButton.disabled, false);
    assert.equal(env.errors.has('saveError'), false);

    env.setBricks(340);
    env.s.websites = ['canvas.aut.ac.nz'];
    env.s.studyDuration = 45;
    env.s.notes = '<b>Study</b><script>alert(1)</script>';
    env.s.cityIntroPending = false;
    await env.save.save();
    assert(store.getItem('study-city-save-v1'), 'writes payload to localStorage');

    // Fresh controller reloads from localStorage and sanitizes notes.
    const envReload = makeEnv(async () => ({ok: false, status: 404}), store);
    await envReload.save.loadSave();
    assert.equal(envReload.save.loaded, true);
    assert.equal(envReload.getBricks(), 340);
    assert.deepEqual([...envReload.s.websites], ['canvas.aut.ac.nz']);
    assert.equal(envReload.s.studyDuration, 45);
    assert.equal(envReload.s.notes, '<b>Study</b>');

    // Reset overwrites localStorage cleanly.
    await envReload.save.resetPrototype();
    assert.equal(envReload.getResetCount(), 1);
    assert.equal(JSON.parse(store.getItem('study-city-save-v1')).game.bricks, 25);
  }

  // 2. HTML 200 (SPA fallback) also activates localStorage; corrupt localStorage clears cleanly.
  {
    const store = makeMemoryStorage({'study-city-save-v1': '{not-valid-json'});
    const env = makeEnv(async () => ({
      ok: true,
      status: 200,
      headers: {get: name => name.toLowerCase() === 'content-type' ? 'text/html; charset=utf-8' : null}
    }), store);
    await env.save.loadSave();
    assert.equal(env.save.loaded, true);
    assert.equal(env.surface.inert, false);
    assert.equal(store.getItem('study-city-save-v1'), null, 'corrupt localStorage is cleared');
  }

  // 3. HTTP 503 (real backend outage) must NOT fall back to localStorage.
  {
    const store = makeMemoryStorage();
    const env = makeEnv(async () => ({ok: false, status: 503}), store);
    await env.save.loadSave();
    assert.equal(env.save.loaded, false);
    assert.equal(env.surface.inert, true);
    assert.equal(env.cityFrame.inert, true);
    assert.equal(env.errors.has('saveError'), true);
  }

  // 4. Client & server XSS sanitization + setup-controls DOM binding.
  const {validSave, sanitizeNotes} = await import(path.join(root, 'server/validation.js'));
  const {default: worker} = await import(path.join(root, 'server/index.js'));
  const C = loadControllers();
  const cases = [
    ['Plain study notes', 'Plain study notes'],
    ['<b>Bold</b> and <i>italic</i> and <u>under</u><br><p>para</p><div>line</div>', '<b>Bold</b> and <i>italic</i> and <u>under</u><br><p>para</p><div>line</div>'],
    ['<script>alert(1)</script>Safe', 'Safe'],
    ['<img src=x onerror=alert(1)>Hi', 'Hi'],
    ['<svg onload=alert(1)><circle/></svg>OK', 'OK'],
    ['<b onclick="evil()" onmouseover=alert(1)>bold</b>', '<b>bold</b>'],
    ['<scr<script></script>ipt>alert(1)</script>Clean', 'Clean'],
    ['<iframe src="https://evil.test">bad</iframe>Good', 'Good']
  ];
  for (const [dirty, expected] of cases) {
    assert.equal(C.sanitizeNotes(dirty), expected, 'client sanitizeNotes: ' + dirty);
    assert.equal(sanitizeNotes(dirty), expected, 'server sanitizeNotes: ' + dirty);
  }
  assert.equal(C.sanitizeNotes(null), null);
  assert.equal(sanitizeNotes(null), null);

  // setup-controls sanitizes s.notes when populating Document page and on input.
  {
    const docNode = {
      _html: '',
      listeners: {},
      set innerHTML(v) { this._html = v; },
      get innerHTML() { return this._html; },
      setAttribute() {},
      addEventListener(name, fn) { this.listeners[name] = fn; }
    };
    const s = C.appState().initialState();
    s.notes = '<p>Notes</p><img src=x onerror=alert(1)>';
    let savedCount = 0;
    const setup = C.setupControls({
      s,
      surface: {querySelector: () => null},
      one: name => name === 'Document page' ? docNode : null,
      all: () => [],
      named: () => [],
      label() {},
      document: {},
      getPanel: () => null,
      dom: () => ({}),
      parseCustomDuration: C.appState().parseCustomDuration,
      durationPresets: C.appState().durationPresets,
      validDuration: C.appState().validDuration,
      scheduleSave: () => { savedCount++; },
      render() {},
      navigate() {},
      route() {},
      startStudy() {}
    });
    setup.setupInputs();
    assert.equal(docNode.innerHTML, '<p>Notes</p>');
    docNode.innerHTML = '<b>Updated</b><script>alert(1)</script>';
    docNode.listeners.input();
    assert.equal(s.notes, '<b>Updated</b>');
    assert.equal(savedCount, 1);
  }

  // 5. Server per-visitor session isolation & server-side sanitization against real SQLite.
  const sql = new DatabaseSync(':memory:');
  sql.exec(fs.readFileSync(path.join(root, 'drizzle/0000_chief_boomerang.sql'), 'utf8'));
  const DB = {
    prepare(text) {
      const q = sql.prepare(text);
      return {
        bind(...args) {
          return {
            async first() { return q.get(...args); },
            async run() { return q.run(...args); }
          };
        }
      };
    }
  };
  const {StudyCityMap} = await (async () => {
    const c = {};
    vm.runInNewContext(fs.readFileSync(path.join(root, 'public/city-map.js'), 'utf8'), c);
    return c;
  })();
  const makeSave = (bricks, notes) => {
    const game = StudyCityMap.fresh();
    game.bricks = bricks;
    return {
      game,
      settings: {websites: ['docs.google.com'], studyDuration: 25, breakDuration: 5, configured: true},
      notes
    };
  };
  const sidA = 'visitor-a-session-12345678';
  const sidB = 'visitor-b-session-87654321';
  const sidCookie = 'visitor-c-cookie-1234567890';

  const saveA = makeSave(111, '<b>Alice</b><script>alert(1)</script>');
  const saveB = makeSave(222, '<i>Bob</i><img src=x onerror=alert(2)>');
  const saveC = makeSave(333, '<u>Charlie</u>');
  const saveLegacy = makeSave(444, 'Owner');

  assert.equal((await worker.fetch(new Request('https://test.local/api/save', {
    method: 'PUT',
    headers: {Origin: 'https://test.local', 'X-Study-City-Session': sidA},
    body: JSON.stringify(saveA)
  }), {DB})).status, 200);

  // Visitor B initially sees null save, not Alice's save.
  const bInitial = await (await worker.fetch(new Request('https://test.local/api/save', {
    headers: {'X-Study-City-Session': sidB}
  }), {DB})).json();
  assert.equal(bInitial.save, null);

  assert.equal((await worker.fetch(new Request('https://test.local/api/save', {
    method: 'PUT',
    headers: {Origin: 'https://test.local', 'X-Study-City-Session': sidB},
    body: JSON.stringify(saveB)
  }), {DB})).status, 200);

  // Cookie-based session isolation works identically.
  assert.equal((await worker.fetch(new Request('https://test.local/api/save', {
    method: 'PUT',
    headers: {Origin: 'https://test.local', Cookie: `other=1; study_city_session=${sidCookie}`},
    body: JSON.stringify(saveC)
  }), {DB})).status, 200);

  // Legacy request without session writes to owner-city-* without touching session rows.
  assert.equal((await worker.fetch(new Request('https://test.local/api/save', {
    method: 'PUT',
    headers: {Origin: 'https://test.local'},
    body: JSON.stringify(saveLegacy)
  }), {DB})).status, 200);

  const gotA = await (await worker.fetch(new Request('https://test.local/api/save', {
    headers: {'X-Study-City-Session': sidA}
  }), {DB})).json();
  const gotB = await (await worker.fetch(new Request('https://test.local/api/save', {
    headers: {'X-Study-City-Session': sidB}
  }), {DB})).json();
  const gotC = await (await worker.fetch(new Request('https://test.local/api/save', {
    headers: {Cookie: `study_city_session=${sidCookie}`}
  }), {DB})).json();
  const gotLegacy = await (await worker.fetch(new Request('https://test.local/api/save'), {DB})).json();

  assert.equal(gotA.save.game.bricks, 111);
  assert.equal(gotA.save.notes, '<b>Alice</b>');
  assert.equal(gotB.save.game.bricks, 222);
  assert.equal(gotB.save.notes, '<i>Bob</i>');
  assert.equal(gotC.save.game.bricks, 333);
  assert.equal(gotC.save.notes, '<u>Charlie</u>');
  assert.equal(gotLegacy.save.game.bricks, 444);

  // Even a pre-existing unsanitized DB row is sanitized on GET.
  sql.prepare('UPDATE city_save SET payload = ? WHERE id = ?').run(
    JSON.stringify(makeSave(111, '<svg onload=alert(9)></svg><b>Clean</b>')),
    'session:' + sidA
  );
  const gotASanitized = await (await worker.fetch(new Request('https://test.local/api/save', {
    headers: {'X-Study-City-Session': sidA}
  }), {DB})).json();
  assert.equal(gotASanitized.save.notes, '<b>Clean</b>');

  // Malformed session ID returns 400.
  assert.equal((await worker.fetch(new Request('https://test.local/api/save', {
    headers: {'X-Study-City-Session': '../bad'}
  }), {DB})).status, 400);
  assert.equal((await worker.fetch(new Request('https://test.local/api/save', {
    method: 'PUT',
    headers: {Origin: 'https://test.local', 'X-Study-City-Session': '../bad'},
    body: JSON.stringify(saveA)
  }), {DB})).status, 400);

  assert(validSave(saveA));
  sql.close();
  console.log('PASS: static localStorage fallback, 503 outage protection, client/server XSS sanitization, and per-session save isolation.');
})();

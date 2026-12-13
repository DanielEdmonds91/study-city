// Exercise shipped sprite selection, preloading and completion on native canvas.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const {createCanvas, loadImage} = require(require.resolve('@napi-rs/canvas', {
  paths: [process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES]
}));
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, 'public', name), 'utf8');
const {source, completion, game} = require('./helpers/source.cjs').cityParts();
const canvas = createCanvas(1000, 650);
canvas.style = {};
canvas.getBoundingClientRect = () => ({width: 1000, height: 650, left: 0, top: 0});
const nodes = {map: canvas};
const node = id => nodes[id] ??= {
  hidden: true, style: {}, offsetTop: 0, offsetWidth: 260, offsetHeight: 120,
  classList: {remove() {}, toggle() {}, contains() {return false;}}
};
const context = {
  embedded: true, $: node, clearTimeout() {}, performance: {now: () => 1000},
  requestAnimationFrame: () => 1, cancelAnimationFrame() {},
  window: {innerWidth: 1100, devicePixelRatio: 1},
  document: {
    createElement: () => createCanvas(1, 1),
    documentElement: {classList: {contains: () => false}}
  }
};
vm.runInNewContext(read('city-map.js') + '\n' + read('city-rules.js') + '\n' +
  read('building-assets.js') + '\n' + source + '\n' + completion + '\n' +
  'render=()=>{draw()};toast=()=>{};' + game + `
  window.game=game;window.art=artwork;window.draw=draw;window.piers=pierLayout;
  window.pendingBox=i=>assetBox(i,state.cells[i].pending);
  window.drawn=[];const originalSprite=sprite;
  sprite=(key,...args)=>{window.drawn.push({key,alpha:ctx.globalAlpha});originalSprite(key,...args)};
  setup();`, context);

(async () => {
  const assets = Object.entries(context.CITY_ASSETS).flatMap(([key, a]) =>
    a.vertical ? [[key, a], [a.vertical.key, a.vertical]] : [[key, a]]);
  assert.equal(assets.length, 113);
  const manifest = JSON.parse(read('assets/buildings/construction/manifest.json'));
  const approved = new Map(manifest.assets.map(a => [a.key, a]));

  // Execute the actual startup preloader, including hit-mask creation.
  const loads = [];
  context.Image = class {
    set src(src) {
      this.url = src;
      loads.push(loadImage(path.join(root, 'public', src.split('?')[0])).then(image => {
        this.width = image.width;this.height = image.height;
        const raster = createCanvas(image.width, image.height);
        raster.getContext('2d').drawImage(image, 0, 0);
        // Canvas needs a native image; retain the onload-generated mask on it.
        return loadImage(raster.toBuffer('image/png')).then(native => {
          Object.assign(native, {url: src, onload: this.onload});
          const key = src.slice('assets/buildings/'.length).split('.svg')[0];
          context.window.art[key] = native;
          // The shipped closure refers to this Image wrapper.
          this.native = native;
          if (this.onload) {
            const originalCreate = context.document.createElement;
            context.document.createElement = () => {
              const mask = originalCreate();
              const getContext = mask.getContext.bind(mask);
              mask.getContext = (...args) => {
                const paint = getContext(...args), draw = paint.drawImage.bind(paint);
                paint.drawImage = (img, ...rest) => draw(img.native || img, ...rest);
                return paint;
              };
              return mask;
            };
            this.onload();
            context.document.createElement = originalCreate;
            native.hitMask = this.hitMask;
          }
        });
      }));
    }
  };
  const engine = read('city.js');
  vm.runInNewContext(engine.slice(engine.indexOf('  if (typeof Image !== "undefined") for'),
    engine.indexOf('  const modelContext')), context);
  await Promise.all(loads);
  delete context.Image;
  for (const name of ['road', 'land', 'depth-left', 'depth-right', 'water-depth-left',
    'water-depth-right', 'forest-plot-1', 'forest-plot-2', 'forest-plot-3', 'forest-plot-4']) {
    context.window.art[name] = await loadImage(path.join(root, 'public/assets', name + '.svg'));
  }
  for (const [key, a] of assets) {
    const match = approved.get(key);
    assert(match && match.figmaNodeId);
    const bytes = fs.readFileSync(path.join(root, 'public/assets/buildings', a.constructionKey + '.svg'));
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), match.sha256);
    assert.equal(a.width, match.width);assert.equal(a.height, match.height);
    assert.deepEqual(JSON.parse(JSON.stringify(a.anchor)), match.anchor);
    const img = context.window.art[a.constructionKey];
    assert(img.hitMask, 'construction hit mask loaded: ' + key);
    assert.equal(img.width, a.width);assert.equal(img.height, a.height);
  }
  const g = context.window.game;
  const output = process.env.STUDY_CITY_QA_OUTPUT || '/tmp/study-city-construction-qa';
  fs.mkdirSync(output, {recursive: true});
  function fixture(terrain, building = null, pending = null) {
    g.reset();const s = g.exportState();s.bricks = 5000;s.maxLevel = 3;
    for (let r = 14; r <= 19; r++) for (let c = 14; c <= 20; c++) {
      Object.assign(s.cells[r * 32 + c], {owned: true, terrain});
    }
    for (let c = 14; c <= 20; c++) s.cells[15 * 32 + c].terrain = 'road';
    Object.assign(s.cells[527], {building, pending});
    assert(g.restoreState(s));
    context.window.drawn = [];context.window.draw();
  }
  const save = name => fs.writeFileSync(path.join(output, name + '.png'), canvas.toBuffer('image/png'));
  const examples = new Set(['grass-residential-1-v0', 'forest-commercial-1-v0',
    'grass-commercial-2-v3', 'grass-residential-3-v2', 'forest-industrial-3-v1',
    'water-residential-3-v1', 'water-industrial-1-v2', 'water-industrial-3-v2',
    'water-industrial-2-v0-vertical']);
  // Every appearance/level/orientation uses its own approved construction sprite,
  // survives reload and switches to the matching finished asset on completion.
  for (const [key, a] of assets) {
    const [terrain, type, levelText, variantText] = key.split('-');
    const level = Number(levelText), variant = Number(variantText.slice(1));
    const vertical = key.endsWith('-vertical');
    const plots = level === 1 ? [527] : level === 2 ?
      (vertical ? [527, 559] : [527, 528]) : [527, 528, 559, 560];
    fixture(terrain, null, {type, level, variant, plots, cost: 100, clear: false, upgrade: false});
    assert.equal(context.window.pendingBox(527).key, a.constructionKey);
    const plotBounds=g.getPlotBounds(527),buildingBounds=g.getPlotBounds(527,true);assert(buildingBounds.top<=plotBounds.top+.01,'visible construction bounds include the plot without requiring empty space above it');assert(buildingBounds.top+buildingBounds.height>=plotBounds.top+plotBounds.height-.01);
    assert(context.window.drawn.some(d => d.key === a.constructionKey && d.alpha === 1), key);
    if (terrain === 'water') assert.equal(context.window.piers().patches.length, 0,
      'no finished platform underneath ' + key);
    if (examples.has(key)) save(key + '-planned');
    assert(g.restoreState(g.exportState()));
    assert.equal(context.window.pendingBox(527).key, a.constructionKey);
    context.window.drawn = [];g.completeStudyBlock();
    assert.equal(g.snapshot().plots[527].planned, null);
    const finished = a.bodyKey || key;
    assert(context.window.drawn.some(d => d.key === finished), 'completion: ' + key);
    assert(!context.window.drawn.some(d => d.key === a.constructionKey));
    if (terrain === 'water') assert(context.window.piers().patches.length > 0);
    if (examples.has(key)) save(key + '-finished');
  }
  for (const terrain of ['grass', 'forest', 'water']) {
    fixture(terrain);const original = JSON.stringify(g.exportState());
    g.act('build', 527, 'residential');
    assert(context.window.pendingBox(527).key.startsWith('construction/'));
    g.act('cancel', 527);assert.equal(JSON.stringify(g.exportState()), original);
    g.act('build', 527, 'residential');g.completeStudyBlock();
    for (const vertical of [false, true]) {
      const before = JSON.stringify(g.exportState());
      g.act('upgrade', 527, vertical ? [527, 559] : [527, 528]);
      const box = context.window.pendingBox(527);
      assert.equal(box.flip, vertical);
      assert(box.key.includes('-2-'));
      g.act('cancel', 527);assert.equal(JSON.stringify(g.exportState()), before);
    }
    g.act('upgrade', 527, [527, 528]);g.completeStudyBlock();
    g.act('upgrade', 527, [527, 528, 559, 560]);
    assert(context.window.pendingBox(527).key.includes('-3-'));
    g.completeStudyBlock();assert.equal(g.snapshot().plots[527].building.level, 3);
  }
  // A blocked plan retains the construction appearance after study completion.
  fixture('water');g.act('build', 527, 'industrial');
  const blocked = g.exportState();
  for (let c = 14; c <= 20; c++) blocked.cells[15 * 32 + c].terrain = 'water';
  assert(g.restoreState(blocked));g.completeStudyBlock();
  assert(g.snapshot().plots[527].planned);
  assert(context.window.pendingBox(527).key.startsWith('construction/'));
  console.log('PASS: 113 approved sprites, dimensions, masks, full opacity, reload and completion; no finished piers under pending docks; build/upgrade/Undo/refunds; horizontal/vertical plans and blocked plans.');
})().catch(error => {console.error(error);process.exitCode = 1;});

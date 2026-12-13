const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..'),html=require('./helpers/source.cjs').citySource();
const source=require('./helpers/source.cjs').cityParts(false).source;
const completion=require('./helpers/source.cjs').cityParts().completion;
const game=require('./helpers/source.cjs').cityParts().game;
const node={style:{},classList:{remove(){}},getContext:()=>({})};const ctx={embedded:true,$:()=>node,clearTimeout(){},window:{},document:{documentElement:{classList:{contains:()=>false}}}};
const rules=fs.readFileSync(path.join(root,'public/city-map.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'public/city-rules.js'),'utf8'),assets=fs.readFileSync(path.join(root,'public/building-assets.js'),'utf8');
vm.runInNewContext(rules+'\n'+assets+'\n'+source+'\n'+completion+'\nrender=()=>{};draw=()=>{};toast=()=>{};'+game+';window.game=game;window.rect=assetBox;setup();',ctx);const g=ctx.window.game;
function seed(terrain='grass'){g.reset();const saved=g.exportState();saved.bricks=5000;saved.maxLevel=3;for(const c of saved.cells){c.owned=true;c.terrain=terrain;}saved.cells[526].terrain='road';assert(g.restoreState(saved));}
(async()=>{const {validSave}=await import(path.join(root,'server/validation.js'));const payload=()=>({game:JSON.parse(JSON.stringify(g.exportState())),settings:{websites:[],studyDuration:25,breakDuration:5,configured:false},notes:null});
assert.equal(Object.keys(ctx.CITY_ASSETS).length,108);
for(const terrain of ['grass','forest','water'])for(const type of ['residential','commercial','industrial'])for(let variant=0;variant<4;variant++){
 ctx.Math=Object.create(Math);ctx.Math.random=()=>variant/4+.01;seed(terrain);g.act('build',527,type);assert.equal(g.snapshot().plots[527].planned.variant,variant);g.completeStudyBlock();
 for(const [level,plots]of [[1,1],[2,2],[3,4]]){
  if(level>1){g.act('upgrade',527,level===2?[527,528]:[527,528,559,560]);assert.equal(g.snapshot().plots[527].planned.plots.length,plots);assert.throws(()=>g.act('build',528,type),/empty plot/);g.completeStudyBlock();}
  const cell=g.snapshot().plots[527];assert.equal(cell.terrain,terrain);assert.equal(cell.building.level,level);assert.equal(cell.building.variant,variant);assert.equal(cell.building.plots.length,plots);
  const a=ctx.CITY_ASSETS[`${terrain}-${type}-${level}-v${variant}`];assert(a);assert(fs.existsSync(path.join(root,`public/assets/buildings/${terrain}-${type}-${level}-v${variant}.svg`)));assert.equal(a.plots,plots);
  const rect=ctx.window.rect(527,cell.building);assert.equal(rect.width,a.width);assert.equal(rect.height,a.height);assert(validSave(payload()));assert(g.restoreState(payload().game));
 }
 g.select(560);assert.equal(g.snapshot().selectedPlot,527);assert.throws(()=>g.chooseTerrain('road',560),/empty plot/);assert.throws(()=>g.chooseTerrain('grass',526),/Keep a road/);
 const before=g.snapshot().bricks,paid=g.snapshot().plots[527].building.paidBricks;g.act('demolish',560);assert.equal(g.snapshot().bricks,before+paid);assert(!g.snapshot().plots[527].building);
}
seed();g.act('build',527,'residential');g.completeStudyBlock();g.act('upgrade',527,[527,528]);g.act('cancel',528);assert.equal(g.snapshot().plots[527].building.level,1);assert(!g.snapshot().plots[527].planned);const mismatch=g.exportState();mismatch.cells[528].terrain='forest';assert(g.restoreState(mismatch));
// Explicit footprints keep this asset-size fixture stable when default placement chooses another side.
assert.throws(()=>g.act('upgrade',527,[527,528]),/matching terrain/);const matching=g.exportState();matching.cells[528].terrain='grass';assert(g.restoreState(matching));g.act('upgrade',527,[527,528]);g.completeStudyBlock();g.act('upgrade',527,[527,528,559,560]);
const invalid=payload();invalid.game.cells[560].building={type:'commercial',level:1,paidBricks:55,plots:[560]};assert(!validSave(invalid));assert(!g.restoreState(invalid.game));
const invalidShape=payload();invalidShape.game.cells[527].pending.plots=[527,528,559,561];assert(!validSave(invalidShape));
const valid=payload();g.reset();assert(g.restoreState(valid.game));g.completeStudyBlock();assert.equal(g.snapshot().plots[527].building.plots.length,4);
// Constant random input still gives all four styles across individual and painted builds.
ctx.Math.random=()=>0;seed();const roads=g.exportState();for(const i of [495,496,497,498])roads.cells[i].terrain='road';assert(g.restoreState(roads));for(const i of [527,528,529,530])g.act('build',i,'commercial');
assert.equal(new Set([527,528,529,530].map(i=>g.snapshot().plots[i].planned.variant)).size,4);
g.completeStudyBlock();assert.equal(new Set([527,528,529,530].map(i=>g.snapshot().plots[i].building.variant)).size,4);
seed();g.paintPlots('industrial',[527,528,529,530]);assert.equal(new Set([527,528,529,530].map(i=>g.snapshot().plots[i].planned.variant)).size,4);
// Legacy level two/three buildings receive deterministic varied styles without changing the input.
seed();const legacy=g.exportState();for(const [i,level,plots] of [[527,2,[527,528]],[531,3,[531,532,563,564]],[535,2,[535,536]],[539,3,[539,540,571,572]]])legacy.cells[i].building={type:'residential',level,paidBricks:40*level,plots};
const untouched=JSON.stringify(legacy);assert(g.restoreState(legacy));const migrated=g.exportState();
assert.equal(new Set([527,531,535,539].map(i=>migrated.cells[i].building.variant)).size,4);assert.equal(JSON.stringify(legacy),untouched);
for(const i of [527,531,535,539])assert.equal(ctx.window.rect(i,migrated.cells[i].building).key,`grass-residential-${migrated.cells[i].building.level}-v${migrated.cells[i].building.variant}`);
assert(validSave({...payload(),game:migrated}));assert(g.restoreState(legacy));assert.equal(JSON.stringify(g.exportState()),JSON.stringify(migrated));assert(g.restoreState(migrated));assert.equal(JSON.stringify(g.exportState()),JSON.stringify(migrated));
// Legacy pending upgrades inherit their building design, and explicit designs survive reload.
seed();const oldUpgrade=g.exportState();oldUpgrade.cells[527].building={type:'residential',level:1,paidBricks:40,plots:[527]};oldUpgrade.cells[527].pending={type:'residential',level:2,cost:40,clear:false,upgrade:true,plots:[527,528]};
assert(g.restoreState(oldUpgrade));assert.equal(g.snapshot().plots[527].planned.variant,g.snapshot().plots[527].building.variant);const explicit=g.exportState();explicit.cells[527].building.variant=3;explicit.cells[527].pending.variant=3;assert(g.restoreState(explicit));g.completeStudyBlock();assert.equal(g.snapshot().plots[527].building.variant,3);
// Forged variants cannot be saved.
for(const variant of [-1,4,1.5,'1',null]){const bad=g.exportState();bad.cells[527].building.variant=variant;assert(!g.restoreState(bad));assert(!validSave({...payload(),game:bad}));}
// No prebuilt buildings after reset.
g.reset();assert.equal(g.snapshot().plots.filter(c=>c.owned).length,1);assert(g.snapshot().plots.every(c=>!c.building&&!c.planned));
console.log('PASS: 108 terrain/category/appearance/level assets with balanced random variants, deterministic legacy migration, native dimensions, 1/2/4 plot growth, forest retention, reservation collisions, terrain blocking, cancel/refund, perimeter road protection, selection, save validation, pending reload and empty reset.');
})();

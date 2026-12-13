const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..'),html=require('./helpers/source.cjs').citySource();
const source=require('./helpers/source.cjs').cityParts(false).source,completion=require('./helpers/source.cjs').cityParts().completion,game=require('./helpers/source.cjs').cityParts().game;
const nodes={};const node=id=>nodes[id]??={style:{},classList:{remove(){},toggle(){}},getContext:()=>({}),querySelector:()=>null,querySelectorAll:()=>[]};
const ctx={embedded:true,$:node,clearTimeout(){},window:{}};
vm.runInNewContext(fs.readFileSync(path.join(root,'public/city-map.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'public/city-rules.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'public/building-assets.js'),'utf8')+'\n'+source+'\n'+completion+'\nrender=()=>{};draw=()=>{};toast=()=>{};'+game+';window.game=game;window.details=details;window.box=assetBox;setup();',ctx);
const g=ctx.window.game;
function seed(other=528,terrain='grass'){
 g.reset();const s=g.exportState();s.bricks=500;s.maxLevel=3;
 for(const c of s.cells){c.owned=true;c.terrain=terrain;}
 for(const i of [527,other])s.cells[i].building={type:'residential',level:1,plots:[i],paidBricks:terrain==='grass'?40:terrain==='forest'?50:55};
 for(const i of ctx.StudyCityRules.edge([527,other],s.cells))s.cells[i].terrain='road';
 assert(g.restoreState(s));g.select(527);return g.exportState();
}
const payload=()=>({game:JSON.parse(JSON.stringify(g.exportState())),settings:{websites:[],studyDuration:25,breakDuration:5,configured:false},notes:null});
(async()=>{
 const {validSave}=await import(path.join(root,'server/validation.js'));
 for(const terrain of ['grass','forest','water'])for(const other of [495,526,528,559]){
  const initial=seed(other,terrain),saved=g.exportState(),merged=JSON.parse(JSON.stringify(saved.cells[other].building));
  saved.bricks=460;saved.cells[other].building=null;saved.cells[527].pending={type:'residential',variant:saved.cells[527].building.variant,level:2,cost:40,clear:false,upgrade:true,plots:[527,other].sort((a,b)=>a-b),merge:{index:other,building:merged}};
  assert(g.restoreState(saved));assert(validSave(payload()));g.act('cancel',other);assert.equal(g.snapshot().bricks,500);assert.equal(JSON.stringify(g.exportState().cells[other].building),JSON.stringify(initial.cells[other].building));
  assert(g.restoreState(saved));g.completeStudyBlock();const b=g.snapshot().plots[527].building;assert.equal(b.level,2);assert.equal(b.paidBricks,initial.cells[527].building.paidBricks+merged.paidBricks+40);assert.equal(ctx.window.box(527,b).flip,Math.abs(other-527)===32);assert(validSave(payload()));
  assert(g.restoreState(saved));const bad=payload();bad.game.cells[527].pending.merge.building.paidBricks=-1;assert(!validSave(bad));assert(!g.restoreState(bad.game));
  const overlap=payload();overlap.game.cells[other].building=merged;assert(!validSave(overlap));
 }
 seed();assert.throws(()=>g.act('merge',527,528),/Use Upgrade/);
 console.log('PASS: legacy pending merges restore, undo, complete, mirror correctly and retain refunds across four directions and three terrains; malformed merges rejected; new Combine actions replaced by Upgrade.');
})();

// Exercise the actual canvas renderer without browser automation.
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {createCanvas, loadImage} = require('./helpers/canvas.cjs');
const root=path.resolve(__dirname,'..'),html=require('./helpers/source.cjs').citySource();
const source=require('./helpers/source.cjs').cityParts(false).source;
const completion=require('./helpers/source.cjs').cityParts().completion;
const game=require('./helpers/source.cjs').cityParts().game;
const canvas=createCanvas(672,340);canvas.style={};canvas.getBoundingClientRect=()=>({width:672,height:340,left:0,top:0});
const nodes={map:canvas};function node(id){return nodes[id]??=( {hidden:true,style:{},classList:{remove(){},contains(){return false}},offsetTop:0,offsetWidth:260,offsetHeight:120} );}
const ctx={performance:{now:()=>0},requestAnimationFrame:()=>1,cancelAnimationFrame(){},embedded:true,$:node,clearTimeout(){},window:{innerWidth:1000,devicePixelRatio:1},document:{documentElement:{classList:{contains(){return false}}}}};
vm.runInNewContext(fs.readFileSync(path.join(root,'public/city-map.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'public/city-rules.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'public/building-assets.js'),'utf8')+'\n'+source+'\n'+completion+'\nrender=()=>{draw()};toast=()=>{};'+game+';window.game=game;window.art=artwork;window.draw=draw;window.piers=pierLayout;window.drawPiers=drawPiers;window.assetBox=assetBox;setup();',ctx);
(async()=>{
const dir=process.env.STUDY_CITY_PIER_QA_OUTPUT||process.env.STUDY_CITY_QA_OUTPUT||path.join(require('node:os').tmpdir(),'study-city-continuous-piers-qa');fs.mkdirSync(dir,{recursive:true});
for(const [key,a]of Object.entries(ctx.CITY_ASSETS).flatMap(([k,a])=>a.vertical?[[k,a],[a.vertical.key,a.vertical]]:[[k,a]]))for(const k of [key,a.constructionKey,...(a.bodyKey?[a.bodyKey]:[])])ctx.window.art[k]=await loadImage(path.join(root,'public/assets/buildings',k+'.svg'));
for(const k of ['road','land','depth-left','depth-right','water-depth-left','water-depth-right'])ctx.window.art[k]=await loadImage(path.join(root,'public/assets',k+'.svg'));
const g=ctx.window.game,perimeter=()=>ctx.window.piers().edges.reduce((s,e)=>s+e.high-e.low,0);
function fixture(buildings){g.reset();const s=g.exportState();s.bricks=5000;s.maxLevel=3;s.planHintSeen=true;s.roadHintSeen=true;for(let r=15;r<=18;r++)for(let c=14;c<=20;c++){const t=s.cells[r*32+c];t.owned=true;t.terrain=r===15?'road':'water';}
 for(const [i,type,level,variant,vertical]of buildings){const plots=level===1?[i]:level===2?(vertical?[i,i+32]:[i,i+1]):[i,i+1,i+32,i+33];s.cells[i].building={type,level,variant,plots,paidBricks:100};}
 assert(g.restoreState(s));return s;
}
function save(name){ctx.window.draw();fs.writeFileSync(path.join(dir,name+'.png'),canvas.toBuffer('image/png'));}
fixture([[527,'commercial',1,0],[528,'commercial',1,0],[529,'commercial',1,3]]);
assert.equal(perimeter(),352,'three touching plots have only the outside perimeter');assert.equal(ctx.window.piers().patches.length,3);
// Shared deck vertices must coincide with the SVG floor, above lowered water.
const paint=canvas.getContext('2d'),moves=[],moveTo=paint.moveTo.bind(paint);paint.moveTo=(...p)=>{moves.push(p);moveTo(...p)};ctx.window.drawPiers();paint.moveTo=moveTo;
const b=g.exportState().cells[527].building,a=ctx.CITY_ASSETS['water-commercial-1-v0'],rect=ctx.window.assetBox(527,b);
assert(moves.some(([x,y])=>x===rect.x+a.anchor.x&&y===rect.y+a.anchor.y-4),'shared surface aligns with the building floor exactly');
const cached=ctx.window.piers();g.zoomMap(1.5,336,170);ctx.window.draw();assert.equal(ctx.window.piers(),cached,'zoom reuses topology');save('01-continuous-commercial');
const original=JSON.stringify(g.exportState());g.act('upgrade',527,[527,559]);assert.equal(perimeter(),264,'queued dock uses its partial platform sprite, leaving only the two finished piers joined');assert(ctx.window.piers().patches.every(p=>p.alpha===1));
assert(g.restoreState(g.exportState()));assert.equal(perimeter(),264,'reload keeps the partial construction platform');g.act('cancel',527);assert.equal(perimeter(),352);assert.equal(JSON.stringify(g.exportState()),original,'Undo restores city and geometry');
g.act('demolish',528);assert.equal(perimeter(),352,'separated end plots expose their own edges');assert.equal(ctx.window.piers().patches.length,2);save('02-demolished-middle');
fixture([[527,'commercial',1,0],[560,'commercial',1,3]]);assert.equal(perimeter(),352,'diagonal plots do not join');
fixture([[527,'commercial',1,0],[528,'residential',1,0],[529,'industrial',1,0]]);assert.equal(perimeter(),352,'wood and concrete join along the northwest strip while the boat berth stays open');assert.equal(new Set(ctx.window.piers().patches.map(p=>p.material)).size,2);save('03-mixed-materials');
fixture([[527,'residential',2,1,true],[528,'commercial',2,3,true]]);assert.equal(perimeter(),352,'vertical two-plot buildings share the full long edge');save('04-vertical-upgrades');
fixture([[527,'residential',3,2],[529,'residential',1,0],[561,'residential',1,3]]);assert.equal(perimeter(),440,'different levels join across their footprints');save('05-mixed-levels');
for(const [type,variant,level]of [['commercial',2,1],['commercial',2,2],['commercial',2,3],['industrial',1,3]]){
 fixture([[527,type,level,variant]]);const patches=ctx.window.piers().patches;assert.equal(patches.length,type==='industrial'&&variant===1&&level===3?3:2,'launch bay retained');const u=15*44+(level===3?55:level===2?45:33),v=16*44+(type==='industrial'?37:10);assert(!patches.some(p=>u>p.u&&u<p.u+p.w&&v>p.v&&v<p.v+p.d),'boats stay in open water');save(`06-open-bay-${type}-${level}`);
}
// Standalone assets and the map body use the same revised geometry.
for(const [key,a]of Object.entries(ctx.CITY_ASSETS).filter(([k])=>k.startsWith('water-'))){assert(a.version>=13);assert(a.pier&&a.bodyKey);const body=fs.readFileSync(path.join(root,'public/assets/buildings',a.bodyKey+'.svg'),'utf8');if(key==='water-commercial-1-v2')assert(body.includes('Boat hull'),'rental boat remains in body artwork');assert(!body.includes('Concrete pier slab')&&!body.includes('Supporting pile'),'map sprites have no duplicated foundation');}
console.log('PASS: shared wood/concrete piers; complete outside perimeters; no diagonal joins; vertical and mixed-level footprints; preserved launch bays; upgrade, reload, Undo and demolition; cached geometry and native canvas scenes.');
})();

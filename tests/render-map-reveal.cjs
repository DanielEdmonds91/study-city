// Exercise the actual canvas renderer without browser automation.
const assert=require('node:assert/strict');const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {createCanvas,loadImage}=require(require.resolve('@napi-rs/canvas',{paths:[process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES]}));
const root=path.resolve(__dirname,'..'),html=require('./helpers/source.cjs').citySource();
const source=require('./helpers/source.cjs').cityParts(true).source;
const completion=require('./helpers/source.cjs').cityParts().completion;
const game=require('./helpers/source.cjs').cityParts().game;
let size={width:672,height:340,left:0,top:0};let tutorial=false;const events={};const canvas=createCanvas(672,340);canvas.style={};canvas.addEventListener=(name,fn)=>events[name]=fn;canvas.getBoundingClientRect=()=>({...size});
const nodes={map:canvas};function node(id){return nodes[id]??=( {hidden:true,style:{},classList:{remove(){},contains(){return false}},offsetTop:0,offsetWidth:260,offsetHeight:120} );}
let now=0,nextFrame=1,cacheBuilds=0;const frames=new Map();const motion={matches:false};function advance(ms=16){now+=ms;const callbacks=[...frames.values()];frames.clear();for(const cb of callbacks)cb(now);}
const ctx={performance:{now:()=>now},requestAnimationFrame:cb=>{const id=nextFrame++;frames.set(id,cb);return id},cancelAnimationFrame:id=>frames.delete(id),embedded:true,$:node,clearTimeout(){},window:{innerWidth:1000,devicePixelRatio:1,matchMedia:()=>motion},document:{createElement(tag){assert.equal(tag,'canvas');cacheBuilds++;return createCanvas(1,1)},querySelectorAll(){return []},documentElement:{classList:{contains(){return tutorial},toggle(name,value){tutorial=value}}}}};
vm.runInNewContext(fs.readFileSync(path.join(root,'public/city-map.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'public/city-rules.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'public/building-assets.js'),'utf8')+'\n'+source+'\n'+completion+'\nrender=()=>{draw()};toast=()=>{};'+game+';window.game=game;window.art=artwork;window.drawCount=0;const rawDraw=draw;draw=()=>{window.drawCount++;rawDraw()};window.draw=draw;window.cache=spriteCache;window.hit=hit;window.project=project;window.obscures=obscuresPlot;window.assetBox=assetBox;window.fades=buildingFades;window.drawn=[];window.transforms=[];const originalSprite=sprite;sprite=(key,...args)=>{window.drawn.push(key);window.transforms.push({key,matrix:ctx.getTransform()});originalSprite(key,...args)};setup();',ctx);
(async()=>{
for(const [key,file]of [...Object.keys(ctx.CITY_ASSETS).map(k=>[k,`buildings/${k}.svg`]),...['road','tile','land','depth-left','depth-right','water-depth-left','water-depth-right'].map(k=>[k,k+'.svg']),...['grass','forest','water'].map(k=>['terrain-'+k,'terrain-'+k+'.png'])]){const img=await loadImage(path.join(root,'public/assets',file));const m=createCanvas(img.width,img.height),c=m.getContext('2d');c.drawImage(img,0,0);const raster=await loadImage(m.toBuffer('image/png'));raster.hitMask=c.getImageData(0,0,img.width,img.height);ctx.window.art[key]=raster;}



const g=ctx.window.game,dir=process.env.STUDY_CITY_QA_OUTPUT||'/workspace/scratch/a0421f51f340/map-reveal-qa';fs.mkdirSync(dir,{recursive:true});
const save=name=>fs.writeFileSync(path.join(dir,name+'.png'),canvas.toBuffer('image/png'));
g.reset();g.setBalance(80);ctx.window.drawn=[];ctx.window.draw();
assert.equal(g.exportState().cells.filter(c=>c.owned).length,1);
const grassPixel=i=>{const p=ctx.window.project(Math.floor(i/32),i%32);return Array.from(canvas.getContext('2d').getImageData(Math.round(p.x),Math.round(p.y)+5,1,1).data);};
assert.deepEqual(grassPixel(527),[183,204,165,255],'owned grass renders its plain green surface');
assert.equal(ctx.window.drawn.filter(k=>k==='land').length,4,'only adjacent purchase markers render');
for(let i=0;i<1024;i++){const p=ctx.window.project(Math.floor(i/32),i%32);assert.equal(ctx.window.hit(p.x,p.y),[495,526,527,528,559].includes(i)?i:null,'hidden ground is not clickable');}
const hidden=ctx.window.project(14,15);assert.equal(canvas.getContext('2d').getImageData(Math.round(hidden.x),Math.round(hidden.y),1,1).data[3],0,'no grey grid beyond the purchase frontier');
save('01-new-map');
const preset=g.exportState().cells.map(c=>c.terrain);
g.act('buy',528);g.clearSelection();ctx.window.drawn=[];ctx.window.draw();assert.equal(g.exportState().cells.filter(c=>c.owned).length,2);assert.deepEqual(grassPixel(528),[183,204,165,255],'purchase renders the newly owned plain surface');assert.equal(ctx.window.drawn.filter(k=>k==='land').length,6,'purchase reveals a tile and exposes only its next neighbours');
assert.equal(JSON.stringify(g.exportState().cells.map(c=>c.terrain)),JSON.stringify(preset),'preset larger map remains intact');save('02-first-purchase');
g.reset();g.setBalance(80);
g.act('build',527,'residential');g.act('buy',528);g.chooseTerrain('road',528);g.completeStudyBlock();g.setBalance(500);
for(const i of [529,530,526,525,524,523,522])g.act('buy',i);g.select(527);ctx.window.draw();save('02-revealed-terrain');
let state=g.exportState();state.cells.forEach((cell,i)=>{cell.owned=true;cell.terrain=ctx.StudyCityMap.terrain(i);cell.building=null;cell.pending=null});g.restoreState(state);ctx.window.draw();save('03-full-landscape');
g.reset();g.setBalance(105);g.prepareStarterPurchase();size.width=328;size.height=512;const starterState=JSON.stringify(g.exportState());g.setTutorialLayout(true,true);ctx.window.drawn=[];ctx.window.draw();save('04-tutorial-unclaimed');
assert.equal(ctx.window.drawn.filter(k=>k==='land').length,1,'only the unrevealed starter plus appears');assert(!ctx.window.drawn.some(k=>k.startsWith('depth-')),'unclaimed starter has no slab sides');assert(grassPixel(527)[3]<=3,'starter uses only the nearly transparent purchase marker before claiming');assert.equal(JSON.stringify(g.exportState()),starterState,'unrevealed presentation preserves unowned starter and save data');
g.act('buy',527);g.clearSelection();g.setTutorialLayout(true,false);ctx.window.drawn=[];ctx.window.draw();save('05-tutorial-claimed');assert.deepEqual(grassPixel(527),[183,204,165,255],'claim reveals starter grass');assert.equal(ctx.window.drawn.filter(k=>k==='land').length,4,'neighbouring plus markers appear after claiming');assert.equal(g.snapshot().bricks,80,'starter purchase spends 25 of the 105 starting bricks');
g.setTutorialLayout(false,true);assert.deepEqual(grassPixel(527),[183,204,165,255],'completed tutorial cannot hide existing terrain');
console.log('PASS: owned blocks and adjacent markers only; hidden cells render transparent and cannot be clicked; buying reveals preset terrain and advances frontier; full 1024-cell map and fixed tutorial retained.');
})();

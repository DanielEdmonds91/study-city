// Exercise the actual canvas renderer without browser automation.
const assert=require('node:assert/strict');const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {createCanvas, loadImage} = require('./helpers/canvas.cjs');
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


const g=ctx.window.game,dir=process.env.STUDY_CITY_QA_OUTPUT||'/tmp/studycity-zoom-performance-qa';fs.mkdirSync(dir,{recursive:true});
const s=g.exportState();s.bricks=500;s.maxLevel=3;
for(const i of [495,526,527,528,559,560]){s.cells[i].owned=true;s.cells[i].terrain='grass';}s.cells[526].terrain='road';
s.cells[527].building={type:'residential',level:3,plots:[527,528,559,560],paidBricks:160};assert(g.restoreState(s));
const initial=JSON.stringify(g.exportState());const baseline=canvas.toBuffer('image/png');fs.writeFileSync(path.join(dir,'01-cached-artwork.png'),baseline);
const anchor=ctx.window.project(15,15),before=g.getCamera(),cacheBefore=cacheBuilds;ctx.window.drawCount=0;
for(let i=0;i<120;i++)events.wheel({clientX:anchor.x,clientY:anchor.y,deltaX:0,deltaY:-1,deltaMode:0,preventDefault(){}});
assert.equal(ctx.window.drawCount,0,'wheel handlers update camera without repainting inline');assert.equal(frames.size,1,'120 wheel events schedule one frame');
advance();assert.equal(ctx.window.drawCount,1,'wheel burst produces one actual canvas redraw');assert.equal(frames.size,0,'no trailing redraw when settled');
assert(Math.abs(g.getCamera().scale-before.scale*Math.exp(.24))<1e-10,'every wheel delta is retained');
const projected=ctx.window.project(15,15);assert(Math.abs(projected.x-anchor.x)<1e-8&&Math.abs(projected.y-anchor.y)<1e-8,'cursor anchor remains stable after batching');assert.equal(ctx.window.hit(anchor.x,anchor.y),495);
assert.equal(cacheBuilds,cacheBefore,'zoom frame reuses cached artwork');assert.equal(JSON.stringify(g.exportState()),initial,'zoom leaves saved game unchanged');fs.writeFileSync(path.join(dir,'02-after-scroll-burst.png'),canvas.toBuffer('image/png'));
const highRise=[...ctx.window.cache.values()].find(v=>v.source===ctx.window.art['grass-residential-3-v0']);assert(highRise&&highRise.canvas.width===450&&highRise.canvas.height===640,'high-rise cache preserves detail at maximum zoom');
const fadeAnchor=ctx.window.project(16,14);ctx.window.drawCount=0;events.pointermove({clientX:fadeAnchor.x,clientY:fadeAnchor.y});advance();assert.equal(ctx.window.drawCount,1);assert.equal(frames.size,1,'fade shares the frame scheduler');
for(let i=0;i<120;i++)events.wheel({clientX:anchor.x,clientY:anchor.y,deltaX:0,deltaY:1,deltaMode:0,preventDefault(){}});
assert.equal(frames.size,1,'scroll and active fade use the same pending frame');const pre=ctx.window.drawCount;advance();assert.equal(ctx.window.drawCount,pre+1);
advance(220);advance(220);assert.equal(frames.size,0,'fade stops scheduling once restored');
ctx.window.drawCount=0;events.wheel({clientX:fadeAnchor.x,clientY:fadeAnchor.y,deltaX:0,deltaY:-2,deltaMode:0,preventDefault(){}});assert.equal(frames.size,1);events.click({clientX:fadeAnchor.x,clientY:fadeAnchor.y});assert.equal(g.snapshot().selectedPlot,526,'click flushes pending camera movement before selecting');advance(220);advance(220);
events.pointerleave();g.select(527);advance(220);advance(220);const previous=ctx.window.art['grass-residential-3-v0'];const fresh=await loadImage(previous.src||path.join(root,'public/assets/buildings/grass-residential-3-v0.svg'));fresh.hitMask=previous.hitMask;ctx.window.art['grass-residential-3-v0']=fresh;const builds=cacheBuilds;ctx.window.draw();assert.equal(cacheBuilds,builds+1,'replaced artwork invalidates its raster cache');
console.log('PASS: 120 wheel events → 1 redraw; all zoom deltas retained; cursor anchor and click targets correct; artwork cache reused; crisp maximum-zoom cache; fades share scheduler; image replacement invalidates cache.');
})();

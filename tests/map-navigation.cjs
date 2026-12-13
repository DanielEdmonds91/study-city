// Exercise the actual canvas renderer without browser automation.
const assert=require('node:assert/strict');const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {createCanvas,loadImage}=require(require.resolve('@napi-rs/canvas',{paths:[process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES]}));
const root=path.resolve(__dirname,'..'),html=require('./helpers/source.cjs').citySource();
const source=require('./helpers/source.cjs').cityParts(true).source;
const completion=require('./helpers/source.cjs').cityParts().completion;
const game=require('./helpers/source.cjs').cityParts().game;
let size={width:672,height:340,left:0,top:0};let tutorial=false;const events={};const canvas=createCanvas(672,340);canvas.style={};canvas.addEventListener=(name,fn)=>events[name]=fn;canvas.getBoundingClientRect=()=>({...size});
const nodes={map:canvas};function node(id){return nodes[id]??=( {hidden:true,style:{},classList:{remove(){},contains(){return false}},offsetTop:0,offsetWidth:260,offsetHeight:120} );}
let now=0,frame=null;const motion={matches:false};function advance(ms){now+=ms;const cb=frame;frame=null;if(cb)cb(now);}
const ctx={performance:{now:()=>now},requestAnimationFrame:cb=>{frame=cb;return 1},embedded:true,$:node,clearTimeout(){},window:{innerWidth:1000,devicePixelRatio:1,matchMedia:()=>motion},document:{querySelectorAll(){return []},documentElement:{classList:{contains(){return tutorial},toggle(name,value){tutorial=value}}}}};
vm.runInNewContext(fs.readFileSync(path.join(root,'public/city-map.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'public/city-rules.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'public/building-assets.js'),'utf8')+'\n'+source+'\n'+completion+'\nrender=()=>{draw()};toast=()=>{};'+game+';window.game=game;window.art=artwork;window.draw=draw;window.hit=hit;window.project=project;window.obscures=obscuresPlot;window.assetBox=assetBox;window.fades=buildingFades;window.drawn=[];window.transforms=[];const originalSprite=sprite;sprite=(key,...args)=>{window.drawn.push(key);window.transforms.push({key,matrix:ctx.getTransform()});originalSprite(key,...args)};setup();',ctx);
(async()=>{
for(const [key,file]of [...Object.keys(ctx.CITY_ASSETS).map(k=>[k,`buildings/${k}.svg`]),...['road','tile','land','depth-left','depth-right','water-depth-left','water-depth-right'].map(k=>[k,k+'.svg']),...['grass','forest','water'].map(k=>['terrain-'+k,'terrain-'+k+'.png'])]){const img=await loadImage(path.join(root,'public/assets',file));const m=createCanvas(img.width,img.height),c=m.getContext('2d');c.drawImage(img,0,0);const raster=await loadImage(m.toBuffer('image/png'));raster.hitMask=c.getImageData(0,0,img.width,img.height);ctx.window.art[key]=raster;}

const g=ctx.window.game;
const dir=process.env.STUDY_CITY_QA_OUTPUT||'/workspace/scratch/a0421f51f340/map-navigation-qa';fs.mkdirSync(dir,{recursive:true});
const event=(x,y,extra={})=>({clientX:x,clientY:y,pointerId:1,button:0,pointerType:'mouse',preventDefault(){},...extra});
const approx=(actual,expected)=>assert(Math.abs(actual-expected)<1e-4,`${actual} ≠ ${expected}`);
const save=name=>fs.writeFileSync(path.join(dir,name+'.png'),canvas.toBuffer('image/png'));
g.reset();const s=g.exportState();s.bricks=500;s.maxLevel=3;
for(const i of [495,526,527,528,559,560]){s.cells[i].owned=true;s.cells[i].terrain='grass';}s.cells[526].terrain='road';
s.cells[527].building={type:'residential',level:3,plots:[527,528,559,560],paidBricks:160};assert(g.restoreState(s));ctx.window.draw();
const initial=JSON.stringify(g.exportState()),fitted=g.getCamera();save('01-before-navigation');
const p=ctx.window.project(15,15),cam=g.getCamera();
let prevented=false;
events.wheel(event(p.x,p.y,{deltaMode:0,deltaX:0,deltaY:-180,preventDefault(){prevented=true}}));
advance(16);assert(prevented);assert(g.getCamera().scale>cam.scale,'wheel zooms in');
const zoomed=ctx.window.project(15,15);approx(zoomed.x,p.x);approx(zoomed.y,p.y);
assert.equal(ctx.window.hit(zoomed.x,zoomed.y),495,'zoom stays anchored to the pointer and hit target');
const matrix=ctx.window.transforms.filter(t=>t.key==='land').at(-1).matrix;
approx(matrix.a,g.getCamera().scale);approx(matrix.e,g.getCamera().x);approx(matrix.f,g.getCamera().y);
assert.notEqual(canvas.toBuffer('image/png').toString('base64'),fs.readFileSync(path.join(dir,'01-before-navigation.png')).toString('base64'),'zoom changes real canvas artwork');
assert.equal(ctx.window.hit(10,10),null);
const beforeLeftDrag=g.getCamera();
events.pointerdown(event(10,10));events.pointermove(event(66,50));events.pointerup(event(66,50,{type:'pointerup'}));
assert.deepEqual(g.getCamera(),beforeLeftDrag,'left drag does not navigate');
events.click(event(66,50));
let rightPrevented=false;
events.pointerdown(event(10,10,{button:2,preventDefault(){rightPrevented=true}}));events.pointermove(event(66,50,{button:2}));events.pointerup(event(66,50,{button:2,type:'pointerup'}));
assert(rightPrevented,'right drag prevents the native context action');
let contextPrevented=false;events.contextmenu({preventDefault(){contextPrevented=true}});assert(contextPrevented,'canvas context menu stays suppressed');
const dragged=g.getCamera();approx(dragged.x,cam.x+(1-Math.exp(.36))*(p.x-cam.x)+56);approx(dragged.y,cam.y+(1-Math.exp(.36))*(p.y-cam.y)+40);
events.click(event(66,50));assert.equal(g.snapshot().selectedPlot,null,'drag never selects a plot');
// Land tool retains tile targeting through foreground sprites.
vm.runInNewContext("paintTool='land'",ctx);
const moved=ctx.window.project(15,15);assert.equal(ctx.window.hit(moved.x,moved.y),495,'dragged plot remains hittable');save('02-zoomed-and-panned');
events.pointerdown(event(moved.x,moved.y));events.pointerup(event(moved.x,moved.y,{type:'pointerup'}));events.click(event(moved.x,moved.y));assert.equal(g.snapshot().selectedPlot,495,'ordinary click still selects after drag');
const beforeFade=g.getCamera();events.pointermove(event(moved.x,moved.y));advance(110);assert.deepEqual(g.getCamera(),beforeFade,'fade frame preserves camera');advance(110);events.pointerleave();advance(220);
g.creditBricks(1);assert.deepEqual(g.getCamera(),beforeFade,'game redraw preserves camera');
g.select(527);assert(node('details').hidden,'building no longer opens a separate upgrade toolbar');
g.centreMap();assert.deepEqual(g.getCamera(),fitted,'Centre restores fit');
const beforePinch=g.getCamera();events.pointerdown(event(240,170,{pointerId:2,pointerType:'touch'}));events.pointerdown(event(360,170,{pointerId:3,pointerType:'touch'}));events.pointermove(event(420,170,{pointerId:3,pointerType:'touch'}));
approx(g.getCamera().scale,beforePinch.scale*1.5);events.pointerup(event(240,170,{pointerId:2,pointerType:'touch',type:'pointerup'}));events.pointerup(event(420,170,{pointerId:3,pointerType:'touch',type:'pointerup'}));
const afterPinch=g.getCamera(),selectedAfterPinch=g.snapshot().selectedPlot;events.click(event(420,170));assert.equal(g.snapshot().selectedPlot,selectedAfterPinch,'pinch synthetic click suppressed');
events.wheel(event(300,170,{deltaMode:0,deltaX:24,deltaY:13}));approx(g.getCamera().x,afterPinch.x-24);approx(g.getCamera().y,afterPinch.y-13);
const shifted=g.getCamera();events.wheel(event(300,170,{deltaMode:0,deltaX:0,deltaY:20,shiftKey:true}));approx(g.getCamera().x,shifted.x-20);approx(g.getCamera().y,shifted.y);
events.keydown({key:'+',preventDefault(){}});assert(g.getCamera().scale>shifted.scale);g.zoomMap(100);approx(g.getCamera().scale,2.5);g.zoomMap(.00001);approx(g.getCamera().scale,.35);
g.panMap(1e6,1e6);const extreme=g.getCamera();assert(Math.abs(extreme.x)<1000&&Math.abs(extreme.y)<1000,'map cannot be dragged completely away');
g.centreMap();const beforeResize=g.getCamera();size.width=900;size.height=470;ctx.window.draw();const resized=g.getCamera();approx(resized.scale,beforeResize.scale);approx(resized.x,beforeResize.x+114);approx(resized.y,beforeResize.y+65);
size.width=672;size.height=340;ctx.window.draw();for(const key of ['x','y','scale'])approx(g.getCamera()[key],beforeResize[key]);
g.setTutorialLayout(true);const guide=g.getCamera();g.zoomMap(2);g.panMap(50,50);events.wheel(event(300,170,{deltaMode:0,deltaX:0,deltaY:-50}));assert.deepEqual(g.getCamera(),guide,'tutorial camera stays fixed for highlights');g.setTutorialLayout(false);for(const key of ['x','y','scale'])approx(g.getCamera()[key],beforeResize[key]);
assert.equal(JSON.stringify(g.exportState()).replace('"bricks":501','"bricks":500'),initial,'navigation leaves plots and buildings unchanged');
console.log('PASS: actual canvas zoom transform, pointer anchoring, drag/click separation, hit targets, fade and game redraws, menu positions, touch pinch, trackpad pan, keyboard zoom, limits, resize and fixed onboarding.');
})();

// Exercise the actual canvas renderer without browser automation.
const assert=require('node:assert/strict');const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {createCanvas,loadImage}=require(require.resolve('@napi-rs/canvas',{paths:[process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES]}));
const root=path.resolve(__dirname,'..'),html=require('./helpers/source.cjs').citySource();
const source=require('./helpers/source.cjs').cityParts(true).source;
const completion=require('./helpers/source.cjs').cityParts().completion;
const game=require('./helpers/source.cjs').cityParts().game;
let size={width:672,height:340,left:0,top:0};let tutorial=false;const events={},windowEvents={};let captureCalls=0;const canvas=createCanvas(672,340);canvas.style={};canvas.setPointerCapture=()=>{captureCalls++};canvas.addEventListener=(name,fn)=>events[name]=fn;canvas.getBoundingClientRect=()=>({...size});
const nodes={map:canvas};function node(id){return nodes[id]??=( {hidden:true,style:{},querySelector(){return null},classList:{remove(){},contains(){return false}},offsetTop:0,offsetWidth:260,offsetHeight:120} );}
let now=0,nextFrame=1,cacheBuilds=0;const frames=new Map();const motion={matches:false};function advance(ms=16){now+=ms;const callbacks=[...frames.values()];frames.clear();for(const cb of callbacks)cb(now);}
const ctx={performance:{now:()=>now},requestAnimationFrame:cb=>{const id=nextFrame++;frames.set(id,cb);return id},cancelAnimationFrame:id=>frames.delete(id),embedded:true,$:node,clearTimeout(){},window:{addEventListener:(name,fn)=>windowEvents[name]=fn,innerWidth:1000,devicePixelRatio:1,matchMedia:()=>motion},document:{createElement(tag){assert.equal(tag,'canvas');cacheBuilds++;return createCanvas(1,1)},querySelectorAll(){return []},documentElement:{classList:{contains(){return tutorial},toggle(name,value){tutorial=value}}}}};
vm.runInNewContext(fs.readFileSync(path.join(root,'public/city-map.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'public/city-rules.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'public/building-assets.js'),'utf8')+'\n'+source+'\n'+completion+'\nrender=()=>{draw()};toast=()=>{};'+game+';window.game=game;window.art=artwork;window.drawCount=0;const rawDraw=draw;draw=()=>{window.drawCount++;rawDraw()};window.draw=draw;window.cache=spriteCache;window.hit=hit;window.project=project;window.obscures=obscuresPlot;window.assetBox=assetBox;window.fades=buildingFades;window.drawn=[];window.transforms=[];const originalSprite=sprite;sprite=(key,...args)=>{window.drawn.push(key);window.transforms.push({key,matrix:ctx.getTransform()});originalSprite(key,...args)};setup();',ctx);
(async()=>{
for(const [key,file]of [...Object.keys(ctx.CITY_ASSETS).map(k=>[k,`buildings/${k}.svg`]),...['road','tile','land','depth-left','depth-right','water-depth-left','water-depth-right'].map(k=>[k,k+'.svg']),...['grass','forest','water'].map(k=>['terrain-'+k,'terrain-'+k+'.png'])]){const img=await loadImage(path.join(root,'public/assets',file));const m=createCanvas(img.width,img.height),c=m.getContext('2d');c.drawImage(img,0,0);const raster=await loadImage(m.toBuffer('image/png'));raster.hitMask=c.getImageData(0,0,img.width,img.height);ctx.window.art[key]=raster;}




const g=ctx.window.game,dir=process.env.STUDY_CITY_QA_OUTPUT||'/workspace/scratch/a0421f51f340/wide-map-qa';fs.mkdirSync(dir,{recursive:true});
const save=name=>fs.writeFileSync(path.join(dir,name+'.png'),canvas.toBuffer('image/png'));
const point=i=>ctx.window.project(Math.floor(i/32),i%32);
const event=(i,type,extra={})=>{const p=point(i);return {clientX:p.x,clientY:p.y,button:0,pointerType:'mouse',pointerId:1,type,preventDefault(){},...extra}};
const press=i=>events.pointerdown(event(i,'pointerdown'));
const drag=i=>{events.pointermove(event(i,'pointermove'));advance()};
const release=i=>events.pointerup(event(i,'pointerup'));
const owned=()=>Array.from(g.snapshot().plots.filter(c=>c.owned),c=>c.index);
const reset=n=>{g.reset();g.setBalance(n)};
let previewHTML='',previewWrites=0;Object.defineProperty(node('landPreview'),'innerHTML',{get(){return previewHTML},set(v){previewHTML=v;previewWrites++}});Object.defineProperty(node('landPreview'),'textContent',{get(){return previewHTML.replace(/<[^>]*>/g,'')}});
reset(500);const before=JSON.stringify(g.exportState());press(528);drag(530);
assert.equal(node('landPreview').textContent,'3 plots · 60 bricks · Release to buy');assert.match(node('landPreview').innerHTML,/src="assets\/bricks.svg\?v=original-brick-1"/,'purchase preview includes the brick icon');const writes=previewWrites;ctx.window.draw();ctx.window.draw();assert.equal(previewWrites,writes,'unchanged preview does not retrigger keyword emphasis redraws');assert.equal(JSON.stringify(g.exportState()),before,'preview cannot reveal or spend');
const hidden=point(530);assert.equal(ctx.window.hit(hidden.x,hidden.y),null,'unrevealed selection is not an owned tile');save('01-three-plot-preview');
release(530);assert.deepEqual(owned(),[527,528,529,530]);assert.equal(g.snapshot().bricks,440);assert.equal(g.snapshot().plots[530].terrain,'grass');assert(node('landPreview').hidden);events.click(event(530,'click'));assert.equal(g.snapshot().selectedPlot,null,'release synthetic click suppressed');save('02-three-plots-revealed');
const {validSave}=await import(path.join(root,'server/validation.js'));assert(validSave({game:JSON.parse(JSON.stringify(g.exportState())),settings:{websites:[],studyDuration:25,breakDuration:5,configured:false},notes:null}));
reset(50);const insufficient=JSON.stringify(g.exportState());press(528);drag(530);assert.match(node('landPreview').textContent,/60 bricks · Not enough bricks/);assert.match(node('landPreview').className,/over-budget/);save('03-over-budget-preview');release(530);assert.equal(JSON.stringify(g.exportState()),insufficient,'no partial purchase or debit');
reset(200);press(528);release(528);assert.deepEqual(owned(),[527,528]);assert.equal(g.snapshot().bricks,180,'single click buys immediately');assert.equal(g.snapshot().selectedPlot,528);
reset(200);events.click(event(528,'click'));assert.deepEqual(owned(),[527,528],'click-only activation buys without a confirmation');assert.equal(g.snapshot().bricks,180);
reset(200);events.keydown({key:'ArrowRight',preventDefault(){}});assert.equal(g.snapshot().plots[528].owned,false,'keyboard navigation does not spend bricks');events.keydown({key:'Enter',preventDefault(){}});assert.deepEqual(owned(),[527,528],'one Enter purchases the focused plot');assert.equal(g.snapshot().bricks,180);events.keydown({key:'Enter',preventDefault(){}});assert.equal(g.snapshot().bricks,180,'owned-plot activation does not charge again');
reset(19);events.click(event(528,'click'));assert.deepEqual(owned(),[527],'one-click buying still checks affordability');assert.equal(g.snapshot().bricks,19);
reset(200);press(528);release(528);
press(495);drag(528);assert.match(node('landPreview').textContent,/2 plots · 40 bricks/);release(528);assert.deepEqual(owned(),[495,496,527,528]);assert.equal(g.snapshot().bricks,140,'owned cells inside rectangle excluded from charge');
reset(500);press(528);drag(593);assert.match(node('landPreview').textContent,/6 plots · 120 bricks/);release(593);assert.deepEqual(owned(),[527,528,529,560,561,592,593]);assert.equal(g.snapshot().bricks,380,'rectangle includes all six connected new plots');
reset(500);press(528);drag(530);drag(528);assert.match(node('landPreview').textContent,/1 plot · 20 bricks/);release(528);assert.equal(g.snapshot().bricks,480,'drag back shrinks selection');
for(const cancel of ['pointercancel','Escape']){reset(500);press(528);drag(530);if(cancel==='Escape')events.keydown({key:'Escape',preventDefault(){}});else events[cancel](event(530,cancel));assert.deepEqual(owned(),[527]);assert.equal(g.snapshot().bricks,500);assert(node('landPreview').hidden);release(530);assert.equal(g.snapshot().bricks,500);}
// Losing capture used to discard an affordable drag before the real release.
reset(500);press(528);drag(530);const held=JSON.stringify(g.exportState()),calls=captureCalls;
events.lostpointercapture(event(530,'lostpointercapture'));
assert.equal(node('landPreview').hidden,false,'capture loss retains the displayed selection');
assert.equal(captureCalls,calls+1,'attempt to reclaim the held pointer');
assert.equal(JSON.stringify(g.exportState()),held,'capture loss does not charge or purchase');
windowEvents.pointermove(event(593,'pointermove',{target:{}}));advance();
assert.equal(node('landPreview').textContent,'6 plots · 120 bricks · Release to buy');save('06-capture-loss-preview');
windowEvents.pointerup(event(593,'pointerup',{target:{}}));events.pointerup(event(593,'pointerup'));events.lostpointercapture(event(593,'lostpointercapture'));
assert.deepEqual(owned(),[527,528,529,560,561,592,593]);assert.equal(g.snapshot().bricks,380,'window and canvas release charge once');save('07-capture-loss-purchase');
reset(500);press(528);drag(530);canvas.setPointerCapture=()=>{throw Error('Capture unavailable')};events.lostpointercapture(event(530,'lostpointercapture'));
windowEvents.pointerup(event(530,'pointerup',{target:{}}));assert.equal(g.snapshot().bricks,440,'window release works if recapture fails');canvas.setPointerCapture=()=>{captureCalls++};
for(const cancel of ['pointercancel','blur']){reset(500);press(528);drag(530);windowEvents[cancel](event(530,cancel));windowEvents.pointerup(event(530,'pointerup'));assert.deepEqual(owned(),[527]);assert.equal(g.snapshot().bricks,500,'real cancellation cannot buy');}
reset(10000);
for(let c=16;c<31;c+=2){const start=16*32+c,end=start+1;press(start);drag(end);events.lostpointercapture(event(end,'lostpointercapture'));windowEvents.pointerup(event(end,'pointerup'));events.pointerup(event(end,'pointerup'));assert.equal(g.snapshot().bricks,10000-(c-14)*20);assert.equal(owned().length,c-13,'consecutive held drags all commit once');}
reset(50);press(528);drag(530);events.lostpointercapture(event(530,'lostpointercapture'));windowEvents.pointerup(event(530,'pointerup'));assert.deepEqual(owned(),[527]);assert.equal(g.snapshot().bricks,50,'window release retains affordability');
reset(10000);press(528);drag(530);events.pointerup({...event(530,'pointerup'),clientX:900});assert(owned().length>1,'release outside canvas commits the in-map selection');assert.equal(g.snapshot().bricks,10000-(owned().length-1)*20);
reset(500);press(528);drag(530);events.pointerdown(event(495,'pointerdown',{pointerId:2,pointerType:'touch'}));events.pointerup(event(530,'pointerup'));events.pointerup(event(495,'pointerup',{pointerId:2}));assert.deepEqual(owned(),[527],'second pointer switches to pinch without buying');
reset(500);press(528);drag(530);const frozen=g.getCamera();events.wheel({...event(530,'wheel'),deltaMode:0,deltaX:0,deltaY:-50});assert.deepEqual(g.getCamera(),frozen,'zoom cannot shift selection during drag');events.keydown({key:'Escape',preventDefault(){}});
const initialCamera=g.getCamera();events.pointerdown(event(528,'pointerdown',{button:1}));const p=point(528);events.pointermove({...event(528,'pointermove'),clientX:p.x+40,clientY:p.y+30});events.pointerup({...event(528,'pointerup'),clientX:p.x+40,clientY:p.y+30});assert.deepEqual(owned(),[527]);assert.notDeepEqual(g.getCamera(),initialCamera,'middle-button pans even on plus marker');
reset(500);g.setTutorialLayout(true);press(528);drag(530);release(530);assert.deepEqual(owned(),[527],'guided tutorial does not accidentally bulk-buy');g.setTutorialLayout(false);
reset(500);assert.throws(()=>g.buyPlots([759]),/connected/);assert.throws(()=>g.buyPlots([528,759]),/connected/);assert.equal(g.snapshot().bricks,500);assert.deepEqual(owned(),[527]);g.buyPlots([528,528]);assert.equal(g.snapshot().bricks,480,'duplicates cannot double-charge');

const offEvent=(r,c,type)=>{const p=ctx.window.project(r,c);return {clientX:p.x,clientY:p.y,button:0,pointerType:'mouse',pointerId:1,type,preventDefault(){}}};
for(const [r,c,expected]of [[-5,40,272],[40,40,256],[40,-5,271],[-5,-5,288]]){
 reset(100000);press(528);events.pointermove(offEvent(r,c,'pointermove'));advance();assert.match(node('landPreview').textContent,new RegExp(`${expected} plots · ${expected*20} bricks`));events.pointerup(offEvent(r,c,'pointerup'));
 assert.equal(owned().length,expected+1);assert.equal(g.snapshot().bricks,100000-expected*20);assert.equal(g.snapshot().plots.length,1024,'drag cannot create plots outside the map');assert(g.snapshot().plots.every(p=>p.index>=0&&p.index<1024));
}
reset(50);press(528);events.pointermove(offEvent(-5,40,'pointermove'));advance();events.pointerup(offEvent(-5,40,'pointerup'));assert.deepEqual(owned(),[527]);assert.equal(g.snapshot().bricks,50,'clipped drag still checks the complete in-map price');
reset(100000);g.buyPlots(Array.from({length:15},(_,i)=>528+i));const edge=point(543);g.panMap(460-edge.x,180-edge.y);advance();press(543);events.pointermove(offEvent(16,40,'pointermove'));advance();assert.equal(node('landPreview').textContent,'1 plot · 20 bricks · Release to buy');save('04-clipped-edge-preview');const beforeEdge=g.snapshot().bricks;events.pointerup(offEvent(16,40,'pointerup'));assert.equal(g.snapshot().bricks,beforeEdge-20);assert.equal(g.snapshot().plots[543].owned,true);assert.equal(owned().length,17);save('05-clipped-edge-purchase');
console.log('PASS: capture loss, failed recapture, window release/move, duplicate releases, repeated drags and real cancellation; four-edge clipping and release outside the canvas; rectangle preview/count/cost, atomic preset reveal/save, affordability, single-click buying, owned-cell exclusion, connected rectangles, shrink, cancellation, pinch, fixed zoom, middle-pan and tutorial compatibility.');
})();

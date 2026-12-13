// Exercise the actual canvas renderer without browser automation.
const assert=require('node:assert/strict');const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {createCanvas,loadImage}=require(require.resolve('@napi-rs/canvas',{paths:[process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES]}));
const root=path.resolve(__dirname,'..'),html=require('./helpers/source.cjs').citySource();
const source=require('./helpers/source.cjs').cityParts(true).source;
const completion=require('./helpers/source.cjs').cityParts().completion;
const game=require('./helpers/source.cjs').cityParts().game;
let size={width:672,height:340,left:0,top:0};let tutorial=false;const events={},windowEvents={};let captureCalls=0;const canvas=createCanvas(672,340);canvas.style={};canvas.setAttribute=()=>{};canvas.focus=()=>{};canvas.setPointerCapture=()=>{captureCalls++};canvas.addEventListener=(name,fn)=>events[name]=fn;canvas.getBoundingClientRect=()=>({...size});
const nodes={map:canvas};function node(id){return nodes[id]??=( {hidden:true,style:{},addEventListener(name,fn){this.events??={};this.events[name]=fn},setAttribute(){},querySelector(){return null},querySelectorAll(){return []},classList:{remove(){},toggle(){},contains(){return false}},offsetTop:0,offsetWidth:260,offsetHeight:120} );}
let now=0,nextFrame=1,cacheBuilds=0;const frames=new Map();const motion={matches:false};function advance(ms=16){now+=ms;const callbacks=[...frames.values()];frames.clear();for(const cb of callbacks)cb(now);}
const ctx={performance:{now:()=>now},requestAnimationFrame:cb=>{const id=nextFrame++;frames.set(id,cb);return id},cancelAnimationFrame:id=>frames.delete(id),embedded:false,$:node,clearTimeout(){},window:{addEventListener:(name,fn)=>windowEvents[name]=fn,innerWidth:1000,devicePixelRatio:1,matchMedia:()=>motion},document:{createElement(tag){assert.equal(tag,'canvas');cacheBuilds++;return createCanvas(1,1)},querySelectorAll(){return []},documentElement:{classList:{contains(){return tutorial},toggle(name,value){tutorial=value}}}}};
vm.runInNewContext(fs.readFileSync(path.join(root,'public/city-map.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'public/city-rules.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'public/building-assets.js'),'utf8')+'\n'+source+'\n'+completion+'\ntoast=(message)=>window.lastToast=message;'+game+';window.game=game;window.art=artwork;window.drawCount=0;const rawDraw=draw;draw=()=>{window.drawCount++;rawDraw()};window.draw=draw;window.cache=spriteCache;window.hit=interactionHit;window.project=project;window.obscures=obscuresPlot;window.assetBox=assetBox;window.fades=buildingFades;window.drawn=[];window.transforms=[];const originalSprite=sprite;sprite=(key,...args)=>{window.drawn.push(key);window.transforms.push({key,args,matrix:ctx.getTransform()});originalSprite(key,...args)};setup();',ctx);
(async()=>{
for(const [key,file]of [...Object.keys(ctx.CITY_ASSETS).map(k=>[k,`buildings/${k}.svg`]),...['bricks','road','demolish','tile','land','depth-left','depth-right','water-depth-left','water-depth-right'].map(k=>[k,k+'.svg']),...['grass','forest','water'].map(k=>['terrain-'+k,'terrain-'+k+'.png'])]){const img=await loadImage(path.join(root,'public/assets',file));const m=createCanvas(img.width,img.height),c=m.getContext('2d');c.drawImage(img,0,0);const raster=await loadImage(m.toBuffer('image/png'));raster.hitMask=c.getImageData(0,0,img.width,img.height);ctx.window.art[key]=raster;}





const g=ctx.window.game,dir=process.env.STUDY_CITY_UPGRADE_QA_OUTPUT||process.env.STUDY_CITY_QA_OUTPUT||'/tmp/study-city-upgrade-qa';fs.mkdirSync(dir,{recursive:true});
vm.runInNewContext('window.options=upgradeOptions',ctx);
function controls(){if(node('details').cached===node('details').innerHTML)return node('details').buttons;node('details').cached=node('details').innerHTML;return node('details').buttons=[...node('details').innerHTML.matchAll(/<button([^>]*)>/g)].map(([_,attrs])=>{const dataset={};if(/data-start-upgrade/.test(attrs))dataset.startUpgrade='';for(const [__,key,value]of attrs.matchAll(/data-([a-z-]+)="([^"]*)"/g))dataset[key.replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=value;return {dataset,disabled:/\bdisabled\b/.test(attrs),events:{},addEventListener(n,fn){this.events[n]=fn}};});}
node('details').querySelector=selector=>selector==='[data-start-upgrade]'?controls().find(b=>'startUpgrade' in b.dataset):null;
node('details').querySelectorAll=selector=>controls().filter(b=>selector==='[data-action]'?b.dataset.action:selector==='[data-upgrade-plots]'?b.dataset.upgradePlots:false);
function fixture(){g.reset();const s=g.exportState();s.bricks=20;s.maxLevel=3;s.planHintSeen=true;s.roadHintSeen=true;for(let r=14;r<=18;r++)for(let c=13;c<=18;c++){s.cells[r*32+c].owned=true;s.cells[r*32+c].terrain='grass';}s.cells[527].building={type:'residential',level:1,plots:[527],paidBricks:40};s.cells[528].building={type:'residential',level:1,plots:[528],paidBricks:40};s.cells[529].building={type:'commercial',level:1,plots:[529],paidBricks:55};for(const i of [559,560,561])s.cells[i].terrain='road';assert(g.restoreState(s));advance(220);return s;}
const save=name=>{const image=createCanvas(canvas.width,canvas.height),c=image.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,image.width,image.height);c.drawImage(canvas,0,0);fs.writeFileSync(path.join(dir,name+'.png'),image.toBuffer('image/png'));};
function point(i){const p=g.exportState().cells[i];return ctx.window.project(p.r,p.c)}
function event(type,i,extra={}){const p=typeof i==='number'?point(i):i;return {type,pointerId:1,pointerType:'mouse',button:0,clientX:p.x,clientY:p.y,preventDefault(){},...extra};}
function move(i){events.pointermove(event('pointermove',i));advance();}
function click(i){events.pointerdown(event('pointerdown',i));events.pointerup(event('pointerup',i));events.click(event('click',i));}
function key(key){events.keydown({key,preventDefault(){}});}
// Recreate the user's recorded six-building road-ring, including legacy save gates.
g.reset();let recorded=g.exportState();recorded.bricks=200;recorded.maxLevel=1;recorded.cityPoints=24;recorded.projectedPoints=24;recorded.points=24;recorded.planHintSeen=recorded.roadHintSeen=true;
for(let r=14;r<=18;r++)for(let c=14;c<=17;c++){const i=r*32+c;Object.assign(recorded.cells[i],{owned:true,terrain:r===14||r===18||c===14||c===17?'road':'grass',building:null,pending:null});}
for(const i of [495,496,527,528,559,560])recorded.cells[i].building={type:'residential',level:1,variant:0,plots:[i],paidBricks:40};
assert(g.restoreState(recorded));advance(220);
const migrated=g.exportState();for(const field of ['maxLevel','cityPoints','projectedPoints','points']){assert(!(field in migrated),'legacy '+field+' removed from saves');assert(!(field in g.snapshot()),'legacy '+field+' removed from snapshot');}
assert.equal(migrated.bricks,200);assert.equal(migrated.cells.filter(c=>c.building).length,6,'migration preserves all buildings');
g.choosePaintTool('residential');move(559);assert(!node('cursorCost').hidden,'recorded six-building state now previews immediately');
click(559);assert.equal(g.snapshot().plots[559].planned.level,2);g.completeStudyBlock();assert.equal(g.snapshot().plots[559].building.level,2);
move(559);assert(!node('cursorCost').hidden);click(559);assert.equal(g.snapshot().plots[559].planned.level,3,'level three is available without earning points');
g.completeStudyBlock();assert.equal(g.snapshot().plots[559].building.level,3);move(559);assert.match(node('cursorBreakdown').innerHTML,/fully upgraded/);const complete=JSON.stringify(g.exportState());click(559);assert.equal(JSON.stringify(g.exportState()),complete,'level three is still the maximum');
// Reproduce normal toolbar flows: the last building brush stays active.
for (const tool of ['residential', 'commercial', 'industrial']) {
  fixture();g.setBalance(200);g.choosePaintTool(tool);move(527);
  assert(!node('cursorCost').hidden, 'building hover works with '+tool+' selected');
  assert.match(node('cursorBreakdown').innerHTML,/Upgrade/);
  click(527);assert.equal(g.snapshot().plots[527].planned?.level,2,'building click takes precedence over painting');
  assert.equal(g.snapshot().bricks,160);assert.equal(g.snapshot().selectedTool,tool,'brush remains selected for empty plots');
  const balance=g.snapshot().bricks;click(527);assert.equal(g.snapshot().bricks,balance,'second click cannot spend again');
  click(530);assert.equal(g.snapshot().plots[530].planned?.type,tool,'empty plots still paint with the selected brush');
}
fixture();g.setBalance(200);g.choosePaintTool('demolish');move(527);
assert(!node('cursorBreakdown').innerHTML.includes('Upgrade'),'demolish mode never offers an upgrade');
events.pointerdown(event('pointerdown',527));ctx.window.drawn=[];ctx.window.draw();
assert.equal(ctx.window.drawn.filter(k=>k==='demolish').length,1,'explicit demolition retains its roof badge');
events.pointerup(event('pointerup',527));
fixture();g.setBalance(200);g.choosePaintTool('demolish');move(527);
click(527);assert.equal(g.snapshot().plots[527].building,null,'demolition still removes the building');
fixture();g.setBalance(200);save('01-before');
const original=JSON.stringify(g.exportState()), chosen=ctx.window.options(527)[0];
move(527);ctx.window.drawn=[];ctx.window.draw();
assert(ctx.window.drawn.includes('grass-residential-2-v0'),'next level preview rendered');
assert.equal(JSON.stringify(g.exportState()),original,'hover does not mutate progress');
assert(node('details').hidden,'no separate upgrade toolbar');
assert(!node('cursorCost').hidden);assert.match(node('cursorBreakdown').innerHTML,/<strong class="cursor-upgrade-label">Upgrade<\/strong><span class="cursor-cost-row"/);
assert(!node('cursorBreakdown').innerHTML.includes('<button'));
assert.match(node('upgradeStatus').textContent,/40 bricks/);save('02-upgrade-preview');
click(527);assert.equal(g.snapshot().plots[527].planned.level,2);
assert.deepEqual(Array.from(g.snapshot().plots[527].planned.plots),Array.from(chosen.plots));assert.equal(g.snapshot().bricks,160);
const queued=JSON.stringify(g.exportState());click(527);assert.equal(JSON.stringify(g.exportState()),queued,'repeat cannot charge twice');
save('03-upgrade-queued');g.act('cancel',527);assert.equal(JSON.stringify(g.exportState()),original,'Undo restores original city');
fixture();let s=g.exportState();s.bricks=20;s.cells[526].owned=false;s.cells[495].owned=false;s.cells[528].building.paidBricks=65;assert(g.restoreState(s));move(527);ctx.window.drawn=[];ctx.window.draw();
assert.equal(ctx.window.drawn.filter(k=>k==='demolish').length,0,'upgrade replacements never display demolition badges');assert.match(node('upgradeStatus').textContent,/25 bricks returned after construction/);
assert.match(node('cursorTotal').innerHTML,/25/);assert.match(node('cursorBreakdown').innerHTML,/65/);
assert.doesNotMatch(node('cursorBreakdown').innerHTML,/demolish\.svg|src="undefined"/,'upgrade refund has no demolition or missing icon');
assert.match(node('cursorBreakdown').innerHTML,/<span class="cursor-cost-item">Replacement refund<\/span>/,'refund is explained with a visible text label');
save('04-replacement-preview');
click(527);assert.equal(g.snapshot().bricks,20);assert.equal(g.snapshot().plots[528].building,null);g.completeStudyBlock();assert.equal(g.snapshot().bricks,45);
fixture();g.setBalance(0);move(527);assert(node('cursorCost').className.includes('over-budget'));click(527);assert.equal(g.snapshot().plots[527].planned,null);assert.equal(g.snapshot().bricks,0);
fixture();g.setBalance(200);move(527);events.pointerleave();assert(node('cursorCost').hidden);assert.equal(node('upgradeStatus').textContent,'');
fixture();g.setBalance(200);s=g.exportState();s.maxLevel=1;assert(g.restoreState(s));move(527);assert(!node('cursorCost').hidden);assert.match(node('cursorBreakdown').innerHTML,/Upgrade/);click(527);assert.equal(g.snapshot().plots[527].planned.level,2,'legacy point gate is ignored');
fixture();s=g.exportState();for(const i of [495,526,528,559]){s.cells[i].building=null;s.cells[i].terrain='forest';}assert(g.restoreState(s));move(527);assert(!node('cursorCost').hidden);assert.match(node('cursorBreakdown').innerHTML,/Needs owned matching terrain/);
// A press dragged beyond the pan threshold must never queue construction.
fixture();g.setBalance(200);const beforeDrag=g.snapshot().bricks,p=point(527);events.pointerdown(event('pointerdown',p));events.pointermove(event('pointermove',{x:p.x+20,y:p.y+10}));events.pointerup(event('pointerup',{x:p.x+20,y:p.y+10}));events.click(event('click',point(527)));assert.equal(g.snapshot().bricks,beforeDrag);assert.equal(g.snapshot().plots[527].planned,null);
// Visible roof pixels resolve to the original building rather than the tile behind.
fixture();g.setBalance(200);let roof;const rect=ctx.window.assetBox(527,g.exportState().cells[527].building),mask=ctx.window.art[rect.key].hitMask;
vm.runInNewContext('window.viewForTest=view',ctx);const view=ctx.window.viewForTest;
for(let y=0;y<mask.height&&!roof;y++)for(let x=0;x<mask.width;x++)if(mask.data[(y*mask.width+x)*4+3]>16){const q={x:view.x+(rect.x+(x+.5)/mask.width*rect.width)*view.scale,y:view.y+(rect.y+(y+.5)/mask.height*rect.height)*view.scale};if(q.y>=0&&ctx.window.hit(q.x,q.y)===527){roof=q;break;}}
assert(roof);g.choosePaintTool('commercial');move(roof);assert(!node('cursorCost').hidden);click(roof);assert.equal(g.snapshot().plots[527].planned.level,2);
// A fresh click recomputes eligibility instead of trusting the hover preview.
fixture();g.setBalance(200);move(527);g.setBalance(0);click(527);assert.equal(g.snapshot().plots[527].planned,null);
fixture();g.setBalance(200);g.select(527);key('Enter');assert.equal(g.snapshot().plots[527].planned.level,2,'keyboard Enter queues the selected building');
size={width:444,height:338,left:0,top:0};fixture();g.setBalance(200);move(527);save('05-embedded-preview');
assert(!html.includes('data-start-upgrade'));assert(!html.includes('id="cancelUpgrade"'));
console.log('PASS: building hover/click, passive cost breakdown, bold label, original sprite roof hit, exact footprint/refunds, Undo, repeat guard, stale affordability, locked/no-footprint states, pointer leave, drag suppression, keyboard and embedded rendering.');
})().catch(e=>{console.error(e);process.exitCode=1});

// Exercise the actual canvas renderer without browser automation.
const assert=require('node:assert/strict');const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {createCanvas, loadImage} = require('./helpers/canvas.cjs');
const root=path.resolve(__dirname,'..'),html=require('./helpers/source.cjs').citySource();
const source=require('./helpers/source.cjs').cityParts(true).source;
const completion=require('./helpers/source.cjs').cityParts().completion;
const game=require('./helpers/source.cjs').cityParts().game;
let size={width:672,height:340,left:0,top:0};let tutorial=false;const events={},windowEvents={};let captureCalls=0;const canvas=createCanvas(672,340);canvas.style={};canvas.setAttribute=()=>{};canvas.focus=()=>{};canvas.setPointerCapture=()=>{captureCalls++};canvas.addEventListener=(name,fn)=>events[name]=fn;canvas.getBoundingClientRect=()=>({...size});
const nodes={map:canvas};function node(id){return nodes[id]??=( {hidden:true,style:{},addEventListener(name,fn){this.events??={};this.events[name]=fn},setAttribute(){},querySelector(){return null},querySelectorAll(){return []},classList:{remove(){},toggle(){},contains(){return false}},offsetTop:0,offsetWidth:260,offsetHeight:120} );}
Object.defineProperty(node('landPreview'),'textContent',{get(){return (this.innerHTML||'').replace(/<[^>]*>/g,'')},set(value){this.innerHTML=String(value)}});
let now=0,nextFrame=1,cacheBuilds=0;const frames=new Map();const timers=new Map();let nextTimer=0;const motion={matches:false};function advance(ms=16){now+=ms;for(const [id,job] of [...timers])if(job.at<=now){timers.delete(id);job.fn();}const callbacks=[...frames.values()];frames.clear();for(const cb of callbacks)cb(now);}
const ctx={performance:{now:()=>now},requestAnimationFrame:cb=>{const id=nextFrame++;frames.set(id,cb);return id},cancelAnimationFrame:id=>frames.delete(id),embedded:false,$:node,setTimeout(fn,ms){const id=++nextTimer;timers.set(id,{fn,at:now+ms});return id},clearTimeout(id){timers.delete(id)},window:{addEventListener:(name,fn)=>windowEvents[name]=fn,innerWidth:1000,devicePixelRatio:1,matchMedia:()=>motion},document:{createElement(tag){assert.equal(tag,'canvas');cacheBuilds++;return createCanvas(1,1)},querySelectorAll(){return []},documentElement:{classList:{contains(){return tutorial},toggle(name,value){tutorial=value}}}}};
vm.runInNewContext(fs.readFileSync(path.join(root,'public/city-map.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'public/city-rules.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'public/building-assets.js'),'utf8')+'\n'+source+'\n'+completion+'\ntoast=(message)=>window.lastToast=message;'+game+';window.game=game;window.art=artwork;window.drawCount=0;const rawDraw=draw;draw=()=>{window.drawCount++;rawDraw()};window.draw=draw;window.cache=spriteCache;window.hit=hit;window.project=project;window.obscures=obscuresPlot;window.assetBox=assetBox;window.fades=buildingFades;window.drawn=[];window.transforms=[];const originalSprite=sprite;sprite=(key,...args)=>{window.drawn.push(key);window.transforms.push({key,matrix:ctx.getTransform()});originalSprite(key,...args)};setup();',ctx);
(async()=>{
for(const [key,file]of [...Object.keys(ctx.CITY_ASSETS).map(k=>[k,`buildings/${k}.svg`]),...['tool-residential','tool-commercial','tool-industrial','bricks','road','demolish','tile','land','depth-left','depth-right','water-depth-left','water-depth-right'].map(k=>[k,k+'.svg']),...['grass','forest','water'].map(k=>['terrain-'+k,'terrain-'+k+'.png'])]){const img=await loadImage(path.join(root,'public/assets',file));const m=createCanvas(img.width,img.height),c=m.getContext('2d');c.drawImage(img,0,0);const raster=await loadImage(m.toBuffer('image/png'));raster.hitMask=c.getImageData(0,0,img.width,img.height);ctx.window.art[key]=raster;}




const g=ctx.window.game,dir=process.env.STUDY_CITY_QA_OUTPUT||path.join(require('node:os').tmpdir(),'study-city-radial-build-qa');fs.mkdirSync(dir,{recursive:true});
const save=name=>fs.writeFileSync(path.join(dir,name+'.png'),canvas.toBuffer('image/png'));
const point=i=>ctx.window.project(Math.floor(i/32),i%32);
const event=(i,type,extra={})=>{const p=point(i);return {clientX:p.x,clientY:p.y,button:type==='contextmenu'?2:0,pointerType:'mouse',pointerId:1,type,preventDefault(){},...extra}};
const press=i=>events.pointerdown(event(i,'pointerdown'));
const drag=i=>{events.pointermove(event(i,'pointermove'));advance()};
const release=i=>events.pointerup(event(i,'pointerup'));
const plans=()=>Array.from(g.snapshot().plots.filter(c=>c.planned),c=>c.index);
const roads=()=>Array.from(g.snapshot().plots.filter(c=>c.terrain==='road'),c=>c.index);
function fixture(balance=2000){g.reset();const s=g.exportState();s.bricks=balance;s.maxLevel=3;for(let r=14;r<=19;r++)for(let c=14;c<=19;c++){s.cells[r*32+c].owned=true;s.cells[r*32+c].terrain='grass';}s.cells[528].terrain='forest';s.cells[529].terrain='water';assert(g.restoreState(s));advance(220);return s;}
// Empty clicks dismiss selection without turning blank canvas space into a plot.
const blankEvent=type=>({clientX:4,clientY:4,button:0,pointerType:'mouse',pointerId:1,type,preventDefault(){}});
for(const tool of ['residential','commercial','industrial','road','demolish']){
 fixture();assert.equal(ctx.window.hit(4,4),null);g.choosePaintTool(tool);
 const before=JSON.stringify(g.exportState());
 events.pointermove(blankEvent('pointermove'));
 assert.equal(node('cursorCost').hidden,true,'empty map space never shows the selected tool base price');
 events.pointerdown(blankEvent('pointerdown'));events.pointerup(blankEvent('pointerup'));events.click(blankEvent('click'));
 assert.equal(g.snapshot().selectedTool,null,'clicking empty space dismisses every toolbar tool');
 assert.equal(JSON.stringify(g.exportState()),before,'empty clicks neither spend bricks nor alter plots');
 g.choosePaintTool(tool);events.click(blankEvent('click'));assert.equal(g.snapshot().selectedTool,null,'click-only activation also dismisses tools');
}
fixture();g.select(527);events.click(blankEvent('click'));assert.equal(g.snapshot().selectedPlot,null,'clicking away clears the plot selection');
const upgradeFixture=fixture();upgradeFixture.cells[495].terrain='road';upgradeFixture.cells[527].building={type:'residential',level:1,paidBricks:40,plots:[527]};assert(g.restoreState(upgradeFixture));g.startUpgrade(527);
const beforeUpgradeDismissal=JSON.stringify(g.exportState());
events.pointerdown(blankEvent('pointerdown'));events.pointerup(blankEvent('pointerup'));events.click(blankEvent('click'));
assert.equal(node('cancelUpgrade').hidden,true);assert.equal(g.snapshot().selectedPlot,null);assert.equal(JSON.stringify(g.exportState()),beforeUpgradeDismissal,'clicking away cancels the upgrade preview without changing the building or balance');
fixture();g.choosePaintTool('road');events.pointerdown(blankEvent('pointerdown'));events.pointermove({...blankEvent('pointermove'),clientX:44});events.pointerup({...blankEvent('pointerup'),clientX:44});events.click({...blankEvent('click'),clientX:44});assert.equal(g.snapshot().selectedTool,'road','a map drag keeps the tool selected');
// Right-click preserves selection; right-drag only pans the map.
fixture();g.choosePaintTool('residential');const rightDragCamera=g.getCamera(),beforeRightDrag=JSON.stringify(g.exportState()),rightDragPoint=point(527);
events.pointerdown(event(527,'pointerdown',{button:2}));events.contextmenu(event(527,'contextmenu'));assert.equal(g.snapshot().selectedTool,'residential');events.pointermove({...event(527,'pointermove'),clientX:rightDragPoint.x+35});events.pointerup(event(527,'pointerup',{button:2}));assert.notDeepEqual(g.getCamera(),rightDragCamera);assert.equal(g.snapshot().selectedTool,'residential');assert.equal(JSON.stringify(g.exportState()),beforeRightDrag,'right-drag with a tool selected cannot place or buy anything');
fixture();g.select(527);events.pointerdown(event(527,'pointerdown',{button:2}));events.pointerup(event(527,'pointerup',{button:2}));events.contextmenu(event(527,'contextmenu'));assert.equal(g.snapshot().selectedPlot,527,'right-click keeps the selected plot');
assert(g.restoreState(upgradeFixture));g.startUpgrade(527);const retainedUpgrade=JSON.stringify(g.exportState());events.pointerdown(event(527,'pointerdown',{button:2}));events.pointerup(event(527,'pointerup',{button:2}));events.contextmenu(event(527,'contextmenu'));assert.equal(node('cancelUpgrade').hidden,true);assert.equal(JSON.stringify(g.exportState()),retainedUpgrade,'right-click cancels an upgrade preview without modifying saved state');
for(const i of [527,659]){
 fixture();const before=JSON.stringify(g.exportState()),camera=g.getCamera(),p=point(i);
 events.pointerdown(event(i,'pointerdown',{button:2}));assert.equal(canvas.style.cursor,'grabbing');events.contextmenu(event(i,'contextmenu'));
 events.pointermove({...event(i,'pointermove'),clientX:p.x+32,clientY:p.y+20,button:2});events.pointerup({...event(i,'pointerup'),clientX:p.x+32,clientY:p.y+20,button:2});
 assert.notDeepEqual(g.getCamera(),camera,'right-drag pans from owned and buyable plots');assert.equal(JSON.stringify(g.exportState()),before,'right-drag cannot buy land or place a building');
}
fixture();g.choosePaintTool('residential');
node('controlsGuide').hidden=false;node('controlsToggle').events.click();assert.equal(node('controlsGuide').hidden,true);node('controlsToggle').events.click();assert.equal(node('controlsGuide').hidden,false);assert.equal(g.snapshot().selectedTool,'residential','showing or hiding the guide keeps the selected tool');
g.clearSelection();assert.equal(g.snapshot().selectedTool,null,'click-away clearing through the public API clears tools too');
fixture();const startCamera=g.getCamera();let prevented=false;
events.contextmenu({...event(527,'contextmenu'),button:2,preventDefault(){prevented=true}});assert(prevented,'native context menu prevented');assert(!html.includes('id="radialMenu"'),'right click never opens a menu');assert.deepEqual(g.getCamera(),startCamera,'right click does not pan');
assert(!html.includes('id="radialMenu"'),'the radial menu is absent from the page');
const clickTool=tool=>node('buildTools').events.click({target:{closest:()=>({dataset:{tool}})}});
clickTool('residential');assert(!html.includes('id="radialMenu"'));assert.equal(g.snapshot().selectedTool,'residential');assert(!html.includes('id="paintStatus"'),'floating selected-tool chip is removed');
const original=JSON.stringify(g.exportState());press(527);drag(529);assert.equal(node('landPreview').textContent,'3 plans · 120 bricks · Release to plan');assert.equal(JSON.stringify(g.exportState()),original,'drag preview cannot charge or plan');save('01-building-preview');
const locked=g.getCamera();events.wheel({...event(529,'wheel'),deltaMode:0,deltaX:0,deltaY:-50});assert.deepEqual(g.getCamera(),locked,'zoom frozen during paint drag');
release(529);assert.deepEqual(plans(),[527,528,529]);assert.equal(g.snapshot().bricks,1880);assert.equal(g.snapshot().plots[528].planned.cost,40);assert.equal(g.snapshot().plots[529].planned.cost,40);save('02-building-plans');
events.click(event(529,'click'));assert.equal(g.snapshot().selectedPlot,null,'release does not reopen details or menu');
press(559);drag(529);assert.equal(node('landPreview').textContent,'3 plans · 120 bricks · Release to plan · 3 skipped');release(529);assert.deepEqual(plans(),[527,528,529,559,560,561]);assert.equal(g.snapshot().bricks,1760,'existing plans never charged twice');assert.equal(g.hasBlockedPlans(),true);g.completeStudyBlock();assert.equal(plans().length,6,'roadless plans remain blocked');
assert(g.restoreState(g.exportState()),'bulk plans survive save/restore');
fixture(119);g.choosePaintTool('residential');const poor=JSON.stringify(g.exportState());press(527);drag(529);assert.match(node('landPreview').textContent,/Not enough bricks/);save('03-over-budget');release(529);assert.equal(JSON.stringify(g.exportState()),poor,'over-budget drag is entirely rejected');
for(const type of ['commercial','industrial']){fixture();g.choosePaintTool(type);press(527);drag(528);release(528);assert.deepEqual(plans(),[527,528]);assert.equal(g.snapshot().bricks,1920);assert(plans().every(i=>g.snapshot().plots[i].planned.type===type));}
fixture();g.choosePaintTool('residential');press(527);drag(561);drag(527);release(527);assert.deepEqual(plans(),[527],'dragging back shrinks the rectangle');
for(const cancel of ['pointercancel','Escape','blur']){fixture();g.choosePaintTool('residential');const before=JSON.stringify(g.exportState());press(527);drag(561);if(cancel==='Escape')events.keydown({key:'Escape',preventDefault(){}});else if(cancel==='blur')windowEvents.blur();else events.pointercancel(event(561,'pointercancel'));release(561);assert.equal(JSON.stringify(g.exportState()),before,'cancel must not charge or plan');assert(node('landPreview').hidden);}
fixture();g.choosePaintTool('industrial');press(527);drag(529);events.lostpointercapture(event(529,'lostpointercapture'));windowEvents.pointerup(event(529,'pointerup',{target:{}}));events.pointerup(event(529,'pointerup'));assert.equal(g.snapshot().bricks,1880,'capture loss plus duplicate release commits exactly once');
fixture();g.choosePaintTool('road');press(527);drag(529);drag(593);assert.equal(node('landPreview').textContent,'3 road plots · 0 bricks · Release to add road');save('04-straight-road-preview');release(593);assert.deepEqual(roads(),[527,528,529],'diagonal movement stays on the first chosen grid row');assert.equal(g.snapshot().bricks,2000);
fixture();g.choosePaintTool('road');press(527);drag(591);drag(593);release(593);assert.deepEqual(roads(),[527,559,591],'other road axis stays in one column');
fixture();g.choosePaintTool('residential');press(527);drag(529);release(529);g.choosePaintTool('road');press(559);drag(561);release(561);assert.equal(g.hasBlockedPlans(),false);g.completeStudyBlock();assert.equal(plans().length,0);assert.deepEqual(Array.from(g.snapshot().plots.filter(c=>c.building),c=>c.index),[527,528,529]);save('05-road-and-completed-buildings');
const state=JSON.stringify(g.exportState());g.choosePaintTool('road');press(527);drag(529);release(529);assert.equal(JSON.stringify(g.exportState()),state,'road drag cannot overwrite buildings');
fixture();assert.throws(()=>g.paintPlots('road',[494,528]),/straight/,'API also rejects nonstraight roads');
fixture();g.choosePaintTool('road');press(527);release(527);assert.deepEqual(roads(),[527],'one road tile supported');
fixture();g.choosePaintTool('residential');press(527);drag(561);events.pointerdown(event(527,'pointerdown',{pointerType:'touch',pointerId:2}));release(561);events.pointerup(event(527,'pointerup',{pointerId:2}));assert.equal(plans().length,0,'pinch cancels painting');
fixture();g.choosePaintTool('industrial');press(527);const ep=point(529);events.pointerup({...event(529,'pointerup'),clientX:ep.x+3000});assert(plans().length>0);assert(plans().every(i=>g.snapshot().plots[i].owned),'off-map release only affects owned map plots');
fixture();press(527);release(527);events.click(event(527,'click'));assert.equal(g.snapshot().selectedPlot,527);assert(!html.includes('id="radialMenu"'));events.contextmenu(event(529,'contextmenu'));assert(!html.includes('id="radialMenu"'),'right-click on a selected plot never opens a wheel');assert.equal(g.snapshot().selectedPlot,527,'right-click preserves the plot');
fixture();g.select(527);assert(!html.includes('id="radialMenu"'),'left-click selects without a menu');assert.equal(node('details').innerHTML,'');assert(node('details').hidden,'empty plot has no terrain info card');g.stopPainting();let toolbarFocus=0;node('buildTools').querySelector=()=>({focus(){toolbarFocus++}});events.keydown({key:'F10',shiftKey:true,preventDefault(){}});assert.equal(toolbarFocus,1,'keyboard context key focuses the regular toolbar');node('buildTools').querySelector=()=>null;
g.stopPainting();
clickTool('road');const cam=g.getCamera();events.pointerdown(event(527,'pointerdown',{button:1}));events.pointermove({...event(527,'pointermove'),clientX:point(527).x+30,clientY:point(527).y+20});events.pointerup(event(527,'pointerup'));assert.notDeepEqual(g.getCamera(),cam,'middle mouse still pans while tool armed');assert.equal(roads().length,0);
fixture();g.choosePaintTool('road');g.setTutorialLayout(true);assert.equal(g.snapshot().selectedTool,null,'guided tutorial disarms bulk tool');g.select(527);events.contextmenu(event(527,'contextmenu'));assert(!html.includes('id="radialMenu"'),'right-click cannot open a wheel during the tutorial');assert.equal(g.snapshot().selectedPlot,527,'right-click preserves the tutorial selection');clickTool('residential');assert.equal(g.snapshot().plots[527].planned,null,'tutorial toolbar choice only selects');assert.equal(g.snapshot().selectedTool,'residential');assert.equal(g.snapshot().bricks,2000,'selection does not spend');g.paintPlots('residential',[527]);assert.equal(g.snapshot().plots[527].planned.type,'residential','separate plot placement creates the plan');g.setTutorialLayout(false);
fixture();g.choosePaintTool('residential');g.reset();assert(!html.includes('id="radialMenu"'),'reset clears active tools');
const reserved=fixture();reserved.cells[559].building={type:'residential',level:2,paidBricks:80,plots:[559,560]};reserved.cells[559].pending={type:'residential',level:3,cost:80,clear:false,upgrade:true,plots:[559,560,591,592]};assert(g.restoreState(reserved));g.choosePaintTool('industrial');press(527);drag(593);release(593);assert.equal(g.snapshot().plots[559].planned.level,3,'upgrade reservation preserved');assert.equal(g.snapshot().plots[560].planned,null);assert.equal(g.snapshot().plots[591].planned,null);assert.equal(g.snapshot().plots[592].planned,null,'every tile in a larger footprint skipped');
fixture();g.choosePaintTool('commercial');const capture=canvas.setPointerCapture;canvas.setPointerCapture=()=>{throw Error('No capture')};press(527);drag(529);windowEvents.pointerup(event(529,'pointerup',{target:{}}));assert.deepEqual(plans(),[527,528,529],'initial capture failure still commits through window listener');canvas.setPointerCapture=capture;
// Land-only purchasing remains available without a toolbar option.
g.reset();g.setBalance(200);g.choosePaintTool('residential');g.clearSelection();
assert.equal(g.snapshot().selectedTool,null);assert(!node('buildTools').innerHTML.includes('data-tool="land"'),'plot option is removed from the toolbar');
events.pointermove(event(528,'pointermove'));assert.equal(node('cursorHeading').textContent,'Cost');assert.match(node('cursorTotal').innerHTML,/Spend 20 bricks/);assert.match(node('cursorBreakdown').innerHTML,/Land plot/);assert(!node('cursorBreakdown').innerHTML.includes('tool-residential'));
press(528);release(528);assert.equal(g.snapshot().bricks,180);assert(g.snapshot().plots[528].owned);assert.equal(g.snapshot().plots[528].planned,null);
press(529);drag(531);release(531);assert.equal(g.snapshot().bricks,120,'drag buys land only');for(const i of [529,530,531]){assert(g.snapshot().plots[i].owned);assert.equal(g.snapshot().plots[i].planned,null);}assert.equal(g.snapshot().selectedTool,null);
press(532);drag(534);events.keydown({key:'Escape',preventDefault(){}});release(534);assert.equal(g.snapshot().bricks,120,'Escape cancels a land drag without a charge');assert(!g.snapshot().plots[532].owned);
g.setBalance(25);const landBefore=JSON.stringify(g.exportState());press(533);drag(535);release(535);assert.equal(JSON.stringify(g.exportState()),landBefore,'unaffordable land drag is atomic');
// Plans and roads no longer open the legacy plot menus.
for(const tool of ['residential','road']) {
 fixture();g.choosePaintTool(tool);press(527);release(527);g.stopPainting();
 const saved=JSON.stringify(g.exportState());g.select(527);
 assert.equal(node('details').hidden,true,'selecting a plan or road does not open a menu');
 assert.equal(node('details').innerHTML,'','legacy actions are removed from the plot panel');
 assert.equal(JSON.stringify(g.exportState()),saved,'selecting a plan or road preserves it');
 g.choosePaintTool('demolish');press(527);release(527);
 assert.equal(g.snapshot().bricks,2000,'toolbar demolition still refunds a plan or removes a road');
}
// A placement quote must disappear immediately after the same plot is planned.
for(const tool of ['residential','commercial','industrial','road']) {
 fixture();g.choosePaintTool(tool);events.pointermove(event(527,'pointermove'));
 assert.equal(node('cursorCost').hidden,false,'eligible plot shows its quote');
 events.pointermove(blankEvent('pointermove'));
 assert.equal(node('cursorCost').hidden,true,'leaving a valid plot for blank canvas hides its quote without clearing the tool');
 assert.equal(g.snapshot().selectedTool,tool);
 events.pointermove(event(527,'pointermove'));
 assert.equal(node('cursorCost').hidden,false,'returning to a buyable plot restores its quote');
 press(527);release(527);
 if(tool==='road'){assert.equal(node('cursorCost').hidden,true,'placed road hides the quote immediately');}else{assert.equal(node('cursorTotal').innerHTML,'','placed plan hides the purchase quote immediately');assert.match(node('cursorCost').className,/upgrade-unavailable/);}
 events.pointermove(event(527,'pointermove'));
 if(tool==='road'){assert.equal(node('cursorCost').hidden,true,'hovering the placed road never quotes another purchase');}else{assert.equal(node('cursorTotal').innerHTML,'','hovering the placed plan never quotes another purchase');}
 events.pointermove(event(528,'pointermove'));
 assert.equal(node('cursorCost').hidden,false,'moving to a free plot restores the quote');
 assert.equal(g.snapshot().selectedTool,tool,'hiding the quote keeps the selected tool');
}
const occupiedCostFixture=fixture();occupiedCostFixture.cells[559].building={type:'residential',level:2,paidBricks:80,plots:[559,560]};occupiedCostFixture.cells[559].pending={type:'residential',level:3,cost:80,clear:false,upgrade:true,plots:[559,560,591,592]};assert(g.restoreState(occupiedCostFixture));g.choosePaintTool('residential');
for(const i of [559,560,591,592]){events.pointermove(event(i,'pointermove'));assert.equal(node('cursorTotal').innerHTML,'','completed building and reserved upgrade footprint hide placement costs');}
fixture();g.choosePaintTool('residential');const p=point(527);events.pointermove({...event(527,'pointermove'),clientX:p.x+5});assert(!node('cursorHeading').hidden);assert.equal(node('cursorHeading').textContent,'Cost');assert.match(node('cursorBreakdown').innerHTML,/tool-residential\.svg/);assert(node('cursorCost').style.left,'brush follows cursor');events.pointerleave();assert(node('cursorHeading').hidden);
fixture();g.choosePaintTool('residential');events.pointermove(event(527,'pointermove'));assert(html.includes('id="cursorCost"'),'brick cost indicator is present');assert.equal(node('cursorCost').hidden,false,'selected tool shows its cost over a valid plot');assert.match(node('cursorTotal').innerHTML,/Spend 40 bricks/);press(527);drag(528);assert.match(node('cursorTotal').innerHTML,/Spend 80 bricks/,'dragging shows the full cost');assert.match(node('cursorBreakdown').innerHTML,/×2/,'breakdown counts the selected buildings');assert.match(node('cursorBreakdown').innerHTML,/Spend 80 bricks/,'building row matches the charge');events.pointercancel(event(528,'pointercancel'));events.pointerleave({});assert.equal(node('cursorCost').hidden,true,'cost hides when the pointer leaves');g.clearSelection();g.setBalance(10);g.choosePaintTool('residential');events.pointermove(event(527,'pointermove'));assert.equal(node('cursorCost').hidden,false,'unaffordable costs stay visible');assert.match(node('cursorCost').className,/over-budget/);g.clearSelection();assert.equal(node('cursorCost').hidden,true,'clearing the tool hides its cost');assert(!/title=/.test(node('buildTools').innerHTML),'toolbar has no native hover tooltips');assert(!/\.terrain-option::after/.test(html),'terrain hover bubbles are removed');assert(/class="sr-only" id="landPreview"/.test(html),'drag status is accessible without a floating label');assert(/class="sr-only" id="toast"/.test(html),'action feedback does not show a notification popup');
g.reset();g.prepareStarterPurchase();g.choosePaintTool('residential');events.pointermove(event(527,'pointermove'));assert.match(node('cursorTotal').innerHTML,/Spend 60 bricks/,'new plot and building total includes land');assert.match(node('cursorBreakdown').innerHTML,/Spend 20 bricks/,'land is a separate line item');assert.match(node('cursorBreakdown').innerHTML,/Spend 40 bricks/,'building is a separate line item');g.clearSelection();g.creditBricks(80);advance(220);events.pointermove(event(527,'pointermove'));assert.match(node('cursorBreakdown').innerHTML,/assets\/tile\.svg/,'land preview uses the plot icon in its breakdown');assert.match(node('cursorBreakdown').innerHTML,/Land plot/);press(527);release(527);assert.equal(g.snapshot().bricks,240,'land preview matches the actual charge');
fixture();events.contextmenu(event(527,'contextmenu'));assert(!html.includes('id="radialMenu"'),'right-click on empty ground does not open a wheel');g.select(527);events.click(event(527,'click'));assert(!html.includes('id="radialMenu"'),'primary click selects the plot without a menu');assert.equal(g.snapshot().selectedPlot,527);
for(const tool of ['residential','commercial','industrial','road']){fixture();events.contextmenu(event(527,'contextmenu'));clickTool(tool);assert(!node('cursorHeading').hidden,'icon appears when tool chosen');assert(node('cursorBreakdown').innerHTML.includes(tool==='road'?'assets/road.svg':`assets/tool-${tool}.svg`));const p=point(527);events.pointermove({...event(527,'pointermove'),clientX:p.x+10,clientY:p.y+5});advance();const firstLeft=node('cursorCost').style.left;events.pointermove({...event(527,'pointermove'),clientX:p.x+35,clientY:p.y+25});assert.notEqual(node('cursorCost').style.left,firstLeft,'icon follows mouse movement');events.pointerleave();assert(node('cursorHeading').hidden,'icon hidden outside canvas');events.pointermove(event(527,'pointermove'));assert(!node('cursorHeading').hidden,'icon returns on re-entry');const before=JSON.stringify(g.exportState());events.contextmenu({...event(527,'contextmenu'),button:2});assert(!node('cursorHeading').hidden&&!html.includes('id="radialMenu"'),'right-click keeps the selected tool and icon');assert.equal(g.snapshot().selectedTool,tool);events.click(blankEvent('click'));assert.equal(g.snapshot().selectedTool,null,'clicking off clears the tool');press(527);release(527);assert.equal(JSON.stringify(g.exportState()),before,'left drag after clear cannot paint');events.contextmenu(event(527,'contextmenu'));assert(!html.includes('id="radialMenu"'),'repeated right click never opens a tool menu');events.contextmenu(event(527,'contextmenu'));assert(!html.includes('id="radialMenu"'),'right click continues to cancel without a menu');}
fixture();g.choosePaintTool('residential');const heldPreview=JSON.stringify(g.exportState());press(527);drag(561);events.contextmenu({...event(561,'contextmenu'),button:2});assert.equal(g.snapshot().selectedTool,'residential');assert.equal(JSON.stringify(g.exportState()),heldPreview,'right-click does not change or commit a held preview');release(561);assert.equal(plans().length,6);assert.equal(g.snapshot().bricks,1760,'releasing the original left drag still commits once');events.click(event(561,'click'));events.click(blankEvent('click'));assert.equal(g.snapshot().selectedTool,null);assert(node('landPreview').hidden&&node('cursorHeading').hidden);
fixture();events.contextmenu(event(528,'contextmenu'));clickTool('commercial');assert(node('cursorBreakdown').innerHTML.includes('assets/tool-commercial.svg'),'category icon remains the same across terrains');events.pointermove({...event(527,'pointermove'),clientX:670,clientY:338});assert.equal(node('cursorCost').hidden,true,'blank canvas at the map edge does not show a generic tool price');
const demolitionDir=process.env.STUDY_CITY_DEMOLISH_QA_OUTPUT||process.env.STUDY_CITY_QA_OUTPUT||path.join(require('node:os').tmpdir(),'study-city-demolish-tool-qa');fs.mkdirSync(demolitionDir,{recursive:true});
const demolitionShot=name=>fs.writeFileSync(path.join(demolitionDir,name+'.png'),canvas.toBuffer('image/png'));
function demolitionFixture(){const s=fixture(100);for(const [i,type,paidBricks]of [[527,'residential',40],[528,'residential',50],[529,'commercial',70]])s.cells[i].building={type,level:1,paidBricks,plots:[i]};for(const i of [559,560,561])s.cells[i].terrain='road';assert(g.restoreState(s));advance(220);return s;}
demolitionFixture();demolitionShot('01-before');events.contextmenu(event(527,'contextmenu'));clickTool('demolish');assert.equal(node('cursorHeading').textContent,'Refund');assert.match(node('cursorBreakdown').innerHTML,/tool-residential\.svg/,'refund row shows the item being removed');assert.equal(g.snapshot().selectedTool,'demolish');const demoBefore=JSON.stringify(g.exportState());press(527);ctx.window.drawn=[];drag(561);assert.equal(ctx.window.drawn.filter(k=>k==='demolish').length,3,'one bulldozer marker per demolition object');assert.equal(node('landPreview').textContent,'6 items · +220 bricks · Release to demolish');assert.match(node('cursorTotal').innerHTML,/Receive 220 bricks/);assert.match(node('cursorBreakdown').innerHTML,/Receive 90 bricks/,'residential refunds are grouped');assert.match(node('cursorBreakdown').innerHTML,/Receive 70 bricks/,'commercial refund is separate');assert.equal(JSON.stringify(g.exportState()),demoBefore,'demolition preview cannot mutate or refund');demolitionShot('02-demolition-preview');release(561);assert.equal(g.snapshot().bricks,320,'buildings and road plots refunded once');assert(!('cityPoints' in g.snapshot()),'city points retired');assert.equal(g.snapshot().plots[528].terrain,'forest');assert.equal(g.snapshot().plots[529].terrain,'water');for(const i of [559,560,561])assert.equal(g.snapshot().plots[i].terrain,ctx.StudyCityMap.terrain(i));demolitionShot('03-after-demolition');assert(g.snapshot().plots[527].owned,'demolition preserves purchased land');
demolitionFixture();g.choosePaintTool('demolish');events.pointermove(event(559,'pointermove'));assert.match(node('cursorTotal').innerHTML,/Receive 20 bricks/);assert.match(node('cursorBreakdown').innerHTML,/Receive 20 bricks/);demolitionShot('04-road-before');
press(559);release(559);assert.equal(g.snapshot().bricks,120,'sole road refunds its land even beside a remaining building');assert(!g.snapshot().plots[559].owned);assert(g.snapshot().plots[527].building,'road demolition keeps the building');demolitionShot('05-road-after');
assert.throws(()=>g.demolishPlots([559,559]),/Choose a building/);assert.equal(g.snapshot().bricks,120,'repeat demolition never refunds twice');
g.paintPlots('road',[559]);assert.equal(g.snapshot().bricks,100,'replacing the released road costs its land again');g.act('demolish',559);assert.equal(g.snapshot().bricks,120,'road demolition through the action API also refunds once');
const roadSave=JSON.parse(JSON.stringify(g.exportState()));assert(g.restoreState(roadSave));assert(!g.snapshot().plots[559].owned,'removed road remains removed after reload');
demolitionFixture();g.choosePaintTool('demolish');press(527);drag(559);release(559);assert.equal(g.snapshot().bricks,160,'building and road can be removed together');assert.equal(g.snapshot().plots[527].building,null);assert(g.snapshot().plots[528].building);
fixture(100);g.paintPlots('road',[527]);g.demolishPlots([527]);assert.equal(g.snapshot().bricks,100,'free origin road cannot create bricks');assert(g.snapshot().plots[527].owned,'the origin stays owned for valid saves');
g.reset();g.setBalance(100);g.paintPlots('residential',[527]);g.paintPlots('road',[528]);g.demolishPlots([528,528]);assert.equal(g.snapshot().bricks,60,'a purchased road plot refunds once even with duplicate selection');assert(g.hasBlockedPlans());g.completeStudyBlock();assert(g.snapshot().plots[527].planned,'a plan without a road stays unfinished');g.paintPlots('road',[528]);g.completeStudyBlock();assert(g.snapshot().plots[527].building,'reconnected plan completes after study');

const planned=fixture(10);planned.cells[528].pending={type:'residential',level:1,cost:50,clear:false,upgrade:false,plots:[528]};assert(g.restoreState(planned));g.demolishPlots([528,528]);assert.equal(g.snapshot().bricks,60,'planned spending refunded once');assert.equal(g.snapshot().plots[528].planned,null);
const upgraded=fixture(10);upgraded.cells[559].building={type:'residential',level:2,paidBricks:80,plots:[559,560]};upgraded.cells[559].pending={type:'residential',level:3,cost:80,clear:false,upgrade:true,plots:[559,560,591,592]};assert(g.restoreState(upgraded));g.choosePaintTool('demolish');press(592);assert.equal(node('landPreview').textContent,'1 item · +160 bricks · Release to demolish','touching one extension plot selects the entire upgrade');release(592);assert.equal(g.snapshot().bricks,170);assert.equal(g.snapshot().plots[559].building,null);assert.equal(g.snapshot().plots[559].planned,null,'original building and its pending upgrade removed as one object');
const merged=fixture(10);merged.cells[528].terrain='grass';merged.cells[527].building={type:'residential',level:1,paidBricks:40,plots:[527]};merged.cells[527].pending={type:'residential',level:2,cost:40,clear:false,upgrade:true,plots:[527,528],merge:{index:528,building:{type:'residential',level:1,paidBricks:40,plots:[528]}}};assert(g.restoreState(merged));g.demolishPlots([527,528,527]);assert.equal(g.snapshot().bricks,130,'both merged originals and paid merge refunded once');assert.equal(g.snapshot().plots[527].planned,null);assert.equal(g.snapshot().plots[527].building,null);assert.equal(g.snapshot().plots[528].building,null,'merged partner is not resurrected by demolition');assert(g.restoreState(g.exportState()),'demolished merge remains valid after save/restore');
const large=fixture(10);large.cells[559].building={type:'industrial',level:3,paidBricks:260,plots:[559,560,591,592]};assert(g.restoreState(large));g.choosePaintTool('demolish');press(560);ctx.window.drawn=[];drag(592);assert.equal(ctx.window.drawn.filter(k=>k==='demolish').length,1,'large building has one marker rather than one per plot');assert.equal(node('landPreview').textContent,'1 item · +260 bricks · Release to demolish');release(592);assert.equal(g.snapshot().bricks,270);assert.equal(g.snapshot().plots[559].building,null,'a partial drag removes one entire level-three building');
for(const cancel of ['Escape','pointercancel','blur']){demolitionFixture();g.choosePaintTool('demolish');const before=JSON.stringify(g.exportState());press(527);drag(561);if(cancel==='Escape')events.keydown({key:'Escape',preventDefault(){}});else if(cancel==='blur')windowEvents.blur();else events.pointercancel(event(561,'pointercancel'));release(561);assert.equal(JSON.stringify(g.exportState()),before,'demolition cancellation cannot delete or refund');}
demolitionFixture();g.choosePaintTool('demolish');press(527);drag(529);events.lostpointercapture(event(529,'lostpointercapture'));windowEvents.pointerup(event(529,'pointerup',{target:{}}));events.pointerup(event(529,'pointerup'));assert.equal(g.snapshot().bricks,260,'capture-loss and duplicate release refund exactly once');
fixture(100);g.choosePaintTool('demolish');const natural=JSON.stringify(g.exportState());press(527);drag(593);release(593);assert.equal(JSON.stringify(g.exportState()),natural,'empty natural terrain is never bulldozed');assert.throws(()=>g.demolishPlots([-1]),/valid/);
fixture();g.setTutorialLayout(true);g.select(527);assert(!html.includes('id="radialMenu"'));assert.match(node('buildTools').innerHTML,/<button[^>]*data-tool="demolish"[^>]*disabled/,'tutorial keeps demolition disabled');assert.throws(()=>g.choosePaintTool('demolish'),/tutorial/);g.setTutorialLayout(false);

// The visible toolbar needs no selected plot or right click. Land and placement are one transaction.
const toolbarTool=tool=>node('buildTools').events.click({target:{closest:()=>({dataset:{tool}})}});
for(const tool of ['residential','commercial','industrial','road']){
 g.reset();g.prepareStarterPurchase();g.setBalance(105);advance(220);assert(!node('buildTools').hidden);
 const before=JSON.stringify(g.exportState());toolbarTool(tool);assert.equal(JSON.stringify(g.exportState()),before,'tool selection neither buys nor places');
 events.pointermove(event(527,'pointermove'));assert(!html.includes('id="radialMenu"'),'toolbar selection never opens the wheel');
 press(527);release(527);assert(g.snapshot().plots[527].owned);assert.equal(g.snapshot().bricks,tool==='road'?85:45);
 if(tool==='road')assert.equal(g.snapshot().plots[527].terrain,'road');else assert.equal(g.snapshot().plots[527].planned.type,tool);
 assert(!node('buildTools').hidden,'toolbar remains available after placement');
 const placed=JSON.stringify(g.exportState());toolbarTool(tool);assert.equal(g.snapshot().selectedTool,null,'tap the selected toolbar button to stop without the removed Done chip');assert.equal(JSON.stringify(g.exportState()),placed,'deselecting changes no purchases');
}
g.reset();g.prepareStarterPurchase();g.setBalance(59);advance(220);toolbarTool('commercial');const noMoney=JSON.stringify(g.exportState());press(527);release(527);assert.equal(JSON.stringify(g.exportState()),noMoney,'insufficient combined funds cannot buy land first');
g.reset();g.prepareStarterPurchase();g.setBalance(180);advance(220);toolbarTool('industrial');press(527);drag(529);assert.match(node('landPreview').textContent,/180 bricks/);release(529);assert.equal(g.snapshot().bricks,0);assert.deepEqual(plans(),[527,528,529]);assert(plans().every(i=>g.snapshot().plots[i].owned));
g.reset();g.prepareStarterPurchase();g.setBalance(179);advance(220);toolbarTool('residential');const poorExpansion=JSON.stringify(g.exportState());press(527);drag(529);release(529);assert.equal(JSON.stringify(g.exportState()),poorExpansion,'bulk combined purchase is atomic');
g.reset();g.prepareStarterPurchase();g.setBalance(105);toolbarTool('industrial');const isolated=JSON.stringify(g.exportState());assert.throws(()=>g.paintPlots('industrial',[529]),/connected/);assert.equal(JSON.stringify(g.exportState()),isolated,'isolated land stays unbought');
g.paintPlots('residential',[527]);toolbarTool('road');g.paintPlots('road',[528]);assert.equal(g.snapshot().bricks,25);g.stopPainting();g.select(527);g.act('cancel',527);assert.equal(g.snapshot().bricks,65,'cancel refunds only the building and keeps paid land');assert(g.snapshot().plots[527].owned);assert(!g.hasBlockedPlans());
console.log('PASS: visible toolbar, all tool costs, atomic single and bulk land + placement, connected expansion and cancellation preserves paid land.');

const {validSave}=await import(path.join(root,'server/validation.js'));assert(validSave({game:roadSave,settings:{websites:[],studyDuration:25,breakDuration:5,configured:false},notes:null}),'refunded road removal passes server save validation');fixture();g.paintPlots('commercial',[527,528,529]);assert(validSave({game:JSON.parse(JSON.stringify(g.exportState())),settings:{websites:[],studyDuration:25,breakDuration:5,configured:false},notes:null}));
console.log('PASS: right-drag panning and click-away selection clearing without a menu, toolbar actions, quiet status feedback, pointer brush, rectangular building previews and equal costs on all terrains, atomic affordability, skip occupied, shrink/cancel, capture/release once, road axis lock, road completion, save/restore, pinch, clipped release, keyboard toolbar focus, middle pan, tutorial toolbar choices, demolition/refunds, full footprints, road refunds, repeat removal, reconnecting plans and saved removal.');

// The tutorial permits actual placements while its camera stays locked.
for(const method of ['pointer','keyboard']){
 g.reset();g.prepareStarterPurchase();g.setBalance(80);g.setTutorialLayout(true,true);advance(220);
 g.setTutorialAction(5,527);toolbarTool('residential');
 assert.throws(()=>g.paintPlots('residential',[527]),/highlighted city action/);
 assert.equal(g.snapshot().bricks,80);
 g.setTutorialAction(11,527);
 if(method==='pointer'){press(527);drag(528);release(528);}else events.keydown({key:'Enter',preventDefault(){}});
 assert.equal(g.snapshot().plots[527].planned.type,'residential',method+' places the real plan');
 assert.equal(g.snapshot().plots[528].owned,false,'tutorial drag cannot buy extra plots');
 assert.equal(g.snapshot().bricks,20);
 g.setTutorialAction(9,528);toolbarTool('road');g.setTutorialAction(12,528);
 if(method==='pointer'){press(528);release(528);}else events.keydown({key:'Enter',preventDefault(){}});
 assert.equal(g.snapshot().plots[528].terrain,'road');assert.equal(g.snapshot().bricks,0);
 g.setTutorialAction(null);g.setTutorialLayout(false);
}
console.log('PASS: real tutorial toolbar and canvas accept mouse and keyboard actions, while restricting purchases to the required plot.');
// The planned-building explanation is first, and road guidance is queued.
g.setTutorialAction(null);g.setTutorialLayout(false);fixture();
g.paintPlots('residential',[527]);advance(32);
assert(!node('roadHint').hidden,'first plan shows construction explanation');
assert.equal(node('constructionHintCopy').textContent,'This building is not built yet. Finish a study session to build it.');
assert(g.exportState().planHintSeen);assert(!g.exportState().roadHintSeen,'road explanation has not been shown yet');
g.paintPlots('commercial',[559]);assert.equal(node('constructionHintCopy').textContent,'This building is not built yet. Finish a study session to build it.','another plan does not replace the first explanation');
vm.runInNewContext('dismissRoadHint()',ctx);assert(node('roadHint').hidden,'Got it leaves a quiet pause');advance(4999);assert(node('roadHint').hidden,'road explanation stays hidden before five seconds');assert(!g.exportState().roadHintSeen);advance(1);advance(32);
assert(!node('roadHint').hidden,'road explanation follows Got it after five seconds');assert.equal(node('constructionHintCopy').textContent,'Place a road beside it so your build can finish when you complete your study session.');assert(g.exportState().roadHintSeen);
g.paintPlots('road',[528]);assert(node('roadHint').hidden,'road beside the queued building clears its reminder');
const seen=g.exportState();assert(g.restoreState(seen));g.paintPlots('industrial',[591]);assert(node('roadHint').hidden,'both explanations stay dismissed after restore');
fixture();g.paintPlots('road',[528]);g.paintPlots('residential',[527]);advance(32);assert(!node('roadHint').hidden,'connected first plan still explains studying');vm.runInNewContext('dismissRoadHint()',ctx);assert(node('roadHint').hidden,'connected first plan needs no road message');assert(!g.exportState().roadHintSeen);
g.paintPlots('commercial',[559]);advance(5000);advance(32);assert.equal(node('constructionHintCopy').textContent,'Place a road beside it so your build can finish when you complete your study session.');
function roadFixture(){fixture();const saved=g.exportState();saved.planHintSeen=true;assert(g.restoreState(saved));advance(32);}
// This reminder is triggered by a new roadless plan, rather than map loading.
g.setTutorialAction(null);g.setTutorialLayout(false);roadFixture();
g.paintPlots('road',[528]);g.paintPlots('residential',[527]);
assert(node('roadHint').hidden);assert(!g.exportState().roadHintSeen,'connected building does not consume the reminder');
g.paintPlots('industrial',[559]);
assert(!g.exportState().roadHintSeen,'pending delay does not consume the reminder');advance(5000);advance(32);assert(g.exportState().roadHintSeen,'first roadless plan records the one-time reminder');
assert(!node('roadHint').hidden,'roadless placement shows the reminder');
const tip=node('roadHint');assert(parseFloat(tip.style.left)>=12&&parseFloat(tip.style.left)+parseFloat(tip.style.width)<=size.width-12,'tooltip stays within the map horizontally');
assert(parseFloat(tip.style.top)>=12&&parseFloat(tip.style.top)+tip.offsetHeight<=size.height-12,'tooltip stays within the map vertically');
const icon=vm.runInNewContext('({x:view.x+roadWarningPosition(559).x*view.scale,y:view.y+roadWarningPosition(559).y*view.scale})',ctx);
assert(Math.abs(parseFloat(tip.style.top)+tip.offsetHeight+13*g.getCamera().scale+12-icon.y)<.01,'tooltip anchors directly above the no-road icon');
assert(Math.abs(parseFloat(tip.style.left)+parseFloat(tip.style.width)/2-icon.x)<.01,'tooltip is centred on the icon');
g.panMap(10,10);ctx.window.draw();assert(!tip.hidden,'tooltip follows map movement');
g.panMap(-1000,-1000);ctx.window.draw();assert(!tip.hidden,'panning the icon off-screen does not dismiss the hint');
assert(parseFloat(tip.style.top)>=12&&parseFloat(tip.style.top)+tip.offsetHeight<=size.height-12,'off-screen target leaves tooltip inside the city');
g.zoomMap(1.25);ctx.window.draw();assert(!tip.hidden,'zooming keeps the hint open');
vm.runInNewContext('suppressMapClick=true;handleCityHintClick({target:canvas,button:0});suppressMapClick=false;',ctx);assert(!tip.hidden,'drag-generated click does not dismiss');
vm.runInNewContext("handleCityHintClick({target:{closest:()=>true},button:0})",ctx);assert(!tip.hidden,'inside tooltip and zoom control clicks do not dismiss');
g.centreMap();ctx.window.draw();
g.paintPlots('road',[560]);assert(tip.hidden,'adjacent road clears the tooltip');
g.paintPlots('commercial',[591]);assert(tip.hidden,'later roadless plans do not repeat the reminder');
const remembered=g.exportState();assert(g.restoreState(remembered));g.paintPlots('residential',[592]);assert(tip.hidden,'save restore preserves one-time delivery');
roadFixture();g.paintPlots('residential',[527]);advance(5000);advance(32);assert(!tip.hidden);vm.runInNewContext('handleCityHintClick({target:canvas,button:0})',ctx);assert(tip.hidden,'clicking outside dismisses the reminder');g.paintPlots('commercial',[559]);assert(tip.hidden);
roadFixture();g.setTutorialLayout(true);g.setTutorialAction(11,527);g.paintPlots('residential',[527]);assert(tip.hidden,'tutorial placement is not interrupted');assert(!g.exportState().roadHintSeen,'tutorial placement does not consume the reminder');
g.setTutorialAction(null);g.setTutorialLayout(false);g.paintPlots('commercial',[559]);advance(5000);advance(32);assert(!tip.hidden,'first roadless placement after tutorial gets the reminder');
assert(validSave({game:JSON.parse(JSON.stringify(g.exportState())),settings:{websites:[],studyDuration:25,breakDuration:5,configured:false},notes:null}),'server accepts the persisted reminder flag');

roadFixture();g.paintPlots('residential',[527]);advance(2500);g.paintPlots('road',[528]);advance(2500);assert(tip.hidden,'adding a road during the pause cancels the reminder');assert(!g.exportState().roadHintSeen);
roadFixture();g.paintPlots('residential',[527]);advance(2500);g.reset();advance(2500);assert(tip.hidden,'reset cancels the queued reminder');assert(!g.exportState().roadHintSeen);
roadFixture();g.paintPlots('residential',[527]);vm.runInNewContext('studying=true;render()',ctx);advance(5000);assert(tip.hidden,'studying keeps the queued reminder out of view');assert(!g.exportState().roadHintSeen);vm.runInNewContext('studying=false;render()',ctx);advance(32);assert(!tip.hidden,'reminder can appear when the city is available again');
roadFixture();g.paintPlots('residential',[527]);advance(2500);g.act('cancel',527);advance(2500);assert(tip.hidden,'removing the plan during the pause prevents the reminder');
console.log('PASS: first-road reminder, connected placement, dismissal, road completion, map bounds, tutorial suppression and saved one-time delivery.');

// Exercise the app's actual Continue handler against the real city renderer.
roadFixture();
const delivered=g.exportState();delivered.roadHintSeen=true;assert(g.restoreState(delivered));
g.paintPlots('residential',[527]);g.paintPlots('commercial',[559]);
assert(tip.hidden,'already-seen road guidance stays quiet until Continue is attempted');
vm.runInNewContext(fs.readFileSync(path.join(root,'public/study-session.js'),'utf8'),ctx);
const studyState={state:'City',cityFrom:'Intro',cityIntroComplete:true,panelOpen:true,breakDuration:5};
let routes=0;
const session=ctx.StudyCityControllers.studySession({s:studyState,game:()=>g,nextRate:()=>1,
 route(state){studyState.state=state;routes++},captureNotes(){},render(){},update(){},isStudyPage:()=>false,isResetting:()=>false});
const continueCity=()=>session.handleClick({has:name=>name==='Done',contains:()=>false});
const beforeContinue=g.snapshot().bricks;
continueCity();advance(32);
assert.equal(studyState.state,'City');assert.equal(studyState.cityFrom,'Intro');assert.equal(routes,0);
assert(!tip.hidden,'Continue immediately reopens the road tooltip, bypassing its five-second placement delay');
assert.equal(node('constructionHintCopy').textContent,'Place a road beside it so your build can finish when you complete your study session.');
assert.equal(g.snapshot().bricks,beforeContinue,'blocked Continue never charges or completes construction');
g.dismissConstructionHint();assert(tip.hidden);continueCity();advance(32);assert(!tip.hidden,'each blocked attempt explains the requirement after dismissal');
g.paintPlots('road',[528]);assert(tip.hidden);assert(g.hasBlockedPlans(),'a second roadless building still blocks Continue');
continueCity();advance(32);assert(!tip.hidden);assert.equal(vm.runInNewContext('roadHintIndex',ctx),559,'tooltip moves to the first remaining blocked plan');
g.paintPlots('road',[560]);assert(!g.hasBlockedPlans());assert(tip.hidden);
continueCity();assert.equal(studyState.state,'Setup');assert.equal(routes,1,'Continue advances once every pending building has road access');
assert.equal(g.showBlockedRoadHint(),false,'connected plans never show a road error');
console.log('PASS: blocked Continue shows the actual road tooltip immediately, repeat attempts and multiple plans, no charges, and valid setup continuation.');

})();

// Exercise the actual canvas renderer without browser automation.
const assert=require('node:assert/strict');const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {createCanvas,loadImage}=require(require.resolve('@napi-rs/canvas',{paths:[process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES]}));
const root=path.resolve(__dirname,'..'),html=require('./helpers/source.cjs').citySource();
const source=require('./helpers/source.cjs').cityParts(true).source;
const completion=require('./helpers/source.cjs').cityParts().completion;
const game=require('./helpers/source.cjs').cityParts().game;
let size={width:328,height:512,left:0,top:0};let tutorial=false;const events={};const canvas=createCanvas(672,340);canvas.style={};canvas.addEventListener=(name,fn)=>events[name]=fn;canvas.getBoundingClientRect=()=>({...size});
const nodes={map:canvas};function node(id){return nodes[id]??=( {hidden:true,style:{},classList:{remove(){},contains(){return false}},offsetTop:0,offsetWidth:260,offsetHeight:120} );}
let now=0,frame=null;const motion={matches:false};function advance(ms){now+=ms;const cb=frame;frame=null;if(cb)cb(now);}
const ctx={performance:{now:()=>now},requestAnimationFrame:cb=>{frame=cb;return 1},embedded:true,$:node,clearTimeout(){},window:{innerWidth:1000,devicePixelRatio:1,matchMedia:()=>motion},document:{querySelectorAll(){return []},documentElement:{classList:{contains(){return tutorial},toggle(name,value){tutorial=value}}}}};
vm.runInNewContext(fs.readFileSync(path.join(root,'public/city-map.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'public/city-rules.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'public/building-assets.js'),'utf8')+'\n'+source+'\n'+completion+'\nrender=()=>{draw()};toast=()=>{};'+game+';window.game=game;window.art=artwork;window.draw=draw;window.hit=hit;window.project=project;window.obscures=obscuresPlot;window.assetBox=assetBox;window.fades=buildingFades;window.drawn=[];window.transforms=[];const originalSprite=sprite;sprite=(key,...args)=>{window.drawn.push(key);window.transforms.push({key,matrix:ctx.getTransform()});originalSprite(key,...args)};setup();',ctx);

const g=ctx.window.game;
(async()=>{
for(const key of ['land','depth-left','depth-right','road',...Array.from({length:4},(_,i)=>'construction/grass-residential-1-v'+i)]){
 const file=key.startsWith('construction/')?'buildings/'+key+'.svg':key+'.svg';
 ctx.window.art[key]=await loadImage(path.join(root,'public/assets',file));
 const img=ctx.window.art[key],mask=createCanvas(img.width,img.height),m=mask.getContext('2d');m.drawImage(img,0,0);img.hitMask=m.getImageData(0,0,img.width,img.height);
}
function fresh(){g.reset();g.prepareStarterPurchase();g.setBalance(105);g.setTutorialLayout(true,true);g.choosePaintTool('residential');g.setTutorialAction(11,527);return g.getPlotBounds(527);}
function event(type,b){return {type,target:canvas,clientX:b.left+b.width/2,clientY:b.top+28,pointerId:1,button:0,isPrimary:true,pointerType:'mouse',preventDefault(){}};}
function visiblePlan(){
 const pending=g.exportState().cells[527].pending,key=ctx.CITY_ASSETS[ctx.window.assetBox(527,pending).key].constructionKey;
 ctx.window.drawn.length=0;ctx.window.draw();
 assert(ctx.window.drawn.includes(key),'the placed plan must be drawn while the tutorial stays on the house step');
 advance(1000);ctx.window.drawn.length=0;ctx.window.draw();
 assert(ctx.window.drawn.includes(key),'the placed plan remains visible on later redraws');
 assert.equal(ctx.window.fades.get(527).value,1,'the starter plan stays opaque');
 assert(!ctx.window.drawn.includes('road'),'warning stays hidden before the road section');
}
let b=fresh();events.click(event('click',b));assert.equal(g.snapshot().plots[527].planned.type,'residential','click-only tutorial placement creates a real plan');assert.equal(g.snapshot().bricks,40,'land and plan are charged once');events.click(event('click',b));assert.equal(g.snapshot().bricks,40,'repeat clicks cannot charge twice');
visiblePlan();
const beforeZoom=JSON.stringify(g.exportState()),wide=g.getCamera();
g.setTutorialLayout(true,false,527);
assert.deepEqual(g.getCamera(),wide,'the explanation starts from the existing camera without jumping');
advance(105);const early=g.getCamera();assert(early.scale>wide.scale);
advance(105);const halfway=g.getCamera();assert(halfway.scale>early.scale);
g.setTutorialLayout(true,false,527);assert.deepEqual(g.getCamera(),halfway,'re-rendering the same explanation does not restart the zoom');
advance(210);const close=g.getCamera();assert(close.scale>halfway.scale&&close.scale>2.1&&close.scale<=3,'the zoom eases into a closer construction view');
const closeBounds=g.getPlotBounds(527,true);
assert(Math.abs(closeBounds.left+closeBounds.width/2-164)<.01,'highlight is horizontally centered in the portal');
assert(Math.abs(closeBounds.top+closeBounds.height/2-220)<.01,'camera centers the visible plot above the toolbar');
assert(closeBounds.height/close.scale<90,'highlight excludes the empty space above the construction art');
assert(closeBounds.left>=8&&closeBounds.left+closeBounds.width<=320&&closeBounds.top>=8&&closeBounds.top+closeBounds.height<=440,'construction stays inside the portal, above its toolbar');
visiblePlan();assert.equal(JSON.stringify(g.exportState()),beforeZoom,'camera motion does not change the plan or bricks');
const output=process.env.STUDY_CITY_QA_OUTPUT;
if(output){fs.mkdirSync(output,{recursive:true});fs.writeFileSync(path.join(output,'construction-closeup.png'),canvas.toBuffer('image/png'));}
g.setTutorialLayout(true,false,527,true);ctx.window.drawn.length=0;ctx.window.draw();assert(ctx.window.drawn.includes('road'),'the warning appears in the road explanation');
const warningBounds=g.getRoadWarningBounds();assert(warningBounds&&warningBounds.left>=0&&warningBounds.top>=0&&warningBounds.left+warningBounds.width<=328,'warning has a precise highlight inside the portal');
const pending=g.exportState().cells[527].pending,asset=ctx.window.assetBox(527,pending),art=ctx.window.art[ctx.CITY_ASSETS[asset.key].constructionKey],roof=g.getCamera().y+(asset.y+asset.height*art.visibleTop)*g.getCamera().scale;
assert(Math.abs(warningBounds.top+warningBounds.height-roof)<.01,'warning highlight meets the actual visible construction roof, ignoring transparent margins');
if(output)fs.writeFileSync(path.join(output,'road-warning.png'),canvas.toBuffer('image/png'));
g.setTutorialLayout(true,false);assert.deepEqual(g.getCamera(),close,'the road step starts its return without jumping');
advance(210);assert(g.getCamera().scale>wide.scale&&g.getCamera().scale<close.scale);advance(210);assert.deepEqual(g.getCamera(),wide,'road placement returns to the original camera');
motion.matches=true;g.setTutorialLayout(true,false,527);assert.equal(g.getCamera().scale,close.scale,'reduced motion uses the final close-up immediately');g.setTutorialLayout(true,false);assert.deepEqual(g.getCamera(),wide);motion.matches=false;
b=fresh();events.pointerdown(event('pointerdown',b));events.pointerup(event('pointerup',b));events.click(event('click',b));assert.equal(g.snapshot().plots[527].planned.type,'residential');assert.equal(g.snapshot().bricks,40,'physical click remains a single purchase');
visiblePlan();
b=fresh();const wrong=g.getPlotBounds(528);events.click(event('click',wrong));assert.equal(g.snapshot().bricks,105,'wrong plot cannot bypass the tutorial restriction');assert.equal(g.snapshot().plots[527].planned,null);assert.equal(g.snapshot().selectedTool,null,'clicking outside the visible tutorial plot deselects the tool');g.choosePaintTool('residential');events.click(event('click',b));assert.equal(g.snapshot().bricks,40);
g.setTutorialLayout(true,false,null,true);g.choosePaintTool('road');g.setTutorialAction(12,528);events.click(event('click',g.getPlotBounds(528)));assert.equal(g.snapshot().plots[528].terrain,'road');assert.equal(g.snapshot().bricks,15);events.click(event('click',g.getPlotBounds(528)));assert.equal(g.snapshot().bricks,15);assert.equal(g.getRoadWarningBounds(),null,'placing road access removes the warning');ctx.window.drawn.length=0;ctx.window.draw();assert(!ctx.window.drawn.includes('road'));
console.log('PASS: actual canvas tutorial plans stay visible after clicks and later redraws; pointer gestures place plans and roads once; wrong plots remain blocked.');
})().catch(err=>{console.error(err);process.exitCode=1});

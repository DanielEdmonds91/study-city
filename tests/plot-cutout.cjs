// Exercise the actual canvas renderer without browser automation.
const assert=require('node:assert/strict');const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {createCanvas,loadImage}=require(require.resolve('@napi-rs/canvas',{paths:[process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES]}));
const root=path.resolve(__dirname,'..'),html=require('./helpers/source.cjs').citySource();
const source=require('./helpers/source.cjs').cityParts(true).source;
const completion=require('./helpers/source.cjs').cityParts().completion;
const game=require('./helpers/source.cjs').cityParts().game;
const events={};const canvas=createCanvas(672,340);canvas.style={};canvas.addEventListener=(name,fn)=>events[name]=fn;canvas.getBoundingClientRect=()=>({width:672,height:340,left:0,top:0});
const nodes={map:canvas};function node(id){return nodes[id]??=( {hidden:true,style:{},classList:{remove(){},contains(){return false}},offsetTop:0,offsetWidth:260,offsetHeight:120} );}
let now=0,frame=null;const motion={matches:false};function advance(ms){now+=ms;const cb=frame;frame=null;if(cb)cb(now);}
const ctx={performance:{now:()=>now},requestAnimationFrame:cb=>{frame=cb;return 1},embedded:true,$:node,clearTimeout(){},window:{innerWidth:1000,devicePixelRatio:1,matchMedia:()=>motion},document:{querySelectorAll(){return []},documentElement:{classList:{contains(){return false}}}}};
vm.runInNewContext(fs.readFileSync(path.join(root,'public/city-map.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'public/city-rules.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'public/building-assets.js'),'utf8')+'\n'+source+'\n'+completion+'\nrender=()=>{draw()};toast=()=>{};'+game+';window.game=game;window.art=artwork;window.draw=draw;window.hit=hit;window.project=project;window.obscures=obscuresPlot;window.assetBox=assetBox;window.fades=buildingFades;window.drawn=[];const originalSprite=sprite;sprite=(key,...args)=>{window.drawn.push(key);originalSprite(key,...args)};setup();',ctx);
(async()=>{
const dir=process.env.STUDY_CITY_QA_OUTPUT||'/workspace/scratch/a0421f51f340/building-fade-qa';fs.mkdirSync(dir,{recursive:true});
for(const [key,file]of [...Object.keys(ctx.CITY_ASSETS).map(k=>[k,`buildings/${k}.svg`]),...['road','tile','land','depth-left','depth-right','water-depth-left','water-depth-right'].map(k=>[k,k+'.svg']),...['grass','forest','water'].map(k=>['terrain-'+k,'terrain-'+k+'.png'])]){const img=await loadImage(path.join(root,'public/assets',file));const m=createCanvas(img.width,img.height),c=m.getContext('2d');c.drawImage(img,0,0);const raster=await loadImage(m.toBuffer('image/png'));raster.hitMask=c.getImageData(0,0,img.width,img.height);ctx.window.art[key]=raster;}
const g=ctx.window.game;
g.reset();const s=g.exportState();s.bricks=500;s.maxLevel=3;
for(const i of [495,526,527,528,559,560]){s.cells[i].owned=true;s.cells[i].terrain='grass';}s.cells[526].terrain='road';
s.cells[527].building={type:'residential',level:3,plots:[527,528,559,560],paidBricks:160};assert(g.restoreState(s));ctx.window.draw();
fs.writeFileSync(path.join(dir,'normal.png'),canvas.toBuffer('image/png'));
// Tool mode retains tile-first targeting and foreground fading.
vm.runInNewContext("paintTool='land'",ctx);
const initial=JSON.stringify(g.exportState()),target=495,p=ctx.window.project(15,15);
assert.equal(ctx.window.hit(p.x,p.y),target,'obscured plot is always the hit target');
const roof=ctx.window.project(16,15);assert.notEqual(ctx.window.hit(roof.x,roof.y-180),527,'roof clicks reach the ground plot behind it, never the building owner');
events.pointermove({clientX:p.x,clientY:p.y});advance(0);assert.equal(canvas.style.cursor,'pointer');
assert.equal(ctx.window.fades.get(527).value,1,'fade starts at current full opacity');
advance(110);assert.equal(ctx.window.fades.get(527).value,.5,'fade reaches intermediate opacity');
fs.writeFileSync(path.join(dir,'fade-out-midpoint.png'),canvas.toBuffer('image/png'));
events.pointerleave();assert.equal(ctx.window.fades.get(527).value,.5,'reversing a fade never jumps');
advance(110);assert.equal(ctx.window.fades.get(527).value,.75,'reverse smoothly fades back in');
advance(110);assert.equal(ctx.window.fades.get(527).value,1);assert.equal(frame,null,'animation stops when settled');
events.pointermove({clientX:p.x,clientY:p.y});advance(0);advance(220);
assert.equal(ctx.window.fades.get(527).value,0,'whole building becomes fully invisible');
fs.writeFileSync(path.join(dir,'hover-north.png'),canvas.toBuffer('image/png'));
assert.notEqual(canvas.toBuffer('image/png').toString('base64'),fs.readFileSync(path.join(dir,'normal.png')).toString('base64'),'hover must change the actual rendering');
assert.equal(JSON.stringify(g.exportState()),initial,'hover does not modify the game');
assert.equal(ctx.window.obscures(527,ctx.window.assetBox(527,s.cells[527].building)),true,'entire foreground building obstructs northern plot');
assert.equal(ctx.window.drawn.some(key=>/^grass-residential-3-v[0-3]$/.test(key)),true,'normal view rendered the building');
ctx.window.drawn=[];ctx.window.draw();
assert.equal(ctx.window.drawn.some(key=>/^grass-residential-3-v[0-3]$/.test(key)),false,'hover skips the entire building sprite');
assert.equal(html.includes('clipPlotCutout'),false,'no partial artwork clipping remains');
const opaque={width:4,height:4,data:new Uint8ClampedArray(64).fill(759)};ctx.window.art.test={hitMask:opaque};
assert(ctx.window.obscures(527,{x:-22,y:640,width:44,height:44,depth:32,key:'test'}),'first foreground overlap hidden');
assert(ctx.window.obscures(528,{x:-12,y:650,width:44,height:44,depth:32,key:'test'}),'all overlapping foreground buildings hidden');
assert.equal(ctx.window.obscures(527,{x:200,y:640,width:44,height:44,depth:32,key:'test'}),false,'unrelated foreground artwork stays visible');
assert.equal(ctx.window.obscures(495,{x:-22,y:640,width:44,height:44,depth:32,key:'test'}),false,'target plot own building stays visible');
assert.equal(ctx.window.obscures(527,{x:-22,y:640,width:44,height:44,depth:28,key:'test'}),false,'background artwork stays visible');
ctx.window.art.test.hitMask={...opaque,data:new Uint8ClampedArray(64)};
assert.equal(ctx.window.obscures(527,{x:-22,y:640,width:44,height:44,depth:32,key:'test'}),false,'transparent artwork bounds do not hide buildings');
events.click({clientX:p.x,clientY:p.y});assert.equal(g.snapshot().selectedPlot,target,'click reaches northern plot');
g.select(560);assert.equal(g.snapshot().selectedPlot,527,'occupied footprint opens building controls');
events.pointerleave();g.restoreState(s);ctx.window.draw();advance(110);fs.writeFileSync(path.join(dir,'fade-in-midpoint.png'),canvas.toBuffer('image/png'));advance(110);assert.equal(canvas.toBuffer('image/png').toString('base64'),fs.readFileSync(path.join(dir,'normal.png')).toString('base64'),'building restored when hover and selection clear');
vm.runInNewContext("paintTool='land'",ctx);motion.matches=true;events.pointermove({clientX:p.x,clientY:p.y});advance(0);assert.equal(ctx.window.fades.get(527).value,0,'reduced motion hides immediately');events.pointerleave();assert.equal(ctx.window.fades.get(527).value,1,'reduced motion restores immediately');
assert.equal(html.includes('seeBehindBuildings'),false,'automatic hiding replaces the manual toggle');
console.log('PASS: construction-tool tile hit testing, roof ignored in tool mode, whole foreground building fades, midpoint and reversal, reduced motion, northern plot selection, shared footprint selection, restored artwork and unchanged game state.');
})();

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
const ctx={performance:{now:()=>now},requestAnimationFrame:cb=>{frame=cb;return 1},embedded:true,$:node,clearTimeout(){},window:{innerWidth:1000,devicePixelRatio:1,matchMedia:()=>motion},document:{createElement:()=>createCanvas(1,1),querySelectorAll(){return []},documentElement:{classList:{contains(){return false}}}}};
vm.runInNewContext(fs.readFileSync(path.join(root,'public/city-map.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'public/city-rules.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'public/building-assets.js'),'utf8')+'\n'+source+'\n'+completion+'\nrender=()=>{draw()};toast=()=>{};'+game+';window.game=game;window.art=artwork;window.draw=draw;window.hit=hit;window.project=project;window.obscures=obscuresPlot;window.assetBox=assetBox;window.forestBox=forestBox;window.forestMask=forestHitMask;window.treeDraws=[];window.fades=buildingFades;window.drawn=[];const originalSprite=sprite;sprite=(key,...args)=>{window.drawn.push(key);if(key.startsWith("forest-plot-"))window.treeDraws.push({key,args,alpha:ctx.globalAlpha});originalSprite(key,...args)};setup();',ctx);
(async()=>{
const dir=process.env.STUDY_CITY_QA_OUTPUT||'/workspace/scratch/a0421f51f340/tree-fade-qa';fs.mkdirSync(dir,{recursive:true});
for(const [key,file]of [...Object.keys(ctx.CITY_ASSETS).map(k=>[k,`buildings/${k}.svg`]),...['road','tile','land','depth-left','depth-right','water-depth-left','water-depth-right'].map(k=>[k,k+'.svg']),...[1,2,3,4].map(k=>['forest-plot-'+k,'forest-plot-'+k+'.svg'])]){const img=await loadImage(path.join(root,'public/assets',file));const m=createCanvas(img.width,img.height),c=m.getContext('2d');c.drawImage(img,0,0);const raster=await loadImage(m.toBuffer('image/png'));raster.hitMask=c.getImageData(0,0,img.width,img.height);ctx.window.art[key]=raster;}
const g=ctx.window.game;
g.reset();const s=g.exportState();s.bricks=500;
const target=495, trees=[463,494,496,527,528,559,560,561];
s.cells[target].owned=true;s.cells[target].terrain='grass';
for(const i of trees){s.cells[i].owned=true;s.cells[i].terrain='forest';}
assert(g.restoreState(s));ctx.window.draw();
const initial=JSON.stringify(g.exportState());
const choices=g.exportState().cells.map((_,i)=>ctx.window.forestBox(i).key);
assert.equal(new Set(choices).size,4,'all four designs scattered over the map');
assert(g.restoreState(g.exportState()));assert.deepEqual(g.exportState().cells.map((_,i)=>ctx.window.forestBox(i).key),choices,'variant layout survives restore');
for(const key of new Set(choices)){const img=ctx.window.art[key];assert(img&&img.width===88&&img.height===100,'exact nonempty Figma asset dimensions');}

fs.writeFileSync(path.join(dir,'01-normal.png'),canvas.toBuffer('image/png'));
const p=ctx.window.project(15,15);assert.equal(ctx.window.hit(p.x,p.y),target);
events.pointermove({clientX:p.x,clientY:p.y});advance(0);
const blockers=trees.filter(i=>ctx.window.obscures(i,ctx.window.forestBox(i)));
assert(blockers.length>=2,'actual tree alpha must overlap the plot from multiple foreground tiles');
const unaffected=trees.filter(i=>!blockers.includes(i));assert(unaffected.length>=2);
for(const i of blockers)assert.equal(ctx.window.fades.get(i).value,1);
const cachedMask=ctx.window.forestMask(ctx.window.forestBox(trees[0]).key);assert.equal(cachedMask.width,88);assert.equal(cachedMask.height,100);assert.equal(ctx.window.forestMask(ctx.window.forestBox(trees[0]).key),cachedMask,'variant alpha mask cached once');
advance(110);
for(const i of blockers)assert.equal(ctx.window.fades.get(i).value,.5);
for(const i of unaffected)assert.equal(ctx.window.fades.get(i).value,1);
fs.writeFileSync(path.join(dir,'02-fade-midpoint.png'),canvas.toBuffer('image/png'));
events.pointerleave();for(const i of blockers)assert.equal(ctx.window.fades.get(i).value,.5,'reversal has no opacity jump');advance(110);for(const i of blockers)assert.equal(ctx.window.fades.get(i).value,.75);advance(110);
events.pointermove({clientX:p.x,clientY:p.y});advance(0);advance(220);
for(const i of blockers)assert.equal(ctx.window.fades.get(i).value,0);
ctx.window.treeDraws=[];ctx.window.draw();assert.equal(ctx.window.treeDraws.length,unaffected.length,'entire blocking trees skipped; all other trees still rendered');
fs.writeFileSync(path.join(dir,'03-plot-revealed.png'),canvas.toBuffer('image/png'));
assert.equal(ctx.window.hit(p.x,p.y),target,'ground hit stays available');assert.equal(JSON.stringify(g.exportState()),initial,'fading does not change terrain, buildings or resources');
events.click({clientX:p.x,clientY:p.y});assert.equal(g.snapshot().selectedPlot,target);events.pointerleave();advance(220);for(const i of blockers)assert.equal(ctx.window.fades.get(i).value,0,'selection keeps obstructing trees hidden after pointer leaves');
g.restoreState(s);advance(220);ctx.window.draw();assert.equal(canvas.toBuffer('image/png').toString('base64'),fs.readFileSync(path.join(dir,'01-normal.png')).toString('base64'),'exact original view restored');
assert.equal(frame,null,'shared animation stops when settled');
const own=ctx.window.project(16,15);events.pointermove({clientX:own.x,clientY:own.y});advance(0);advance(220);assert.equal(ctx.window.obscures(527,ctx.window.forestBox(527)),false);assert.equal(ctx.window.fades.get(527).value,1,'hovered forest tile keeps its own trees');
events.pointerleave();advance(220);
motion.matches=true;events.pointermove({clientX:p.x,clientY:p.y});advance(0);for(const i of blockers)assert.equal(ctx.window.fades.get(i).value,0,'reduced motion immediate');events.pointerleave();for(const i of blockers)assert.equal(ctx.window.fades.get(i).value,1);
// Ignore fully transparent tree crop; do not hide a tree just because its rectangle overlaps.
const masks=[1,2,3,4].map(k=>{const img=ctx.window.art['forest-plot-'+k],mask=img.forestHitMask;img.forestHitMask={width:88,height:100,data:new Uint8ClampedArray(88*100*4)};return {img,mask};});events.pointermove({clientX:p.x,clientY:p.y});advance(0);for(const i of trees)assert.equal(ctx.window.fades.get(i).value,1);for(const {img,mask}of masks)img.forestHitMask=mask;events.pointerleave();
// Visual scene: neighbouring plots use different species and densities on the same plain ground.
g.reset();const grove=g.exportState();grove.bricks=500;
for(let r=13;r<=19;r++)for(let c=13;c<=19;c++){const cell=grove.cells[r*32+c];cell.owned=true;cell.terrain=c>=18?'water':r===19?'grass':'forest';}
assert(g.restoreState(grove));advance(220);ctx.window.treeDraws=[];ctx.window.draw();assert.equal(new Set(ctx.window.treeDraws.map(t=>t.key)).size,4);
const out=createCanvas(canvas.width,canvas.height),paint=out.getContext('2d');paint.fillStyle='#fff';paint.fillRect(0,0,out.width,out.height);paint.drawImage(canvas,0,0);fs.writeFileSync(path.join(dir,'04-varied-forest.png'),out.toBuffer('image/png'));
console.log('PASS: all four forest SVGs, exact variant alpha, multiple foreground trees, 220ms fade/reversal, unrelated and own trees retained, ground hit and selected plot, cached mask, transparent margins, reduced motion and unchanged state. Blockers:',blockers);
})();

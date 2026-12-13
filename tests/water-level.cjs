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
vm.runInNewContext(fs.readFileSync(path.join(root,'public/city-map.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'public/city-rules.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'public/building-assets.js'),'utf8')+'\n'+source+'\n'+completion+'\ntoast=(message)=>window.lastToast=message;'+game+';window.game=game;window.art=artwork;window.drawCount=0;const rawDraw=draw;draw=()=>{window.drawCount++;rawDraw()};window.draw=draw;window.cache=spriteCache;window.hit=hit;window.project=project;window.obscures=obscuresPlot;window.assetBox=assetBox;window.position=position;window.plotAt=plotAt;window.surfaceDrop=surfaceDrop;window.polys=[];const rawPoly=poly;poly=(points,fill,...rest)=>{window.polys.push({points,fill});rawPoly(points,fill,...rest)};window.fades=buildingFades;window.drawn=[];window.transforms=[];const originalSprite=sprite;sprite=(key,...args)=>{window.drawn.push(key);window.transforms.push({key,args,matrix:ctx.getTransform()});originalSprite(key,...args)};setup();',ctx);
(async()=>{
for(const [key,file]of [...Object.entries(ctx.CITY_ASSETS).flatMap(([k,a])=>[[k,`buildings/${k}.svg`],...(a.bodyKey?[[a.bodyKey,`buildings/${a.bodyKey}.svg`]]:[])]),...['bricks','road','demolish','tile','land','depth-left','depth-right','water-depth-left','water-depth-right'].map(k=>[k,k+'.svg']),...['grass','forest','water'].map(k=>['terrain-'+k,'terrain-'+k+'.png'])]){const img=await loadImage(path.join(root,'public/assets',file));const m=createCanvas(img.width,img.height),c=m.getContext('2d');c.drawImage(img,0,0);const raster=await loadImage(m.toBuffer('image/png'));raster.hitMask=c.getImageData(0,0,img.width,img.height);ctx.window.art[key]=raster;}





const g=ctx.window.game,dir=process.env.STUDY_CITY_WATER_QA_OUTPUT||'/workspace/scratch/a0421f51f340/lower-water-qa';fs.mkdirSync(dir,{recursive:true});
const save=name=>{const out=createCanvas(canvas.width,canvas.height),c=out.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,out.width,out.height);c.drawImage(canvas,0,0);fs.writeFileSync(path.join(dir,name+'.png'),out.toBuffer('image/png'));};
function fixture(){g.reset();const s=g.exportState();s.bricks=500;s.maxLevel=3;for(let r=14;r<=18;r++)for(let c=14;c<=19;c++){const t=s.cells[r*32+c];t.owned=true;t.terrain=r>=16&&c>=15?'water':'grass';}for(const i of [495,496,497,498])s.cells[i].terrain='road';s.cells[527].building={type:'residential',variant:0,level:1,plots:[527],paidBricks:55};assert(g.restoreState(s));advance(220);return g.exportState();}
const before=fixture(),original=JSON.stringify(before),water=before.cells[528],land=before.cells[526];
assert.equal(ctx.window.surfaceDrop(water),13,'waterline matches existing pier artwork');assert.equal(ctx.window.surfaceDrop(land),0);assert.equal(ctx.window.surfaceDrop({...water,owned:false}),0,'hidden terrain does not reveal elevation');
assert.equal(ctx.window.position(water).y,(water.r+water.c)*22+13);
const rect=ctx.window.assetBox(527,before.cells[527].building),asset=ctx.CITY_ASSETS['water-residential-1-v0'];assert.equal(rect.y,(16+15)*22-22-asset.anchor.y,'pier artwork retains its elevation above the lowered waterline');
ctx.window.polys=[];ctx.window.transforms=[];ctx.window.draw();const edges=ctx.window.transforms.filter(t=>t.key.startsWith('water-depth-'));assert(edges.length);assert(edges.every(t=>t.args[3]===25),'lower water leaves a thin 3px exterior face');const walls=ctx.window.polys.filter(p=>['#CBD2BF','#B4BFA9'].includes(p.fill));assert(walls.length>=4,'shoreline has exposed land faces');for(const wall of walls){assert.equal(wall.points[2][1]-wall.points[1][1],13);assert.equal(wall.points[3][1]-wall.points[0][1],13);}
const point=ctx.window.project(16,16);assert.equal(ctx.window.hit(point.x,point.y),528);assert.equal(ctx.window.plotAt(point.x,point.y+19*g.getCamera().scale),528,'drag targets the visible lowered surface, including the lower edge');
assert.equal(JSON.stringify(g.exportState()),original,'lowering changes only rendering');save('01-lowered-shoreline');
g.zoomMap(2,point.x,point.y);advance();const zoomed=ctx.window.project(16,16);assert(Math.abs(zoomed.x-point.x)<1e-5);assert(Math.abs(zoomed.y-point.y)<1e-5);assert.equal(ctx.window.hit(zoomed.x,zoomed.y),528);save('02-shoreline-detail');
// Plot outlines and project bounds use the lowered surface rather than the pier deck.
g.select(528);const bounds=g.getPlotBounds(528);assert.equal(bounds.top,zoomed.y-28*g.getCamera().scale);assert.equal(g.snapshot().selectedPlot,528);assert(!html.includes('id="radialMenu"'),'selecting a water plot uses the toolbar');g.cancelUpgrade();g.select(527);g.startUpgrade(527);events.keydown({key:'ArrowRight',preventDefault(){}});advance();assert(ctx.window.drawn.includes('water-residential-2-v0'));save('03-water-upgrade-preview');g.cancelUpgrade();assert.equal(JSON.stringify(g.exportState()),original);
// A road laid over preset water remains a raised connection; removing it reveals water again.
let s=g.exportState();const bridge=s.cells.findIndex((c,i)=>ctx.StudyCityMap.terrain(i)==='water'&&!c.building&&!c.pending);s.cells[bridge].owned=true;s.cells[bridge].terrain='water';assert(g.restoreState(s));g.chooseTerrain('road',bridge);assert.equal(ctx.window.surfaceDrop(g.exportState().cells[bridge]),0);g.chooseTerrain('water',bridge);assert.equal(ctx.window.surfaceDrop(g.exportState().cells[bridge]),13);
// All nine water assets keep their deck origin and footprint size, including vertical mirroring.
for(const type of ['residential','commercial','industrial'])for(const level of [1,2,3])for(const vertical of level===2?[false,true]:[false]){fixture();s=g.exportState();s.cells[527].building=null;const plots=level===1?[527]:level===2?(vertical?[527,559]:[527,528]):[527,528,559,560];s.cells[527].building={type,variant:0,level,plots,paidBricks:100};assert(g.restoreState(s));const b=ctx.window.assetBox(527,s.cells[527].building);assert.equal(b.flip,vertical&&type!=='industrial');assert.equal(b.y,(16+15)*22-22-ctx.CITY_ASSETS[`water-${type}-${level}-v0`].anchor.y);}
// Standalone assets retain supports; the map draws their shared foundation.
for(const type of ['residential','commercial','industrial'])for(const level of [1,2,3]){
 const key=`water-${type}-${level}-v0`,svg=fs.readFileSync(path.join(root,'public/assets/buildings',key+'.svg'),'utf8');
 assert(!/id="(?:water-cube-|ground-plot-|water-ripple-)/.test(svg),'no baked water base in '+key);
 assert(/data-part="(?:Supporting pile|Concrete pier pile) \/ front"/.test(svg)&&/data-part="(?:Supporting pile|Concrete pier pile) \/ side"/.test(svg),'both visible support faces retained');
 assert(ctx.CITY_ASSETS[key].version>=13);
 fixture();s=g.exportState();s.cells[527].building=null;
 const plots=level===1?[527]:level===2?[527,528]:[527,528,559,560];
 s.cells[527].building={type,variant:0,level,plots,paidBricks:100};assert(g.restoreState(s));advance(220);save('asset-'+key);
}
// A nearer bank must paint after water behind it, then before its own surface.
fixture();s=g.exportState();s.cells[527].building=null;s.cells[495].terrain='water';s.cells[527].terrain='grass';s.cells[559].terrain='water';assert(g.restoreState(s));
ctx.window.polys=[];ctx.window.draw();
const waterBg=ctx.window.polys.findIndex(p=>p.fill==='#EBEEE3'&&p.points[0][0]===0&&p.points[0][1]===(15+15)*22+13-22);
const bank=ctx.window.polys.findIndex(p=>p.fill==='#CBD2BF'&&p.points[0][0]===-88&&p.points[0][1]===(16+15)*22);
const landBg=ctx.window.polys.findIndex(p=>p.fill==='#EBEEE3'&&p.points[0][0]===-44&&p.points[0][1]===(16+15)*22-22);
assert(waterBg>=0&&bank>waterBg&&landBg>bank,'near bank occludes the lower water behind it');
for(const p of ctx.window.polys.filter(p=>p.fill==='#EBEEE3')){
 assert.equal(p.points[1][0]-p.points[3][0],88,'no oversize corner lip');assert.equal(p.points[2][1]-p.points[0][1],44);
}
for(let rotation=0;rotation<4;rotation++){
 fixture();s=g.exportState();s.cells[527].building=null;
 for(let r=14;r<=18;r++)for(let c=14;c<=19;c++){
  let x=c-16,y=r-16;for(let turn=0;turn<rotation;turn++)[x,y]=[-y,x];
  // An L-shaped shore, a concave inlet, and a diagonal land/water junction.
  s.cells[r*32+c].terrain=(x>=0&&y>=0)||(x===-1&&y===-1)?'water':'grass';
 }
 assert(g.restoreState(s));advance(220);const p=ctx.window.project(16,16);g.zoomMap(1.35,p.x,p.y);advance();save('corner-'+rotation);
}
size={width:444,height:338,left:0,top:0};fixture();s=g.exportState();s.cells[527].building={type:'commercial',level:1,plots:[527],paidBricks:70};assert(g.restoreState(s));advance(220);save('05-commercial-stilts');
size={width:444,height:338,left:0,top:0};fixture();save('04-embedded-shoreline');
console.log('PASS: transparent water bases for all nine assets, preserved stilts, exact plot diamonds, bank/water depth ordering, all four shore orientations,  13px lower water, shoreline faces, thin water edges, level pier/road frontage, no elevation leak for hidden plots, matching hit/drag/highlight/menu bounds, zoom anchoring, water upgrades and all asset levels/orientations, road conversion, embedded viewport, unchanged game state.');
})();

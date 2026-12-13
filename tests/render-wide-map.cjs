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



const g=ctx.window.game,dir=process.env.STUDY_CITY_QA_OUTPUT||'/workspace/scratch/a0421f51f340/wide-map-qa';fs.mkdirSync(dir,{recursive:true});
const save=name=>fs.writeFileSync(path.join(dir,name+'.png'),canvas.toBuffer('image/png'));
g.reset();g.setBalance(80);save('01-new-map');
g.act('build',527,'residential');g.act('buy',528);g.chooseTerrain('road',528);g.completeStudyBlock();g.setBalance(500);
for(const i of [529,530,526,525,524,523,522])g.act('buy',i);g.select(527);ctx.window.draw();save('02-revealed-terrain');
size.width=1280;size.height=800;let state=g.exportState();state.cells.forEach((cell,i)=>{cell.owned=true;cell.terrain=ctx.StudyCityMap.terrain(i);cell.building=null;cell.pending=null});g.restoreState(state);ctx.window.draw();save('03-full-landscape');
g.reset();g.setBalance(80);g.setTutorialLayout(true);size.width=328;size.height=512;ctx.window.draw();save('04-tutorial-start');
console.log('PASS: native captures of initial hidden map, revealed forest/water, full natural layout and fixed tutorial view.');
})();

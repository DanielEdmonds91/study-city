// Exercise the actual canvas renderer without browser automation.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {createCanvas,loadImage}=require(require.resolve('@napi-rs/canvas',{paths:[process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES]}));
const root=path.resolve(__dirname,'..'),html=require('./helpers/source.cjs').citySource();
const source=require('./helpers/source.cjs').cityParts(false).source;
const completion=require('./helpers/source.cjs').cityParts().completion;
const game=require('./helpers/source.cjs').cityParts().game;
const canvas=createCanvas(672,340);canvas.style={};canvas.getBoundingClientRect=()=>({width:672,height:340,left:0,top:0});
const nodes={map:canvas};function node(id){return nodes[id]??=( {hidden:true,style:{},classList:{remove(){},contains(){return false}},offsetTop:0,offsetWidth:260,offsetHeight:120} );}
const ctx={performance:{now:()=>0},requestAnimationFrame:()=>1,cancelAnimationFrame(){},embedded:true,$:node,clearTimeout(){},window:{innerWidth:1000,devicePixelRatio:1},document:{documentElement:{classList:{contains(){return false}}}}};
vm.runInNewContext(fs.readFileSync(path.join(root,'public/city-map.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'public/city-rules.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'public/building-assets.js'),'utf8')+'\n'+source+'\n'+completion+'\nrender=()=>{draw()};toast=()=>{};'+game+';window.game=game;window.art=artwork;window.draw=draw;setup();',ctx);
(async()=>{
const dir=process.env.STUDY_CITY_QA_OUTPUT||'/workspace/scratch/a0421f51f340/site-assets-qa';fs.mkdirSync(dir,{recursive:true});
for(const [key,file]of [...Object.entries(ctx.CITY_ASSETS).flatMap(([k,a])=>[[k,`buildings/${k}.svg`],...(a.bodyKey?[[a.bodyKey,`buildings/${a.bodyKey}.svg`]]:[])]),...['road','tile','land','depth-left','depth-right','water-depth-left','water-depth-right'].map(k=>[k,k+'.svg']),...['grass','forest','water'].map(k=>['terrain-'+k,'terrain-'+k+'.png'])]){const img=await loadImage(path.join(root,'public/assets',file));ctx.window.art[key]=img;}
const g=ctx.window.game;
for(const terrain of ['grass','forest','water'])for(const level of [1,2,3])for(let variant=0;variant<4;variant++){
 g.reset();const s=g.exportState();s.bricks=1000;s.maxLevel=3;s.cells[527].terrain=terrain;
 for(let c=1;c<=6;c++){s.cells[c].owned=true;s.cells[c].terrain='road';}
 for(const [n,type]of ['residential','commercial','industrial'].entries()){
  const index=297+n*2,plots=[];for(let r=0;r<(level===3?2:1);r++)for(let c=0;c<(level>1?2:1);c++)plots.push(index+r*32+c);
  for(const i of plots){s.cells[i].owned=true;s.cells[i].terrain=terrain;}
  s.cells[index].building={type,level,variant,plots,paidBricks:100};
 }
 if(!g.restoreState(s))throw Error('Invalid render fixture');ctx.window.draw();
 fs.writeFileSync(path.join(dir,`${terrain}-${level}-v${variant}.png`),canvas.toBuffer('image/png'));
}
console.log('PASS: actual canvas renderer produced all 108 building assets across 36 terrain/level/appearance scenes.');
})();

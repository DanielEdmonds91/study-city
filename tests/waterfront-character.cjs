// Exercise the actual canvas renderer without browser automation.
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {createCanvas,loadImage}=require(require.resolve('@napi-rs/canvas',{paths:[process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES]}));
const root=path.resolve(__dirname,'..'),html=require('./helpers/source.cjs').citySource();
const source=require('./helpers/source.cjs').cityParts(false).source;
const completion=require('./helpers/source.cjs').cityParts().completion;
const game=require('./helpers/source.cjs').cityParts().game;
const canvas=createCanvas(900,500);canvas.style={};canvas.getBoundingClientRect=()=>({width:900,height:500,left:0,top:0});
const nodes={map:canvas};function node(id){return nodes[id]??=( {hidden:true,style:{},classList:{remove(){},contains(){return false}},offsetTop:0,offsetWidth:260,offsetHeight:120} );}
const ctx={performance:{now:()=>0},requestAnimationFrame:()=>1,cancelAnimationFrame(){},embedded:true,$:node,clearTimeout(){},window:{innerWidth:1000,devicePixelRatio:1},document:{documentElement:{classList:{contains(){return false}}}}};
vm.runInNewContext(fs.readFileSync(path.join(root,'public/city-map.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'public/city-rules.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'public/building-assets.js'),'utf8')+'\n'+source+'\n'+completion+'\nrender=()=>{draw()};toast=()=>{};'+game+';window.game=game;window.art=artwork;window.draw=draw;window.corner=roadCornerMarkings;window.markings=roadMarkings;window.surface=roadSurface;window.piers=pierLayout;setup();',ctx);
const artContext={};vm.runInNewContext(fs.readFileSync(path.join(root,'scripts/building-artwork.js'),'utf8')+';this.render=renderBuilding;',artContext);
const colors=Object.fromEntries(Object.entries(JSON.parse(fs.readFileSync(path.join(root,'scripts/building-palette.json'),'utf8'))).map(([k,v])=>[k,v.hex]));
const arts=[];
const overlap=(s,t)=>s.u<t.u+t.w&&t.u<s.u+s.w&&s.v<t.v+t.d&&t.v<s.v+s.d;
for(const type of ['Commercial','Industrial'])for(let variant=0;variant<4;variant++)for(let level=1;level<=3;level++){
 const key=`water-${type.toLowerCase()}-${level}-v${variant}`,a=artContext.render('Water',type,variant,level,colors);arts.push({key,...a});assert.equal(a.issues.length,0);assert(a.bounds.minX>=0&&a.bounds.minY>=0&&a.bounds.maxX<=a.width&&a.bounds.maxY<=a.height);assert.equal(fs.readFileSync(path.join(root,'public/assets/buildings',key+'.svg'),'utf8'),a.svg);
 const vessels=a.structures.filter(s=>['rental-boat','dock-boat','ferry','cargo-ship'].includes(s.type));for(const vessel of vessels)for(const [u,v,w,d]of a.pier.rects)assert(!overlap(vessel,{u,v,w,d}),key+' vessel sits in open water');
 if(type==='Commercial'){
  assert.equal(ctx.CITY_ASSETS[key].version,variant===2?18:variant===3?17:16);assert.equal(a.pier.material,'wood');assert(a.structures.some(s=>s.type==='business-sign'&&s.kind===['coffee','fish','rental','dining'][variant]));assert(!/Net frame|Jetty hoist|Cargo crane|Gantry steel|Shipping container|Timber stack/.test(a.bodySvg),'commercial art presents customer activities');
  if(variant===0){assert(a.structures.some(s=>s.type==='coffee-counter'));assert(a.structures.some(s=>s.type==='dining'));}
  if(variant===1){assert(a.structures.some(s=>s.type==='market-hall'));assert(a.bodySvg.includes('Fish display counter'));}
  if(variant===2){assert(a.structures.some(s=>s.type==='ticket-window'));assert(vessels.length>=1);assert(a.structures.some(s=>s.type==='rental-hub'));assert(a.structures.some(s=>s.type==='kayak-rack'));assert(!/Fishing rod|Fish emblem/.test(a.bodySvg));}
  if(variant===3){assert(a.structures.filter(s=>s.type==='dining').length>=2);if(level>1)assert(a.structures.some(s=>s.type==='dining-sail'));}
  for(const diner of a.structures.filter(s=>s.type==='dining'))for(const building of a.structures.filter(s=>['house','flat','market-hall','rental-hub'].includes(s.type)))assert(!overlap(diner,building),'dining furniture is outside solid buildings');
 }else{
  assert.equal(a.pier.material,'concrete');assert(!/Fish display|Net frame|Boat repair cradle|Timber stack/.test(a.bodySvg));
  if(level===1){assert.equal(vessels.length,1);assert.equal(vessels[0].type,'dock-boat');assert(!a.structures.some(s=>['container','gantry','dock-crane'].includes(s.type)));}
  if(level===2){assert.equal(vessels.length,1);assert.equal(vessels[0].type,'ferry');assert(a.structures.some(s=>s.type==='gangway'));}
  if(level===3){assert(a.structures.some(s=>['gantry','dock-crane'].includes(s.type)));assert(a.structures.some(s=>s.type==='container'));if(variant<2)assert(a.structures.some(s=>s.type==='cargo-ship'));}
 }
}
(async()=>{
const dir=process.env.STUDY_CITY_WATERFRONT_QA_OUTPUT||'/workspace/scratch/fd3f7473c185/waterfront-character-qa';fs.mkdirSync(dir,{recursive:true});
for(const type of ['Commercial','Industrial']){const sheet=createCanvas(1140,2300),paint=sheet.getContext('2d');paint.fillStyle='#f2f7f9';paint.fillRect(0,0,1140,2300);for(const a of arts.filter(a=>a.category===type)){const x=(a.level-1)*380,y=a.variant*575;paint.fillStyle='#33434d';paint.font='22px sans-serif';paint.fillText(a.name+' · Level '+a.level,x+12,y+40);paint.drawImage(await loadImage(Buffer.from(a.svg)),x+(380-a.width*2)/2,y+65,a.width*2,a.height*2);}fs.writeFileSync(path.join(dir,type.toLowerCase()+'.png'),sheet.toBuffer('image/png'));}
for(const [key,a]of Object.entries(ctx.CITY_ASSETS).filter(([k])=>k.startsWith('water-')).flatMap(([k,a])=>a.vertical?[[k,a],[a.vertical.key,a.vertical]]:[[k,a]]))for(const k of [key,a.bodyKey])ctx.window.art[k]=await loadImage(path.join(root,'public/assets/buildings',k+'.svg'));
for(const k of ['land','depth-left','depth-right','water-depth-left','water-depth-right'])ctx.window.art[k]=await loadImage(path.join(root,'public/assets',k+'.svg'));
const g=ctx.window.game;
for(const type of ['commercial','industrial'])for(let level=1;level<=3;level++)for(const vertical of level===2?[false,true]:[false]){
 g.reset();const s=g.exportState();s.bricks=5000;s.maxLevel=3;for(let r=15;r<=19;r++)for(let c=14;c<=24;c++){const cell=s.cells[r*32+c];cell.owned=true;cell.terrain=r===15?'road':'water';}
 for(let variant=0;variant<4;variant++){const i=527+variant*(level>1&&!vertical?2:1),plots=level===1?[i]:level===2?(vertical?[i,i+32]:[i,i+1]):[i,i+1,i+32,i+33];s.cells[i].building={type,level,variant,plots,paidBricks:100};}
 assert(g.restoreState(s));const saved=JSON.stringify(g.exportState());g.zoomMap(1.15,450,250);ctx.window.draw();assert.equal(JSON.stringify(g.exportState()),saved);assert(g.restoreState(g.exportState()));for(let variant=0;variant<4;variant++){const i=527+variant*(level>1&&!vertical?2:1);assert.equal(g.snapshot().plots[i].building.variant,variant);}
 fs.writeFileSync(path.join(dir,`map-${type}-level-${level}${vertical?'-vertical':''}.png`),canvas.toBuffer('image/png'));
}
console.log('PASS: 24 waterfront assets; readable customer activities; dining outside walls; all vessels in open water; concrete dock progression; four appearances at every level; native map rendering, vertical layouts and save/reload.');
})();

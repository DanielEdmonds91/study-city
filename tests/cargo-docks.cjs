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
for(const variant of [2,3])for(const level of [1,2,3]){
 const key=`water-industrial-${level}-v${variant}`,a=ctx.CITY_ASSETS[key],art=artContext.render('Water','Industrial',variant,level,colors),containers=art.structures.filter(s=>s.type==='container');
 assert.equal(art.issues.length,0);assert.equal(a.name,(variant===2?['Boat dock','Ferry pier','Cargo dock']:['Mooring jetty','Ferry terminal','Container yard'])[level-1]);assert.equal(a.version,18);assert.equal(a.pier.material,'concrete');assert(art.bounds.minX>=0&&art.bounds.minY>=0&&art.bounds.maxX<=art.width&&art.bounds.maxY<=art.height,'unclipped geometry');
 const cranes=art.structures.filter(s=>['dock-crane','gantry'].includes(s.type)),boats=art.structures.filter(s=>s.type==='dock-boat'),ferries=art.structures.filter(s=>s.type==='ferry');
 if(level===3){assert(containers.length>=2);assert(cranes.some(s=>s.type===(variant===2?'dock-crane':'gantry')));assert.equal(boats.length+ferries.length,0);}
 else {assert.equal(containers.length+cranes.length,0,'cargo equipment appears only at level 3');assert.equal(art.pier.rects.length,2,'open boat berth');const vessel=(level===1?boats:ferries)[0];assert.equal((level===1?boats:ferries).length,1,'one correctly scaled vessel');assert.equal((level===1?ferries:boats).length,0);for(const [u,v,w,d]of art.pier.rects)assert(!(vessel.u<u+w&&u<vessel.u+vessel.w&&vessel.v<v+d&&v<vessel.v+vessel.d),'vessel floats in open water');
  if(level===2){const ramp=art.structures.find(s=>s.type==='gangway');assert(ramp);assert.equal(ramp.startZ,4);assert.equal(ramp.endZ,vessel.deck);assert(art.pier.rects.some(([u,v,w,d])=>ramp.v>=v&&ramp.v+ramp.d<=v+d&&ramp.u>=u&&ramp.u<=u+w),'gangway begins on concrete quay');assert(ramp.v>=vessel.v&&ramp.v+ramp.d<=vessel.v+vessel.d&&ramp.u+ramp.w>=vessel.u&&ramp.u+ramp.w<=vessel.u+vessel.w,'gangway reaches ferry deck');assert(ramp.u+ramp.w<=vessel.u+8,'gangway meets open deck beside cabin');}
 }assert(art.svg.includes('Concrete pier slab'));assert(!art.bodySvg.includes('Net frame')&&!art.bodySvg.includes('Fish display counter'));
 for(const s of containers){assert(s.u>=0&&s.v>=0&&s.u+s.w<=art.footprint.u&&s.v+s.d<=art.footprint.v);if(s.z>4)assert(containers.some(t=>t!==s&&t.z+t.h===s.z&&t.u<=s.u&&t.v<=s.v&&t.u+t.w>=s.u+s.w&&t.v+t.d>=s.v+s.d),'stack has a full supporting container');}
 for(let i=0;i<containers.length;i++)for(let j=i+1;j<containers.length;j++){const s=containers[i],t=containers[j];assert(!(s.u<t.u+t.w&&t.u<s.u+s.w&&s.v<t.v+t.d&&t.v<s.v+s.d&&s.z<t.z+t.h&&t.z<s.z+s.h),'containers do not intersect');}
 assert.equal(fs.readFileSync(path.join(root,'public/assets/buildings',key+'.svg'),'utf8'),art.svg,'site and editable Figma geometry share the generator');
}
(async()=>{
const dir=process.env.STUDY_CITY_CARGO_QA_OUTPUT||'/workspace/scratch/fd3f7473c185/cargo-docks-qa';fs.mkdirSync(dir,{recursive:true});
for(const [key,a]of Object.entries(ctx.CITY_ASSETS).filter(([k])=>k.startsWith('water-')).flatMap(([k,a])=>a.vertical?[[k,a],[a.vertical.key,a.vertical]]:[[k,a]]))for(const k of [key,a.bodyKey])ctx.window.art[k]=await loadImage(path.join(root,'public/assets/buildings',k+'.svg'));
for(const k of ['land','depth-left','depth-right','water-depth-left','water-depth-right'])ctx.window.art[k]=await loadImage(path.join(root,'public/assets',k+'.svg'));
const g=ctx.window.game;
for(const level of [1,2,3])for(const vertical of level===2?[false,true]:[false]){
 g.reset();const s=g.exportState();s.bricks=5000;s.maxLevel=3;for(let r=15;r<=19;r++)for(let c=14;c<=21;c++){const cell=s.cells[r*32+c];cell.owned=true;cell.terrain=r===15?'road':'water';}
 for(const [i,variant]of [[527,2],[level===1||vertical?528:529,3]]){const plots=level===1?[i]:level===2?(vertical?[i,i+32]:[i,i+1]):[i,i+1,i+32,i+33];s.cells[i].building={type:'industrial',level,variant,plots,paidBricks:100};}
 assert(g.restoreState(s));const original=JSON.stringify(g.exportState()),piers=ctx.window.piers();assert(piers.patches.every(p=>p.material==='concrete'),'both docklands use joined concrete foundations');if(level===3)assert.equal(piers.edges.reduce((n,e)=>n+e.high-e.low,0),528,'shipping quays join into one slab');
 else {assert.equal(piers.patches.length,4);for(const p of piers.patches)for(const q of piers.patches)if(p!==q&&Math.abs(p.u+p.w-q.u)<.001){const low=Math.max(p.v,q.v),high=Math.min(p.v+p.d,q.v+q.d);if(high>low)assert(!piers.edges.some(e=>e.axis==='u'&&e.at===q.u&&e.low<high&&e.high>low),'shared concrete edges have no internal wall');}
  for(const p of piers.patches)for(const q of piers.patches)if(p!==q&&Math.abs(p.v+p.d-q.v)<.001){const low=Math.max(p.u,q.u),high=Math.min(p.u+p.w,q.u+q.w);if(high>low)assert(!piers.edges.some(e=>e.axis==='v'&&e.at===q.v&&e.low<high&&e.high>low),'shared concrete edges have no internal wall');}
 }
 g.zoomMap(1.4,450,250);ctx.window.draw();assert.equal(JSON.stringify(g.exportState()),original);fs.writeFileSync(path.join(dir,`map-level-${level}${vertical?'-vertical':''}.png`),canvas.toBuffer('image/png'));
 assert(g.restoreState(g.exportState()));assert.equal(g.snapshot().plots[527].building.variant,2,'existing variants survive reload');
}
console.log('PASS: boat → ferry → shipping dock progression; open water berths; ramps connect concrete quays to ferry decks; supported container stacks and cranes only at level 3; unclipped exports; joined map piers, vertical mirroring and save/reload.');
})();

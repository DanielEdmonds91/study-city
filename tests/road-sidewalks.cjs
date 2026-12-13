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
vm.runInNewContext(fs.readFileSync(path.join(root,'public/city-map.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'public/city-rules.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'public/building-assets.js'),'utf8')+'\n'+source+'\n'+completion+'\nrender=()=>{draw()};toast=()=>{};'+game+';window.game=game;window.art=artwork;window.draw=draw;window.corner=roadCornerMarkings;window.markings=roadMarkings;window.surface=roadSurface;setup();',ctx);
(async()=>{
const dir=process.env.STUDY_CITY_SIDEWALK_QA_OUTPUT||'/workspace/scratch/fd3f7473c185/road-sidewalks-qa';fs.mkdirSync(dir,{recursive:true});
for(const k of ['land','depth-left','depth-right','water-depth-left','water-depth-right'])ctx.window.art[k]=await loadImage(path.join(root,'public/assets',k+'.svg'));
const g=ctx.window.game,rules=ctx.StudyCityRules,index=(r,c)=>r*32+c;
function fixture(roads,water=false){g.reset();const s=g.exportState();s.bricks=5000;s.maxLevel=3;for(let r=13;r<=21;r++)for(let c=13;c<=21;c++){s.cells[index(r,c)].owned=true;s.cells[index(r,c)].terrain=water?'water':'grass';}for(const [r,c]of roads){s.cells[index(r,c)].owned=true;s.cells[index(r,c)].terrain='road';}assert(g.restoreState(s));return s;}
const layout=()=>rules.roadSidewalks(g.exportState().cells),covered=(u,v)=>layout().bands.some(b=>u>=b.u&&u<=b.u+b.w&&v>=b.v&&v<=b.v+b.d);
function save(name){const before=JSON.stringify(g.exportState());ctx.window.draw();assert.equal(JSON.stringify(g.exportState()),before,'sidewalks never change bricks, roads or saved data');fs.writeFileSync(path.join(dir,name+'.png'),canvas.toBuffer('image/png'));}
// The footpath follows the whole street, leaving its carriageway open.
fixture(Array.from({length:7},(_,c)=>[16,c+14]));assert(covered(17*44+22,16*44+2));assert(covered(17*44+22,17*44-2));assert(!covered(17*44,16*44+22),'no sidewalk across consecutive road plots');assert(!covered(17*44+22,16*44+22),'asphalt remains clear');save('01-two-lane');
fixture(Array.from({length:14},(_,n)=>[16+Math.floor(n/7),14+n%7]));assert(!covered(17*44+22,17*44),'no sidewalk in the middle of a four-lane road');assert(covered(17*44+22,16*44+2));assert(covered(17*44+22,18*44-2));save('02-four-lane');
const before=JSON.stringify(layout());const state=g.exportState();assert(g.restoreState(state));assert.equal(JSON.stringify(layout()),before,'reload preserves the same sidewalks');g.chooseTerrain('grass',index(16,17));assert(covered(17*44+22,17*44+2),'erasing a road immediately exposes a new sidewalk');assert(g.restoreState(state));assert.equal(JSON.stringify(layout()),before);
// Concave corners connect the footpaths from both arms.
fixture([[16,17],[17,16],[17,17]]);assert(covered(17*44+2,17*44+2),'inside corner has a joined sidewalk');assert(!covered(17*44+22,17*44+22));save('03-narrow-corner');
const cross=[];for(let n=14;n<=20;n++){cross.push([16,n]);cross.push([n,17]);}fixture(cross);assert(!covered(17*44+22,16*44+22),'junction centre remains asphalt');save('04-crossroads');
const tee=[];for(let r=16;r<=17;r++)for(let c=14;c<=20;c++)tee.push([r,c]);for(let r=13;r<=15;r++)for(let c=17;c<=18;c++)tee.push([r,c]);fixture(tee);assert(!covered(18*44,17*44),'wide junction has no internal sidewalk');save('05-four-lane-junction');
fixture(Array.from({length:7},(_,c)=>[16,c+14]),true);save('06-waterfront-road');
// Hidden road terrain and grid wrapping cannot suppress a visible footpath.
let s=fixture([[0,0],[0,1]]);assert(covered(2,2),'map-edge road gets a sidewalk');s.cells[index(0,1)].owned=false;assert(rules.roadSidewalks(s.cells).bands.some(b=>42>=b.u&&42<=b.u+b.w&&22>=b.v&&22<=b.v+b.d),'unowned neighbour remains closed');
const sheet=createCanvas(1800,1500),out=sheet.getContext('2d');out.fillStyle='#fff';out.fillRect(0,0,1800,1500);for(const [n,name]of ['01-two-lane','02-four-lane','03-narrow-corner','04-crossroads','05-four-lane-junction','06-waterfront-road'].entries())out.drawImage(await loadImage(path.join(dir,name+'.png')),n%2*900,Math.floor(n/2)*500);fs.writeFileSync(path.join(dir,'road-types.png'),sheet.toBuffer('image/png'));
console.log('PASS: outer sidewalks on two/four-lane streets, joined inner corners, clear crossroads and wide junctions, waterfront roads, road editing/reload, hidden neighbours/map edges, and unchanged saves; native canvas scenes rendered.');
})();

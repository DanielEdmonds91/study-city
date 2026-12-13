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
const dir=process.env.STUDY_CITY_ROAD_QA_OUTPUT||'/workspace/scratch/fd3f7473c185/road-corners-qa';fs.mkdirSync(dir,{recursive:true});
for(const k of ['land','depth-left','depth-right'])ctx.window.art[k]=await loadImage(path.join(root,'public/assets',k+'.svg'));
const g=ctx.window.game,paint=canvas.getContext('2d'),curves=[],paths=[],originalCurve=paint.bezierCurveTo.bind(paint),originalMove=paint.moveTo.bind(paint),originalLine=paint.lineTo.bind(paint),originalStroke=paint.stroke.bind(paint);let current=[];
paint.moveTo=(...p)=>{current=[p];originalMove(...p)};paint.lineTo=(...p)=>{current.push(p);originalLine(...p)};
paint.bezierCurveTo=(...p)=>{curves.push({start:current[0],controls:p,style:paint.strokeStyle,dash:paint.getLineDash()});originalCurve(...p)};
paint.stroke=(...args)=>{paths.push({points:current.slice(),style:paint.strokeStyle,dash:paint.getLineDash()});originalStroke(...args)};
const project=(u,v)=>[u-v,(u+v)/2-22];
for(let turn=0;turn<4;turn++){
 g.reset();const s=g.exportState();s.bricks=5000;s.maxLevel=3;
 for(let r=13;r<=21;r++)for(let c=13;c<=21;c++){s.cells[r*32+c].owned=true;s.cells[r*32+c].terrain='grass';}
 for(let r=0;r<=5;r++)for(let c=0;c<=5;c++)if(r>=4||c>=4){let rr=r,cc=c;for(let n=0;n<turn;n++)[rr,cc]=[cc,7-rr];s.cells[(14+rr)*32+14+cc].terrain='road';}
 assert(g.restoreState(s));curves.length=0;paths.length=0;ctx.window.draw();
 const layout=ctx.StudyCityRules.wideRoads(g.exportState().cells),corner=[...layout.values()].find(v=>v.corner)?.corner;assert(corner&&corner.kind==='bend');
 assert.equal(curves.length,4,'one pair of lane lines and one double centre line per turn');assert.equal(curves.filter(c=>c.dash.length).length,2);assert.equal(curves.filter(c=>!c.dash.length).length,2);
 const east=corner.ports.includes(1),south=corner.ports.includes(2),world=(u,v)=>project(corner.c*44+(east?88-u:u),corner.r*44+(south?88-v:v));
 // Curve endpoints meet each incoming straight lane and divider exactly.
 for(const [n,radius]of [22,66,43,45].entries()){
  const curve=curves[n],start=world(radius,0),end=world(0,radius);assert.deepEqual(curve.start,start);assert.deepEqual(curve.controls.slice(4),end);
  for(const endpoint of [start,end])assert(paths.some(p=>p.points.length===2&&p.dash.length===curve.dash.length&&p.points.some(q=>Math.abs(q[0]-endpoint[0])<1e-5&&Math.abs(q[1]-endpoint[1])<1e-5)),'lane markings join the straight road without a gap');
 }
 const before=JSON.stringify(g.exportState());g.zoomMap(1.5,450,250);ctx.window.draw();assert.equal(JSON.stringify(g.exportState()),before,'road drawing leaves saves unchanged');
 fs.writeFileSync(path.join(dir,`turn-${turn}.png`),canvas.toBuffer('image/png'));
}
const sheet=createCanvas(1800,1000),out=sheet.getContext('2d');out.fillStyle='#fff';out.fillRect(0,0,1800,1000);for(let n=0;n<4;n++)out.drawImage(await loadImage(path.join(dir,`turn-${n}.png`)),n%2*900,Math.floor(n/2)*500);fs.writeFileSync(path.join(dir,'all-turns.png'),sheet.toBuffer('image/png'));
console.log('PASS: actual canvas renderer draws four curved lane/divider paths per elbow in all orientations, matching both incoming straight roads exactly, with unchanged saves and native visual scenes.');
})();

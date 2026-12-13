const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const harness=fs.readFileSync(path.join(root,'tests/waterfront-character.cjs'),'utf8');
// Reuse the actual native renderer harness, then exercise direction and both footprints.
const prefix=harness.slice(harness.indexOf("const {createCanvas"),harness.indexOf('const arts=[];'));
const test=`
const dir=process.env.STUDY_CITY_QA_OUTPUT||path.join(require('node:os').tmpdir(),'study-city-southeast-docks-qa');fs.mkdirSync(dir,{recursive:true});
const overlap=(s,t)=>s.u<t.u+t.w&&t.u<s.u+s.w&&s.v<t.v+t.d&&t.v<s.v+s.d;
const variants=[];for(const type of ['Commercial','Industrial'])for(const variant of type==='Commercial'?[2]:[0,1,2,3])for(const level of [1,2,3])for(const orientation of level===2?['horizontal','vertical']:['horizontal']){
 const key='water-'+type.toLowerCase()+'-'+level+'-v'+variant,a=artContext.render('Water',type,variant,level,colors,orientation),metadata=orientation==='vertical'?ctx.CITY_ASSETS[key].vertical:ctx.CITY_ASSETS[key];variants.push(a);assert.equal(a.issues.length,0);assert.equal(a.facing,'southeast');assert.equal(JSON.stringify(a.anchor),JSON.stringify(metadata.anchor));assert.equal(fs.readFileSync(path.join(root,'public/assets/buildings',(metadata.key||key)+'.svg'),'utf8'),a.svg);assert.equal(a.footprint.u,orientation==='vertical'||level===1?44:88);assert.equal(a.footprint.v,orientation==='vertical'||level===3?88:44);
 const vessels=a.structures.filter(s=>['rental-boat','dock-boat','ferry','cargo-ship'].includes(s.type));for(const vessel of vessels){assert.equal(vessel.bowAxis,'u','bow points southeast in either footprint');for(const [u,v,w,d]of a.pier.rects)assert(!overlap(vessel,{u,v,w,d}),'vessel floats inside its berth');const channel={u:vessel.u,v:vessel.v,w:a.footprint.u-vessel.u,d:vessel.d};for(const [u,v,w,d]of a.pier.rects)assert(!overlap(channel,{u,v,w,d}),'berth opens through the southeast plot edge');}
 for(const ramp of a.structures.filter(s=>s.type==='gangway')){assert(a.pier.rects.some(([u,v,w,d])=>ramp.u>=u&&ramp.u<=u+w&&ramp.v>=v&&ramp.v+ramp.d<=v+d));const ship=vessels[0];assert(ramp.u+ramp.w>=ship.u&&ramp.u+ramp.w<=ship.u+8&&ramp.v>=ship.v&&ramp.v+ramp.d<=ship.v+ship.d,'ramp reaches open stern');}
}
(async()=>{
const sheet=createCanvas(1600,490),paint=sheet.getContext('2d');paint.fillStyle='#f2f7f9';paint.fillRect(0,0,1600,490);for(const [i,a]of variants.filter(a=>a.orientation==='vertical').entries()){paint.fillStyle='#33434d';paint.font='18px sans-serif';paint.fillText(a.name,i*320+10,30);paint.fillText('Level 2 · vertical plots',i*320+10,55);paint.drawImage(await loadImage(Buffer.from(a.svg)),i*320+24,70,a.width*2,a.height*2);}fs.writeFileSync(path.join(dir,'vertical-layouts.png'),sheet.toBuffer('image/png'));
for(const [key,a]of Object.entries(ctx.CITY_ASSETS).filter(([k])=>k.startsWith('water-')).flatMap(([k,a])=>a.vertical?[[k,a],[a.vertical.key,a.vertical]]:[[k,a]]))for(const k of [key,a.bodyKey])ctx.window.art[k]=await loadImage(path.join(root,'public/assets/buildings',k+'.svg'));
for(const k of ['land','depth-left','depth-right','water-depth-left','water-depth-right'])ctx.window.art[k]=await loadImage(path.join(root,'public/assets',k+'.svg'));
const g=ctx.window.game;
for(const level of [1,2,3])for(const vertical of level===2?[false,true]:[false]){
 g.reset();const s=g.exportState();s.bricks=5000;s.maxLevel=3;for(let r=11;r<=25;r++)for(let c=17;c<=25;c++){const cell=s.cells[r*32+c];cell.owned=true;cell.terrain=c<19?'grass':c===19?'road':'water';}
 for(let variant=0;variant<4;variant++){const i=(13+variant*(level===3||vertical?2:1))*32+20,plots=level===1?[i]:level===2?(vertical?[i,i+32]:[i,i+1]):[i,i+1,i+32,i+33];s.cells[i].building={type:'industrial',level,variant,plots,paidBricks:100};}
 const rental=22*32+20,plots=level===1?[rental]:level===2?(vertical?[rental,rental+32]:[rental,rental+1]):[rental,rental+1,rental+32,rental+33];s.cells[rental].building={type:'commercial',level,variant:2,plots,paidBricks:100};assert(g.restoreState(s));const saved=JSON.stringify(g.exportState());
 for(const [i,cell]of g.exportState().cells.entries())if(cell.building){const box=ctx.window.box(i,cell.building);assert.equal(box.flip,false);assert.equal(box.key.includes('-vertical'),vertical);const a=ctx.window.asset(cell,cell.building);assert.equal(a.facing,'southeast');assert(a.pier.rects.every(([u,v,w,d])=>u>=0&&v>=0&&u+w<=(vertical?44:level===1?44:88)&&v+d<=(vertical||level===3?88:44)));}
 g.zoomMap(1.05,450,250);ctx.window.draw();fs.writeFileSync(path.join(dir,'coast-level-'+level+(vertical?'-vertical':'')+'.png'),canvas.toBuffer('image/png'));assert.equal(JSON.stringify(g.exportState()),saved);assert(g.restoreState(g.exportState()));
}
console.log('PASS: 20 southeast dock layouts; all boat and ship bows face southeast; launch corridors reach the southeast edge; gangways meet open ferry sterns; horizontal/vertical native map rendering and save/reload.');
})();`;
vm.runInNewContext(prefix.replace(';window.piers=pierLayout;setup();', ';window.piers=pierLayout;window.box=assetBox;window.asset=buildingAsset;setup();')+test,{require,__dirname,path,vm,fs,assert,process,console,Buffer});

const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),context={};
vm.runInNewContext(fs.readFileSync(path.join(root,'scripts/building-artwork.js'),'utf8')+'\nthis.render=renderBuilding;',context);
vm.runInNewContext(fs.readFileSync(path.join(root,'public/building-assets.js'),'utf8'),context);
const colors=Object.fromEntries(Object.entries(JSON.parse(fs.readFileSync(path.join(root,'scripts/building-palette.json'),'utf8'))).map(([k,v])=>[k,v.hex]));
for(const category of ['Residential','Commercial','Industrial'])for(let variant=0;variant<4;variant++)for(const level of [1,2,3]){
 const asset=context.render('Water',category,variant,level,colors),key=`water-${category.toLowerCase()}-${level}-v${variant}`;
 assert.deepEqual(Array.from(asset.issues),[],key+' geometry');
 fs.writeFileSync(path.join(root,'public/assets/buildings',key+'.svg'),asset.svg);
 fs.writeFileSync(path.join(root,'public/assets/buildings',key+'-body.svg'),asset.bodySvg);
 const facing=asset.facing;
 const cargo=category==='Industrial'&&variant>=2,revised=category==='Commercial'||category==='Industrial'&&variant<2;
 Object.assign(context.CITY_ASSETS[key],{name:asset.name,version:Math.max(facing?18:category==='Commercial'&&variant>=2?17:revised?16:cargo?(level<3?15:14):13,context.CITY_ASSETS[key].version),anchor:asset.anchor,pier:asset.pier,bodyKey:key+'-body',facing});
 if(facing&&level===2){
  const vertical=context.render('Water',category,variant,level,colors,'vertical');assert.deepEqual(Array.from(vertical.issues),[],key+' vertical geometry');
  const verticalKey=key+'-vertical';fs.writeFileSync(path.join(root,'public/assets/buildings',verticalKey+'.svg'),vertical.svg);fs.writeFileSync(path.join(root,'public/assets/buildings',verticalKey+'-body.svg'),vertical.bodySvg);
  context.CITY_ASSETS[key].vertical={name:asset.name,key:verticalKey,width:vertical.width,height:vertical.height,anchor:vertical.anchor,cols:1,rows:2,plots:2,variant,version:18,facing,pier:vertical.pier,bodyKey:verticalKey+'-body',figmaNodeId:context.CITY_ASSETS[key].vertical?.figmaNodeId||null};
 }
}
fs.writeFileSync(path.join(root,'public/building-assets.js'),'globalThis.CITY_ASSETS='+JSON.stringify(context.CITY_ASSETS)+';\n');
console.log('PASS: all 36 waterfront assets have full-width aligned piers and separate building artwork.');

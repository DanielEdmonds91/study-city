const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),context={};
vm.runInNewContext(fs.readFileSync(path.join(root,'scripts/building-artwork.js'),'utf8')+'\nthis.render=renderBuilding;',context);
vm.runInNewContext(fs.readFileSync(path.join(root,'public/building-assets.js'),'utf8'),context);
const colors=Object.fromEntries(Object.entries(JSON.parse(fs.readFileSync(path.join(root,'scripts/building-palette.json'),'utf8'))).map(([k,v])=>[k,v.hex]));
for(const terrain of ['Grass','Forest','Water'])for(let variant=0;variant<4;variant++)for(const level of terrain==='Water'?[1,2,3]:[3]){
 const asset=context.render(terrain,'Residential',variant,level,colors),key=`${terrain.toLowerCase()}-residential-${level}-v${variant}`;
 assert.deepEqual(Array.from(asset.issues),[],key+' geometry');
 if(terrain==='Water'){assert(asset.structures.every(s=>!s.h||s.h+(s.z||0)<=82),key+' stays at three to four storeys');assert(asset.svg.includes('Concrete pier slab')&&asset.svg.includes('Concrete pier pile'),key+' has a concrete pier');}
 else assert(asset.structures.some(s=>s.h+(s.z||0)>=108),key+' has at least six storeys');
 assert(asset.bounds.minY>=0&&asset.bounds.maxY<=asset.height,key+' stays within export bounds');
 fs.writeFileSync(path.join(root,'public/assets/buildings',key+'.svg'),asset.svg);
 if(terrain==='Water'){fs.writeFileSync(path.join(root,'public/assets/buildings',key+'-body.svg'),asset.bodySvg);Object.assign(context.CITY_ASSETS[key],{version:13,name:asset.name,pier:asset.pier,bodyKey:key+'-body'});}
}
fs.writeFileSync(path.join(root,'public/building-assets.js'),'globalThis.CITY_ASSETS='+JSON.stringify(context.CITY_ASSETS)+';\n');
console.log('PASS: eight residential towers plus twelve luxury waterfront apartments with concrete piers, aligned footprints, supported upper floors, and unclipped geometry.');

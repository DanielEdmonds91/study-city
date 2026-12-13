const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const c={};vm.runInNewContext(fs.readFileSync('public/building-assets.js','utf8'),c);
for(const [key,version] of [['grass-residential-3-v2',12],['grass-commercial-3-v1',11]]){
 const a=c.CITY_ASSETS[key],s=fs.readFileSync(`public/assets/buildings/${key}.svg`,'utf8');
 assert.equal(a.width,180);assert.equal(a.height,256);assert.equal(a.anchor.x,90);assert.equal(a.anchor.y,150);assert.equal(a.cols,2);assert.equal(a.rows,2);assert.equal(a.plots,4);assert.equal(a.version,version);
 assert.match(s,/viewBox="0 0 180 256"/);assert(!s.includes('glass-curtain-wall'));assert.match(s,/data-part="Side window"/);assert.match(s,/data-part="Plot \/ top"/);
 assert(fs.existsSync(`public/assets/buildings/${a.constructionKey}.svg`));
}
const preview=fs.readFileSync('public/assets/city-preview.svg','utf8');const meta=JSON.parse(preview.match(/<metadata id="prototype-asset-sources">([\s\S]*?)<\/metadata>/)[1]);assert.deepEqual(meta.layout.streetRows,[0,3,6,9]);assert.deepEqual(meta.layout.streetColumns,[0,3,6,9]);assert.equal(meta.layout.buildingCount,12);assert(meta.placements.every(p=>p.roadAccess));assert.equal(meta.layout.markingWidth,.75);assert.equal(meta.layout.markingColor,'#c2c8be');assert.equal(meta.layout.roadSurfaceColor,'#adb2aa');
console.log('PASS: original building variants restored with native sizes, anchors and footprints; dense12-building city retains a road grid and softer markings.');

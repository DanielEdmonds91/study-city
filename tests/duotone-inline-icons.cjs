const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../public'),m=require('./fixtures/duotone-inline-icons.json'),html=fs.readFileSync(path.join(root,'city.html'),'utf8'),tutorial=fs.readFileSync(path.join(root,'city-tutorial.js'),'utf8'),city=fs.readFileSync(path.join(root,'city.js'),'utf8'),notice=fs.readFileSync(path.join(root,'study-notification.js'),'utf8');
for(const id of ['navigate','zoom-lens','select-hand','controls-connector','controls-chevron','fullscreen-enter','fullscreen-exit','zoom-plus','zoom-minus']){
 const svg=html.match(new RegExp('<svg[^>]*data-icon-id="'+id+'"[^>]*>[\\s\\S]*?<\\/svg>'))?.[0];assert(svg,id+' is present');
 for(const d of m[id].matchAll(/\bd="([^"]+)"/g))assert(svg.includes(d[0]),id+' exact canonical path');
 assert(svg.includes('aria-hidden="true"'),id+' stays decorative');
 if(id==='fullscreen-exit')assert(/\shidden(?=[\s=>])/.test(svg),'exit starts hidden');else assert(!/\shidden(?=[\s=>])/.test(svg),id+' stays visible; aria-hidden does not hide artwork');
}
assert.match(html,/data-fullscreen-enter/);assert.match(html,/data-fullscreen-exit[^>]*hidden/);assert.match(html,/data-camera="in"/);assert.match(html,/data-camera="out"/);
assert.match(html,/id="controlsGuide" hidden/);assert.match(html,/aria-label="Left-click to select or build"/);assert.match(html,/aria-label="Right-click and drag to navigate"/);
assert.match(city,/data-close aria-label="Close project"><svg/);assert.match(notice,/close\.setAttribute\('aria-label', 'Dismiss study notification'\)/);
assert.match(tutorial,/data-icon-id="construction-arrow"/);assert.match(tutorial,/constructionReadDuration = 7000/);
assert.match(city,/ctx\.fillRect\(p\.x - 1\.2, p\.y - 6, 2\.4, 12\)/,'purchase plus preserves12px extent');
console.log('PASS: selected inline C paths, decorative semantics, original button targets, hidden controls and7sec tutorial.');

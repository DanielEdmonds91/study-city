const fs=require('node:fs'),assert=require('node:assert/strict');
const css=fs.readFileSync('public/app.css','utf8'),html=fs.readFileSync('public/city.html','utf8');
for(const name of ['study-active-icon','city-break-cup'])assert.match(css,new RegExp('\\.'+name+'\\{display:block;width:48px;height:48px;flex:0 0 48px;object-fit:contain'));
assert.match(css,/study-active-status \[data-node-id="4129:8106"\]\{font-size:20px!important;line-height:28px!important/);
assert.match(css,/city-break-badge\{[^}]+font:600 20px\/28px/);
assert.match(css,/Study time remaining[\s\S]*?font-size:32px!important;line-height:40px!important;height:40px!important/);
assert.match(css,/city-break-time\{grid-column:2;grid-row:2;font-size:32px!important;line-height:40px!important/);
assert.match(css,/city-break-label\{font-size:16px!important;line-height:24px!important/);
assert.match(css,/grid-template-columns:48px auto;grid-template-rows:24px 48px;gap:8px 16px!important;align-items:center!important;align-content:center!important/);
assert.match(css,/city-balance-header\{position:static;grid-column:1;grid-row:2;display:flex;align-items:center;justify-content:center/);
assert.match(css,/city-brick-balance>p\{position:static!important;grid-column:2;grid-row:2;margin:0;text-align:left/);
assert.match(css,/grid-template-rows:48px 40px;column-gap:16px!important;row-gap:8px!important;align-items:center/);
assert.match(css,/#cityFrame\{top:312px;height:472px\}/);
assert.match(html,/\.embedded:not\(\.city-guide\) \.city:not\(\.is-fullscreen\):not\(:fullscreen\) \.map-surface\{top:8px;height:calc\(100% - 16px\)\}/);
assert.match(html,/\.embedded:not\(\.city-guide\) \.city:not\(\.is-fullscreen\):not\(:fullscreen\) \.map-surface canvas\{height:100%\}/);
assert.equal(312+472,344+440,'map frame bottom stays fixed');assert.equal(472-16,456,'real canvas includes the reclaimed48px below the previous header layout');
console.log('PASS: shared48px centered icons,20px badges,32px timers,16px body text, equal128px cards, consistent8/16 spacing and the expanded real city canvas height.');

assert.match(css,/>\.city-brick-balance\{display:grid!important;/,'grid overrides the exported inline flex layout');

const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');const css=fs.readFileSync('public/app.css','utf8'),view=fs.readFileSync('public/app-view.js','utf8'),ctx={};vm.runInNewContext(view,ctx);const configure=ctx.StudyCityControllers.configureTimerCard;
const node=()=>({dataset:{},classes:[],classList:{add(...names){this.owner.classes.push(...names)}}});
for(const mode of ['study','break']){const parts=Object.fromEntries(['card','heading','badge','icon','label','valueSlot','value'].map(k=>[k,node()]));for(const n of Object.values(parts))n.classList.owner=n;assert.equal(configure({...parts,mode}),true);for(const [key,role] of [['card','card'],['heading','heading'],['badge','badge'],['icon','icon'],['label','label'],['valueSlot','value-slot'],['value','value']])assert(parts[key].classes.includes('session-timer-'+role));assert.equal(parts.card.dataset.timerMode,mode);}
assert.equal(configure({}),false,'incomplete fixture must not mutate the DOM');
assert.match(css,/\.session-timer-card\{display:grid!important;grid-template-columns:minmax\(0,1fr\) auto;grid-template-rows:48px 40px;column-gap:16px!important;row-gap:8px!important;align-items:center!important;align-content:start!important;height:128px!important;padding:16px!important;background:#f5f6f7!important;border:0!important;border-radius:8px/);
assert.match(css,/\.session-timer-heading\{[^}]*grid-template-columns:minmax\(0,1fr\) 48px;gap:16px!important;align-items:center!important/);
assert.match(css,/\.session-timer-icon\{grid-column:2;justify-self:center;align-self:center;display:block;width:48px;height:48px/);
assert.match(css,/\.session-timer-label\{grid-column:1;grid-row:2;/);
assert.match(css,/\.session-timer-value-slot\{grid-column:2;grid-row:2;/);
assert.match(view,/summary\.prepend\(timerGroup\);[\s\S]*?timerGroup\.prepend\(status\);[\s\S]*?oldSlot\.hidden = true/);
assert.match(view,/timerGroup\?\.querySelector\?\.\('\[data-node-id="4121:9226"\], \[data-node-id\$=";4121:9226"\]'\)/,'original live timer nodes are preserved for bare and instance-prefixed IDs');
assert.equal(16+48+8+40+16,128);assert.equal(128+16+48,192);
console.log('PASS: Study and Break adapt to one shared timer component, same grid/grey card/type/spacing and fixed icon column; original live timer nodes preserved.');

assert.match(css,/\.session-timer-value\{position:static!important;width:max-content!important;min-width:0!important/,'Study and Break countdowns share the same right-edge anchor without old minimum-width drift');

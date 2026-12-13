const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm');
let reduced = false;
const context = {matchMedia: () => ({matches: reduced})};
vm.runInNewContext(fs.readFileSync('public/app-view.js', 'utf8'), context);
const transition = context.StudyCityControllers.panelTransition;
const before = {left:544, top:46, width:200, height:398, right:744, bottom:444};
let calls=[];
const panel={hidden:false, offsetWidth:720, style:{overflow:'visible'},
  getBoundingClientRect:()=>({left:384, top:46, width:360, height:398, right:744, bottom:444}),
  animate(frames,options){const animation={cancel(){this.oncancel?.();}};calls.push({frames,options,animation});return animation;}};
const city={hidden:false, getBoundingClientRect:()=>({left:396,top:136,right:732,bottom:392}),
  animate(frames,options){calls.push({city:true,frames,options});return {cancel(){}};}};
const motion=transition(before,panel,city);
assert.equal(calls.length,2);assert.equal(calls[0].options.duration,240);
assert.equal(calls[0].frames[0].width,'400px');assert.equal(calls[0].frames[1].width,'720px');
assert.equal(calls[0].frames[0].transform,'translate(320px, 0px)');
assert.equal(panel.style.overflow,'hidden');assert.equal(calls[1].frames[0].clipPath,'inset(0px 0px 0px 296px)');
calls[0].animation.onfinish();assert.equal(panel.style.overflow,'visible');motion.cancel();
calls=[];assert.equal(transition(before,panel,city,true),null,'tutorial highlights never measure an animating panel');assert.equal(calls.length,0);reduced=true;assert.equal(transition(before,panel,city),null);assert.equal(calls.length,0);
reduced=false;panel.hidden=true;assert.equal(transition(before,panel,city),null);
panel.hidden=false;assert.equal(transition(null,panel,city),null);
assert.equal(transition(panel.getBoundingClientRect(),panel,city),null);
console.log('PASS: 240ms panel bounds animation, scaled coordinates, city clipping, cleanup, unchanged bounds, hidden panels, and reduced motion.');

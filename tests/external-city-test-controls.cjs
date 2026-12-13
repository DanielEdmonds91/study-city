const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const observers = [], events = {}, calls = {reset:0, finish:0, infinite:0, resize:0};
const element = (extra={}) => ({hidden:false, disabled:false, checked:false, listeners:{}, addEventListener(type,cb){this.listeners[type]=cb}, ...extra});
let tutorial = false;
const originals = {
  resetCity: element({click(){calls.reset++; originals.infiniteBricks.checked=false}}),
  infiniteBricks: element({click(){calls.infinite++;this.checked=!this.checked}}),
  finishBuilds: element({disabled:true,click(){calls.finish++}})
};
const cityDocument = {getElementById:id=>originals[id], documentElement:{classList:{contains:()=>tutorial}}};
const frame = element({hidden:true,contentDocument:cityDocument,contentWindow:{}});
const nodes = {cityFrame:frame,cityTestControls:element({hidden:true}),prototypeTestControls:element({offsetHeight:40}),testResetCity:element(),testInfiniteBricks:element(),testFinishBuilds:element()};
class Observer { constructor(cb){this.cb=cb;this.targets=[];observers.push(this)} observe(target,options){this.targets.push({target,options})} disconnect(){this.targets=[]} }
const ctx = {document:{getElementById:id=>nodes[id]},window:{addEventListener:(type,cb)=>events[type]=cb,dispatchEvent(){calls.resize++}},location:{origin:'https://example.test'},Event:class{constructor(type){this.type=type}},MutationObserver:Observer,ResizeObserver:Observer};
vm.runInNewContext(fs.readFileSync('public/city-test-controls.js','utf8'),ctx);
const notify = target => observers.filter(o=>o.targets.some(t=>t.target===target)).forEach(o=>o.cb());
assert(nodes.cityTestControls.hidden,'test group hidden before city opens');
assert(nodes.testResetCity.disabled && nodes.testInfiniteBricks.disabled && nodes.testFinishBuilds.disabled);
frame.hidden=false;notify(frame);assert(!nodes.cityTestControls.hidden,'city opens external test group');assert(!nodes.testResetCity.disabled);assert(nodes.testFinishBuilds.disabled);
nodes.testInfiniteBricks.checked=true;nodes.testInfiniteBricks.listeners.change();assert.equal(calls.infinite,1);assert(originals.infiniteBricks.checked && nodes.testInfiniteBricks.checked);
nodes.testInfiniteBricks.listeners.change();assert.equal(calls.infinite,1,'same checkbox state is not toggled twice');
nodes.testResetCity.listeners.click();assert.equal(calls.reset,1);assert(!nodes.testInfiniteBricks.checked,'reset synchronizes external unlimited checkbox');
nodes.testFinishBuilds.listeners.click();assert.equal(calls.finish,0,'disabled completion cannot execute');
originals.finishBuilds.disabled=false;notify(originals.finishBuilds);assert(!nodes.testFinishBuilds.disabled);nodes.testFinishBuilds.listeners.click();assert.equal(calls.finish,1);
tutorial=true;notify(cityDocument.documentElement);assert(nodes.cityTestControls.hidden,'tutorial keeps test strip out of the way');
tutorial=false;notify(cityDocument.documentElement);assert(!nodes.cityTestControls.hidden);
frame.hidden=true;notify(frame);assert(nodes.cityTestControls.hidden,'minimise or leaving city hides strip');nodes.testResetCity.listeners.click();nodes.testFinishBuilds.listeners.click();assert.equal(calls.reset,1);assert.equal(calls.finish,1,'hidden test controls do not execute');
frame.hidden=false;notify(frame);originals.infiniteBricks.checked=true;
events.message({origin:'https://evil.test',source:frame.contentWindow,data:{type:'study-city-change'}});assert(!nodes.testInfiniteBricks.checked,'other origins ignored');
events.message({origin:ctx.location.origin,source:{},data:{type:'study-city-change'}});assert(!nodes.testInfiniteBricks.checked,'other frames ignored');
events.message({origin:ctx.location.origin,source:frame.contentWindow,data:{type:'study-city-change'}});assert(nodes.testInfiniteBricks.checked,'authentic city changes synchronize');
frame.listeners.load();events.message({origin:ctx.location.origin,source:frame.contentWindow,data:{type:'study-city-ready'}});nodes.testResetCity.listeners.click();assert.equal(calls.reset,2,'repeated load/ready events retain one handler');
const index = fs.readFileSync('public/index.html','utf8'), html=fs.readFileSync('public/city.html','utf8');
assert(index.indexOf('id="cityTestControls"')>index.indexOf('</main><aside'),'testing group is physically outside the prototype stage/portal');
assert.match(html,/\.embedded \.test-controls\{display:none\}/,'embedded city has no duplicate testing UI');
assert.match(html,/\.map-surface\{top:8px;height:calc\(100% - 16px\)\}/,'removed test strip space becomes usable canvas');
const app=fs.readFileSync('public/app.js','utf8'), scale=app.slice(app.indexOf('  function scale()'),app.indexOf("  addEventListener('resize', scale)"));
for(const [width,height,dockHeight] of [[1512,982,40],[1180,757,40],[390,844,124],[320,568,124],[1512,500,40]]) {
  nodes.prototypeTestControls.offsetHeight=dockHeight;nodes.cityTestControls.hidden=false;
  const stage={style:{}};vm.runInNewContext(scale+';scale();',{document:ctx.document,innerWidth:width,innerHeight:height,stage});
  const factor=Number(stage.style.transform.match(/scale\((.+)\)/)[1]);
  assert(factor*982<=height-dockHeight-24+.01,'entire portal stays at least12px above external test dock');
  assert(factor*1512<=width+.01,'prototype remains horizontally responsive');
}
console.log('PASS: external city-only test dock, original handler forwarding, reset/checkbox/disabled sync, tutorial/minimise/reopen guards, message validation and non-overlap at five viewport sizes.');

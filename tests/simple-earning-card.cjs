const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const root = path.join(__dirname,'../public');
class Element {
  constructor(tag) {this.tag=tag;this.children=[];this.style={};this.dataset={};this.hidden=false;this.value='';}
  append(...nodes) {this.children.push(...nodes);}
  replaceChildren(...nodes) {this.children=nodes;}
  set textContent(value) {this.value=String(value);this.children=[];}
  get textContent() {return this.value+this.children.map(n=>n.textContent).join('');}
  querySelectorAll() {return [];}
  replaceWith() {}
}
const context={document:{createElement:tag=>new Element(tag)}};
for(const file of ['app-state.js','app-view.js']) vm.runInNewContext(fs.readFileSync(path.join(root,file),'utf8'),context);
const C=context.StudyCityControllers;
for(const variant of ['base','resumed1','resumedBoosted','counted','Away','Paused','Break']) {
  const s=C.appState().initialState();
  Object.assign(s,{state:['Away','Paused','Break'].includes(variant)?variant:'Study',studyVariant:variant.startsWith('resumed')?variant:null});
  if(variant==='counted')s.counted.add('docs.google.com');
  const panel=new Element('div');panel.style.left='1088px';
  const host=new Element('div'),old=new Element('p');old.textContent='Old redundant copy';host.append(old);
  let mounts=0;const motion={mount(){mounts++;if(s.state==='Study')host.append(new Element('canvas'));},update(){}};
  const view=C.appView({s,T:{},surface:{firstElementChild:{children:[panel]}},cityFrame:{},one:()=>null,all:()=>[],named:name=>name==='Earning now'?[host]:[],dom:()=>panel,label(){},game:()=>null,screenKeys:{},captureNotes(){},setupBrowser(){},setupInputs(){},renderPopup(){},scheduleSave(){},renderBricksGuide(){},studyMotion:motion});
  view.render();
  if(s.state!=='Study') {assert.equal(host.textContent,'Old redundant copy');continue;}
  assert.equal(host.children.length,2);assert.equal(host.children[1].tag,'canvas','original animation mounted after simplified copy');
  const copy=host.children[0],rate=copy.children[1];assert.equal(copy.children[0].textContent,'You are earning');assert.equal(rate.tag,'strong');
  for(const multiplier of [1,2,8,1.5,1.25,1.234]) {
    s.rate=multiplier;view.update();view.update();
    assert.equal(rate.textContent,`${C.studyBricksPerMinute(multiplier)} bricks per minute.`);
    assert.equal(host.children.length,2);assert.equal(mounts,1,'rate updates never restart the animation');
  }
  s.panelOpen=false;view.render();assert.equal(panel.hidden,true);
  s.panelOpen=true;view.render();assert.equal(panel.hidden,false);assert.equal(host.children.length,2,'reopen keeps exactly one copy and one artwork');
}
const css=fs.readFileSync(path.join(root,'app.css'),'utf8');
assert(css.includes('.study-earning-copy'));assert(css.includes('font:400 16px/24px'));
const templates={window:{}};vm.runInNewContext(fs.readFileSync(path.join(root,'design-templates.js'),'utf8'),templates);
for(const template of Object.values(templates.window.FIGMA_TEMPLATES).filter(t=>t.includes('/Earning now')))assert(template.includes('/Live brick earning'),'all animation hosts remain in their original card');
console.log('PASS: simple two-line earning sentence, live 1×/2×/8× and decimal rates, all Study variants, hidden/reopen idempotence, unchanged away/paused/break states and original animation mount.');

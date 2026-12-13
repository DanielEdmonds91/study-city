const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const publicDir = path.join(__dirname, '../public');
const context = {document: {createElement: () => ({attrs: {}, setAttribute(k,v) {this.attrs[k]=v;}})}};
for (const file of ['app-state', 'study-session', 'app-view']) vm.runInNewContext(fs.readFileSync(path.join(publicDir,file+'.js'),'utf8'),context);
const C = context.StudyCityControllers;
for (const variant of ['base','resumed1','resumedBoosted','counted','Away','Paused']) {
  const s = C.appState().initialState();
  Object.assign(s,{state:['Away','Paused'].includes(variant)?variant:'Study',studyVariant:variant.startsWith('resumed')?variant:null});
  if (variant==='counted') s.counted.add('docs.google.com');
  const heading={textContent:'Studying',attrs:{},setAttribute(k,v){this.attrs[k]=v;}};
  const status={children:[],classes:[],querySelector:()=>heading,append(icon){this.children.push(icon);}};
  status.classList={add:c=>status.classes.push(c)};
  const panel={style:{left:'1088px'},dataset:{},querySelector:()=>status,querySelectorAll:()=>[],replaceWith(){}};
  const view=C.appView({s,T:{},surface:{firstElementChild:{children:[panel]}},cityFrame:{},one:()=>null,all:()=>[],named:()=>[],dom:()=>panel,label(){},game:()=>null,screenKeys:{},captureNotes(){},setupBrowser(){},setupInputs(){},renderPopup(){},scheduleSave(){},renderBricksGuide(){}});
  view.render();view.update();view.update();
  if(s.state==='Study') {
    assert.equal(heading.textContent,'Study session active',variant);
    assert.equal(heading.attrs.role,'heading');
    assert.equal(status.children.length,1,'no duplicated icon on timer updates');
    assert.equal(status.children[0].src,'assets/tutorial-study-book.svg?v=filled-c-page-turn-1');
    assert.equal(status.children[0].attrs['aria-hidden'],'true');
  } else {assert.equal(heading.textContent,'Studying');assert.equal(status.children.length,0);}
}
const svg=fs.readFileSync(path.join(publicDir,'assets/tutorial-study-book.svg'),'utf8');
assert(svg.includes('@keyframes turn-page'));assert(svg.includes('prefers-reduced-motion:reduce'));
const css=fs.readFileSync(path.join(publicDir,'app.css'),'utf8');
assert(css.includes('width:48px;height:48px;flex:0 0 48px'));
console.log('PASS: active heading and filled C animated book across base/resumed/counted variants; unrelated states unchanged; repeated timer updates keep one icon; reduced motion retained.');

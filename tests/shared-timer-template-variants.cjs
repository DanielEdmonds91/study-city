const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const {Element} = require('./helpers/template-dom.cjs');

const ctx={window:{},document:{createElement:tag=>new Element(tag),getElementById:()=>null}};
for(const name of ['design-templates','app-state','study-session','app-view'])vm.runInNewContext(fs.readFileSync('public/'+name+'.js','utf8'),ctx);
const C=ctx.StudyCityControllers,T=ctx.window.FIGMA_TEMPLATES;
const {initialState,screenKeys}=C.appState();
const s=initialState(),surface=new Element(),cityFrame={};
const all=(name,root=surface)=>root.querySelectorAll('[data-name]').filter(e=>e.dataset.name===name);
const one=(name,root=surface)=>all(name,root)[0];
const named=(part,root=surface)=>root.querySelectorAll('[data-name]').filter(e=>e.dataset.name.includes(part));
const dom=key=>{const wrapper=new Element();wrapper.innerHTML=T[key];return wrapper.firstElementChild;};
const fmt=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
const view=C.appView({s,T,surface,cityFrame,one,all,named,dom,label(e,text){if(e)(e.tagName==='P'?e:e.querySelector('p')).textContent=text;},game:()=>null,screenKeys,fmt,nextRate:()=>2,captureNotes(){},browserContent:()=>new Element(),setupBrowser(){},setupInputs(){},renderPopup(){},scheduleSave(){},renderBricksGuide(){}});
const scenarios=[
  {name:'fresh Study',state:'Study'},
  {name:'fresh Study re-entry',state:'Study'},
  {name:'resumed base',state:'Study',studyVariant:'resumed1'},
  {name:'resumed boosted',state:'Study',studyVariant:'resumedBoosted',rate:2},
  {name:'boosted fallback',state:'Study',rate:2},
  {name:'counted tab',state:'Study',counted:true},
  {name:'Away paused Study panel',state:'Away'},
  {name:'Paused Study panel',state:'Paused'},
  {name:'fresh Study after Away/Paused',state:'Study'}
];
for(const scenario of scenarios) {
  Object.assign(s,{state:scenario.state,studyVariant:scenario.studyVariant||null,rate:scenario.rate||1,studyLeft:61,panelOpen:true});s.counted.clear();if(scenario.counted)s.counted.add('docs.google.com');
  view.render();
  const panel=view.panel,card=panel.querySelector('.session-timer-card--study');
  const originalTimer=one('Timer',panel)||named('Study time remaining',panel)[0]||one('Timer slot · reserved 88 px',panel);
  assert(originalTimer,scenario.name+' has the real timer');
  const value=originalTimer.querySelector('[data-node-id="4121:9226"], [data-node-id$=";4121:9226"]');
  assert(value,scenario.name+' retains the original live value');
  {
    assert.equal(card,originalTimer,scenario.name+' adapts the real timer');
    assert.equal(panel.querySelectorAll('.session-timer-card--study').length,1);
    assert.equal(panel.querySelectorAll('.study-active-icon').length,1);
    assert(card.querySelector('.session-timer-heading'));
    assert(card.querySelector('.session-timer-badge'));
    assert(card.querySelector('.session-timer-label'));
    assert.equal(card.querySelector('.session-timer-value'),value);
    assert.equal(card.parentElement.dataset.name,'Session summary · stable status, timer and balance slots');
    assert.equal(one('Timer slot · reserved 88 px',panel).hidden,true,'emptied wrapper is hidden');
    assert.equal(value.parentElement.classList.contains('session-timer-value-slot'),true);
    assert.equal(card.querySelector('.session-timer-icon').src,s.state==='Study'?'assets/tutorial-study-book.svg?v=filled-c-page-turn-1':'assets/study-paused.svg?v=paused-study-1');
    assert.equal(card.querySelector('.session-timer-badge').textContent,s.state==='Study'?'Study session active':'Study paused');
  }
  if(scenario.counted) assert(panel.textContent.includes('docs.google.com counts for this study session only.'),'host allowance uses the actual counted panel');
  assert.equal(value.textContent,'01:01',scenario.name);
  for(const seconds of [60,59]) {s.studyLeft=seconds;view.update();assert.equal(value.textContent,fmt(seconds),scenario.name+' ticks');}
}
console.log('PASS: actual fresh, re-entry, resumed, boosted and counted template DOMs all bind one shared timer card and retain ticking; Away/Paused reuse the actual Study card with paused labels and artwork.');

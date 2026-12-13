// Exercise the real tutorial overlay, native input routing, and blocked Next feedback.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
function element(){
 const classes=new Set();
 return {style:{setProperty(name,value){this[name]=value}},get offsetWidth(){return this.textContent==='Choose Residential.'?160:280},offsetHeight:60,dataset:{},events:{},listeners:{},children:[],nodes:{},attrs:{},isConnected:true,
  classList:{add:x=>classes.add(x),remove:x=>classes.delete(x),contains:x=>classes.has(x)},
  setAttribute(name,value){this.attrs[name]=value},
  focus(){document.activeElement=this},remove(){this.isConnected=false},
  before(child){this.beforeNode=child},
  append(...children){this.children.push(...children)},
  addEventListener(name,fn,capture=false){this.events[name]=fn;(this.listeners[name]??=[]).push({fn,capture})},
  removeEventListener(name,fn,capture=false){this.listeners[name]=(this.listeners[name]??=[]).filter(x=>x.fn!==fn||x.capture!==capture)},
  find(selector){
   const all=[...this.children,...Object.values(this.nodes)];
   const found=all.find(x=>selector.startsWith('.')?x.className===selector.slice(1):selector.startsWith('#')?x.id===selector.slice(1):false);
   if(found)return found;
   for(const x of all){const found=x.find(selector);if(found)return found;}
  },
  querySelector(selector){return this.nodes[selector]??this.find(selector)??(this.nodes[selector]=element())},
  querySelectorAll(selector){return selector==='button'?this.children.flatMap(x=>[...(x.tag==='button'?[x]:[]),...x.querySelectorAll(selector)]):[]},
  contains(x){return x===this||this.children.some(child=>child.contains(x))}
 };
}
const document={getElementById(id){return id==='bricksGuide'?stage.children.at(-1):null},createElement(tag){return Object.assign(element(),{tag})}};
const stage=element();stage.getBoundingClientRect=()=>({left:30,top:40,width:756,height:491});
const cityFrame=element();cityFrame.getBoundingClientRect=()=>({left:426,top:176,width:164,height:256});
const frameDoc=element(),map=element(),other=element(),cost=element();
cost.hidden=true;
let costBounds={left:8,top:224,width:140,height:104};
cost.getBoundingClientRect=()=>costBounds;
function toolButton(){const button=element();button.getBoundingClientRect=()=>({left:10,top:452,width:46,height:46});return button;}
let residential=toolButton(),road=toolButton();
frameDoc.querySelector=selector=>selector.includes('residential')?residential:road;
frameDoc.getElementById=id=>id==='map'?map:id==='cursorCost'?cost:other;cityFrame.contentDocument=frameDoc;
const cells=Array.from({length:1024},()=>({owned:false,terrain:'grass'}));
let bricks=105,selectedTool=null,restriction=null;
let focusPlot=null,roadWarning=false;
const g={startPlot:527,mapSize:32,exportState:()=>({cells}),snapshot:()=>({bricks,selectedTool}),setTutorialLayout(active,unrevealed,focus,warning){focusPlot=focus;roadWarning=warning;residential=toolButton();road=toolButton()},setTutorialAction(step,index){restriction={step,index}},getPlotBounds:()=>({left:90,top:160,width:88,height:44}),getRoadWarningBounds:()=>({left:116,top:106,width:38,height:38})};
const s={state:'City',cityFrom:'Intro',panelOpen:true,cityIntroComplete:false,bricksExplained:true,plotExplained:false};
let now=0,nextTimer=0,completions=0;const timers=new Map();
function advance(ms){now+=ms;for(const [id,job]of [...timers])if(job.at<=now){if(!job.interval)timers.delete(id);job.fn();}}
g.completeTutorialProjects=()=>{assert.equal(restriction.step,null,'skip clears the action restriction first');completions++};g.stopPainting=()=>{};
const observers=[];
class MutationObserver {
 constructor(callback){this.callback=callback;observers.push(this)}
 observe(target){this.target=target;this.active=true}
 disconnect(){this.active=false}
}
let costFadeOpacity=0;
const ctx={document,MutationObserver,getComputedStyle:el=>el===cost?{display:'grid',opacity:String(cost.hidden?costFadeOpacity:1)}:{display:'none',opacity:'0'},performance:{now:()=>now},setInterval(fn){const id=++nextTimer;timers.set(id,{fn,at:now,interval:true});return id},clearInterval(id){timers.delete(id)},setTimeout(fn,ms){const id=++nextTimer;timers.set(id,{fn,at:now+ms});return id},clearTimeout(id){timers.delete(id)}};
vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../public/city-tutorial.js'),'utf8'),ctx);
const surface={};const tutorial=ctx.StudyCityControllers.cityTutorial({s,game:()=>g,stage,surface,cityFrame,isLoaded:()=>true,named:()=>[],getPanel:()=>({}),render:()=>{}});
let overlay,navigation;
function render(){tutorial.renderBricksGuide();overlay=stage.children.at(-1);navigation=overlay.querySelector('.guide-navigation');assert(surface.inert);return {overlay};}
function press(name='Guide next'){tutorial.handleClick(candidate=>candidate===name)}
function input(type,target,action=()=>{},extra={}){
 const e={type,target,key:'Enter',button:0,isPrimary:true,preventDefault(){this.prevented=true},stopImmediatePropagation(){this.stopped=true},...extra};
 for(const {fn,capture}of [...frameDoc.listeners[type]??[]])if(capture&&!e.stopped)fn(e);
 if(!e.stopped)action();
 for(const {fn,capture}of [...frameDoc.listeners[type]??[]])if(!capture&&!e.stopped)fn(e);
 return e;
}
function blocked(step,copy){
 render();assert.equal(overlay.dataset.step,String(step));assert(!cityFrame.inert,'real city target accepts input');
 assert.equal(navigation.children[2].attrs['aria-disabled'],'true');assert(!navigation.children[2].disabled,'blocked button remains available to explain why');
 press();assert.equal(tutorial.cityGuideStep(),step);
 const hint=overlay.querySelector('.guide-required-tooltip');assert.equal(hint.textContent,copy);assert(!hint.hidden);assert(overlay.classList.contains('guide-needs-action'));
 assert(overlay.children.includes(hint),'hint floats over the city rather than inside the navigation card');
 const highlight=overlay.querySelector('.bricks-guide-highlight');
 assert.equal(parseFloat(hint.style.top),parseFloat(highlight.style.top)-12,'hint bottom anchors above the required city action');
 const tooltipLeft=parseFloat(hint.style.left)-parseFloat(hint.style.width)/2;
 assert.equal(tooltipLeft+parseFloat(hint.style['--guide-tooltip-pointer']),parseFloat(highlight.style.left)+parseFloat(highlight.style.width)/2,'pointer aligns with the actual control or plot');
 assert(tooltipLeft>=800&&tooltipLeft+parseFloat(hint.style.width)<=1456,'bubble stays inside the city and tutorial area, clear of the simulated browser');
 assert(parseFloat(hint.style.top)-hint.offsetHeight>=280&&parseFloat(hint.style.top)<=776,'bubble stays inside the project vertically');
 if(copy==='Choose Residential.')assert.equal(hint.style.width,'160px','short Residential hint uses its content width');
 assert(input('click',other,()=>{throw Error('unrelated city control was allowed')}).stopped);
 assert(input('contextmenu',map).stopped,'right-click cannot escape the action');
}
function unlocked(step){
 assert.equal(tutorial.cityGuideStep(),step,'completing an action does not advance');
 assert.equal(navigation.children[2].attrs['aria-disabled'],'false');assert(overlay.querySelector('.guide-required-tooltip').hidden);assert(!overlay.classList.contains('guide-needs-action'));
}
blocked(5,'Choose Residential.');
assert.match(overlay.innerHTML,/id="guideCursorCostCutout"[^>]*fill="black"/,'the native cost box has its own clear area in the dimming mask');
cost.hidden=false;
let previewObserver=observers.at(-1);assert.equal(previewObserver.target,cost);
previewObserver.callback();
let costCutout=overlay.querySelector('#guideCursorCostCutout');
assert.deepEqual(costCutout.attrs,{'fill-opacity':'1',x:'797',y:'493',width:'146',height:'110'},'clear area uses the actual box bounds at a scaled app viewport');
costBounds={left:44,top:198,width:172,height:130};previewObserver.callback();
assert.deepEqual(costCutout.attrs,{'fill-opacity':'1',x:'833',y:'467',width:'178',height:'136'},'the clear area follows movement and changing cost breakdown size');
cost.hidden=true;previewObserver.callback();
assert.equal(costCutout.attrs.width,'0');assert.equal(costCutout.attrs.height,'0','leaving a buyable target restores the normal dimming');
costFadeOpacity=.4;previewObserver.callback();
assert.equal(costCutout.attrs.width,'178','the cost preview remains undimmed while its exit fade is visible');
assert.equal(costCutout.attrs['fill-opacity'],'0','the clear area fades out with the box');
costFadeOpacity=0;cost.events.transitionend();
assert.equal(costCutout.attrs.width,'0','fade completion closes the cost cutout');
render();assert(!previewObserver.active,'rebuilding the tutorial disconnects its old cost observer');
const pressedResidential=residential;
input('pointerdown',pressedResidential);input('pointerup',pressedResidential);
assert.equal(residential,pressedResidential,'pointer release preserves the actual button until its click');
assert(!input('click',pressedResidential,()=>{selectedTool='residential'}).stopped,'the full physical click reaches Residential');
assert.equal(stage.children.at(-1).dataset.step,'5','selecting Residential stays on the combined frame');
assert.equal(stage.children.at(-1).querySelector('.guide-next').attrs['aria-disabled'],'true','selection alone keeps Next grey');
blocked(5,'Place your building plan on the highlighted plot first.');
assert.equal(restriction.step,11,'selecting Residential enables real placement in the same frame');
assert(input('click',residential).stopped,'placement targets the map after choosing Residential');
input('pointerup',map,()=>{cells[527].owned=true;cells[527].pending={type:'residential',level:1};bricks=40});unlocked(5);assert(s.plotExplained);
press();render();assert.equal(overlay.dataset.step,'13');assert.equal(focusPlot,527,'construction explanation focuses the actual starter building');assert(cityFrame.inert,'information frames lock the city');assert.equal(navigation.children[2].disabled,true);press();assert.equal(tutorial.cityGuideStep(),13,'Next cannot bypass reading time');
assert.equal(navigation.children[2].textContent,'Next (7s)');advance(3000);assert.equal(navigation.children[2].textContent,'Next (4s)');render();assert.equal(navigation.children[2].disabled,true,'rerender preserves remaining time');
document.hidden=true;advance(5000);assert.equal(navigation.children[2].textContent,'Next (4s)','hidden tabs pause reading time');document.hidden=false;advance(3999);assert.equal(navigation.children[2].disabled,true,'Next stays locked until all 7 seconds pass');advance(1);assert.equal(navigation.children[2].disabled,false);assert.equal(navigation.children[2].attrs['aria-disabled'],'false');assert.match(overlay.querySelector('#bricksGuideText').innerHTML,/under construction/);
assert.match(overlay.querySelector('#bricksGuideText').innerHTML,/^<strong>Important:<\/strong> /);
assert(!roadWarning,'construction explanation hides the road warning');
const comparison=overlay.querySelector('.bricks-guide-card').children.find(x=>x.className==='guide-construction-visual');
assert(comparison,'construction explanation includes before and after visuals');
assert.match(comparison.innerHTML,/<figcaption><strong>Break<\/strong> Planned<\/figcaption>/);
assert.match(comparison.innerHTML,/<figcaption><strong>Study Session<\/strong> Study<\/figcaption>/);
assert.match(comparison.innerHTML,/<figcaption><strong>Break<\/strong> Complete<\/figcaption>/);
assert.equal((comparison.innerHTML.match(/class="guide-construction-arrow"/g)||[]).length,2,'arrows connect all three stages');
assert.match(comparison.innerHTML,/src="assets\/tutorial-study-book.svg\?v=filled-c-page-turn-1"/);

assert.match(comparison.innerHTML,/construction\/grass-residential-1-v0.svg/);
assert.match(comparison.innerHTML,/src="assets\/buildings\/grass-residential-1-v0.svg"/);
cells[527].pending.variant=3;render();
assert.match(overlay.querySelector('.bricks-guide-card').children.find(x=>x.className==='guide-construction-visual').innerHTML,/construction\/grass-residential-1-v3.svg/,'visual matches the house variant placed in the city');

press();assert(s.constructionExplained);render();assert.equal(overlay.dataset.step,'14');assert(roadWarning);assert.equal(focusPlot,527);assert(cityFrame.inert,'the warning explanation comes before city input');
assert.match(overlay.querySelector('#bricksGuideText').innerHTML,/icon means your building needs road access/);
assert(!overlay.querySelector('.bricks-guide-card').children.some(x=>x.className==='guide-construction-visual'),'comparison only appears on the construction explanation');
assert.equal(overlay.querySelector('.bricks-guide-highlight').style.width,'38px','highlight surrounds the warning icon itself');
assert.equal(navigation.children[2].attrs['aria-disabled'],'false','Next advances the warning explanation');
press();assert(s.roadExplained);blocked(9,'Choose Road in the city first.');
const pressedRoad=road;
input('pointerdown',pressedRoad);input('pointerup',pressedRoad);
assert.equal(road,pressedRoad,'pointer release preserves the Road selector until its click');
assert(!input('click',pressedRoad,()=>{selectedTool='road'}).stopped);
assert.equal(stage.children.at(-1).dataset.step,'9','choosing Road stays in the same combined step');
assert.equal(stage.children.at(-1).querySelector('.guide-next').attrs['aria-disabled'],'true','Next stays grey after tool selection');
blocked(9,'Place a road on the highlighted plot first.');assert.equal(restriction.step,12);assert.equal(restriction.index,528);
assert(input('click',road).stopped,'the selected Road step now targets the map');
// Tab transfers between the navigation and the real required control.
overlay.events.keydown({key:'Tab',preventDefault(){},shiftKey:false});assert.equal(document.activeElement,map);
input('keydown',map,()=>{}, {key:'Tab'});assert.equal(document.activeElement,navigation.children[2]);
input('keyup',map,()=>{cells[528].owned=true;cells[528].terrain='road';bricks=15});unlocked(9);press();render();assert.equal(overlay.dataset.step,'8');assert(cityFrame.inert);assert.equal(navigation.children[2].textContent,'Finish tutorial');
press('Guide back');render();assert.equal(overlay.dataset.step,'9');assert.equal(navigation.children[2].attrs['aria-disabled'],'false','completed review steps stay unlocked');assert(cityFrame.inert);press();assert.equal(tutorial.cityGuideStep(),8);
delete cells[527].pending;cells[527].owned=false;selectedTool=null;s.cityTutorialStep=11;s.constructionExplained=false;
render();assert.equal(overlay.dataset.step,'5','old placement-frame saves resume in the combined house step');
input('click',residential,()=>{selectedTool='residential'});render();
input('keydown',map,()=>{}, {key:'Enter'});
input('keyup',map,()=>{cells[527].owned=true;cells[527].pending={type:'residential',level:1};bricks=40});
unlocked(5);press();assert.equal(tutorial.cityGuideStep(),13,'keyboard placement leads directly to the construction explanation on Next');
s.bricksExplained=false;render();assert.equal(overlay.dataset.step,'1');assert.equal(overlay.querySelector('h2').textContent,'Bricks');assert(navigation.children[0].disabled);assert.equal(navigation.children[2].attrs['aria-disabled'],'false');assert(overlay.querySelector('.bricks-guide-action').hidden);
assert.equal((frameDoc.listeners.click??[]).length,0,'changing steps disposes old city listeners');
const css=fs.readFileSync(path.resolve(__dirname,'../public/app.css'),'utf8');assert.match(css,/prefers-reduced-motion:reduce.*guide-needs-action/);assert.match(css,/aria-disabled="true"/);
console.log('PASS: real city targets unlock Next without auto-advance; early Next gives explanatory tooltip and pulse; unrelated input is blocked; keyboard focus, review and information steps work.');

function skipButton(){return navigation.children[1]}
const event={button:0,preventDefault(){},stopPropagation(){}};
let skip=skipButton();
skip.events.click(event);advance(2000);assert.equal(completions,0,'ordinary click cannot skip');
tutorial.handleClick(name=>name==='Guide skip');assert.equal(completions,0,'delegated click cannot skip');
skip.events.pointerdown(event);advance(1499);assert.equal(completions,0);skip.events.pointerup();advance(1);assert.equal(completions,0,'early release cancels');
for(const cancellation of ['pointerleave','pointercancel','lostpointercapture','blur']){skip.events.pointerdown(event);advance(500);skip.events[cancellation]();advance(1500);assert.equal(completions,0,cancellation+' cancels hold');}
skip.events.pointerdown({...event,button:2});advance(1500);assert.equal(completions,0,'secondary click cannot skip');
skip.events.pointerdown(event);advance(750);tutorial.renderBricksGuide();advance(1500);assert.equal(completions,0,'changing steps cancels hold');
({overlay}=render());navigation=overlay.nodes['.bricks-guide-card'].children.find(x=>x.className==='guide-navigation');skip=skipButton();
skip.events.pointerdown(event);advance(1499);assert.equal(completions,0);advance(1);assert.equal(completions,1);assert(s.cityIntroComplete,'full hold completes tutorial');skip.events.pointerup();skip.events.click(event);advance(1500);assert.equal(completions,1,'hold fires only once');
s.cityIntroComplete=false;({overlay}=render());navigation=overlay.nodes['.bricks-guide-card'].children.find(x=>x.className==='guide-navigation');skip=skipButton();
const key={key:'Enter',repeat:false,preventDefault(){}};
skip.events.keydown(key);advance(500);skip.events.keyup(key);advance(1500);assert.equal(completions,1,'early keyboard release cancels');
skip.events.keydown({...key,key:' '});advance(1000);skip.events.keydown({...key,key:' ',repeat:true});advance(500);assert.equal(completions,2,'keyboard hold works without repeat restart');
console.log('PASS: Skip tutorial requires a full 1.5-second pointer or keyboard hold; release, exit, blur and rerender cancel; ordinary clicks never skip.');

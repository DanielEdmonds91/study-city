const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ctx={};for(const file of ['app-state','study-session','app-view'])vm.runInNewContext(fs.readFileSync('public/'+file+'.js','utf8'),ctx);
const C=ctx.StudyCityControllers,s=C.appState().initialState();let completions=0;
const session=C.studySession({s,game:()=>({creditBricks(){},completeStudyBlock(){completions++;}}),nextRate:()=>2,route:(state,open=true)=>{s.state=state;s.panelOpen=open},captureNotes(){},render(){},update(){},isStudyPage:()=>true,isResetting:()=>false});
session.startConfiguredStudy();session.finishStudy();assert.equal(s.cityFrom,'Break');assert.equal(s.panelOpen,false);session.tickSeconds(1);assert.equal(s.breakLeft,295,'countdown visibly starts on the first tick');session.reopen();session.tickSeconds(2);assert.equal(s.breakLeft,285,'building does not pause the break');session.minimise();assert.equal(s.breakLeft,285);assert.equal(s.state,'City');session.reopen();assert.equal(s.cityFrom,'Break');session.tickSeconds(57);assert.equal(s.state,'Return');assert.equal(s.cityFrom,null);assert.equal(s.panelOpen,true);assert.equal(s.breakLeft,0);s.page='YouTube';session.minimise();session.tickSeconds(60);assert.equal(s.cityFrom,'Extended');assert.equal(s.panelOpen,false,'dismissed reminder expiry preserves visibility');assert.equal(completions,1);session.reopen();session.handleClick({has:n=>n==='Done',contains:()=>false});assert.equal(s.state,'Study');assert.equal(s.rate,1);
Object.assign(s,{state:'City',cityFrom:'Intro',breakLeft:300});session.tickSeconds(100);assert.equal(s.breakLeft,300,'initial planning has no break timer');
const template=fs.readFileSync('public/design-templates.js','utf8'),setup=fs.readFileSync('public/setup-controls.js','utf8'),viewSource=fs.readFileSync('public/app-view.js','utf8');
assert(template.includes('Study session duration'));assert(!template.includes('>· Paused<'));assert(setup.includes('Study in focused study sessions, with a break in between sessions.'));assert(!viewSource.includes('Make it yours.'));
const citySource=fs.readFileSync('public/city.html','utf8');
assert(citySource.includes('<aside id="cityWelcome" class="city-first-build-copy" role="status" hidden><p>Make it yours. Spend a little time planning your city, then continue when you’re ready.</p></aside>'));
assert(citySource.indexOf('id="cityWelcome"') > citySource.indexOf('id="playArea"'));
assert(citySource.indexOf('id="cityWelcome"') < citySource.indexOf('id="mapSurface"'));
assert(!fs.readFileSync('public/app.css','utf8').includes('.city-first-build-copy'));
for(const city of [true,false]){
 Object.assign(s,{state:city?'City':'Break',cityFrom:'Break',breakLeft:245,panelOpen:true});
 const timer={textContent:'05:00'},pause={},toolbarText={textContent:'25m'},button={classList:{add(){}},setAttribute(){},querySelector:()=>countdown},countdown={textContent:''};
 const done={style:{},setAttribute(){},querySelectorAll:()=>[{textContent:'Return to break'}]};
 const panel={style:{left:'768px'},querySelectorAll:()=>[]};
 const view=C.appView({s,T:{},surface:{firstElementChild:{children:[panel]}},cityFrame:{},one:n=>n==='Done'?done:n==='Break timer'?{querySelectorAll:()=>[timer]}:null,all:n=>n==='Paused'?[pause]:[],named:n=>n==='Toolbar timer'?[{querySelectorAll:()=>[toolbarText]}]:n==='Reopen Study City'?[button]:[],label(){},game:()=>null,screenKeys:{},fmt:n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0'),captureNotes(){},setupBrowser(){},setupInputs(){},renderPopup(){},scheduleSave(){},renderBricksGuide(){}});
 view.render();if(city)assert.equal(timer.textContent,'04:05');assert.equal(toolbarText.textContent,'04:05');assert.equal(countdown.textContent,'04:05');assert.equal(pause.hidden,true);
}
console.log('PASS: immediate and uninterrupted break, city/extension countdowns, automatic reminder on expiry while building, and exact setup/intro copy.');

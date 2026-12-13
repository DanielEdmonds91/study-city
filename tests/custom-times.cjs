const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {DatabaseSync}=require('node:sqlite');
const root=path.resolve(__dirname,'..');
const source=require('./helpers/source.cjs').appSource();
const initialGame=()=>({bricks:25,infiniteBricks:false,blocks:0,maxLevel:3,cells:Array.from({length:64},(_,i)=>({r:Math.floor(i/8),c:i%8,owned:i===27,terrain:'blank',building:null,pending:null}))});
function app(fetch){
 const gameState=initialGame(),game={select:i=>gameState.selectedPlot=i,chooseTerrain:terrain=>gameState.cells[27].terrain=terrain,snapshot:()=>gameState,exportState:()=>gameState,restoreState:state=>{Object.assign(gameState,state);return true},creditBricks:n=>gameState.bricks+=n,completeStudyBlock:()=>gameState.blocks++};
 const element=()=>({style:{},addEventListener(){},querySelectorAll(){return []},setAttribute(){},removeAttribute(){}});
 const elements=Object.fromEntries(['screenSurface','stage','cityFrame','popupLayer','resetPrototype'].map(id=>[id,element()]));elements.cityFrame.contentWindow={studyCity:game};
 const ctx={window:{FIGMA_TEMPLATES:{}},document:{getElementById:id=>elements[id],addEventListener(){}},performance:{now:()=>0},innerWidth:1512,innerHeight:982,addEventListener(){},setInterval(){},setTimeout(){},clearTimeout(){},URL,fetch};
 vm.runInNewContext(source.replace('render();loadSave();',`render=()=>{};renderBricksGuide=()=>{};update=()=>{};durationAppearance=()=>{};window.test={s,click,tickSeconds,setDuration,updateCustomDuration,durationsReady,parseCustomDuration,savePayload,loadSave};`),ctx);
 const api=ctx.window.test;api.chooseTerrain=terrain=>gameState.cells[27].terrain=terrain;api.press=(name,data={})=>{const target={dataset:{name,...data},parentElement:elements.stage,closest(){return this},matches(){return false}};api.click({target});};api.next=()=>api.press('Screen actions/Start');return api;
}
(async()=>{
 const {validSave}=await import(path.join(root,'server/validation.js'));
 const {default:worker}=await import(path.join(root,'server/index.js'));
 const sql=new DatabaseSync(':memory:');sql.exec(fs.readFileSync(path.join(root,'drizzle/0000_chief_boomerang.sql'),'utf8'));
 const DB={prepare(text){const q=sql.prepare(text);return{bind(...args){return{async first(){return q.get(...args)},async run(){return q.run(...args)}}}}}};
 const fetch=(url,options={})=>worker.fetch(new Request('https://study.test'+url,options),{DB});
 try{
  const a=app(fetch),s=a.s;
  for(const input of ['', '0','-1','1.5','1000','1e2','Infinity','abc'])assert.equal(a.parseCustomDuration(input),null,input);
  for(const n of [1,7,20,25,30,37,999])assert.equal(a.parseCustomDuration(String(n)),n);
  for(const n of [0,-1,1.5,1000,NaN,Infinity])assert.equal(a.setDuration('study',n,true),false);
  for(const [kind,values]of [['study',[20,25,30]],['break',[5,10,15]]])for(const value of values){a.setDuration(kind,value);assert.equal(s[kind+'Duration'],value);assert.equal(s[kind+'Custom'],false);}
  // Tutorial interaction has its own real-city integration suite. Start this
  // duration/API suite at the website setup boundary, including saved setup.
  Object.assign(s,{state:'Setup',cityIntroComplete:true,cityIntroStarted:true,bricksExplained:true,plotExplained:true});
  const setupSave=a.savePayload();assert(validSave(setupSave));
  const resumeSetup=app(async()=>({ok:true,json:async()=>({save:setupSave})}));await resumeSetup.loadSave();assert.equal(resumeSetup.s.state,'Setup');
  s.websites.push('docs.google.com');a.next();
  assert(a.updateCustomDuration('study','42'));assert.equal(s.studyDuration,42);
  assert(!a.updateCustomDuration('study',''));assert(!a.durationsReady());a.next();assert.equal(s.state,'SetupTimes');
  assert(!a.updateCustomDuration('study','1000'));a.next();assert.equal(s.state,'SetupTimes');
  a.setDuration('study',25);assert(a.durationsReady());assert.equal(s.studyDraft,null);
  assert(a.updateCustomDuration('study','37'));assert(a.updateCustomDuration('break','7'));assert(a.durationsReady());
  a.press('Setup back');a.next();assert.equal(s.studyDuration,37);assert.equal(s.breakDuration,7);assert.equal(s.studyCustom,true);
  a.next();assert.equal(s.studyLeft,2220);assert.equal(s.breakLeft,420);assert.equal(s.state,'Study');a.press('Minimise');
  a.tickSeconds(37);assert.equal(s.state,'City');assert.equal(s.lastEarned,370);
  a.press('Toolbar timer');a.press('Reward continue');a.tickSeconds(7*12);assert.equal(s.state,'Return');assert.equal(s.cityFrom,null);assert.equal(s.panelOpen,true);assert.equal(s.reminderLeft,60);a.press('Return');assert.equal(s.studyLeft,2220);assert.equal(s.rate,2);
  const payload=a.savePayload();assert(validSave(payload));
  for(const n of [1,20,37,999])assert(validSave({...payload,settings:{...payload.settings,studyDuration:n,breakDuration:n}}));
  for(const n of [0,-1,1.5,1000,NaN,Infinity,'25',null])for(const kind of ['studyDuration','breakDuration'])assert(!validSave({...payload,settings:{...payload.settings,[kind]:n}}));
  const old={...payload,settings:{...payload.settings}};delete old.settings.studyCustom;delete old.settings.breakCustom;assert(validSave(old),'older saves remain valid');
  const response=await fetch('/api/save',{method:'PUT',headers:{Origin:'https://study.test','Content-Type':'application/json'},body:JSON.stringify(payload)});assert.equal(response.status,200);
  const b=app(fetch);await b.loadSave();assert.equal(b.s.studyDuration,37);assert.equal(b.s.breakDuration,7);assert.equal(b.s.studyCustom,true);assert.equal(b.s.breakCustom,true);assert.equal(b.s.state,'Ended');
  b.press('Restart');assert.equal(b.s.studyDuration,25);assert.equal(b.s.breakDuration,5);assert.equal(b.s.studyCustom,false);
  console.log('PASS: all presets, custom validation, Back persistence, 37/7 timer cycles, SQLite save/reload, older saves, restart defaults.');
 }finally{sql.close();}
})();

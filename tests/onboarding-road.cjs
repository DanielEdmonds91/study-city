// Integration regression: real onboarding clicks + real city rules and Residential button.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..'),html=require('./helpers/source.cjs').citySource();
const source=require('./helpers/source.cjs').cityParts(false).source;
const completion=require('./helpers/source.cjs').cityParts().completion;
const gameSource=require('./helpers/source.cjs').cityParts().game;
const nodes={};
function node(id){return nodes[id]??={style:{},classList:{remove(){},toggle(){}},getContext:()=>({}),getBoundingClientRect:()=>({left:0,top:0,width:328,height:512}),querySelector(){return null},querySelectorAll(){return []}};}
const city={embedded:true,$:node,clearTimeout(){},window:{},document:{documentElement:{classList:{contains(){return false}}}}};
vm.runInNewContext(fs.readFileSync(path.join(root,'public/city-map.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'public/city-rules.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'public/building-assets.js'),'utf8')+'\n'+source+'\n'+completion+'\nrender=()=>{};draw=()=>{};toast=()=>{};'+gameSource+';window.game=game;window.details=details;setup();',city);
const g=city.window.game;
const element=()=>({style:{},setAttribute(){},removeAttribute(){},addEventListener(){},querySelectorAll(){return []}});
const elements=Object.fromEntries(['screenSurface','stage','cityFrame','popupLayer','resetPrototype'].map(id=>[id,element()]));
elements.cityFrame.contentWindow={studyCity:g};elements.cityFrame.getBoundingClientRect=()=>({left:0,top:0,right:328,bottom:512});
const app={window:{FIGMA_TEMPLATES:{}},document:{getElementById:id=>elements[id],addEventListener(){}},performance:{now:()=>0},innerWidth:1512,innerHeight:982,fetch:async()=>({ok:true,json:async()=>({save:app.saved})}),addEventListener(){},setInterval(){},URL};
const appSource=require('./helpers/source.cjs').appSource();
vm.runInNewContext(appSource.replace('render();loadSave();',`render=()=>{};renderBricksGuide=()=>{};update=()=>{};window.test={s,click,cityGuideStep,cityGuideCopy,guideContextMenu,guideBrickText,savePayload,loadSave,bricksGuideActive,cityIntroLayoutActive};`),app);
const {s,click,cityGuideStep,guideContextMenu,savePayload}=app.window.test;
function rightClick(){let prevented=false;const event={target:{closest:()=>null},clientX:200,clientY:200,preventDefault(){prevented=true}};guideContextMenu(event);assert(prevented,"right-click anywhere over the map is handled by the tutorial");guideContextMenu(event);}
function navigate(name,data={}){const target={dataset:{name,...data},parentElement:elements.stage,closest(){return this},matches(){return false}};click({target});}
function press(name,data={}){
 const step=cityGuideStep();
 if(name==='Guide residential choice'||name==='Guide road choice'){
  g.choosePaintTool(name==='Guide residential choice'?'residential':'road');
  assert.equal(cityGuideStep(),step,'choosing a real tool does not advance');
  return;
 }
 if(name==='Plot guide continue'&&[5,11,9,12].includes(step)){
  if([5,11].includes(step)&&!g.snapshot().plots[527].planned&&!g.snapshot().plots[527].building)g.paintPlots('residential',[527]);
  if([9,12].includes(step)&&g.snapshot().plots[528].terrain!=='road')g.paintPlots('road',[528]);
  assert.equal(cityGuideStep(),step,'real placement unlocks Next without advancing');
  return navigate('Guide next');
 }
 return navigate(name,data);
}
function blockedNext(step){const before=JSON.stringify(g.exportState());navigate('Guide next');assert.equal(cityGuideStep(),step);assert.equal(JSON.stringify(g.exportState()),before,'Next never purchases or selects on behalf of the player');}
press('Setup');assert.equal(g.snapshot().bricks,80);assert.equal(g.snapshot().plots[527].owned,false);
const unclaimedSave=savePayload();assert(g.restoreState(unclaimedSave.game));press('Setup');assert.equal(g.snapshot().bricks,80,'no repeated allowance');
assert.equal(cityGuideStep(),1);press('Plot guide continue');assert.equal(g.snapshot().bricks,80);
press('Bricks guide continue');blockedNext(5);assert.equal(cityGuideStep(),5,'select tool first');rightClick();assert.equal(cityGuideStep(),5,'right click is unnecessary');
press('Guide residential choice');blockedNext(5);assert.equal(cityGuideStep(),5);assert.equal(g.snapshot().bricks,80);assert.equal(g.snapshot().plots[527].owned,false,'selection buys nothing');assert.equal(g.snapshot().plots[527].planned,null);
assert(g.restoreState(savePayload().game));assert.equal(cityGuideStep(),5,'reload returns to choosing a tool');press('Guide residential choice');press('Plot guide continue');assert.equal(cityGuideStep(),13);assert.equal(g.snapshot().bricks,20,'one click buys land and plans house: 20 + 40');assert(g.snapshot().plots[527].owned);assert.equal(g.snapshot().plots[527].planned.type,'residential');
assert(g.hasBlockedPlans());g.completeStudyBlock();assert.equal(g.snapshot().plots[527].building,null);assert(g.snapshot().plots[527].planned);
press('Guide finish');press('Done');assert.equal(s.state,'City','unfinished tutorial cannot advance');
assert(g.restoreState(savePayload().game));s.state='Onboarding';press('Setup');assert.equal(g.snapshot().bricks,20);assert.equal(cityGuideStep(),13,'resume at construction explanation');const beforeExplanation=JSON.stringify(g.exportState());press('Guide next');assert.equal(cityGuideStep(),14);const beforeRoadExplanation=JSON.stringify(g.exportState());press('Guide next');assert.equal(cityGuideStep(),9);assert.equal(JSON.stringify(g.exportState()),beforeRoadExplanation);assert.equal(JSON.stringify(g.exportState()),beforeExplanation,'acknowledging the explanation changes no city resources');assert.equal(savePayload().settings.constructionExplained,true);
blockedNext(9);press('Guide road choice');blockedNext(9);assert.equal(cityGuideStep(),9);assert.equal(g.snapshot().bricks,20);assert.equal(g.snapshot().plots[528].owned,false,'road tool selection buys nothing');
const roadSelectionSave=savePayload();s.cityTutorialStep=12;assert(g.restoreState(roadSelectionSave.game));assert.equal(cityGuideStep(),9,'legacy road placement saves resume in the combined road step');press('Guide road choice');blockedNext(9);
press('Plot guide continue');assert.equal(cityGuideStep(),8);assert.equal(g.snapshot().bricks,0);assert(g.snapshot().plots[528].owned);assert.equal(g.snapshot().plots[528].terrain,'road');assert.equal(g.hasBlockedPlans(),false);
assert(g.restoreState(savePayload().game));assert.equal(cityGuideStep(),8);assert.equal(s.state,'City');assert.equal(s.cityIntroComplete,false);assert.equal(savePayload().settings.cityIntroAwaitingContinue,true);
const tutorialSnapshot=g.exportState();tutorialSnapshot.bricks+=500;const tutorialCity=JSON.stringify(tutorialSnapshot);press('Done');assert.equal(s.state,'City');press('Guide finish');assert.equal(s.state,'City','Finish dismisses tutorial without navigation');assert.equal(s.cityIntroComplete,true);assert.equal(app.window.test.bricksGuideActive(),false);press('Reward continue');press('Done');assert.equal(s.state,'Setup','normal bottom button opens setup');assert.equal(JSON.stringify(g.exportState()),tutorialCity,'finishing the tutorial and entering study setup preserve the entire city');
g.completeStudyBlock();assert.equal(g.snapshot().plots[527].building.type,'residential');
const copy=app.window.test.cityGuideCopy;for(const step of [1,5,11,13,14,9,12,8]){assert(!/right-click|radial/i.test(JSON.stringify(copy(step))));assert.equal(copy(step).study,'');}assert.match(copy(11).text,/building plan on a plot/);assert.doesNotMatch(copy(11).text,/study session/);assert.match(copy(13).text,/planned your first building/);assert.match(copy(13).text,/stays under construction until you complete a study session/);assert.match(copy(5).action,/only differ visually/);assert.match(app.window.test.guideBrickText('bricks'),/assets\/bricks.svg/);
console.log('PASS: tool first, atomic land + house, atomic land + road, no selection charge, resume, affordability, study completion and two-click setup handoff.');

// Automatic street frontage on every side, plus connected junctions.
const rules=city.StudyCityRules;
for(const [road,expected,blocked]of [[528,[0,2],3],[526,[0,2],1],[495,[1,3],2],[559,[1,3],0]]){
 g.reset();g.setBalance(200);g.chooseTerrain('grass',527);g.act('build',527,'residential');g.act('buy',road);g.chooseTerrain('road',road);
 assert.equal(JSON.stringify(rules.roadDirections(road,g.exportState().cells)),JSON.stringify(expected));
 assert(!rules.roadDirections(road,g.exportState().cells).includes(blocked),'no road end points into the planned house');
 g.completeStudyBlock();assert.equal(g.snapshot().plots[527].building.type,'residential');
 assert.equal(JSON.stringify(rules.roadDirections(road,g.exportState().cells)),JSON.stringify(expected),'same frontage after construction');
}
g.reset();g.setBalance(300);g.chooseTerrain('grass',527);g.act('build',527,'residential');g.act('buy',528);g.chooseTerrain('road',528);g.act('buy',529);g.chooseTerrain('road',529);
assert.equal(JSON.stringify(rules.roadDirections(528,g.exportState().cells)),JSON.stringify([0,1,2]),'T junction connects to the next road while keeping a side towards the house');
console.log('PASS: road automatically runs alongside houses in all four directions and connects at junctions.');



(async()=>{
 const {validSave}=await import(path.join(root,'server/validation.js'));assert(validSave(unclaimedSave));const invalidCursor=JSON.parse(JSON.stringify(unclaimedSave));invalidCursor.settings.cityTutorialStep=99;assert(!validSave(invalidCursor));const legacyCursor=JSON.parse(JSON.stringify(unclaimedSave));delete legacyCursor.settings.cityTutorialStep;assert(validSave(legacyCursor));const orphan=JSON.parse(JSON.stringify(unclaimedSave));orphan.game.cells[528].owned=true;assert(!validSave(orphan));assert(!g.restoreState(orphan.game));
 g.reset();Object.assign(s,{state:'Onboarding',cityIntroStarted:false,cityIntroComplete:false,tutorialRewardClaimed:false,pendingReward:null,bricksExplained:false,plotExplained:false,constructionExplained:false,roadExplained:false,cityIntroPending:true});press('Setup');
 for(const name of ['Bricks guide continue','Guide residential choice','Plot guide continue','Guide construction understood','Guide road understood','Guide road choice','Plot guide continue'])press(name);
 assert.equal(cityGuideStep(),8);assert.equal(g.snapshot().bricks,0);assert(validSave(savePayload()));
 app.saved=savePayload();await app.window.test.loadSave();assert.equal(s.state,'City');assert.equal(cityGuideStep(),8);press('Guide finish');app.saved=savePayload();await app.window.test.loadSave();assert.equal(s.state,'City');assert.equal(s.cityIntroComplete,true);press('Reward continue');press('Done');assert.equal(s.state,'Setup');
 // Save/reload before and after acknowledging the new explanation.
 g.reset();Object.assign(s,{state:'Onboarding',cityIntroStarted:false,cityIntroComplete:false,tutorialRewardClaimed:false,pendingReward:null,bricksExplained:false,plotExplained:false,constructionExplained:false,roadExplained:false,cityIntroPending:true});press('Setup');
 for(const name of ['Bricks guide continue','Guide residential choice','Plot guide continue'])press(name);
 assert.equal(cityGuideStep(),13);const plannedCity=JSON.stringify(g.exportState());assert.equal(savePayload().settings.constructionExplained,false);assert(validSave(savePayload()));
 app.saved=savePayload();await app.window.test.loadSave();press('Setup');assert.equal(cityGuideStep(),13);assert.equal(JSON.stringify(g.exportState()),plannedCity);
 const legacyExplanation=savePayload();delete legacyExplanation.settings.constructionExplained;assert(validSave(legacyExplanation));app.saved=legacyExplanation;await app.window.test.loadSave();press('Setup');assert.equal(cityGuideStep(),13,'legacy unfinished plans also get the explanation');
 const invalidExplanation=savePayload();invalidExplanation.settings.constructionExplained='yes';assert(!validSave(invalidExplanation),'acknowledgment must be a boolean');
 press('Guide next');assert.equal(cityGuideStep(),14);assert.equal(savePayload().settings.roadExplained,false);app.saved=savePayload();await app.window.test.loadSave();press('Setup');assert.equal(cityGuideStep(),14,'road warning explanation survives reload');const invalidRoadExplanation=savePayload();invalidRoadExplanation.settings.roadExplained='yes';assert(!validSave(invalidRoadExplanation),'road acknowledgment must be a boolean');press('Guide next');assert.equal(savePayload().settings.roadExplained,true);assert.equal(cityGuideStep(),9);app.saved=savePayload();await app.window.test.loadSave();press('Setup');assert.equal(cityGuideStep(),9,'acknowledged explanation does not repeat after reload');assert.equal(JSON.stringify(g.exportState()),plannedCity);
 press('Guide back');assert.equal(cityGuideStep(),14);press('Guide back');assert.equal(cityGuideStep(),13);press('Guide next');assert.equal(cityGuideStep(),14);press('Guide next');assert.equal(cityGuideStep(),9);assert.equal(JSON.stringify(g.exportState()),plannedCity,'reviewing the new frame does not reapply the plan');
 // Legacy partially bought tutorials resume without another land charge.
 g.reset();g.prepareStarterPurchase();g.setBalance(105);g.buyPlots([527]);Object.assign(s,{state:'City',cityFrom:'Intro',panelOpen:true,cityIntroComplete:false,bricksExplained:true,constructionExplained:false,roadExplained:false,cityTutorialStep:null});
 assert.equal(cityGuideStep(),5);press('Guide residential choice');press('Plot guide continue');assert.equal(g.snapshot().bricks,45);press('Guide construction understood');press('Guide road understood');g.buyPlots([528]);press('Guide road choice');press('Plot guide continue');assert.equal(g.snapshot().bricks,25);
 console.log('PASS: fresh and legacy tutorial saves, completion reload, and already-owned land is not charged twice.');

 const steps=['Bricks guide continue','Guide residential choice','Plot guide continue','Guide construction understood','Guide road understood','Guide road choice','Plot guide continue'];
 function freshGuide(){g.reset();Object.assign(s,{state:'Onboarding',cityIntroStarted:false,cityIntroComplete:false,tutorialRewardClaimed:false,pendingReward:null,bricksExplained:false,plotExplained:false,constructionExplained:false,roadExplained:false,cityIntroPending:true});press('Setup');assert.equal(cityGuideStep(),1);}
 // Skip from every stage completes the same paid setup, without a simulated study session.
 for(let prefix=0;prefix<=steps.length;prefix++){
  freshGuide();for(const name of steps.slice(0,prefix))press(name);
  const studyLeft=s.studyLeft,blocks=g.exportState().blocks;
  press('Guide skip');assert(!s.cityIntroComplete,'a click cannot bypass the hold');
  press('Guide skip confirmed');assert.equal(s.state,'City');assert.equal(s.cityIntroComplete,true);assert(!app.window.test.bricksGuideActive());
  assert.equal(g.snapshot().bricks,500,'skip pays for missing land/building and receives the one-time 500 brick gift');assert.equal(g.snapshot().plots[527].building.type,'residential');assert.equal(g.snapshot().plots[527].planned,null);assert.equal(g.snapshot().plots[528].terrain,'road');assert.equal(g.exportState().blocks,blocks,'skip does not record a study session');assert.equal(s.studyLeft,studyLeft);assert(validSave(savePayload()));
  const finished=JSON.stringify(g.exportState());press('Guide skip confirmed');assert.equal(JSON.stringify(g.exportState()),finished,'repeated skip cannot charge again');
 }
 app.saved=savePayload();await app.window.test.loadSave();assert.equal(s.state,'City');assert(s.cityIntroComplete);assert.equal(g.snapshot().plots[527].building.type,'residential');
 // Review all previous steps and replay their targets without buying anything twice.
 freshGuide();for(const name of steps)press(name);const beforeReview=JSON.stringify(g.exportState());
 for(const step of [9,14,13,5,1]){press('Guide back');assert.equal(cityGuideStep(),step);assert.equal(JSON.stringify(g.exportState()),beforeReview);}
 press('Guide back');assert.equal(cityGuideStep(),1);for(const [name,step]of steps.map((name,i)=>[name,[5,5,13,14,9,9,8][i]])){press(name);assert.equal(cityGuideStep(),step);assert.equal(JSON.stringify(g.exportState()),beforeReview,'review does not reapply paid actions');}
 press('Guide back');press('Guide skip confirmed');assert(s.cityIntroComplete);assert.equal(g.snapshot().bricks,500);assert.equal(g.snapshot().plots[527].building.type,'residential');
 // Only the tutorial house is completed; other queued construction is left for study.
 freshGuide();for(const name of steps)press(name);g.creditBricks(100);g.paintPlots('residential',[559]);g.paintPlots('road',[560]);const balance=g.snapshot().bricks;
 press('Guide skip confirmed');assert.equal(g.snapshot().bricks,balance+500);assert.equal(g.snapshot().plots[527].building.type,'residential');assert(g.snapshot().plots[559].planned);assert.equal(g.snapshot().plots[559].building,null);assert.equal(g.exportState().blocks,0);
 console.log('PASS: Back preserves purchases; Skip completes tutorial projects from every stage, survives reload and preserves study progress and other plans.');
 freshGuide();press('Bricks guide continue');
 for(const name of steps.slice(1))press(name);assert.equal(cityGuideStep(),8);
 assert.equal(g.snapshot().bricks,0);assert.equal(g.snapshot().plots[527].planned.type,'residential');assert.equal(g.snapshot().plots[528].terrain,'road');
 press('Guide back');assert.equal(cityGuideStep(),9);press('Guide next');assert.equal(cityGuideStep(),8);assert.equal(g.snapshot().bricks,0,'Next on a reviewed step does not charge twice');press('Guide finish');assert(s.cityIntroComplete);
 console.log('PASS: real city actions unlock Next without advancing; Next only navigates and cannot bypass an unfinished action.');
})();

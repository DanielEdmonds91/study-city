const {chromium} = require(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES ? process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES + '/playwright' : 'playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),http=require('node:http');
const {DatabaseSync}=require('node:sqlite');
const root=path.resolve(__dirname,'..');

(async()=>{
 const {default:worker}=await import(path.join(root,'server/index.js'));
 const sql=new DatabaseSync(':memory:');sql.exec(fs.readFileSync(path.join(root,'drizzle/0000_chief_boomerang.sql'),'utf8'));
 const DB={prepare(text){const q=sql.prepare(text);return{bind(...args){return{async first(){return q.get(...args)},async run(){return q.run(...args)}}}}}};
 let failSave=false,failLoad=false,delayLoad=0,delaySave=0,saving=false;
 const env={DB,ASSETS:{async fetch(request){const pathname=new URL(request.url).pathname;const file=path.join(root,'public',pathname==='/'?'index.html':pathname);try{return new Response(fs.readFileSync(file),{headers:{'Content-Type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.ttf':'font/ttf','.woff2':'font/woff2'})[path.extname(file)]||'application/octet-stream'}})}catch{return new Response('Not found',{status:404})}}}};
 const server=http.createServer(async(req,res)=>{const chunks=[];for await(const c of req)chunks.push(c);const url='http://127.0.0.1:'+server.address().port+req.url;if(req.url==='/api/save'&&req.method==='GET'&&delayLoad)await new Promise(r=>setTimeout(r,delayLoad));if(req.url==='/api/save'&&req.method==='PUT'&&delaySave){saving=true;await new Promise(r=>setTimeout(r,delaySave));saving=false;}const response=req.url==='/api/save'&&(failSave&&req.method==='PUT'||failLoad&&req.method==='GET')?new Response('{}',{status:503}):await worker.fetch(new Request(url,{method:req.method,headers:req.headers,...(['GET','HEAD'].includes(req.method)?{}:{body:Buffer.concat(chunks)})}),env);res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.STUDY_CITY_CHROME||'/workspace/scratch/43976d80fb4e/chrome-test/chrome-headless-shell-linux64/chrome-headless-shell',args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1512,height:982}});await page.addInitScript(()=>window.setInterval=()=>0);
 const errors=[],missing=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()===404)missing.push(r.url())});
 const click=name=>page.locator(`[data-name="${name}"]`).first().click();
 const action=part=>page.locator(`[data-name*="Screen actions/${part}"]`).first().click();
 const snap=()=>page.evaluate(()=>studyCityApp.snapshot());
 const state=async v=>assert.equal((await snap()).state,v);
 const advance=n=>page.evaluate(n=>studyCityApp.advance(n),n);
 const ready=()=>page.waitForFunction(()=>window.studyCityApp?.snapshot().game&&!document.getElementById('stage').hasAttribute('aria-busy'));
 const frame=page.frameLocator('#cityFrame');
 const game=(method,...args)=>page.evaluate(({method,args})=>document.getElementById('cityFrame').contentWindow.studyCity[method](...args),{method,args});
 try{
  await page.goto(origin);await ready();
  const reset=page.locator('#resetPrototype');assert(await reset.isVisible());
  await click('Setup');
  await page.locator('input.website-input').fill('library.aut.ac.nz');await page.locator('input.website-input').press('Enter');
  await page.locator('input.website-input').fill('docs.google.com');await page.locator('input.website-input').press('Enter');
  await action('Start');await state('SetupTimes');await page.locator('[data-duration="30"]').click();await page.locator('[data-duration="10"]').click();await action('Start');
  const done=page.locator('[data-name="Done"]');
  assert.equal(await done.innerText(),'Start studying');
  await frame.locator('#infiniteBricks').check();await game('select',27);await frame.locator('[data-terrain=grass]').click();await game('select',27);await frame.locator('[data-building=residential]').click();await frame.locator('[data-plan]').click();
  await click('Done');await click('Close explainer');await click('Minimise');await click('Skip ahead');
  assert.equal(await done.innerText(),'Start my break');
  await click('Done');await action('Edit city');
  assert.equal(await done.innerText(),'Return to break');
  await click('Done');await click('Skip ahead');await action('Edit city');
  assert.equal(await done.innerText(),'Back to break reminder');
  await click('Done');await click('Return');await advance(1);
  const doc=page.locator('[data-name="Document page"]');await doc.fill('RESET SHOULD CLEAR THIS');await click('YouTube tab');await click('Skip ahead');await state('Warning');
  await page.waitForTimeout(600);
  delaySave=500;await game('creditBricks',100);await page.waitForTimeout(400);assert(saving,'old save must be in flight');
  await reset.click();await page.waitForFunction(()=>!document.getElementById('resetPrototype').disabled);delaySave=0;
  async function clean(){const s=await snap();assert.equal(s.state,'Onboarding');assert.equal(s.balance,25);assert.equal(s.infinite,false);assert.equal(s.rate,1);assert.equal(s.studyDuration,25);assert.equal(s.breakDuration,5);assert.equal(s.studyLeft,1500);assert.equal(s.breakLeft,300);assert.equal(s.reminderLeft,60);assert.equal(s.earned,0);assert.equal(s.cityIntroPending,true);assert.equal(s.tutorial,true);assert.deepEqual(s.counted,[]);assert.deepEqual(s.tabs,['Study','YouTube']);assert.deepEqual(s.websites,[]);assert.equal(s.page,'Study');assert.equal(s.game.studyBlocks,0);assert.equal(s.game.plots.filter(p=>p.owned).length,1);assert(s.game.plots.every(p=>!p.building&&!p.planned));assert.equal(s.game.plots[27].terrain,'blank');assert(!s.notes?.includes('RESET SHOULD CLEAR THIS'));}
  await clean();let saved=(await (await fetch(origin+'/api/save')).json()).save;assert.equal(saved.settings.configured,false);assert.equal(saved.game.bricks,25);assert(!saved.notes?.includes('RESET SHOULD CLEAR THIS'));
  await page.reload();await ready();await clean();
  await click('Setup');assert(await page.locator('[data-name*="Screen actions/Start"]').first().isDisabled());await page.locator('input.website-input').fill('docs.google.com');await page.locator('input.website-input').press('Enter');await action('Start');await state('SetupTimes');await action('Start');await state('City');assert(await reset.isVisible());await reset.click();await page.waitForFunction(()=>!document.getElementById('resetPrototype').disabled);await clean();
  failSave=true;await reset.click();await page.waitForFunction(()=>!document.getElementById('resetPrototype').disabled);assert(await page.locator('#saveError').isVisible());failSave=false;await page.locator('#saveError button').click();await page.waitForFunction(()=>!document.getElementById('saveError'));await clean();
  for(const size of [{width:999,height:731},{width:390,height:844}]){await page.setViewportSize(size);assert(await reset.isVisible());const b=await reset.boundingBox();assert(b.x>=0&&b.y>=0&&b.x+b.width<=size.width&&b.y+b.height<=size.height);}
  assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);console.log('PASS: full reset from warning and city, defaults and notes cleared, in-flight old save handled, reload stays reset, failed save retries, visible desktop/mobile control.');
 }finally{await browser.close();await new Promise(r=>server.close(r));sql.close();}
})();

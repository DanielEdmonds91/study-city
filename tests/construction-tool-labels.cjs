'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');const source=fs.readFileSync(path.join(root,'public/city.js'),'utf8'),html=fs.readFileSync(path.join(root,'public/city.html'),'utf8');
const tools={};let locked=false;const context={document:{documentElement:{}},$:()=>tools,TYPES:{residential:{name:'Residential'},commercial:{name:'Commercial'},industrial:{name:'Industrial'}},studying:false,paintTool:null,cameraLocked:()=>locked};
vm.runInNewContext(source.slice(source.indexOf('  function toolIcon('),source.indexOf('  function stopPainting(')),context);
const expected=[['residential','Residential'],['commercial','Commercial'],['industrial','Industrial'],['road','Road'],['demolish','Demolish']];
for(const selected of [null,...expected.map(x=>x[0])]){context.paintTool=selected;context.renderBuildTools();assert.equal((tools.innerHTML.match(/<button /g)||[]).length,5);for(const[type,name]of expected){const button=tools.innerHTML.match(new RegExp(`<button[^>]+data-tool="${type}"[^>]*>.*?</button>`))[0];assert(button.includes(`aria-label="${name}"`));assert(button.includes(`<span class="build-tool-label">${name}</span>`));assert(button.includes(`aria-pressed="${selected===type}"`));assert(button.includes('aria-hidden="true"'));}}
locked=true;context.renderBuildTools();assert.match(tools.innerHTML,/<button[^>]+data-tool="demolish"[^>]*disabled/);assert.equal((tools.innerHTML.match(/ disabled/g)||[]).length,1);context.studying=true;context.renderBuildTools();assert.equal(tools.hidden,true);
assert(html.includes('flex-wrap:wrap;justify-content:center'));assert(html.includes('max-width:calc(100% - 16px)'));assert(html.includes('.build-tool-label{display:block;font-size:12px;line-height:16px'));assert(html.includes('@container(max-width:483px)'));assert(html.includes('@container(max-width:299px)'));
console.log('PASS: five visible construction labels preserve names, targets, icon assets, selected states, tutorial restriction and study hiding; responsive rows and controls clearance are present.');

assert(html.includes('id="controlsGuide" hidden role="group"'));assert(html.includes('aria-label="Show mouse controls" aria-expanded="false"'));assert(html.includes('id="controlsToggleLabel">Show controls'));

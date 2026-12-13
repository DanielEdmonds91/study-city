const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const context={};vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname,'../public/keyword-emphasis.js'),'utf8'),context);
const {emphasize,pattern,iconFor}=context.StudyCityKeywords;
assert.deepEqual(Array.from('Bricks, a brick, plots, a plot, STUDY SESSION, study sessions, study-session; brickwork and plotting.'.matchAll(pattern()),m=>m[0]),['Bricks','brick','plots','plot','STUDY SESSION','study sessions','study-session']);
assert.equal(iconFor('Study Session'),'assets/keyword-study-block.svg?v=duotone-c-1');
assert.equal(iconFor('STUDY SESSIONS'),'assets/keyword-study-block.svg?v=duotone-c-1');
assert.equal(iconFor('study\u00a0session'),'assets/keyword-study-block.svg?v=duotone-c-1');
// Minimal DOM fixture checks actual wrapping, preserving existing elements and edited text.
class Node {
 constructor(tag,text=''){this.nodeType=tag==='#text'?3:tag==='#fragment'?11:1;this.tag=tag;this.tagName=tag.toUpperCase();this.data=text;this.childNodes=[];this.parentElement=null;this.ownerDocument=doc;this.attrs={};}
 append(...nodes){for(const n of nodes){n.parentElement=this;this.childNodes.push(n)}}
 setAttribute(name,value){this.attrs[name]=value}
 getAttribute(name){return this.attrs[name]??this[name]??null}
 get firstChild(){return this.childNodes[0]??null}
 get previousSibling(){const p=this.parentElement;return p?p.childNodes[p.childNodes.indexOf(this)-1]??null:null}
 insertBefore(node,before){node.parentElement=this;const i=this.childNodes.indexOf(before);this.childNodes.splice(i<0?this.childNodes.length:i,0,node)}
 remove(){const p=this.parentElement;if(p)p.childNodes.splice(p.childNodes.indexOf(this),1);this.parentElement=null}
 get textContent(){return this.nodeType===3?this.data:this.childNodes.map(n=>n.textContent).join('')}
 set textContent(value){this.childNodes=[];this.append(new Node('#text',value))}
 closest(selector){for(let n=this;n;n=n.parentElement)if(selector.split(',').some(s=>s===n.tag||s==='[data-keyword-icon-position="after"]'&&n.attrs['data-keyword-icon-position']==='after'||s==='[data-name="End-session"]'&&n.attrs['data-name']==='End-session'||s==='[contenteditable]'&&n.attrs.contenteditable||s.startsWith('.')&&n.className===s.slice(1)))return n;return null}
 replaceWith(fragment){const p=this.parentElement,i=p.childNodes.indexOf(this);p.childNodes.splice(i,1,...fragment.childNodes);for(const n of fragment.childNodes)n.parentElement=p;this.parentElement=null;}
}
const doc={createElement:tag=>new Node(tag),createTextNode:text=>new Node('#text',text),createDocumentFragment:()=>new Node('#fragment'),createTreeWalker(root){const texts=[];function visit(n){for(const c of n.childNodes){if(c.nodeType===3)texts.push(c);else visit(c)}}visit(root);let i=0;return {nextNode(){this.currentNode=texts[i++];return !!this.currentNode}}}};
const element=(tag,text)=>{const n=new Node(tag);if(text)n.textContent=text;return n};
const root=element('div'),copy=element('p','Spend bricks on plots. Finish a study session.'),counter=element('span','80'),label=element('span'),notes=element('div','my bricks and plots'),input=element('textarea','study session'),already=element('strong','bricks');notes.attrs.contenteditable=true;
label.append(counter,new Node('#text',' bricks'));root.append(copy,label,notes,input,already);
const original=root.textContent;assert.equal(emphasize(root),5);assert.equal(root.textContent,original);assert.equal(label.childNodes[0],counter,'counter element identity is preserved');assert.equal(notes.childNodes.length,1,'notes are not reformatted');assert.equal(input.childNodes.length,1);assert.equal(already.childNodes.length,2);assert.equal(already.childNodes[1].src,'assets/bricks.svg?v=original-brick-1');
assert.equal(copy.childNodes.filter(n=>n.tag==='strong').length,3);assert.equal(emphasize(root),0,'repeated formatting does not nest strong tags');
copy.textContent='Your study sessions earn bricks.';counter.textContent='81';assert.equal(emphasize(root),2);assert.equal(label.textContent,'81 bricks');assert.equal(copy.textContent,'Your study sessions earn bricks.');
copy.textContent='Residential plans homes, Commercial plans shops, and Industrial plans workplaces. Choose Residential.';const categoryCopy=copy.textContent;assert.equal(emphasize(root),4);assert.equal(copy.textContent,categoryCopy);const categories=copy.childNodes.filter(n=>n.tag==='strong');assert.equal(categories.length,4);for(const n of categories){assert.match(n.className,/study-icon-keyword/);assert.equal(n.childNodes[1].tag,'img');assert.equal(n.childNodes[1].src,'assets/tool-'+n.textContent.toLowerCase()+'.svg?v=duotone-c-1');assert.equal(n.childNodes[1].attrs['aria-hidden'],'true');}assert.equal(emphasize(root),0,'category icons must not duplicate');copy.textContent='residential, COMMERCIAL, industrially and industrial';assert.equal(emphasize(root),3,'case and word boundaries');
copy.textContent='Bricks, brick, plot, plots, terrain, terrains, road, roads, study session, study sessions, study-session.';
assert.equal(emphasize(root),9);assert.equal(iconFor('terrain'),'');assert.equal(iconFor('terrains'),'');
for(const term of copy.childNodes.filter(n=>n.tag==='strong')){
 assert.equal(term.childNodes[1].src,iconFor(term.textContent));
 assert(fs.existsSync(require('node:path').join(__dirname,'../public',term.childNodes[1].src.split('?')[0])));
}
assert.equal(emphasize(root),0,'all keyword icons remain idempotent');
copy.textContent='Place a road beside it so your build can finish when you complete your study session.';
assert.equal(emphasize(root),2,'road reminder includes both inline icons');
const reminderTerms=copy.childNodes.filter(n=>n.tag==='strong');
assert.equal(reminderTerms[0].textContent,'road');assert.equal(reminderTerms[0].childNodes[1].src,'assets/road.svg?v=duotone-c-1');
assert.equal(reminderTerms[1].textContent,'study session');assert.equal(reminderTerms[1].childNodes[1].src,'assets/keyword-study-block.svg?v=duotone-c-1');
assert.equal(emphasize(root),0,'road reminder icons remain idempotent');
const inline=element('p'),oldIcon=element('img');oldIcon.src='assets/bricks.svg?v=original-brick-1';inline.append(oldIcon,new Node('#text','bricks'));root.append(inline);
assert.equal(emphasize(root),1);assert.equal(inline.childNodes.filter(n=>n.tag==='img').length,0,'old currency icon is replaced');assert.equal(inline.childNodes.find(n=>n.tag==='strong').childNodes.filter(n=>n.tag==='img').length,1);
const endAction=element('button');endAction.setAttribute('data-name','End-session');const endCopy=element('p','End entire study session');endAction.append(endCopy);root.append(endAction);assert.equal(emphasize(root),0);assert.equal(endCopy.childNodes.length,1,'existing end-session labels keep their original weight and no added icons');
const citySource=fs.readFileSync(require('node:path').join(__dirname,'../public/city.js'),'utf8');
const plannedCopy=citySource.match(/\$\('constructionHintCopy'\)\.textContent = '(This building is not built[^']+)'/)[1];
assert.equal(plannedCopy,'This building is not built yet. Finish a study session to build it.');
const tooltip=element('p',plannedCopy);assert.equal(emphasize(tooltip),1);assert.equal(tooltip.textContent,plannedCopy);
const sessionTerm=tooltip.childNodes.find(n=>n.tag==='strong');assert.equal(sessionTerm.textContent,'study session');assert.match(sessionTerm.className,/study-keyword/);assert.match(sessionTerm.className,/study-icon-keyword/);assert.equal(sessionTerm.childNodes[1].src,'assets/keyword-study-block.svg?v=duotone-c-1');assert.equal(sessionTerm.childNodes[1].attrs['aria-hidden'],'true');assert.equal(emphasize(tooltip),0,'the tooltip icon and bold must not duplicate');
const cityMarkup=fs.readFileSync(require('node:path').join(__dirname,'../public/city.html'),'utf8');assert(cityMarkup.includes('<p id="constructionHintCopy">'+plannedCopy+'</p>'));assert(cityMarkup.includes('data-keyword-scope="city"'));
const preserved=element('strong','Study Session');preserved.className='existing-emphasis';preserved.setAttribute('data-copy','retained');root.append(preserved);assert.equal(emphasize(root),1);assert.equal(root.childNodes[root.childNodes.length-1],preserved);assert.equal(preserved.attrs['data-copy'],'retained');assert.match(preserved.className,/existing-emphasis/);assert.equal(preserved.textContent,'Study Session');assert.equal(emphasize(root),0);
console.log('PASS: keyword boundaries, singular/plural/case, phrase formatting, idempotence, dynamic replacements, live counter identity and editable-field exclusions.');
const breakCopy=element('p','A break, Break duration, and breaks.');assert.equal(emphasize(breakCopy),3);assert.equal(breakCopy.childNodes.filter(n=>n.tag==='strong').length,3);assert.equal(iconFor('break'),'assets/keyword-break.svg?v=filled-c-steam-1');assert.equal(emphasize(breakCopy),0,'break icons stay idempotent');

const tutorialSource=fs.readFileSync(require('node:path').join(__dirname,'../public/city-tutorial.js'),'utf8');
const brickExplanation=tutorialSource.match(/1: \['Bricks', '([^']+)'/)[1];
assert.equal(brickExplanation,'Bricks are the currency you use to build your city. You earn them for every minute you study during a study session.');
const bricksParagraph=element('p',brickExplanation);assert.equal(emphasize(bricksParagraph),2);
assert.equal(bricksParagraph.textContent,brickExplanation);
const brickTerms=bricksParagraph.childNodes.filter(n=>n.tag==='strong');
assert.equal(brickTerms[0].textContent,'Bricks');assert.equal(brickTerms[0].childNodes[1].src,'assets/bricks.svg?v=original-brick-1');
assert.equal(brickTerms[1].textContent,'study session');assert.equal(brickTerms[1].childNodes[1].src,'assets/keyword-study-block.svg?v=duotone-c-1');
assert.match(brickTerms[1].className,/study-keyword/);assert.equal(emphasize(bricksParagraph),0);

const setupSource=fs.readFileSync(require('node:path').join(__dirname,'../public/setup-controls.js'),'utf8');
const websiteText='Choose the websites you’ll use for studying. Time spent on these sites counts towards your study session and earns you bricks.';
assert(setupSource.includes(websiteText));
const websites=element('p',websiteText);assert.equal(emphasize(websites),2);assert.equal(websites.textContent,websiteText);
const timesText='Study in focused study sessions, with a break in between sessions.';
assert(setupSource.includes(timesText));
const times=element('p',timesText);times.setAttribute('data-keyword-icon-position','after');
assert.equal(emphasize(times),2);assert.equal(times.textContent,timesText);
const terms=times.childNodes.filter(n=>n.tag==='strong');
assert.equal(terms[0].textContent,'study sessions');assert.equal(terms[0].childNodes[0].nodeType,3);assert.equal(terms[0].childNodes[1].src,'assets/keyword-study-block.svg?v=duotone-c-1');
assert.equal(terms[1].textContent,'break');assert.equal(terms[1].childNodes[1].src,'assets/keyword-break.svg?v=filled-c-steam-1','break cup follows text consistently');assert.equal(emphasize(times),0);
for(const label of ['Study session duration','Break duration']){
 assert(setupSource.includes(label));const p=element('p',label);p.setAttribute('data-keyword-icon-position','after');assert.equal(emphasize(p),1);assert.equal(p.textContent,label);assert.equal(emphasize(p),0);
}
console.log('PASS: approved setup explanations, duration labels, bold terms, trailing study-session and Break icons.');

// Break cup coverage is body-wide, including headings, status, nested bold notices,
// tooltips and dynamically replaced text. Inputs and user-authored notes are excluded.
for(const [tag,copy] of [['h2','Take a Break'],['button','Return to break'],['strong','Time for a break!'],['span','Break time remaining'],['p','Breaks help. Unbreakable, breakfast and breakdown do not match.']]){
 const node=element(tag,copy);assert.equal(emphasize(node,true),1);assert.equal(node.textContent,copy);
 const find=n=>n.childNodes.flatMap(c=>c.tag==='img'?[c]:find(c));
 const icons=find(node);assert.equal(icons.length,1);assert.equal(icons[0].src,'assets/keyword-break.svg?v=filled-c-steam-1');assert.equal(icons[0].attrs['aria-hidden'],'true');assert.equal(icons[0].alt,'');assert.equal(icons[0].parentElement.childNodes.at(-1),icons[0]);
 assert.equal(emphasize(node,true),0);assert.equal(emphasize(node),0,'normal and global passes are jointly idempotent');
 node.textContent='Your break is running while you build.';assert.equal(emphasize(node,true),1);assert.equal(find(node).length,1);assert.equal(emphasize(node,true),0);
}
for(const tag of ['textarea','input','script','style','option','svg','canvas']){const n=element(tag,'break');assert.equal(emphasize(n,true),0);}
const userNote=element('p','break');userNote.attrs.contenteditable=true;assert.equal(emphasize(userNote,true),0);
for(const spelling of ['break','Break','BREAK','breaks','Breaks'])assert.equal(iconFor(spelling),'assets/keyword-break.svg?v=filled-c-steam-1');
const asset=fs.readFileSync(require('node:path').join(__dirname,'../public/assets/keyword-break.svg'),'utf8');assert.match(asset,/^<svg[^>]*viewBox=/);assert(!asset.includes('<html'));
console.log('PASS: Break cups follow all case/plural labels, headings, nested bold notices, dynamic text and setup trailing-icon overrides, without duplicates or editable-content changes.');

// The default applies in the app and embedded city, independent of old per-screen hints.
for(const hint of [null,'before','after']) {
 const p=element('p','Study session, breaks, bricks, plots, roads, residential, commercial, industrial.');
 if(hint)p.setAttribute('data-keyword-icon-position',hint);
 assert.equal(emphasize(p,true),1);assert.equal(emphasize(p),7);
 for(const strong of p.childNodes.filter(n=>n.tag==='strong')) {
  assert.equal(strong.firstChild.nodeType,3);assert.equal(strong.childNodes.at(-1).tag,'img');
  assert.equal(strong.childNodes.at(-1).src,iconFor(strong.textContent));
  assert.match(strong.className,/study-keyword-icon-after/);
 }
 assert.equal(emphasize(p,true),0);assert.equal(emphasize(p),0);
}
const keywordCss=fs.readFileSync(require('node:path').join(__dirname,'../public/keyword-emphasis.css'),'utf8');
assert.match(keywordCss,/font-weight:700!important/);
assert.match(keywordCss,/study-break-keyword[^}]+margin:0 0 0 4px/);
console.log('PASS: every keyword icon trails its bold text across default, stale leading hints, and setup hints.');

for (const name of ["Residential","Commercial","Industrial","Road","Demolish"]) { const label=element("span",name); label.className="build-tool-label"; assert.equal(emphasize(label),0); assert.equal(emphasize(label,true),0); assert.equal(label.childNodes.length,1,"tool labels keep their single existing icon separate"); }

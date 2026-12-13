const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');const c={window:{}};vm.runInNewContext(fs.readFileSync('public/design-templates.js','utf8'),c);const t=c.window.FIGMA_TEMPLATES.city,css=fs.readFileSync('public/app.css','utf8'),html=fs.readFileSync('public/city.html','utf8'),cup=fs.readFileSync('public/assets/keyword-break.svg','utf8');
assert.match(t,/city-break-badge[^>]*>Break active<\/span>/);assert.match(t,/class="city-break-label"[^>]*>Break time remaining<\/p>/);assert.match(t,/city-break-cup" src="assets\/keyword-break.svg\?v=filled-c-steam-1"/);
assert.match(t,/data-name="Ver 5\/03 Cards and messages\/Timers and brick rewards\/Bricks" class="city-brick-balance"/);const balance=t.slice(t.indexOf('class="city-brick-balance"'),t.indexOf('data-name="Flexible space"'));assert.match(balance,/<p[^>]*>25 bricks<\/p>/);assert.equal((balance.match(/<p\b/g)||[]).length,1,'balance label binding still targets the sole value paragraph');
assert.match(css,/width:calc\(50% - 8px\)!important;max-width:none;min-width:0;height:128px!important/);assert.match(css,/\.city-header-counters:has\(\.city-break-timer\)\{height:128px!important/);assert.match(css,/#stage:has\(#studyPanel \.city-break-timer\) #cityFrame\{top:312px;height:472px\}/);assert.match(html,/\.embedded:not\(\.city-guide\) \.city:not\(\.is-fullscreen\):not\(:fullscreen\) \.map-surface\{top:8px;height:calc\(100% - 16px\)\}/);
assert.match(cup,/viewBox=".5 .5 32 32"/,'cup retains the selected C geometry with safe steam bounds');assert.match(cup,/\.steam-wisp\{animation:steam-rise 2.8s/);assert.match(cup,/@media\(prefers-reduced-motion:reduce\)\{\.steam-wisp\{animation:none;opacity:1\}\}/);assert.equal((cup.match(/class="steam-wisp/g)||[]).length,2);assert(!cup.includes('animateTransform'),'cup stays stationary');
assert.match(css,/\.city-header-counters \.study-keyword-icon\{display:none!important\}/,'explicit icons suppress formatter duplicates');
console.log('PASS: equal128px header cards, study-sized cup, study-style Break heading, live counter/timer bindings, tutorial/fullscreen exclusions, steam-only motion and reduced-motion fallback.');

assert.match(css,/background:#175cd3;color:white;font:600 20px\/28px var\(--sc-font-heading\)/);assert.match(css,/background:#f5f6f7;border:0;box-sizing:border-box/);assert.match(t,/city-balance-caption\">Your bricks/);

assert.match(css,/\.city-break-cup\{display:block;width:48px;height:48px;flex:0 0 48px;object-fit:contain/);
assert.match(css,/height:128px!important;padding:16px!important/);

assert.match(t,/class="city-break-timer" style="[^"]*position:relative/,'the full Break card establishes the cup containing block');
assert.match(css,/\.city-break-heading\{position:static;/,'heading must not constrain the study-sized cup');

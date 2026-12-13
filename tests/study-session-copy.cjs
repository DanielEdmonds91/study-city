const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const publicDir = path.join(__dirname, '../public');
const oldPhrase = /\bstudy[\s\u00a0-]+blocks?\b/i;
function files(dir) {return fs.readdirSync(dir, {withFileTypes: true}).flatMap(entry => entry.isDirectory() ? files(path.join(dir, entry.name)) : [path.join(dir, entry.name)]);}
let checked = 0;
for (const file of files(publicDir).filter(file => /\.(js|html|css|json|svg|txt)$/.test(file))) {
  // The existing icon filename is deliberately stable; it is not displayed copy.
  const source = fs.readFileSync(file, 'utf8').replaceAll('assets/keyword-study-block.svg', '');
  assert(!oldPhrase.test(source), 'Outdated wording in ' + path.relative(publicDir, file));
  checked++;
}
const context = {}; vm.runInNewContext(fs.readFileSync(path.join(publicDir, 'design-templates.js'), 'utf8'), Object.assign(context, {window: {}}));
for (const [name, html] of Object.entries(context.window.FIGMA_TEMPLATES)) {
  // Catch phrases split across inline markup, as well as non-breaking spaces.
  const copy = html.replace(/<[^>]*>/g, '').replace(/&nbsp;|&#(?:160|xA0);/gi, ' ');
  assert(!oldPhrase.test(copy), 'Outdated rendered wording in ' + name);
}
const tutorial = fs.readFileSync(path.join(publicDir, 'city-tutorial.js'), 'utf8');
assert(tutorial.includes('<figcaption><strong>Study Session</strong> Study</figcaption>'), 'The existing bold caption wrapper stays intact');
assert(tutorial.includes("'Your building before and after completing a study session'"), 'Accessible description uses the same term');
assert(fs.readFileSync(path.join(publicDir, 'setup-controls.js'), 'utf8').includes('Study in focused study sessions, with a break in between sessions.'));
assert(fs.readFileSync(path.join(publicDir, 'keyword-emphasis.css'), 'utf8').includes('.study-keyword{font-weight:700!important}'));
console.log(`PASS: session terminology across ${checked} served text assets and ${Object.keys(context.window.FIGMA_TEMPLATES).length} templates, accessible wording and existing bold markup.`);

const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const originals=require('./fixtures/original-brick-assets.json');
for(const [file,sha] of Object.entries(originals))assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.resolve(__dirname,'../public',file))).digest('hex'),sha,file+' retains the original isometric artwork/animation');
for(const file of ['public/index.html','public/keyword-emphasis.js','public/city.js','public/design-templates.js'])assert(!fs.readFileSync(file,'utf8').includes('bricks.svg?v=duotone-c-1'),'currency excluded from C styling');
console.log('PASS: original balance, toolbar, inline, live/floating and reward brick geometry remains byte-identical; original motion cadence retained.');

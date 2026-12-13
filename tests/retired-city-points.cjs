'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.resolve(__dirname, '..'), ctx = {};
for (const f of ['city-map', 'city-rules']) vm.runInNewContext(fs.readFileSync(path.join(root, 'public', f + '.js'), 'utf8'), ctx);
(async () => {
  const {validSave} = await import(path.join(root, 'server/validation.js'));
  const fresh = ctx.StudyCityMap.fresh();
  const settings = {websites: [], studyDuration:25, breakDuration:5, configured:true};
  const payload = game => ({game:JSON.parse(JSON.stringify(game)),settings,notes:'Preserve notes'});
  assert(!('maxLevel' in fresh));assert(!('cityPoints' in fresh));assert(validSave(payload(fresh)), 'new saves need no legacy point fields');
  for (const oldGate of [0,1,2,3]) {
    const old = JSON.parse(JSON.stringify(fresh));
    Object.assign(old, {bricks:123, blocks:7, maxLevel:oldGate, points:0, cityPoints:0, projectedPoints:0});
    old.cells[527].building = {type:'residential',level:1,variant:2,plots:[527],paidBricks:40};
    const before = JSON.stringify(old);
    assert(validSave(payload(old)), 'legacy scoring fields are ignored');
    const migrated = ctx.StudyCityMap.migrate(old);
    assert.equal(JSON.stringify(old), before, 'migration never edits its input');
    assert.equal(JSON.stringify(migrated.cells), JSON.stringify(old.cells));
    assert.equal(migrated.bricks,123);assert.equal(migrated.blocks,7);
    for (const key of ['maxLevel','points','cityPoints','projectedPoints']) assert(!(key in migrated));
    assert(validSave(payload(migrated)), 'migrated saves remain valid');
  }
  const bad = payload(fresh);bad.game.bricks=-1;assert(!validSave(bad), 'brick validation is preserved');
  const engine = fs.readFileSync(path.join(root,'public/city-construction.js'),'utf8');
  assert(!/function (scoring|total|unlock|maxLevel|candidate)\(/.test(engine), 'legacy scoring engine removed');
  assert(!/city points|id="points"/i.test(fs.readFileSync(path.join(root,'public/city.html'),'utf8')));
  console.log('PASS: city-points scoring/UI retired; new and legacy saves accepted; obsolete gates removed without touching buildings, bricks, study blocks or input saves.');
})().catch(e=>{console.error(e);process.exitCode=1});

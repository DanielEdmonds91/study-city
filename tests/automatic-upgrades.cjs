'use strict';

// Exercise the public controller directly. No app-source slicing, browser,
// persistence API, or user save is needed for these isolated synthetic cities.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {test} = require('node:test');

const context = {};
for (const file of ['city-map', 'city-rules', 'city-construction']) {
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../public', `${file}.js`), 'utf8'), context);
}
const MapData = context.StudyCityMap;
const Rules = context.StudyCityRules;
const N = MapData.size;
const center = 10 * N + 10;
const north = center - N, south = center + N, west = center - 1, east = center + 1;
const clone = value => JSON.parse(JSON.stringify(value));
const TYPES = Object.fromEntries(['residential', 'commercial', 'industrial'].map(type => [type, {cost: 40, base: 4}]));

function city({terrain = 'grass', level = 1, plots = [center], type = 'residential', variant = 3, roads, reverseCandidates = false} = {}) {
  const state = clone(MapData.fresh());
  Object.assign(state, {bricks: 200, maxLevel: 3});
  for (const cell of state.cells) Object.assign(cell, {terrain, owned: true, building: null, pending: null});
  for (const index of roads || [center - 2 * N, center + 2 * N, center - 2, center + 2]) state.cells[index].terrain = 'road';
  let selection = {selected: center, mode: 'residential'};
  const events = {upgrades: 0, buildings: [], renders: 0};
  const controllerRules = reverseCandidates ? {...Rules, upgradeOptions: (...args) => Rules.upgradeOptions(...args).reverse()} : Rules;
  const controller = context.StudyCityControllers.cityConstruction({
    N, Rules: controllerRules, MapData, TYPES,
    terrainNames: {grass: 'Grass', forest: 'Forest', water: 'Water'},
    getState: () => state,
    getSelection: () => selection,
    isStudying: () => false,
    startingBlank: () => false,
    randomVariant: () => {throw Error('Upgrades must preserve the existing variant');},
    render: () => events.renders++,
    toast() {},
    snapshot: () => clone(state),
    onSelectionChanged: patch => Object.assign(selection, patch),
    onTerrainChanged() {},
    onUpgradePlanned: () => events.upgrades++,
    onBuildingPlanned: indices => events.buildings.push(Array.from(indices))
  });
  function building(index, buildingLevel = 1, footprint = [index], overrides = {}) {
    state.cells[index].building = {type: 'residential', variant: 1, level: buildingLevel, paidBricks: 40 * buildingLevel, plots: footprint, ...overrides};
    return state.cells[index].building;
  }
  building(center, level, plots, {type, variant});
  return {state, controller, building, events};
}
const directions = (controller, index = center) => Array.from(controller.upgradeOptions(index), option => option.direction);
const plannedPlots = state => clone(state.cells[center].pending.plots);
function onlyNorth(state) {
  state.cells[south].owned = false;
  state.cells[west].owned = false;
  state.cells[east].terrain = 'road';
}

// Direction is the final tie-breaker, independent of the rule engine's iteration order.
for (const reverseCandidates of [false, true]) {
  test(`equal empty candidates use north, south, west, east (reversed=${reverseCandidates})`, () => {
    const {state, controller} = city({reverseCandidates});
    const before = clone(state);
    assert.deepEqual(directions(controller), ['north', 'south', 'west', 'east']);
    assert.deepEqual(clone(state), before, 'listing options does not mutate the city');
    controller.act('upgrade', center);
    assert.deepEqual(plannedPlots(state), [north, center]);
  });
}

test('empty expansion beats demolition even when demolition yields a much larger refund', () => {
  const {state, controller, building} = city();
  building(north, 1, [north], {paidBricks: 500});
  building(east, 2, [east, east + N], {paidBricks: 900});
  assert.deepEqual(directions(controller), ['south', 'west', 'north', 'east']);
  assert(controller.upgradeOptions(center).find(option => option.direction === 'north').net < 0);
  controller.act('upgrade', center);
  assert.deepEqual(plannedPlots(state), [center, south]);
  assert.equal(state.bricks, 160);
  assert(state.cells[north].building);
  assert(state.cells[east].building);
});

test('a level-one neighbor is removed before a level-two neighbor, regardless of refund', () => {
  const {state, controller, building} = city();
  state.cells[west].terrain = 'forest';
  state.cells[east].terrain = 'forest';
  building(north, 2, [north, north + 1], {paidBricks: 500});
  building(south, 1, [south], {paidBricks: 10});
  assert.deepEqual(directions(controller), ['south', 'north']);
  controller.act('upgrade', center);
  assert.deepEqual(plannedPlots(state), [center, south]);
  assert.equal(state.bricks, 170);
  assert.equal(state.cells[north].building.level, 2);
  assert.equal(state.cells[south].building, null);
});

test('pending neighbor level is used instead of the old completed level', () => {
  const {state, controller, building} = city();
  state.cells[west].terrain = 'forest';
  state.cells[east].terrain = 'forest';
  building(north);
  state.cells[north].pending = {type: 'residential', variant: 1, level: 2, plots: [north, north + 1], cost: 40, clear: false, upgrade: true};
  building(south);
  assert(Rules.valid(state.cells));
  assert.deepEqual(directions(controller), ['south', 'north']);
  controller.act('upgrade', center);
  assert(state.cells[north].pending, 'the higher-level plan is preserved');
  assert.equal(state.cells[south].building, null);
});

test('level two to three prefers two level-one buildings over one level-two building', () => {
  const {state, controller, building} = city({level: 2, plots: [center, east], roads: [center + 2]});
  building(north, 2, [north, north + 1]);
  building(south);
  building(south + 1);
  assert(Rules.valid(state.cells));
  const options = controller.upgradeOptions(center);
  assert.deepEqual(Array.from(options, option => option.direction), ['south', 'north']);
  assert.equal(options[0].demolition.owners.length, 2);
  assert.equal(options[1].demolition.owners.length, 1, 'a multi-plot neighbor counts once');
  controller.act('upgrade', east);
  assert.deepEqual(plannedPlots(state), [center, east, south, south + 1]);
  assert.equal(state.cells[north].building.level, 2);
  assert.equal(state.cells[south].building, null);
  assert.equal(state.cells[south + 1].building, null);
});

test('lexicographic ranking compares the second-highest neighbor after equal highest levels', () => {
  const {state, controller, building} = city({level: 2, plots: [center, east], roads: [center + 2]});
  building(north, 2, [north - N, north]);
  building(north + 1, 2, [north + 1 - N, north + 1]);
  building(south, 2, [south, south + N]);
  building(south + 1, 1);
  assert(Rules.valid(state.cells));
  assert.deepEqual(directions(controller), ['south', 'north'], '[2, 1] is preferred over [2, 2]');
  controller.act('upgrade', center);
  assert.deepEqual(plannedPlots(state), [center, east, south, south + 1]);
});

test('a missing second neighbor ranks below an additional level-one neighbor', () => {
  const {controller, building} = city({level: 2, plots: [center, east], roads: [center + 2]});
  building(north, 2, [north - N, north]);
  building(north + 1);
  building(south, 2, [south, south + 1]);
  assert.deepEqual(directions(controller), ['south', 'north'], '[2] is preferred over [2, 1]');
});

test('equal occupied candidates use the same fixed compass order', () => {
  const {controller, building} = city({reverseCandidates: true});
  for (const index of [north, south, west, east]) building(index);
  assert.deepEqual(directions(controller), ['north', 'south', 'west', 'east']);
});

test('act recomputes the preferred expansion rather than trusting an earlier preview', () => {
  const {state, controller, building} = city();
  const preview = controller.upgradeOptions(center)[0];
  assert.equal(preview.direction, 'north');
  building(north);
  controller.act('upgrade', center);
  assert.deepEqual(plannedPlots(state), [center, south]);
  assert(state.cells[north].building);
});

test('affordability does not silently replace the ranked choice with a destructive cheaper option', () => {
  const {state, controller, building} = city();
  building(north, 1, [north], {paidBricks: 500});
  state.bricks = 0;
  const before = clone(state);
  assert.equal(controller.upgradeOptions(center)[0].direction, 'south');
  assert.throws(() => controller.act('upgrade', center), /Not enough bricks/);
  assert.deepEqual(clone(state), before, 'insufficient bricks cannot clear a neighbor or charge a partial amount');
});

for (const terrain of ['grass', 'forest', 'water']) {
  test(`only owned matching non-road terrain is eligible on ${terrain}`, () => {
    const {state, controller} = city({terrain});
    state.cells[north].terrain = terrain === 'forest' ? 'grass' : 'forest';
    state.cells[south].owned = false;
    state.cells[west].terrain = 'road';
    assert.deepEqual(directions(controller), ['east']);
    controller.act('upgrade', center);
    assert.deepEqual(plannedPlots(state), [center, east]);
    assert.equal(state.cells[north].pending, null);
    assert.equal(state.cells[south].owned, false);
    assert.equal(state.cells[west].terrain, 'road');
  });
}

test('no external road rejects all expansions atomically', () => {
  const {state, controller} = city({roads: []});
  const before = clone(state);
  assert.deepEqual(directions(controller), []);
  assert.throws(() => controller.act('upgrade', center), /road/);
  assert.deepEqual(clone(state), before);
});

test('a road beside only the expanded footprint is enough to plan and complete', () => {
  const {state, controller} = city({roads: [center - 2 * N]});
  assert.equal(controller.roadAccess(center), false);
  assert.deepEqual(directions(controller), ['north']);
  controller.act('upgrade', center);
  assert.equal(controller.completePlans(), 1);
  assert.equal(state.cells[center].building.level, 2);
});

test('legacy point gates are ignored; pending plans and level-three maximum remain enforced', () => {
  const {state, controller} = city();
  state.maxLevel = 1;
  controller.act('upgrade', center);
  assert.equal(state.cells[center].pending.level, 2, 'legacy maxLevel cannot lock upgrades');
  const planned = clone(state);
  assert.deepEqual(directions(controller), []);
  assert.throws(() => controller.act('upgrade', center), /not available/);
  assert.deepEqual(clone(state), planned, 'repeated upgrade cannot charge or clear twice');
  controller.act('cancel', center);
  const maximum = city({level: 3, plots: [north, north + 1, center, east], roads: [center + 2]});
  assert.deepEqual(directions(maximum.controller), []);
  assert.throws(() => maximum.controller.act('upgrade', center), /not available/);
});

test('cancel returns only the charged amount and restores the exact cleared building', () => {
  const {state, controller, building} = city();
  onlyNorth(state);
  building(north, 1, [north], {paidBricks: 15, variant: 2});
  const before = clone(state);
  controller.act('upgrade', center);
  assert.equal(state.bricks, 175);
  assert.equal(state.cells[center].pending.replacement.refund, 15);
  assert.equal(state.cells[center].pending.replacement.charged, 25);
  controller.act('cancel', north);
  assert.deepEqual(clone(state), before);
});

test('cancel restores pending neighbors with their original variant and accounting', () => {
  const {state, controller, building} = city();
  onlyNorth(state);
  building(north, 1, [north], {variant: 2});
  state.cells[north].pending = {type: 'residential', variant: 2, level: 2, plots: [north, north + 1], cost: 40, clear: false, upgrade: true};
  assert(Rules.valid(state.cells));
  const before = clone(state);
  controller.act('upgrade', center);
  assert.equal(state.cells[north].pending, null);
  assert.equal(state.cells[center].pending.replacement.refund, 80);
  assert.equal(state.cells[center].pending.replacement.surplus, 40);
  assert(Rules.valid(state.cells));
  controller.act('cancel', center);
  assert.deepEqual(clone(state), before);
});

test('surplus stays held, whole neighbors stay reserved, and cancellation never needs spent surplus', () => {
  const {state, controller, building} = city({roads: []});
  onlyNorth(state);
  building(north, 3, [north - N, north - N + 1, north, north + 1], {paidBricks: 260});
  state.bricks = 7;
  const before = clone(state);
  controller.act('upgrade', center);
  assert.equal(state.bricks, 7);
  assert.equal(state.cells[center].pending.replacement.surplus, 220);
  assert.equal(Rules.owner(north - N, state.cells), center, 'the cleared neighbor is reserved outside the new footprint');
  assert(Rules.valid(state.cells));
  controller.act('cancel', north - N);
  assert.deepEqual(clone(state), before);
  controller.act('upgrade', center);
  state.bricks = 0;
  controller.act('cancel', center);
  assert.equal(state.bricks, 0, 'cancellation does not require a held refund to be paid back');
  assert.deepEqual(clone(state.cells), before.cells);
});

for (const type of Object.keys(TYPES)) {
  test(`${type} completion preserves the variant and releases surplus once`, () => {
    const {state, controller, building, events} = city({roads: [], type, variant: 3});
    onlyNorth(state);
    building(north, 3, [north - N, north - N + 1, north, north + 1], {paidBricks: 260});
    state.bricks = 7;
    controller.act('upgrade', center);
    assert.equal(events.upgrades, 1);
    assert.deepEqual(events.buildings, [[center]]);
    assert.equal(state.cells[center].pending.variant, 3);
    assert.equal(state.cells[center].building.level, 1);
    assert.equal(state.bricks, 7);
    state.cells[east].terrain = 'grass';
    assert.equal(controller.completePlans({countStudyBlock: false}), 0, 'a disconnected plan remains pending');
    assert.equal(state.bricks, 7);
    state.cells[east].terrain = 'road';
    assert.equal(controller.completePlans(), 1);
    assert.equal(state.bricks, 227);
    assert.equal(state.blocks, 1);
    assert.deepEqual(clone(state.cells[center].building), {type, variant: 3, level: 2, paidBricks: 80, plots: [north, center]});
    assert.equal(state.cells[center].pending, null);
    assert.equal(state.cells[north].building, null);
    assert.equal(Rules.owner(north - N, state.cells), -1, 'completion releases unused neighbor plots');
    assert(Rules.valid(state.cells));
    assert.equal(controller.completePlans({countStudyBlock: false}), 0);
    assert.equal(state.bricks, 227, 'surplus cannot be credited again');
  });
}

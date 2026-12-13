import '../public/city-rules.js';
import '../public/city-map.js';
export function validSave(payload){
 const number=n=>Number.isSafeInteger(n)&&n>=0;
 const duration=n=>Number.isInteger(n)&&n>=1&&n<=999;
 const types=['residential','commercial','industrial'];
 const building=b=>b===null||b&&types.includes(b.type)&&number(b.level)&&b.level>=1&&b.level<=3&&number(b.paidBricks);
 const pending=b=>b===null||b&&types.includes(b.type)&&number(b.level)&&b.level>=1&&b.level<=3&&number(b.cost)&&typeof b.clear==='boolean'&&typeof b.upgrade==='boolean';
 const game=payload?.game,settings=payload?.settings;
 const reward=settings?.pendingReward;
 const validReward=reward==null||(['tutorial','study'].includes(reward.kind)&&number(reward.amount)&&number(reward.balanceAfter)&&(reward.kind!=='tutorial'||reward.amount===500));
 return !!(game&&number(game.bricks)&&typeof game.infiniteBricks==='boolean'&&number(game.blocks)&&Array.isArray(game.cells)&&globalThis.StudyCityMap.validMap(game)&&game.cells.every((c,i)=>c&&c.r===Math.floor(i/Math.sqrt(game.cells.length))&&c.c===i%Math.sqrt(game.cells.length)&&typeof c.owned==='boolean'&&['blank','grass','forest','water','road'].includes(c.terrain)&&(game.cells.length===64||c.terrain!=='blank'&&(c.owned||c.terrain===globalThis.StudyCityMap.terrainFor(i,game.cells.length,game.mapVersion)))&&(c.terrain!=='road'||!c.building&&!c.pending)&&building(c.building)&&pending(c.pending))&&globalThis.StudyCityMap.validOrigin(game)&&globalThis.StudyCityRules.valid(game.cells)&&settings&&Array.isArray(settings.websites)&&settings.websites.length<=100&&settings.websites.every(x=>typeof x==='string'&&x.length>0&&x.length<=253)&&duration(settings.studyDuration)&&duration(settings.breakDuration)&&['studyCustom','breakCustom','cityIntroStarted','cityIntroComplete','tutorialRewardClaimed','cityIntroAwaitingContinue','bricksExplained','plotExplained','constructionExplained','roadExplained'].every(key=>settings[key]===undefined||typeof settings[key]==='boolean')&&(settings.cityTutorialStep==null||[1,5,11,13,14,9,12,8].includes(settings.cityTutorialStep))&&validReward&&typeof settings.configured==='boolean'&&(payload.notes===null||typeof payload.notes==='string'&&payload.notes.length<=100000));
}

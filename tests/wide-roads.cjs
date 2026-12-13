const assert=require('node:assert/strict');require('../public/city-rules.js');const rules=globalThis.StudyCityRules;
const N=8,index=(r,c)=>r*N+c;
const fresh=()=>Array.from({length:N*N},()=>({owned:true,terrain:'grass',building:null,pending:null}));
const line=(cells,axis,cross,start,end)=>{for(let n=start;n<=end;n++)cells[axis==='c'?index(cross,n):index(n,cross)].terrain='road';};
for(const axis of ['c','r']){
 const cells=fresh();line(cells,axis,2,1,6);assert.equal(rules.wideRoads(cells).size,0,'one strip stays two lanes');
 line(cells,axis,3,1,6);let layout=rules.wideRoads(cells);assert.equal(layout.size,12);assert([...layout.values()].every(v=>v.axis===axis),'both strips run longitudinally');
 for(const [i,v]of layout){assert.equal(layout.get(v.partner).partner,i);assert.notEqual(v.side,layout.get(v.partner).side);}
 assert.equal(rules.wideRoads(JSON.parse(JSON.stringify(cells))).size,12,'reload retains merged road');
 for(let n=1;n<=6;n++)cells[axis==='c'?index(3,n):index(n,3)].terrain='grass';assert.equal(rules.wideRoads(cells).size,0,'erase narrows road immediately');
}
let cells=fresh();for(const i of [index(2,2),index(2,3),index(3,3)])cells[i].terrain='road';assert.equal(rules.wideRoads(cells).size,0,'ordinary bend is not four lanes');
cells=fresh();for(const i of [7,8,15,16])cells[i].terrain='road';assert.equal(rules.wideRoads(cells).size,0,'no wrapping across map edges');
cells=fresh();line(cells,'c',2,1,5);line(cells,'c',3,1,5);cells[index(3,2)].owned=false;assert(!rules.wideRoads(cells).has(index(3,2)),'hidden plots do not merge');
// Every rotation of a two-plot-wide L shares one four-cell turning block.
function elbow(turn=0){const cells=fresh();for(let r=0;r<=4;r++)for(let c=0;c<=4;c++)if(r>=3||c>=3){let rr=r,cc=c;for(let n=0;n<turn;n++)[rr,cc]=[cc,N-1-rr];cells[index(rr,cc)].terrain='road';}return cells;}
for(let turn=0;turn<4;turn++){
 const cells=elbow(turn),layout=rules.wideRoads(cells),corners=[...new Set([...layout.values()].map(v=>v.corner).filter(Boolean))];
 assert.equal(corners.length,1);assert.equal(corners[0].kind,'bend');assert.equal([...layout.values()].filter(v=>v.corner===corners[0]).length,4,'both lanes share the corner');
 assert.equal((corners[0].ports[1]-corners[0].ports[0]+4)%4%2,1,'corner connects adjacent full-width arms');
 const loaded=rules.wideRoads(JSON.parse(JSON.stringify(cells)));assert.equal([...loaded.values()].filter(v=>v.corner?.kind==='bend').length,4,'reload retains corner');
}
cells=elbow();for(let r=0;r<3;r++)for(let c=3;c<=4;c++)cells[index(r,c)].terrain='grass';assert([...rules.wideRoads(cells).values()].every(v=>!v.corner),'erasing the arm removes the turn');
cells=elbow();line(cells,'c',3,5,7);line(cells,'c',4,5,7);let corners=[...new Set([...rules.wideRoads(cells).values()].map(v=>v.corner).filter(Boolean))];assert.equal(corners.length,1);assert.equal(corners[0].kind,'junction','a T junction must not show a misleading turn');
cells=fresh();for(let r=0;r<=6;r++)for(let c=0;c<=6;c++)if(r<2||c<2)cells[index(r,c)].terrain='road';assert([...rules.wideRoads(cells).values()].some(v=>v.corner?.kind==='bend'),'corner on the map edge remains valid');
console.log('PASS: parallel four-lane strips, all four bend rotations, shared corner blocks, reload, erased-arm recalculation, junctions, ordinary narrow bends and map boundaries.');

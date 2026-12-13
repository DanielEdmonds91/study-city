// Offline design tool: write the approved rows to city-map.js, not a random map.
const size=32, cells=Array.from({length:size*size},(_,i)=>({i,r:Math.floor(i/size),c:i%size,t:'g'}));
const oval=(r,c,y,x,ry,rx)=>((r-y)/ry)**2+((c-x)/rx)**2;
const island=p=>oval(p.r,p.c,18,26,4,3.3)<=1;
const starter=p=>p.r>=15&&p.r<=17&&p.c>=14&&p.c<=17;
const coast=r=>19.6+3*Math.sin(r/4)+1.2*Math.cos(r/2.7);
const water=cells.filter(p=>!island(p)&&!starter(p)).sort((a,b)=>(b.c-coast(b.r))-(a.c-coast(a.r))||a.i-b.i).slice(0,256);
water.forEach(p=>p.t='w');
const forestScore=p=>{
 const {r,c}=p;
 let s=11.4+2.2*Math.sin(r/3.2)+1.0*Math.cos(r/1.9)-c;
 // Grass reaches deep into woodland; broad clearings break up the canopy.
 for(const [y,x,ry,rx,weight]of [[6,4,3,3,-11],[21,6,3.4,3.4,-13],[27,3,2.5,2.5,-10],[15,9,2.8,5,-9],[25,10,2,5,-8],
  // Separate woodland pockets among grass, with generous spaces between them.
  [18,11,1.4,1.4,18],[23,14,1.7,1.5,18],[29,18,2.2,2.2,14]])s+=weight*Math.exp(-oval(r,c,y,x,ry,rx));
 return s;
};
const pockets=p=>oval(p.r,p.c,18,11,1.3,1.4)<=1||oval(p.r,p.c,23,14,1.5,1.5)<=1;
const clearing=p=>oval(p.r,p.c,6,4,1.6,1.6)<=1;
const pocketMeadow=p=>oval(p.r,p.c,18,11,2.8,2.8)<=1||oval(p.r,p.c,23,14,3,3)<=1;
const groves=cells.filter(p=>p.t!=='w'&&pockets(p));groves.forEach(p=>p.t='f');
cells.filter(p=>p.t==='g'&&!island(p)&&!starter(p)&&!pocketMeadow(p)&&!clearing(p)).sort((a,b)=>forestScore(b)-forestScore(a)||a.i-b.i).slice(0,384-groves.length).forEach(p=>p.t='f');
const rows=Array.from({length:size},(_,r)=>cells.slice(r*size,(r+1)*size).map(p=>p.t).join(''));
console.log(JSON.stringify(rows));

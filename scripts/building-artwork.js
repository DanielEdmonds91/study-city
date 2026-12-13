/* Editable isometric building geometry. Shared by local QA and Figma import. */
const BUILDING_NAMES={Grass:{Residential:['Brick bungalow','Two-storey house','Modern flat-roof house','Small villa'],Commercial:['Café','Corner dairy','Bakery','Mini supermarket'],Industrial:['Red barn','Greenhouse','Windmill farm','Orchard shed']},Forest:{Residential:['A-frame cabin','Log cabin','Timber cottage','Raised treehouse'],Commercial:['Woodland café','Camping shop','Small lodge','Outdoor equipment shop'],Industrial:['Mushroom farm','Sawmill','Apiary','Tree nursery']},Water:{Residential:['Marina terraces','Stepped penthouse','Courtyard apartments','Glass-front residences'],Commercial:['Boardwalk café','Fresh fish market','Water-sports rentals','Waterfront restaurant'],Industrial:['Coastal cargo wharf','Ship-service dockyard','Cargo dock','Container yard']}};

function renderBuilding(terrain,category,variant,level,colors,orientation='horizontal'){
 const southeast=terrain==='Water'&&(category==='Industrial'||category==='Commercial'&&variant===2);
 const vertical=southeast&&level===2&&orientation==='vertical';
 const nativeU=level===1||vertical?44:88,nativeV=level===3||vertical?88:44;
 const U=southeast?nativeV:nativeU,V=southeast?nativeU:nativeV,W=nativeU+nativeV+4,H=[0,126,204,256][level],OY=[0,66,116,150][level],OX=nativeV+2;
 let localTurn=null;
 const key=category==='Residential'?'res':category==='Commercial'?'com':'ind';
 const points=[],issues=[],structures=[],objects=[];let floor='';
 const p=(u,v,z=0)=>{if(localTurn)[u,v]=[localTurn.u+v,localTurn.v+u];if(southeast)[u,v]=[v,u];const x=OX+u-v,y=OY+(u+v)/2-z;points.push([x,y]);return [x,y];};
 const f=a=>a.map(v=>Number(v.toFixed(4))).join(',');
 const poly=(vertices,color,label)=>'<polygon data-part="'+(label||color)+'" points="'+vertices.map(f).join(' ')+'" fill="'+colors[color]+'"/>';
 const ln=(a,b,color='cream',width=.65,label='Aligned detail')=>'<path data-part="'+label+'" d="M'+f(a)+'L'+f(b)+'" fill="none" stroke="'+colors[color]+'" stroke-width="'+width+'" stroke-linecap="round"/>';
 const l=(a,b,color='cream',width=.65,label)=>ln(p(...a),p(...b),color,width,label);
 function add(u,v,w,d,svg,label){if(localTurn)[u,v,w,d]=[localTurn.u+v,localTurn.v+u,d,w];objects.push({depth:u+v+(w+d)/2,u,v,w,d,svg,label});if(u<-.01||v<-.01||u+w>U+.01||v+d>V+.01)issues.push(label+' lies outside the plot');}
 function turned(u,v,draw){const start=structures.length;localTurn={u,v};try{draw();}finally{localTurn=null;}for(const s of structures.slice(start)){[s.u,s.v,s.w,s.d]=[u+s.v,v+s.u,s.d??0,s.w??0];if(s.bowAxis)s.bowAxis=s.bowAxis==='u'?'v':'u';}}
 function dockFerry(){
  const even=variant%2===0;
  if(vertical){const x=even?12:48;if(variant<2)house(even?6:39,3,42,7,16,6,key,'concreteL',base,{shop:true});else flat(even?6:39,3,42,7,16,key,base,{wall:'concreteL',wallRight:'concrete',shop:true});turned(x,15,()=>ferry(0,0,27,16));ferryGangway(x+2,10,5,8);for(const y of [18,35])bollard(even?75:8,y,base);}
  else {if(variant<2)house(5,3,31,10,17,6,key,'concreteL',base,{shop:true});else flat(5,3,31,10,17,key,base,{wall:'concreteL',wallRight:'concrete',shop:true});turned(even?7:20,24,()=>ferry(0,0,56,16));ferryGangway(even?9:29,16,5,10);for(const y of [28,67])bollard(even?31:7,y,base);}
 }
 function box(u,v,w,d,h,z=0,left='cream',right='clay',top='cream',label='Body'){
  if(w<=0||d<=0||h<=0)issues.push(label+' has nonpositive dimensions');
  return poly([p(u,v+d,z),p(u+w,v+d,z),p(u+w,v+d,z+h),p(u,v+d,z+h)],left,label+' / front')+poly([p(u+w,v,z),p(u+w,v+d,z),p(u+w,v+d,z+h),p(u+w,v,z+h)],right,label+' / side')+poly([p(u,v,z+h),p(u+w,v,z+h),p(u+w,v+d,z+h),p(u,v+d,z+h)],top,label+' / top');
 }
 function front(u,v,z,w,h,color='glass',frame=true){let s=poly([p(u,v,z),p(u+w,v,z),p(u+w,v,z+h),p(u,v,z+h)],color,'Front opening');if(frame)s+=l([u+w/2,v+.02,z],[u+w/2,v+.02,z+h],'cream',.55,'Window mullion');return s;}
 function side(u,v,z,w,h,color='glass'){return poly([p(u,v,z),p(u,v+w,z),p(u,v+w,z+h),p(u,v,z+h)],color,'Side window')+l([u,v+w/2,z],[u,v+w/2,z+h]);}
 function roof(u,v,w,d,h,r,k=key,z=0,wallR='clay',glass=false){
  const a=p(u-1,v-1,z+h),b=p(u+w+1,v-1,z+h),c=p(u+w+1,v+d+1,z+h),e=p(u-1,v+d+1,z+h),ra=p(u-1,v+d/2,z+h+r),rb=p(u+w+1,v+d/2,z+h+r);
  return poly([p(u+w,v,z+h),p(u+w,v+d,z+h),p(u+w,v+d/2,z+h+r)],wallR,'Gable wall')+poly([a,b,rb,ra],glass?'glass':k,'Roof / far slope')+poly([ra,rb,c,e],glass?'comGlass':k+'Roof','Roof / near slope')+ln(ra,rb,glass?'cream':k+'D',.5,'Shared roof ridge');
 }
 function facade(u,v,w,d,h,z=0,floors=1,shop=false,options={}){
  let s='';const doorW=5,doorX=u+w-8;
  for(let row=0;row<floors;row++){
   const sill=z+4+row*18,wh=Math.min(shop&&row===0?10:6,h-row*18-7);if(wh<=0)continue;
   const span=row===0?w-13:w-6,n=span>=5?Math.max(1,Math.floor(span/9)):0;
   for(let i=0;i<n;i++){const x=u+3+i*span/n,ww=Math.min(shop?7:4.5,span/n-2);if(row===0&&options.blocked&&x<options.blocked[1]&&x+ww>options.blocked[0])continue;if(x+ww>u+w-2||row===0&&x+ww>doorX-1)issues.push('Window crosses a door or wall edge');s+=front(x,v+d+.08,sill,ww,wh,shop?'comGlass':'glass');}
   const count=Math.max(1,Math.floor((d-6)/10));for(let i=0;i<count;i++)s+=side(u+w+.08,v+3+i*(d-6)/count,sill,4.5,Math.min(wh,6));
  }
  if(options.door!==false)s+=front(doorX,v+d+.1,z,doorW,11,'woodD',false)+l([doorX+4,v+d+.11,z+5],[doorX+4,v+d+.11,z+6],'cream',.6,'Door handle');return s;
 }
 function chimneySvg(u,v,base,h=9){return box(u,v,4,4,h,base,'cream','clay','cream','Chimney');}
 function house(u,v,w,d,h=24,r=10,k=key,wall='cream',z=0,options={}){
  const wallR=wall==='red'?'redD':wall==='wood'||wall==='woodL'?'woodD':'clay';
  let s=box(u,v,w,d,h,z,wall,wallR,wall)+roof(u,v,w,d,h,r,k,z,wallR);
  if(options.logs)for(let a=3;a<h;a+=4){s+=l([u,v+d+.12,z+a],[u+w,v+d+.12,z+a],'woodD',.65,'Horizontal log course')+l([u+w+.12,v,z+a],[u+w+.12,v+d,z+a],'woodD',.65,'Side log course');}
  s+=facade(u,v,w,d,h,z,options.floors||Math.max(1,Math.floor(h/18)),options.shop,{blocked:options.barn?[u+w*.28,u+w*.72]:null,door:!options.barn||w>=34});
  if(options.chimney){const cx=u+w*.63,cv=v+d*.3,at=h+r*(1-Math.abs(cv+2-v-d/2)/(d/2))-2;s+=chimneySvg(cx,cv,z+at,options.chimney===true?9:options.chimney);}
  if(options.barn){s+=front(u+w*.28,v+d+.2,z,w*.44,Math.min(18,h-3),'woodD',false);s+=l([u+w*.28,v+d+.25,z],[u+w*.72,v+d+.25,z+Math.min(18,h-3)],'cream',.9,'Barn door brace')+l([u+w*.72,v+d+.25,z],[u+w*.28,v+d+.25,z+Math.min(18,h-3)],'cream',.9,'Barn door brace');}
  add(u,v,w,d,s,'Gabled building');structures.push({type:'house',u,v,w,d,z,h,roofRise:r,floors:options.floors||Math.max(1,Math.floor(h/18))});
 }
 function flat(u,v,w,d,h=24,k=key,z=0,options={}){
  let s=box(u,v,w,d,h,z,options.wall||'cream',options.wallRight||(options.wall==='wood'?'woodD':'clay'),k)+box(u-.6,v-.6,w+1.2,d+1.2,2,z+h,k,k+'D',k+'L','Roof coping')+facade(u,v,w,d,h,z,options.floors||Math.max(1,Math.floor(h/18)),options.shop,{blocked:options.garage?[u+3,u+3+Math.min(w-14,18)]:null});
  if(options.skylight)s+=box(u+4,v+4,Math.min(14,w-8),Math.min(10,d-8),3,z+h+2,'glass','comGlass','glass','Skylight');
  if(options.chimney)s+=chimneySvg(u+w-7,v+4,z+h+2,options.chimney===true?9:options.chimney);
  if(options.garage)s+=front(u+3,v+d+.2,z,Math.min(w-14,18),Math.min(16,h-4),'woodD',false);
  add(u,v,w,d,s,'Flat roof building');structures.push({type:'flat',u,v,w,d,z,h,floors:options.floors||Math.max(1,Math.floor(h/18))});
 }
 function aFrame(u,v,w,d,peak=35,k=key,z=0){
  const frontV=v+d;let s=poly([p(u,v,z),p(u,v+d,z),p(u+w/2,v+d,z+peak),p(u+w/2,v,z+peak)],k,'A-frame / left roof')+poly([p(u+w/2,v,z+peak),p(u+w/2,v+d,z+peak),p(u+w,v+d,z),p(u+w,v,z)],k+'Roof','A-frame / right roof')+poly([p(u,frontV,z),p(u+w,frontV,z),p(u+w/2,frontV,z+peak)],'woodL','A-frame / front gable');
  const doorW=Math.min(6,w*.24),upperW=Math.min(6,w*.2);s+=front(u+w/2-doorW/2,frontV+.08,z+1,doorW,12,'glass')+poly([p(u+w/2-upperW/2,frontV+.09,z+peak*.58),p(u+w/2+upperW/2,frontV+.09,z+peak*.58),p(u+w/2,frontV+.09,z+peak*.78)],'glass','A-frame upper window');
  s+=l([u,frontV+.1,z],[u+w/2,frontV+.1,z+peak],'cream',.7,'A-frame gable edge')+l([u+w/2,frontV+.1,z+peak],[u+w,frontV+.1,z],'cream',.7,'A-frame gable edge');
  if(peak<30)issues.push('A-frame upper window exceeds roof');add(u,v,w,d,s,'A-frame building');structures.push({type:'aframe',u,v,w,d,z,peak});
 }
 function deckSvg(u,v,w,d,z=0,stilts=false){
  let s='';if(stilts){const posts=[];for(let x=u+2;x<=u+w-2;x+=Math.max(14,(w-4)/Math.max(1,Math.ceil((w-4)/20))))for(const y of[v+2,v+d-2])posts.push([x,y]);for(const[x,y]of posts)s+=box(x-1,y-1,2,2,12,z-12,'wood','woodD','woodL','Supporting pile');}
  s+=box(u,v,w,d,2,z,'wood','woodD','woodL','Deck');for(let x=u+4;x<u+w;x+=5)s+=l([x,v,z+2.03],[x,v+d,z+2.03],'woodD',.4,'Deck board seam');return s;
 }
 function deck(u,v,w,d,z=0,stilts=false){add(u,v,w,d,deckSvg(u,v,w,d,z,stilts),'Deck');}
 function ladder(u,v,w,height,base=0){let s=l([u,v,base],[u,v,base+height],'woodD',1.2,'Ladder rail')+l([u+w,v,base],[u+w,v,base+height],'woodD',1.2,'Ladder rail');for(let h=2;h<height;h+=4)s+=l([u,v,base+h],[u+w,v,base+h],'wood',1.4,'Ladder rung');add(u,v,w,1,s,'Ladder');}
 function balcony(u,v,w,z,posts=false){let s=deckSvg(u,v,w,5,z);const near=v+5;for(let x=u;x<=u+w;x+=w/Math.max(1,Math.ceil(w/6)))s+=l([x,near,z+2],[x,near,z+7],'cream',.6,'Balcony baluster');s+=l([u,near,z+7],[u+w,near,z+7],'cream',.7,'Balcony handrail');if(posts)for(const x of[u,u+w-1])s+=box(x,near-1,1,1,z,0,'wood','woodD','woodL','Verandah support');add(u,v,w,5,s,'Balcony');}
 function awning(u,v,w,z,k=key,base=0,posts=false){
  let s=poly([p(u,v,z+2),p(u+w,v,z+2),p(u+w,v+6,z),p(u,v+6,z)],k,'Shop awning');for(let i=0;i<4;i++)s+=poly([p(u+i*w/4,v,z+2),p(u+i*w/4+w/8,v,z+2),p(u+i*w/4+w/8,v+6,z),p(u+i*w/4,v+6,z)],'cream','Awning stripe');s+=poly([p(u,v+6,z),p(u+w,v+6,z),p(u+w,v+6,z-2),p(u,v+6,z-2)],k+'D','Awning valance');if(posts)for(const x of[u,u+w-1])s+=box(x,v+5,1,1,z-base,base,'wood','woodD','woodL','Awning post');add(u,v,w,6,s,'Awning');
 }
 function sign(u,v,w,z,k=key,cafe=false){let s=front(u,v,z,w,4,k,false);if(cafe){s+=front(u+w/2-2,v+.02,z+.8,3,2,'cream',false)+l([u+w/2+1,v+.03,z+1],[u+w/2+2.3,v+.03,z+1.5],'cream',.7,'Cup handle');}else for(let i=0;i<3;i++)s+=l([u+2+i*(w-4)/3,v+.02,z+2],[u+3.5+i*(w-4)/3,v+.02,z+2],'cream',.8,'Shop sign mark');add(u,v,w,.1,s,'Facade sign');}
 function crate(u,v,z=0,w=5,d=5,h=6){add(u,v,w,d,box(u,v,w,d,h,z,'wood','woodD','woodL','Crate')+l([u,v+d+.05,z+h/2],[u+w,v+d+.05,z+h/2],'cream',.5), 'Crate');}
 function table(u,v,z=0){let s=box(u+2,v+2,1.5,1.5,5,z,'wood','woodD','woodL','Table leg')+box(u,v,6,6,1,z+5,'wood','woodD','woodL','Tabletop');add(u,v,6,6,s,'Outdoor table');}
 function lumber(u,v,z=0,rows=1,w=12,d=13){let s='';for(let row=0;row<rows;row++)for(let i=0;i<3;i++)s+=box(u+i*w/3,v,w/3-0.6,d,2.5,z+row*2.5,'wood','woodD','woodL','Timber stack');add(u,v,w,d,s,'Timber stack');}
 function pine(u,v,h=25){
  const center=p(u,v);let s=box(u-1,v-1,2,2,7,0,'wood','woodD','woodL','Pine trunk');const a=[center[0],center[1]-h],b=[center[0]-7,center[1]-h+13],c=[center[0]-3,center[1]-h+13],d=[center[0]-9,center[1]-5],e=[center[0]+9,center[1]-5],g=[center[0]+3,center[1]-h+13],i=[center[0]+7,center[1]-h+13];points.push(a,b,c,d,e,g,i);s+=poly([a,b,c,d,e,g,i],'tree','Angular pine')+poly([a,[center[0],center[1]-5],e,g,i],'treeD','Pine shade');add(u-5,v-5,10,10,s,'Pine');}
 function orchardTree(u,v,h=15){let s=box(u-1,v-1,2,2,h-4,0,'wood','woodD','woodL','Orchard trunk')+box(u-4,v-4,8,8,7,h-7,'tree','treeD','treeL','Angular fruit tree');add(u-4,v-4,8,8,s,'Orchard tree');}
 function planter(u,v,w,d=4,z=0){add(u,v,w,d,box(u,v,w,d,2,z,'cream','clay','treeL','Planter'),'Planter');}
 function greenhouse(u,v,w,d,z=0){let s=box(u,v,w,d,13,z,'glass','comGlass','glass','Glass walls')+roof(u,v,w,d,13,9,'com',z,'comGlass',true);for(let i=0;i<=Math.max(3,Math.round(w/7));i++){const x=u+i*w/Math.max(3,Math.round(w/7));s+=l([x,v,z+13],[x,v+d/2,z+22],'cream',.8,'Glass roof rib')+l([x,v+d/2,z+22],[x,v+d,z+13],'cream',.8,'Glass roof rib')+l([x,v+d,z],[x,v+d,z+13],'cream',.8,'Glazing mullion');}s+=l([u,v+d,z+13],[u+w,v+d,z+13],'cream',.8,'Glass eave frame');add(u,v,w,d,s,'Greenhouse');structures.push({type:'greenhouse',u,v,w,d,z,h:13});}
 function windmill(u,v,w,d,h,radius){
  let s=box(u,v,w,d,h,0,'cream','clay','cream','Mill tower')+roof(u,v,w,d,h,10,'ind',0)+front(u+w/2-2.5,v+d+.1,0,5,11,'woodD',false);
  const hub=[u+w/2,v+d+.3,h-6],cx=hub[0],vv=hub[1],cz=hub[2];
  for(let a=0;a<4;a++){const angle=Math.PI/4+a*Math.PI/2,du=Math.cos(angle),dz=Math.sin(angle),pu=-dz,pz=du,inner=radius*.3,outer=radius;const blade=[[cx+du*inner+pu*1.3,vv,cz+dz*inner+pz*1.3],[cx+du*outer+pu*2,vv,cz+dz*outer+pz*2],[cx+du*outer-pu*2,vv,cz+dz*outer-pz*2],[cx+du*inner-pu*1.3,vv,cz+dz*inner-pz*1.3]];s+=poly(blade.map(a=>p(...a)),'cream','Windmill blade')+l(hub,[cx+du*outer,vv,cz+dz*outer],'woodD',.8,'Blade spar');}
  s+=front(cx-1.5,vv+.02,cz-1.5,3,3,'woodD',false);add(u,v,w,d,s,'Windmill');structures.push({type:'windmill',u,v,w,d,h,radius});
 }
 function canopy(u,v,w,d,z,h,stack=false){let s='';for(const[x,y]of[[u+1,v+1],[u+w-2,v+1],[u+1,v+d-2],[u+w-2,v+d-2]])s+=box(x,y,1.5,1.5,h,z,'wood','woodD','woodL','Canopy post');if(stack)for(let i=0;i<Math.max(1,Math.floor(w/15));i++)for(let row=0;row<3;row++)for(let j=0;j<3;j++)s+=box(u+4+i*15+j*3,v+3,2.5,d-7,2.5,z+row*2.5,'wood','woodD','woodL','Covered firewood');s+=box(u,v,w,d,2,z+h,'ind','indD','indL','Canopy roof');add(u,v,w,d,s,'Supported canopy');}
 function treehouse(u,v,w,d,deckZ,rooms){let s='';for(const[x,y]of[[u+w*.25,v+d*.32],[u+w*.74,v+d*.7]]){s+=box(x-2,y-2,4,4,deckZ,0,'wood','woodD','woodL','Supporting tree trunk')+l([x,y,deckZ*.5],[u+2,v+2,deckZ],'woodD',1.5,'Tree branch support')+l([x,y,deckZ*.5],[u+w-2,v+d-2,deckZ],'woodD',1.5,'Tree branch support');}s+=deckSvg(u,v,w,d,deckZ);floor+=s;for(const r of rooms)house(r[0],r[1],r[2],r[3],r[4],r[5]||8,'res','woodL',deckZ+2,{floors:Math.max(1,Math.floor(r[4]/18))});ladder(u+2,v+d+.1,7,deckZ+2);structures.push({type:'treehouse',u,v,w,d,deckZ,rooms});}
 function boat(u,v,w=10,d=14,z=-13,mast=true){
  const a=p(u,v,z+3),b=p(u+w,v,z+3),c=p(u+w,v+d-3,z+3),e=p(u+w/2,v+d,z+3),g=p(u,v+d-3,z+3);let s='';if(!mast&&z>2)for(const x of[u+2,u+w-4])s+=box(x,v+2,2,Math.max(2,d-4),z-2,2,'wood','woodD','woodL','Boat repair cradle');s+=poly([a,b,c,e,g], 'woodL','Boat deck')+poly([g,e,p(u+w/2,v+d,z),p(u,v+d-3,z)],'com','Boat hull front')+poly([e,c,p(u+w,v+d-3,z),p(u+w/2,v+d,z)],'comD','Boat hull side');
  if(mast){const m=[u+w/2,v+d/2,z+3];s+=l(m,[m[0],m[1],z+28],'woodD',1,'Mast')+poly([p(m[0]-.3,m[1],z+27),p(m[0]-.3,m[1],z+7),p(u+.5,m[1],z+8)],'cream','Sail');}else s+=box(u+2,v+3,w-4,d-7,2,z+3,'cream','clay','cream','Boat bench');add(u,v,w,d,s,'Boat');}
 function pontoon(u,v,w,d){let s=box(u,v,w,d,5,-4,'com','comD','woodL','Floating pontoon');for(let x=u+4;x<u+w;x+=5)s+=l([x,v,1.03],[x,v+d,1.03],'woodD',.4,'Floating deck board');floor+=s;}
 function bollard(u,v,z=4){add(u,v,3,3,box(u+.5,v+.5,2,2,3,z,'concreteD','concreteD','concrete','Mooring bollard')+box(u,v,3,3,1,z+3,'ind','indD','indL','Bollard cap'),'Mooring bollard');}
 function ferry(u,v,w=56,d=16,z=-13){
  const deck=z+13,outline=[[u,v],[u+w-6,v],[u+w,v+d/2],[u+w-6,v+d],[u,v+d]];
  let s=poly([p(u,v+d,z),p(u+w-6,v+d,z),p(u+w-6,v+d,deck),p(u,v+d,deck)],'com','Ferry hull / front')+poly([p(u+w-6,v+d,z),p(u+w,v+d/2,z),p(u+w,v+d/2,deck),p(u+w-6,v+d,deck)],'comD','Ferry hull / bow')+poly(outline.map(([x,y])=>p(x,y,deck)),'luxuryWhite','Ferry passenger deck');
  s+=box(u+8,v+2,w-16,d-4,9,deck,'luxuryWhite','luxuryShade','luxuryWhite','Ferry passenger cabin');
  for(let x=u+10;x<u+w-10;x+=6)s+=front(x,v+d-1.94,deck+3,4.5,4,'luxuryGlass',false);
  s+=side(u+w-8+.06,v+3,deck+3,d-6,4,'luxuryGlassD')+box(u+6,v+1,w-12,d-2,1,deck+9,'luxuryWhite','luxuryShade','luxuryWhite','Ferry canopy roof');
  s+=box(u+11,v+5,3,4,5,deck+10,'concrete','concreteD','concreteL','Ferry funnel');
  for(let x=u+3;x<u+w-5;x+=7)s+=l([x,v+d,deck],[x,v+d,deck+3],'cream',.6,'Ferry deck railing');
  s+=l([u+3,v+d,deck+3],[u+w-6,v+d,deck+3],'cream',.7,'Ferry handrail');
  add(u,v,w,d,s,'Passenger ferry');structures.push({type:'ferry',u,v,w,d,z,deck,bowAxis:'u'});
 }
 function ferryGangway(u,v,w=5,d=10){
  const far=v+d;let s=poly([p(u,v,4),p(u+w,v,4),p(u+w,far,0),p(u,far,0)],'concreteL','Ferry boarding gangway');
  for(const x of [u,u+w])s+=l([x,v,7],[x,far,3],'concreteD',.8,'Gangway handrail');
  add(u,v,w,d,s,'Ferry boarding gangway');structures.push({type:'gangway',u,v,w,d,startZ:4,endZ:0});
 }
 function net(u,v,w,h,z=2){let s=box(u,v,1.5,1.5,h,z,'wood','woodD','woodL','Net post')+box(u+w,v,1.5,1.5,h,z,'wood','woodD','woodL','Net post');for(let i=0;i<=6;i++)s+=l([u+1,v+.1,z+h*i/6],[u+w,v+.1,z+h*i/6],'line',.45,'Net horizontal')+l([u+1+(w-1)*i/6,v+.1,z],[u+1+(w-1)*i/6,v+.1,z+h],'line',.45,'Net vertical');add(u,v,w+1.5,1.5,s,'Net frame');}
 function crane(u,v,z=2,reach=14,h=23){let s=box(u,v,2,2,h,z,'wood','woodD','woodL','Jetty hoist');s+=l([u+1,v+1,z+h],[u+reach,v+1,z+h],'woodD',1.5,'Hoist arm')+l([u+1,v+1,z+h-10],[u+reach,v+1,z+h],'woodD',1.2,'Hoist brace')+l([u+reach,v+1,z+h],[u+reach,v+1,z+5],'line',.55,'Hoist rope');add(u,v,reach,2,s,'Jetty hoist');}
 function shippingContainer(u,v,w,d,z=4,k='com',h=10){
  const shades=k==='red'?['red','redD','red']:[k,k+'D',k+'L'];
  let s=box(u,v,w,d,h,z,...shades,'Shipping container');
  for(let x=u+2;x<u+w-1;x+=3){s+=l([x,v+d+.06,z+1],[x,v+d+.06,z+h-1],shades[1],.55,'Container corrugation');s+=l([x,v,z+h+.04],[x,v+d,z+h+.04],shades[1],.35,'Container roof rib');}
  s+=l([u,v+d+.08,z+1],[u+w,v+d+.08,z+1],'cream',.5,'Container bottom rail')+l([u,v+d+.08,z+h-1],[u+w,v+d+.08,z+h-1],'cream',.5,'Container top rail');
  for(const y of [v+d*.25,v+d*.5,v+d*.75])s+=l([u+w+.08,y,z+1],[u+w+.08,y,z+h-1],'cream',.55,'Container door locking bar');
  add(u,v,w,d,s,'Shipping container');structures.push({type:'container',u,v,w,d,z,h});
 }
 function dockCrane(u,v,reach,h,z=4){
  let s=box(u,v,9,9,3,z,'concrete','concreteD','concreteL','Cargo crane pedestal');
  for(const x of [u+1,u+6])for(const y of [v+1,v+6])s+=box(x,y,2,2,h-3,z+3,'ind','indD','indL','Cargo crane steel leg');
  for(let a=3;a<h-5;a+=10){const b=Math.min(a+10,h-3);s+=l([u+2,v+8,z+a],[u+7,v+8,z+b],'indD',.8,'Crane lattice brace')+l([u+7,v+8,z+a],[u+2,v+8,z+b],'indD',.8,'Crane lattice brace');}
  s+=box(u,v,9,9,5,z+h,'ind','indD','indL','Cargo crane cab')+front(u+1,v+9.08,z+h+1,6,3,'glass',false);
  s+=box(u+5,v+2,reach-5,3,2,z+h+5,'ind','indD','indL','Crane boom lower beam');
  s+=l([u+5,v+4,z+h+11],[u+reach,v+4,z+h+7],'ind',1.6,'Crane boom upper beam');
  for(let x=5;x<reach-2;x+=6){const y1=h+11-4*(x-5)/(reach-5),y2=h+11-4*(Math.min(reach,x+6)-5)/(reach-5);s+=l([u+x,v+4,z+h+7],[u+Math.min(reach,x+6),v+4,z+y2],'indD',.8,'Boom diagonal brace')+l([u+x,v+4,z+y1],[u+x,v+4,z+h+7],'indD',.65,'Boom vertical brace');}
  const hook=u+reach-3;s+=l([hook,v+3.5,z+h+7],[hook,v+3.5,z+11],'line',.9,'Cargo crane hoist cable')+l([hook,v+3.5,z+11],[hook,v+3.5,z+8],'concreteD',1.3,'Crane hook')+l([hook,v+3.5,z+8],[hook+2,v+3.5,z+9],'concreteD',1.3,'Crane hook');
  add(u,v,reach,9,s,'Cargo crane');structures.push({type:'dock-crane',u,v,w:reach,d:9,h:h+11,z});
 }
 function gantryCrane(u,v,w,d,h,z=4){
  let s='';for(const y of [v+2,v+d-3])s+=l([u,y,z+.1],[u+w,y,z+.1],'concreteD',1.2,'Gantry ground rail');
  for(const x of [u,u+w-3])for(const y of [v,v+d-3])s+=box(x,y,3,3,2,z,'concrete','concreteD','concreteL','Gantry foot')+box(x+.5,y+.5,2,2,h-2,z+2,'ind','indD','indL','Gantry steel column');
  for(const y of [v,v+d-3])s+=box(u,y,w,3,3,z+h,'ind','indD','indL','Gantry cross beam');
  for(const x of [u,u+w-3])s+=box(x,v,3,d,3,z+h,'ind','indD','indL','Gantry top rail');
  for(const x of [u+1,u+w-1])for(const y of [v+1,v+d-2])s+=l([x,y,z+h-9],[x+(x<u+w/2?6:-6),y,z+h],'indD',1.1,'Gantry diagonal brace');
  const cu=u+w/2,cv=v+d/2;s+=box(cu-4,cv-3,8,6,4,z+h+3,'ind','indD','indL','Gantry trolley')+front(cu-3,cv+3.08,z+h+4,6,2,'glass',false);
  s+=l([cu,cv,z+h+3],[cu,cv,z+12],'line',.9,'Gantry hoist cable')+box(cu-3,cv-1,6,2,2,z+10,'concreteD','concreteD','concrete','Container lifting spreader');
  add(u,v,w,d,s,'Container gantry');structures.push({type:'gantry',u,v,w,d,z,h:h+7});
 }
 function fishCounter(u,v,z,w,d=5){let s=box(u,v,w,d,5,z,'comL','comD','cream','Fish display counter');for(let x=u+3;x<u+w-3;x+=7){const y=v+d/2,zz=z+5.05;s+=poly([p(x-2,y,zz),p(x-1,y-.8,zz),p(x+1,y-.8,zz),p(x+2,y,zz),p(x+1,y+.8,zz),p(x-1,y+.8,zz)],'comGlass','Fish')+poly([p(x-2,y,zz),p(x-3,y-1,zz),p(x-3,y+1,zz)],'comGlass','Fish tail');}add(u,v,w,d,s,'Fish display counter');}
 // Public-facing waterfront details share the same plot coordinates and palette.
 function businessSign(u,v,w,z,kind){
  const h=9;let s=front(u,v,z,w,h,'comRoof',false),cx=u+w/2;
  const line=(x,y,a,b,width=.8)=>l([x,v+.08,z+y],[a,v+.08,z+b],'cream',width,kind+' pictogram');
  if(kind==='coffee'){s+=front(cx-3,v+.06,z+2,5,4,'cream',false)+line(cx+2,3,cx+4,3)+line(cx+4,3,cx+4,5)+line(cx+4,5,cx+2,5)+line(cx-4,1,cx+4,1)+line(cx-2,7,cx-2,8)+line(cx+1,7,cx+1,8);}
  if(kind==='fish'||kind==='seafood'){s+=poly([p(cx-4,v+.06,z+4.5),p(cx-2,v+.06,z+6.5),p(cx+2,v+.06,z+6.5),p(cx+4,v+.06,z+4.5),p(cx+2,v+.06,z+2.5),p(cx-2,v+.06,z+2.5)],'cream','Fish shop emblem')+poly([p(cx-4,v+.06,z+4.5),p(cx-6,v+.06,z+2.5),p(cx-6,v+.06,z+6.5)],'cream','Fish emblem tail');s+=front(cx+1.8,v+.1,z+4.5,.8,.8,'comRoof',false);if(kind==='seafood'){s+=line(u+w-2,1,u+w-2,7)+line(u+w-3,7,u+w-3,5)+line(u+w-1,7,u+w-1,5)+line(u+w-3,5,u+w-1,5);}}
  if(kind==='charter'||kind==='rental'){s+=poly([p(cx-5,v+.06,z+4),p(cx+5,v+.06,z+4),p(cx+3,v+.06,z+1.8),p(cx-3,v+.06,z+1.8)],'cream','Rental boat emblem')+poly([p(cx,v+.08,z+4.5),p(cx,v+.08,z+8),p(cx+4,v+.08,z+4.5)],'cream','Rental sail emblem')+line(cx,4,cx,8)+line(cx-6,1,cx+6,1);}
  if(kind==='dining'){s+=poly(Array.from({length:20},(_,i)=>{const a=i*Math.PI/10;return p(cx+2.7*Math.cos(a),v+.08,z+4.5+2.7*Math.sin(a));}),'cream','Restaurant plate emblem');s+=poly(Array.from({length:20},(_,i)=>{const a=i*Math.PI/10;return p(cx+1.9*Math.cos(a),v+.1,z+4.5+1.9*Math.sin(a));}),'comL','Restaurant plate centre');for(const x of [u+3,u+w-3])s+=line(x,1.5,x,7.5);for(const x of [u+2,u+4])s+=line(x,7.5,x,5.5);s+=line(u+2,5.5,u+4,5.5)+line(u+w-3,7.5,u+w-2,6);}
  for(const x of [u+1,u+w-2])s+=l([x,v,z-3],[x,v,z+1],'woodD',.8,'Sign mounting bracket');
  add(u,v,w,.2,s,kind+' business sign');structures.push({type:'business-sign',kind,u,v,w,d:.2,z});
 }
 function diningSet(u,v,z=4,umbrella=false){
  let s=box(u+4.5,v+4.5,1,1,5,z,'wood','woodD','woodL','Dining table pedestal')+box(u+2,v+2,6,6,1,z+5,'cream','clay','cream','Dining tabletop');
  for(const [x,y]of [[u+.5,v+3],[u+7,v+3],[u+3,v+.5],[u+3,v+7]]){for(const dx of [0,2])s+=box(x+dx,y, .7,2.5,3,z,'wood','woodD','woodL','Dining chair leg');s+=box(x,y,2.7,2.5,.8,z+3,'com','comD','comL','Dining chair seat')+box(x,y+.1,2.7,.6,3,z+3.8,'com','comD','comL','Dining chair back');}
  s+=box(u+4,v+4,2,2,.3,z+6.05,'luxuryWhite','cream','luxuryWhite','Dinner plate')+box(u+6.5,v+4,1,1,1.5,z+6.05,'glass','comGlass','glass','Table glass');
  if(umbrella){s+=box(u+4.6,v+4.6,.8,.8,15,z,'wood','woodD','woodL','Parasol pole');const center=p(u+5,v+5,z+18),corners=[[u+.5,v+.5],[u+9.5,v+.5],[u+9.5,v+9.5],[u+.5,v+9.5]];for(let i=0;i<4;i++)s+=poly([center,p(...corners[i],z+15),p(...corners[(i+1)%4],z+15)],i%2?'cream':'com','Striped dining parasol');}
  add(u,v,10,10,s,'Outdoor dining with chairs');structures.push({type:'dining',u,v,w:10,d:10,z,umbrella});
 }
 function menuBoard(u,v,z=4){let s=box(u,v,5,1,8,z,'wood','woodD','woodL','Menu board')+front(u+.5,v+1.05,z+2,4,5,'comRoof',false);for(let y=3;y<7;y+=1.5)s+=l([u+1,v+1.1,z+y],[u+4,v+1.1,z+y],'cream',.5,'Menu chalk line');add(u,v,5,1,s,'Menu board');structures.push({type:'menu',u,v,w:5,d:1});}
 function coffeeCounter(u,v,w,z=4){let s=box(u,v,w,4,6,z,'woodL','woodD','cream','Coffee serving counter')+box(u+2,v+.5,6,2.5,4,z+6,'concrete','concreteD','concreteL','Espresso machine')+front(u+2.5,v+3.05,z+7,5,2,'comRoof',false);for(let x=u+9;x<u+w-1;x+=3)s+=box(x,v+1,1.6,1.6,2,z+6,'cream','clay','cream','Coffee cup');add(u,v,w,4,s,'Coffee serving counter');structures.push({type:'coffee-counter',u,v,w,d:4});}
 function ticketWindow(u,v,w,z=4){let s=front(u,v,z+5,w,8,'comGlass',false)+box(u,v-.2,w,1.2,1,z+5,'cream','clay','cream','Booking counter');s+=front(u+1,v+.05,z+7,w*.45,3,'cream',false);for(let x=u+w*.6;x<u+w-1;x+=2)s+=l([x,v+.1,z+7],[x+1,v+.1,z+7],'comRoof',.6,'Tickets on display');add(u,v-.2,w,1.2,s,'Rental booking window');structures.push({type:'ticket-window',u,v,w,d:1});}
 function leisureBoat(u,v,w,d,mast=false,z=-13){boat(u,v,w,d,z,mast);structures.push({type:'rental-boat',u,v,w,d,z,bowAxis:'v'});}
 function charterBoat(u,v,w,d,z=-13){
  const deck=z+5;let s=poly([p(u,v,z),p(u+w,v,z),p(u+w,v+d-4,z),p(u+w/2,v+d,z),p(u,v+d-4,z)],'com','Charter hull outline')+poly([p(u,v+d-4,z),p(u+w/2,v+d,z),p(u+w/2,v+d,deck),p(u,v+d-4,deck)],'com','Charter hull front')+poly([p(u+w/2,v+d,z),p(u+w,v+d-4,z),p(u+w,v+d-4,deck),p(u+w/2,v+d,deck)],'comD','Charter hull side')+poly([p(u,v,deck),p(u+w,v,deck),p(u+w,v+d-4,deck),p(u+w/2,v+d,deck),p(u,v+d-4,deck)],'luxuryWhite','Charter deck');
  s+=box(u+2,v+3,w-4,Math.max(4,d*.32),6,deck,'luxuryWhite','luxuryShade','comL','Charter cabin')+front(u+3,v+3+Math.max(4,d*.32)+.06,deck+2,w-6,3,'comGlass',false);
  for(const x of [u+1,u+w-1])s+=l([x,v+1,deck+2],[x,v+4,deck+12],'woodD',.6,'Fishing rod')+l([x,v+4,deck+12],[x,v+6,deck+3],'line',.35,'Fishing rod line');
  add(u,v,w,d,s,'Charter fishing boat');structures.push({type:'charter-boat',u,v,w,d,z,deck});
 }
 function publicCanopy(u,v,w,d,h,z=4){let s='';for(const [x,y]of [[u,v],[u+w-1,v],[u,v+d-1],[u+w-1,v+d-1]])s+=box(x,y,1,1,h,z,'wood','woodD','woodL','Public canopy support');s+=box(u,v,w,d,1,z+h,'com','comD','comL','Public market canopy');add(u,v,w,d,s,'Public market canopy');}
 function marketHall(u,v,w,d,h,z=4){
  let s=box(u,v,w,d,h,z,'cream','clay','cream','Public market hall');const rise=10;
  const arch=y=>z+h+rise*Math.sin(Math.PI*(y-v+1)/(d+2));
  for(let i=0;i<8;i++){const y=v-1+(d+2)*i/8,y2=v-1+(d+2)*(i+1)/8;s+=poly([p(u-1,y,arch(y)),p(u+w+1,y,arch(y)),p(u+w+1,y2,arch(y2)),p(u-1,y2,arch(y2))],i<4?'com':'comRoof','Vaulted market roof');}
  s+=poly([p(u+w,v,z+h),...Array.from({length:9},(_,i)=>{const y=v+d*i/8;return p(u+w,y,arch(y))}),p(u+w,v+d,z+h)],'cream','Market arch end');
  s+=facade(u,v,w,d,h,z,1,true);add(u-1,v-1,w+2,d+2,s,'Vaulted public market');structures.push({type:'market-hall',u,v,w,d,z,h});
 }
 function sailDiningCanopy(u,v,w,d,z=4){
  const anchors=[[u,v,19],[u+w-1,v,21],[u+w/2,v+d-1,17]];let s='';for(const [x,y,h]of anchors)s+=box(x,y,1,1,h,z,'wood','woodD','woodL','Dining sail support');s+=poly(anchors.map(([x,y,h])=>p(x+.5,y+.5,z+h)),'cream','Restaurant shade sail');
  for(let i=0;i<3;i++)s+=ln(p(anchors[i][0]+.5,anchors[i][1]+.5,z+anchors[i][2]),p(anchors[(i+1)%3][0]+.5,anchors[(i+1)%3][1]+.5,z+anchors[(i+1)%3][2]),'com',1,'Shade sail edge');add(u,v,w,d,s,'Supported restaurant sail');structures.push({type:'dining-sail',u,v,w,d,z});
 }
 function rentalHub(u,v,w,d,h,z=4){
  let s=box(u,v,w,d,h,z,'luxuryWhite','woodD','comL','Water-sports pavilion')+facade(u,v,w,d,h,z,1,true);
  s+=poly([p(u-1,v-1,z+h+9),p(u+w+1,v-1,z+h+9),p(u+w+1,v+d+1,z+h+1),p(u-1,v+d+1,z+h+1)],'com','Sloping marina roof')+poly([p(u+w,v,z+h),p(u+w,v,z+h+8.5),p(u+w,v+d,z+h+1.5),p(u+w,v+d,z+h)],'woodL','Marina roof end');
  add(u-1,v-1,w+2,d+2,s,'Water-sports rental pavilion');structures.push({type:'rental-hub',u,v,w,d,z,h});
 }
 function kayakRack(u,v,w=8,d=12,z=4){
  let s='';for(const [x,y]of [[u+1,v+2],[u+w-2,v+2],[u+1,v+d-3],[u+w-2,v+d-3]])s+=box(x,y,1,1,12,z,'wood','woodD','woodL','Kayak rack support');
  for(let t=0;t<3;t++){const zz=z+3+t*4;s+=poly([p(u+1,v+d/2,zz),p(u+3,v,zz),p(u+w-3,v,zz),p(u+w-1,v+d/2,zz),p(u+w-3,v+d,zz),p(u+3,v+d,zz)],t%2?'cream':'comL','Rental kayak')+box(u+3,v+4,w-6,d-8,.5,zz,'comD','comD','comD','Kayak cockpit');}
  s+=l([u+w-1,v+2,z],[u+w-1,v+4,z+16],'woodD',1,'Rental paddle shaft')+box(u+w-2,v+3,2,1,4,z+12,'cream','clay','cream','Rental paddle blade');add(u,v,w,d,s,'Stacked rental kayaks');structures.push({type:'kayak-rack',u,v,w,d,z});
 }
 function mooredBoat(u,v,w,d){boat(u,v,w,d,-13,false);structures.push({type:'dock-boat',u,v,w,d,z:-13,bowAxis:'v'});}
 function cargoShip(u,v,w=43,d=24){const deck=-2;let s=poly([p(u,v,-13),p(u+w-5,v,-13),p(u+w,v+d/2,-13),p(u+w-5,v+d,-13),p(u,v+d,-13)],'red','Cargo vessel hull')+poly([p(u,v+d,-13),p(u+w-5,v+d,-13),p(u+w-5,v+d,deck),p(u,v+d,deck)],'redD','Cargo vessel hull side')+poly([p(u+w-5,v+d,-13),p(u+w,v+d/2,-13),p(u+w,v+d/2,deck),p(u+w-5,v+d,deck)],'redD','Cargo vessel bow')+poly([p(u,v,deck),p(u+w-5,v,deck),p(u+w,v+d/2,deck),p(u+w-5,v+d,deck),p(u,v+d,deck)],'concreteL','Cargo vessel deck');s+=box(u+2,v+4,10,d-8,11,deck,'luxuryWhite','luxuryShade','cream','Ship bridge')+front(u+3,v+d-4+.05,deck+6,8,3,'comGlass',false);for(const [x,k]of [[u+17,'com'],[u+29,'ind']])s+=box(x,v+5,10,d-10,9,deck,k,k+'D',k+'L','Cargo vessel container');add(u,v,w,d,s,'Moored cargo ship');structures.push({type:'cargo-ship',u,v,w,d,z:-13,deck,bowAxis:'u'});}
 function mushroomBed(u,v,w,d,shade=false){
  let s=box(u,v,w,d,2,0,'wood','woodD','soil','Mushroom growing bed');
  for(let x=u+3;x<u+w-2;x+=6)for(let y=v+3;y<v+d-2;y+=6){
   s+=box(x-.6,y-.6,1.2,1.2,4,2,'cream','clay','cream','Mushroom stem');const q=p(x,y,6),r=2.8;points.push([q[0]-r,q[1]-3],[q[0]+r,q[1]+1]);
   s+='<path data-part="Mushroom cap" d="M'+f([q[0]-r,q[1]])+' Q'+f([q[0],q[1]-5])+' '+f([q[0]+r,q[1]])+' Q'+f([q[0],q[1]+2])+' '+f([q[0]-r,q[1]])+'Z" fill="'+colors.cream+'"/>';
   s+=ln([q[0]-r+.4,q[1]+.2],[q[0]+r-.4,q[1]+.2],'clay',.35,'Mushroom underside');
  }
  if(shade){const h=15;for(const[x,y]of[[u+.5,v+.5],[u+w-1.5,v+.5],[u+.5,v+d-1.5],[u+w-1.5,v+d-1.5]])s+=box(x,y,1,1,h,0,'wood','woodD','woodL','Shade canopy post');for(let x=u;x<u+w-1;x+=6)s+=box(x,v,2.5,d,1,h,'ind','indD','indL','Shade canopy slat');s+=box(u,v,w,1,1,h,'ind','indD','indL','Shade canopy beam')+box(u,v+d-1,w,1,1,h,'ind','indD','indL','Shade canopy beam');}
  add(u,v,w,d,s,'Mushroom beds');
 }
 function beehive(u,v,size=8,tiers=2){
  let s='';for(const[x,y]of[[u+1,v+1],[u+size-2,v+1],[u+1,v+size-2],[u+size-2,v+size-2]])s+=box(x,y,1,1,2,0,'wood','woodD','woodL','Hive stand');
  for(let t=0;t<tiers;t++){s+=box(u,v,size,size,4,2+t*4,'indL','indD','indL','Hive box');s+=l([u,v+size+.04,2+t*4],[u+size,v+size+.04,2+t*4],'cream',.4,'Hive box join');}
  s+=front(u+size*.25,v+size+.08,3,size*.5,1,'woodD',false)+box(u-.4,v-.4,size+.8,size+.8,1,2+tiers*4,'cream','clay','cream','Hive lid');add(u,v,size,size,s,'Beehive');
 }
 function saplingTray(u,v,w,d,bench=false){
  const z=bench?5:0;let s='';if(bench)for(const[x,y]of[[u+1,v+1],[u+w-2,v+1],[u+1,v+d-2],[u+w-2,v+d-2]])s+=box(x,y,1,1,z,0,'wood','woodD','woodL','Nursery bench leg');
  s+=box(u,v,w,d,1.5,z,'wood','woodD','soil','Nursery tray');
  for(let x=u+3;x<u+w-2;x+=6)for(let y=v+3;y<v+d-2;y+=6){s+=box(x-1.3,y-1.3,2.6,2.6,2,z+1.5,'clay','woodD','soil','Sapling pot')+box(x-.35,y-.35,.7,.7,6,z+3.5,'wood','woodD','woodL','Sapling stem');const q=p(x,y,z+4),top=[q[0],q[1]-10],left=[q[0]-3.8,q[1]-3],right=[q[0]+3.8,q[1]-3];points.push(top,left,right);s+=poly([top,left,right],'tree','Angular nursery sapling')+poly([top,[q[0],q[1]-3],right],'treeD','Sapling shade');}
  add(u,v,w,d,s,'Potted saplings');
 }
 function concretePier(u,v,w,d){
  const piles=(a,length)=>length<24?[a+length/2-2.5]:[a+4,a+length/2-2.5,a+length-9];
  let slab='';for(const x of piles(u,w))for(const y of piles(v,d))slab+=box(x,y,5,5,14,-14,'concrete','concreteD','concreteL','Concrete pier pile');
  slab+=box(u,v,w,d,4,0,'concrete','concreteD','concreteL','Concrete pier slab');
  for(const x of [u+w/3,u+w*2/3])slab+=l([x,v,4.03],[x,v+d,4.03],'concrete',.45,'Concrete expansion joint');return slab;
 }
 const isConcretePier=terrain==='Water'&&(category==='Residential'||category==='Industrial');
 const isBoatHire=terrain==='Water'&&category==='Commercial'&&variant===2;
 const isDockland=terrain==='Water'&&category==='Industrial';
 // Every waterfront floor meets at the same elevation. Launch bays stay open.
 const base=terrain==='Water'?4:0;
 const bayDepth=isBoatHire?(level===3?38:level===2&&!vertical?30:27):47;
 const fingerWidth=level===1?12:16,backDepth=level===1?14:vertical?12:18;
 const pierRects=isDockland&&level<3?[[0,0,U,backDepth],[variant%2===0?U-fingerWidth:0,backDepth,fingerWidth,V-backDepth]]:isDockland&&level===3&&variant<2?[[0,0,U,40],[U-22,40,22,V-40],...(variant===1?[[0,40,12,V-40]]:[])]:isBoatHire?[[0,0,U,bayDepth],[U-20,bayDepth,20,V-bayDepth]]:[[0,0,U,V]];
 if(terrain!=='Water')floor=box(0,0,U,V,3,-3,'landL','landR','land','Plot');
 else for(const rect of pierRects)floor+=isConcretePier?concretePier(...rect):deckSvg(...rect,2,true);

 /* Grass: distinct house, shop and farm upgrade paths. */
 if(terrain==='Grass'&&category==='Residential'){
  if(variant===0){if(level===1){house(8,10,28,22,22,10,key,'clay',0,{chimney:true});}
   if(level===2){house(8,9,43,25,26,11,key,'clay',0,{chimney:true});house(51,15,25,19,20,8,key,'clay');deck(7,34,68,5);}
   if(level===3){flat(22,14,37,39,126,key,0,{wall:'clay',wallRight:'woodD',floors:7});deck(18,53,48,17);awning(26,53,29,15,key,0,true);planter(14,76,56);}
  }
  if(variant===1){if(level===1){house(13,9,23,24,42,9,key);deck(12,33,25,6);}
   if(level===2){house(9,8,32,26,42,10,key);house(42,8,32,26,42,10,key);deck(8,34,68,5);balcony(12,34,22,20);balcony(45,34,22,20);}
   if(level===3){flat(12,13,26,34,108,key,0,{floors:6});flat(45,17,27,34,126,key,0,{floors:7});balcony(14,47,22,36);balcony(14,47,22,72);balcony(47,51,23,36);balcony(47,51,23,72);balcony(47,51,23,108);planter(18,77,50);}
  }
  if(variant===2){if(level===1){flat(8,8,29,28,24,key,0,{skylight:true});deck(6,36,32,5);}
   if(level===2){flat(8,8,65,27,25,key,0,{skylight:true});flat(39,11,34,22,18,key,27,{skylight:true});deck(8,35,66,5);}
   if(level===3){flat(16,14,52,43,90,key,0,{floors:5});flat(30,20,31,30,54,key,92,{floors:3,skylight:true});balcony(20,57,44,36);balcony(20,57,44,72);planter(17,77,53);}
  }
  if(variant===3){if(level===1){house(9,10,28,22,26,12,key,'cream',0,{chimney:true});deck(7,32,31,7);awning(9,32,27,20,key,0,true);}
   if(level===2){house(11,8,43,24,39,12,key,'cream',0,{floors:2,chimney:true});house(54,13,21,19,22,9,key);deck(9,32,68,7);awning(11,32,62,19,key,0,true);}
   if(level===3){house(24,15,37,35,126,13,key,'cream',0,{floors:7});deck(18,50,49,23);balcony(27,50,30,36);balcony(27,50,30,72);balcony(27,50,30,108);planter(20,78,45);}
  }
 }

 if(terrain==='Grass'&&category==='Commercial'){
  if(variant===0){if(level===1){house(10,8,25,22,22,7,key,'cream',0,{shop:true});awning(10,30,25,15);sign(15,30.3,14,18,key,true);table(32,37);}
   if(level===2){house(10,6,42,23,26,9,key,'cream',0,{shop:true});flat(52,10,24,19,20,key,0,{shop:true});awning(10,29,66,17);sign(20,29.3,21,21,key,true);table(16,36);table(39,36);table(65,36);}
   if(level===3){house(12,10,49,33,38,12,key,'cream',0,{shop:true,floors:2});flat(61,19,16,38,24,key,0,{shop:true});awning(12,43,48,19);sign(25,43.3,23,26,key,true);deck(12,50,49,25);table(20,57);table(43,57);table(31,70);planter(15,79,44);}
  }
  if(variant===1){if(level===1){flat(10,9,27,23,26,key,0,{shop:true});sign(12,32.3,21,21);crate(5,34);}
   if(level===2){flat(9,8,65,26,41,key,0,{floors:2,shop:true});awning(10,34,63,17);sign(12,34.3,22,24);sign(43,34.3,26,24);}
   if(level===3){flat(11,11,61,51,59,key,0,{floors:3,shop:true});awning(12,62,58,17);sign(16,62.3,20,26);sign(43,62.3,22,26);crate(76,60);planter(15,78,54);}
  }
  if(variant===2){if(level===1){house(11,7,25,23,27,11,key,'cream',0,{shop:true,chimney:true});awning(11,30,25,17);sign(15,30.3,15,22);crate(5,34);}
   if(level===2){house(9,7,41,24,32,11,key,'cream',0,{shop:true,chimney:14});house(50,11,25,20,24,8,key,'cream',0,{chimney:11});awning(9,31,40,19);sign(18,31.2,23,25);crate(63,35);}
   if(level===3){house(10,10,47,39,43,12,key,'cream',0,{shop:true,floors:2,chimney:16});flat(57,22,20,39,28,key,0,{chimney:12});awning(10,49,46,19);sign(21,49.2,24,27);deck(11,56,43,17);crate(63,67);crate(70,67);}
  }
  if(variant===3){if(level===1){flat(6,8,32,29,22,key,0,{shop:true});sign(8,37.3,26,18);}
   if(level===2){flat(7,7,70,27,29,key,0,{shop:true});awning(9,34,64,18);sign(20,34.3,41,25);crate(79,20);}
   if(level===3){flat(9,9,68,51,39,key,0,{shop:true,floors:2});awning(11,60,63,18);sign(27,60.3,31,26);canopy(61,67,16,14,0,15);crate(65,71);planter(12,76,36);}
  }
 }
 if(terrain==='Grass'&&category==='Industrial'){
  if(variant===0){if(level===1){house(10,7,26,29,25,15,key,'red',0,{barn:true});crate(4,32);}
   if(level===2){house(8,6,43,29,35,17,key,'red',0,{barn:true});house(51,15,24,20,23,10,key,'red',0,{barn:true});crate(78,30);}
   if(level===3){house(10,9,45,45,43,18,key,'red',0,{barn:true});house(55,18,22,36,27,11,key,'red',0,{barn:true});canopy(13,61,30,17,0,20);crate(17,65);crate(25,65);planter(57,70,19);}
  }
  if(variant===1){if(level===1){greenhouse(7,10,31,25);planter(7,38,30,3);}
   if(level===2){greenhouse(7,9,31,25);greenhouse(43,9,31,25);planter(7,38,68,3);}
   if(level===3){greenhouse(10,9,28,30);greenhouse(47,9,28,30);greenhouse(10,48,43,28);house(60,54,17,20,17,7,key,'wood');planter(12,81,41,3);}
  }
  if(variant===2){if(level===1)windmill(17,17,13,13,36,17);
   if(level===2){windmill(17,12,17,20,48,21);house(50,9,27,25,23,10,key,'cream',0,{barn:true});planter(6,37,66,3);}
   if(level===3){windmill(16,12,23,27,66,29);house(48,10,29,36,33,13,key,'cream',0,{barn:true});house(16,53,43,22,24,10,key,'wood');planter(63,62,14,12);}
  }
  if(variant===3){if(level===1){house(8,7,18,17,19,8,key,'wood');orchardTree(33,14);orchardTree(35,34);planter(7,31,18,6);crate(27,35);}
   if(level===2){house(7,7,30,24,23,9,key,'wood');for(const x of[47,64,80])orchardTree(x,19,18);planter(6,35,31,5);crate(42,35);}
   if(level===3){house(11,10,32,28,32,10,key,'wood',0,{floors:1});for(const[x,y]of[[57,17],[75,17],[57,38],[75,38],[16,63],[37,63],[57,63],[75,63]])orchardTree(x,y,19);crate(11,43);crate(19,43);}
  }
 }

 /* Forest: timber construction, cabins, raised platforms and working yards. */
 if(terrain==='Forest'&&category==='Residential'){
  if(variant===0){if(level===1){aFrame(10,8,26,27,35);deck(10,35,26,5);pine(6,29,20);}
   if(level===2){aFrame(9,7,30,28,40);aFrame(45,7,30,28,40);deck(8,35,69,5);pine(81,12,23);}
   if(level===3){house(23,15,36,37,108,27,key,'woodL',0,{floors:6});deck(18,52,48,20);balcony(26,52,30,36);balcony(26,52,30,72);pine(12,73,27);pine(75,68,31);}
  }
  if(variant===1){if(level===1){house(9,9,27,24,24,12,key,'wood',0,{logs:true,chimney:true});deck(8,33,29,6);}
   if(level===2){house(8,8,45,26,29,13,key,'wood',0,{logs:true,chimney:true});house(53,15,23,19,21,9,key,'wood',0,{logs:true});deck(8,34,68,5);}
   if(level===3){house(22,14,38,37,126,13,key,'wood',0,{logs:true,floors:7});deck(17,51,49,23);balcony(25,51,32,36);balcony(25,51,32,72);balcony(25,51,32,108);pine(12,73,27);pine(75,74,31);}
  }
  if(variant===2){if(level===1){house(11,10,25,22,26,9,key,'woodL');flat(5,20,9,14,13,key,0,{wall:'wood'});deck(12,34,23,5);pine(36,37,19);}
   if(level===2){house(10,8,37,25,37,10,key,'woodL',0,{floors:2});house(48,15,24,18,22,9,key,'woodL');deck(9,33,65,6);pine(81,12,22);}
   if(level===3){house(26,17,32,33,144,10,key,'woodL',0,{floors:8});deck(19,50,48,24);balcony(28,50,28,36);balcony(28,50,28,72);balcony(28,50,28,108);pine(11,71,29);pine(76,72,32);}
  }
  if(variant===3){if(level===1)treehouse(7,8,32,28,22,[[13,10,19,18,17,10]]);
   if(level===2){treehouse(8,7,69,29,29,[[13,10,26,21,22,10],[46,12,25,19,19,9]]);pine(81,34,22);}
   if(level===3){treehouse(15,14,57,56,24,[[26,19,33,32,108,13]]);balcony(28,51,29,62);balcony(28,51,29,98);pine(10,73,30);pine(77,76,34);}
  }
 }

 if(terrain==='Forest'&&category==='Commercial'){
  if(variant===0){if(level===1){aFrame(10,9,27,25,35);deck(10,34,27,6);awning(11,34,25,13);sign(17,34.3,13,18,key,true);crate(4,35);}
   if(level===2){aFrame(10,7,38,28,46);flat(49,12,26,23,20,key,0,{shop:true,wall:'wood'});deck(9,35,68,5);awning(11,35,36,14);sign(22,35.2,16,19,key,true);table(64,36);}
   if(level===3){aFrame(14,10,43,38,56);flat(57,22,20,38,26,key,0,{shop:true,wall:'wood'});deck(13,48,44,28);awning(15,48,40,17);sign(25,48.2,18,24,key,true);table(21,60);table(43,60);pine(70,76,25);}
  }
  if(variant===1){if(level===1){house(17,6,21,24,22,8,key,'wood',0,{shop:true});sign(19,30.2,16,18);aFrame(4,20,10,12,30,'com');crate(25,36);}
   if(level===2){house(12,7,47,24,32,10,key,'wood',0,{shop:true});sign(20,31.2,29,25);aFrame(66,17,15,18,30,'com');crate(15,35);crate(27,35);}
   if(level===3){house(13,11,58,35,43,13,key,'woodL',0,{shop:true,floors:2});sign(26,46.2,30,26);awning(14,46,55,19);aFrame(16,62,21,19,31,'com');aFrame(48,62,21,19,31,'com');}
  }
  if(variant===2){if(level===1){house(11,10,25,23,33,14,key,'woodL',0,{chimney:true});deck(8,33,30,6);pine(6,26,20);}
   if(level===2){house(13,7,41,28,44,15,key,'woodL',0,{floors:2,chimney:true});house(54,14,22,21,26,10,key,'woodL');deck(10,35,67,5);balcony(16,35,34,20);}
   if(level===3){house(19,12,43,40,65,16,key,'woodL',0,{floors:3,chimney:true});house(62,25,15,39,28,10,key,'woodL');house(10,40,15,24,28,10,key,'woodL');deck(19,52,43,25);balcony(23,52,35,20);pine(74,77,25);}
  }
  if(variant===3){if(level===1){flat(10,9,25,24,24,key,0,{shop:true,wall:'wood'});awning(10,33,25,15);sign(13,33.2,19,20);crate(3,33);}
   if(level===2){flat(10,8,58,26,37,key,0,{shop:true,wall:'wood',floors:2});awning(11,34,55,16);sign(23,34.2,30,24);lumber(73,17,0,1,10,15);}
   if(level===3){flat(12,12,52,46,43,key,0,{shop:true,wall:'wood',floors:2});flat(64,27,14,31,25,key,0,{wall:'wood'});awning(13,58,49,18);sign(24,58.2,26,26);canopy(16,69,44,13,0,16);crate(22,73);crate(37,73);crate(52,73);}
  }
 }
 if(terrain==='Forest'&&category==='Industrial'){
  if(variant===0){if(level===1){house(23,5,15,16,17,7,key,'woodL');mushroomBed(5,7,13,14,true);mushroomBed(5,27,32,13);}
   if(level===2){house(55,7,23,23,26,9,key,'woodL');mushroomBed(8,7,37,22,true);mushroomBed(8,34,68,7);}
   if(level===3){house(50,11,27,29,36,11,key,'woodL',0,{floors:2});mushroomBed(12,12,27,28,true);mushroomBed(12,50,27,26,true);mushroomBed(47,51,30,27);crate(57,43);}
  }
  if(variant===1){if(level===1){house(9,8,27,24,27,7,key,'wood',0,{barn:true,chimney:15});lumber(4,35,0,1,20,7);}
   if(level===2){house(9,7,47,25,35,8,key,'wood',0,{barn:true,chimney:19});house(56,13,20,19,23,7,key,'wood');lumber(8,35,0,2,25,7);lumber(47,35,0,1,24,7);}
   if(level===3){house(12,12,29,44,41,9,key,'wood',0,{barn:true,chimney:22});house(42,12,29,44,41,9,key,'wood',0,{barn:true});lumber(13,64,0,3,23,17);lumber(44,64,0,2,23,17);}
  }
  if(variant===2){if(level===1){house(26,5,13,17,16,7,key,'woodL');for(const x of[5,16])for(const y of[8,27])beehive(x,y);planter(28,31,11,7);}
   if(level===2){house(55,7,23,24,27,9,key,'woodL');for(const x of[6,21,36])for(const y of[8,28])beehive(x,y,9,2);planter(55,35,23,5);}
   if(level===3){house(53,12,24,29,38,10,key,'woodL',0,{floors:2});flat(54,47,23,19,21,key,0,{wall:'wood'});for(const x of[10,25,40])for(const y of[12,32,52])beehive(x,y,9,3);planter(16,76,57,6);}
  }
  if(variant===3){if(level===1){house(26,5,13,16,17,7,key,'woodL');saplingTray(5,7,15,15,true);saplingTray(5,28,32,12);}
   if(level===2){house(55,7,23,24,25,9,key,'woodL');saplingTray(7,7,36,23,true);saplingTray(7,34,69,7);}
   if(level===3){house(53,12,24,31,35,10,key,'woodL');saplingTray(11,11,31,27,true);saplingTray(11,47,31,27);saplingTray(49,55,28,22,true);crate(61,46);}
  }
 }

 /* Waterfront residences: low-rise marina apartments with generous glass terraces. */
 function luxuryBlock(u,v,w,d,floors,z=base,options={}){
  const h=floors*18,depth=options.balconyDepth||5;
  let art=box(u,v,w,d,h,z,'luxuryWhite','luxuryShade','concreteL','Apartment body');
  for(let row=0;row<floors;row++){
   const sill=z+row*18+3;
   art+=front(u+2,v+d+.12,sill,w-4,12,'luxuryGlass',false);
   art+=poly([p(u+w+.12,v+2,sill),p(u+w+.12,v+d-2,sill),p(u+w+.12,v+d-2,sill+12),p(u+w+.12,v+2,sill+12)],'luxuryGlassD','Full-height corner glazing');
   for(let x=u+2+(w-4)/3;x<u+w-2;x+=(w-4)/3)art+=l([x,v+d+.15,sill],[x,v+d+.15,sill+12],'luxuryWhite',.55,'Glazing mullion');
   for(let y=v+2+(d-4)/2;y<v+d-2;y+=(d-4)/2)art+=l([u+w+.15,y,sill],[u+w+.15,y,sill+12],'luxuryWhite',.55,'Corner glazing mullion');
   const floorZ=z+row*18;
   art+=box(u-.8,v+d,w+depth+.8,depth,1.5,floorZ,'luxuryWhite','luxuryShade','concreteL','Wide balcony slab');
   art+=box(u+w,v,depth,d,1.5,floorZ,'luxuryWhite','luxuryShade','concreteL','Wraparound balcony slab');
   art+=poly([p(u-.8,v+d+depth,floorZ+1.5),p(u+w+depth,v+d+depth,floorZ+1.5),p(u+w+depth,v+d+depth,floorZ+6),p(u-.8,v+d+depth,floorZ+6)],'glass','Glass balcony rail').replace('/>',' fill-opacity=".65"/>');
   art+=poly([p(u+w+depth,v,floorZ+1.5),p(u+w+depth,v+d+depth,floorZ+1.5),p(u+w+depth,v+d+depth,floorZ+6),p(u+w+depth,v,floorZ+6)],'glass','Side glass balcony rail').replace('/>',' fill-opacity=".55"/>');
   art+=l([u-.8,v+d+depth,floorZ+6],[u+w+depth,v+d+depth,floorZ+6],'luxuryWhite',.6,'Balcony handrail')+l([u+w+depth,v,floorZ+6],[u+w+depth,v+d+depth,floorZ+6],'luxuryWhite',.6,'Corner balcony handrail');
   if(options.planted)art+=box(u+2,v+d+depth-2,Math.min(12,w/3),2,2,floorZ+1.5,'concrete','concreteD','treeL','Balcony planting');
  }
  art+=box(u-.8,v-.8,w+depth+.8,d+depth+.8,2,z+h,'luxuryWhite','luxuryShade','concreteL','Flat roof overhang');
  if(options.timber)for(let x=u+2;x<u+7;x+=1.4)art+=front(x,v+d+.2,z+.5,.6,h-.5,'woodD',false);
  if(options.garden)art+=box(u+3,v+3,w-6,4,2,z+h+2,'concrete','concreteD','treeL','Roof garden');
  add(u-.8,v-.8,w+depth+.8,d+depth+.8,art,'Luxury apartment terraces');
  structures.push({type:'flat',u,v,w,d,z,h,floors});
 }
 function terracePool(u,v,w,d,z=base){
  let art=box(u,v,w,d,3,z,'luxuryWhite','concrete','luxuryWhite','Pool edge');
  art+=poly([p(u+1,v+1,z+3.05),p(u+w-1,v+1,z+3.05),p(u+w-1,v+d-1,z+3.05),p(u+1,v+d-1,z+3.05)],'comGlass','Private terrace pool');
  add(u,v,w,d,art,'Private terrace pool');
 }
 if(terrain==='Water'&&category==='Residential'){
  if(variant===0){
   if(level===1){luxuryBlock(8,7,23,22,1,base,{planted:true});}
   if(level===2){luxuryBlock(10,7,57,23,2,base,{planted:true});}
   if(level===3){luxuryBlock(15,12,52,38,3,base,{planted:true});planter(18,73,46,4,base);table(66,67,base);}
  }
  if(variant===1){
   if(level===1){luxuryBlock(8,8,18,18,1,base,{garden:true});terracePool(10,32,19,6);}
   if(level===2){luxuryBlock(9,7,60,23,1,base);luxuryBlock(35,10,26,15,1,base+20,{garden:true});}
   if(level===3){luxuryBlock(13,12,57,39,2,base,{planted:true});luxuryBlock(32,18,29,26,2,base+38,{garden:true});terracePool(18,68,27,10);table(57,72,base);}
  }
  if(variant===2){
   if(level===1){luxuryBlock(7,7,12,24,1,base,{timber:true,balconyDepth:3});luxuryBlock(22,7,12,12,1,base,{balconyDepth:3});planter(24,29,12,4,base);}
   if(level===2){luxuryBlock(8,7,26,22,2,base,{timber:true});luxuryBlock(45,7,27,22,2,base,{planted:true});}
   if(level===3){luxuryBlock(10,13,22,35,3,base,{timber:true});luxuryBlock(51,13,22,35,3,base,{planted:true});terracePool(36,29,11,24);planter(33,66,18,4,base);table(59,71,base);}
  }
  if(variant===3){
   if(level===1){luxuryBlock(6,9,28,17,1,base,{timber:true,garden:true});}
   if(level===2){luxuryBlock(11,7,55,22,2,base,{timber:true,garden:true});planter(12,37,50,3,base);}
   if(level===3){luxuryBlock(17,13,45,36,3,base,{timber:true,garden:true});terracePool(17,66,25,13);planter(52,70,19,5,base);table(47,75,base);}
  }
 }

 if(terrain==='Water'&&category==='Commercial'){
  if(variant===0){
   if(level===1){flat(7,7,29,17,21,key,base,{wall:'woodL',wallRight:'woodD',shop:true});awning(7,24,29,base+16,key,base);businessSign(15,24.2,13,base+21,'coffee');coffeeCounter(10,28,18,base);diningSet(7,33,base);diningSet(28,33,base,true);}
   if(level===2){flat(10,6,59,20,24,key,base,{wall:'woodL',wallRight:'woodD',shop:true});awning(10,26,59,base+18,key,base);businessSign(33,26.2,14,base+24,'coffee');coffeeCounter(15,30,24,base);diningSet(44,33,base,true);diningSet(61,33,base);menuBoard(74,25,base);planter(76,7,5,14,base);}
   if(level===3){flat(10,10,62,29,28,key,base,{wall:'woodL',wallRight:'woodD',shop:true});flat(12,41,18,30,22,key,base,{wall:'woodL',wallRight:'woodD',shop:true});awning(31,39,41,base+19,key,base);businessSign(36,39.2,18,base+25,'coffee');coffeeCounter(36,46,27,base);diningSet(35,58,base,true);diningSet(55,58,base);diningSet(35,74,base);diningSet(55,74,base,true);planter(76,13,5,42,base);menuBoard(69,72,base);}
  }
  if(variant===1){
   if(level===1){marketHall(8,6,28,18,20,base);awning(8,24,28,base+15,key,base);businessSign(15,24.2,14,base+21,'fish');fishCounter(8,32,base,24,5);planter(35,34,4,6,base);}
   if(level===2){marketHall(8,6,65,20,24,base);awning(9,26,63,base+17,key,base);businessSign(33,26.2,17,base+26,'fish');fishCounter(10,34,base,25,5);fishCounter(42,34,base,25,5);menuBoard(76,28,base);}
   if(level===3){marketHall(10,9,64,26,29,base);awning(11,35,62,base+18,key,base);businessSign(34,35.2,20,base+30,'fish');publicCanopy(12,48,25,19,17,base);publicCanopy(45,48,25,19,17,base);fishCounter(15,60,base,19,5);fishCounter(48,60,base,19,5);diningSet(17,74,base);diningSet(51,74,base,true);planter(75,47,5,27,base);menuBoard(38,72,base);}
  }
  if(variant===2){
   if(level===1){rentalHub(21,5,16,17,20,base);ticketWindow(24,22.2,10,base);businessSign(23,22.4,12,base+20,'rental');leisureBoat(5,28,14,13);kayakRack(30,29,8,12,base);}
   if(level===2){if(vertical){rentalHub(35,6,38,19,25,base);ticketWindow(44,25.2,18,base);businessSign(43,25.4,20,base+25,'rental');leisureBoat(7,28,16,13,true);leisureBoat(29,28,16,13);leisureBoat(51,28,16,13);kayakRack(75,28,8,12,base);}else{rentalHub(5,6,31,20,25,base);ticketWindow(12,26.2,16,base);businessSign(11,26.4,19,base+25,'rental');leisureBoat(5,37,14,19,true);leisureBoat(5,64,14,19);kayakRack(30,40,8,12,base);menuBoard(30,59,base);diningSet(29,74,base);}}
   if(level===3){rentalHub(26,8,45,25,29,base);ticketWindow(40,33.2,20,base);businessSign(37,33.4,23,base+29,'rental');leisureBoat(8,43,21,31,true);leisureBoat(39,43,21,31);menuBoard(74,43,base);kayakRack(74,54,8,12,base);diningSet(73,73,base);}
  }
  if(variant===3){
   if(level===1){house(7,7,30,18,24,10,key,'woodL',base,{shop:true});awning(7,25,30,base+17,key,base);businessSign(13,25.2,18,base+24,'dining');diningSet(8,33,base);diningSet(28,33,base,true);}
   if(level===2){house(10,6,63,19,29,12,key,'woodL',base,{shop:true});awning(11,25,61,base+19,key,base);businessSign(31,25.2,22,base+29,'dining');diningSet(13,33,base);diningSet(35,33,base);diningSet(59,33,base);sailDiningCanopy(11,32,62,11,base);menuBoard(76,27,base);}
   if(level===3){house(14,10,55,34,36,14,key,'woodL',base,{shop:true,floors:2});awning(15,44,53,base+22,key,base);businessSign(30,44.2,25,base+30,'dining');diningSet(16,54,base);diningSet(37,54,base);diningSet(59,54,base);sailDiningCanopy(14,53,58,13,base);diningSet(26,73,base);diningSet(49,73,base,true);planter(74,21,5,44,base);menuBoard(72,74,base);}
  }
 }
 if(terrain==='Water'&&category==='Industrial'){
  if(variant===0){
   if(level===1){mooredBoat(15,21,13,19);bollard(34,22,base);bollard(34,36,base);add(4,4,13,6,box(4,4,13,6,10,base,'concreteL','concrete','ind','Harbour office'),'Harbour office');}
   if(level===2){dockFerry();}
   if(level===3){flat(9,8,38,24,27,key,base,{wall:'concreteL',wallRight:'concrete',garage:true});turned(20,30,()=>dockCrane(0,0,50,48,base));shippingContainer(9,34,31,6,base,'red',8);turned(13,44,()=>cargoShip(0,0));bollard(71,47,base);bollard(71,77,base);}
  }
  if(variant===1){
   if(level===1){mooredBoat(18,21,14,19);bollard(7,23,base);bollard(7,36,base);add(22,4,13,6,box(22,4,13,6,10,base,'concreteL','concrete','ind','Dock office'),'Dock office');}
   if(level===2){dockFerry();}
   if(level===3){house(9,8,40,26,28,12,key,'concreteL',base,{barn:true});gantryCrane(8,60,69,14,43,base);shippingContainer(12,35,28,5,base,'com',8);turned(25,44,()=>cargoShip(0,0));bollard(70,47,base);bollard(70,79,base);}
  }
  if(variant===2){if(level===1){boat(18,20,12,20,-13,false);structures.push({type:'dock-boat',u:18,v:20,w:12,d:20,z:-13,bowAxis:'v'});for(const y of [21,35]){bollard(34,y,base);add(29,y,7,2,l([30,y+2,-10],[35.5,y+1.5,base+4],'line',.65,'Boat mooring line'),'Boat mooring line');}}
   if(level===2){dockFerry();}
   if(level===3){turned(10,20,()=>dockCrane(0,0,55,60,base));turned(47,20,()=>dockCrane(0,0,55,60,base));flat(52,30,25,22,24,key,base,{wall:'concreteL',wallRight:'concrete',garage:true});for(let t=0;t<2;t++)shippingContainer(12,35,30,10,base+t*10,t?'ind':'com');for(let t=0;t<3;t++)shippingContainer(12,61,30,10,base+t*10,t===1?'com':'red');for(let t=0;t<2;t++)shippingContainer(48,62,30,10,base+t*10,t?'com':'ind');}
  }
  if(variant===3){if(level===1){boat(14,20,12,20,-13,false);structures.push({type:'dock-boat',u:14,v:20,w:12,d:20,z:-13,bowAxis:'v'});for(const y of [21,35]){bollard(7,y,base);add(8,y,7,2,l([14,y+2,-10],[8.5,y+1.5,base+4],'line',.65,'Boat mooring line'),'Boat mooring line');}}
   if(level===2){dockFerry();}
   if(level===3){flat(10,10,28,48,30,key,base,{wall:'concreteL',wallRight:'concrete',garage:true});gantryCrane(45,9,33,67,46,base);for(const y of [14,31])for(let t=0;t<2;t++)shippingContainer(48,y,26,9,base+t*10,t?'res':'com');shippingContainer(48,52,26,9,base,'red');shippingContainer(48,66,26,9,base,'ind');}
  }
 }
 if(!objects.length)issues.push('No building objects');
 for(const s of structures.filter(s=>['flat','house','aframe'].includes(s.type)&&s.z>base+.01)){
  const supports=structures.filter(t=>t!==s&&(t.type==='flat'&&Math.abs(t.z+t.h+2-s.z)<.01||t.type==='treehouse'&&Math.abs(t.deckZ+2-s.z)<.01));
  if(!supports.some(t=>s.u>=t.u-.01&&s.v>=t.v-.01&&s.u+s.w<=t.u+t.w+.01&&s.v+s.d<=t.v+t.d+.01))issues.push('Elevated building is not supported by the structure below');
 }
 if(southeast)for(const s of structures){[s.u,s.v,s.w,s.d]=[s.v,s.u,s.d??0,s.w??0];if(s.bowAxis)s.bowAxis=s.bowAxis==='u'?'v':'u';}
 const exportedPiers=southeast?pierRects.map(([u,v,w,d])=>[v,u,d,w]):pierRects;
 const bounds={minX:Math.min(...points.map(a=>a[0])),maxX:Math.max(...points.map(a=>a[0])),minY:Math.min(...points.map(a=>a[1])),maxY:Math.max(...points.map(a=>a[1]))};
 if(bounds.minX<-.8||bounds.maxX>W+.8||bounds.minY<-.8||bounds.maxY>H+.8)issues.push('Artwork exceeds export canvas: '+JSON.stringify(bounds));
 const body=objects.sort((a,b)=>a.depth-b.depth).map(a=>a.svg).join('');
 const wrap=content=>'<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'">'+content+'</svg>';
 const dockStages=[['Harbour berth','Coastal ferry wharf'],['Service berth','Ferry depot'],['Boat dock','Ferry pier'],['Mooring jetty','Ferry terminal']];
 const name=isDockland&&level<3?dockStages[variant][level-1]:BUILDING_NAMES[terrain][category][variant];
 return {svg:wrap(floor+body),bodySvg:wrap(body),pier:terrain==='Water'?{material:isConcretePier?'concrete':'wood',rects:exportedPiers}:null,width:W,height:H,terrain,category,variant,level,name,anchor:{x:OX,y:OY},facing:southeast?'southeast':null,orientation,footprint:{u:nativeU,v:nativeV,plots:level===1?1:level===2?2:4},bounds,issues,structures};
}

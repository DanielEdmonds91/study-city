// Lock the approved C paths and native layout attributes independently of scratch files.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createCanvas,loadImage}=require(require.resolve('@napi-rs/canvas',{paths:[process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES]}));
const root=path.resolve(__dirname,'..');
const selected=require('./fixtures/selected-duotone-static.json');
const attribute=(header,name)=>header.match(new RegExp(`\\b${name}="([^"]+)"`))?.[1]??null;
const canvas=createCanvas(1000,1070),ctx=canvas.getContext('2d');
ctx.fillStyle='#eef1f4';ctx.fillRect(0,0,canvas.width,canvas.height);
ctx.fillStyle='#202124';ctx.font='bold 22px sans-serif';ctx.fillText('Study City · selected C static assets',24,34);
ctx.font='13px sans-serif';ctx.fillText('Native application-sized icon and enlarged detail. Layout attributes and C geometry verified.',24,58);
async function renderSvg(svg,w,h){
  // Render SVG at the requested density, instead of enlarging a small raster.
  let head=svg.slice(0,svg.indexOf('>'));
  head=head.replace(/\s(?:width|height)="[^"]*"/g,'');
  return loadImage(Buffer.from(head+` width="${w}" height="${h}">`+svg.slice(svg.indexOf('>')+1)));
}
(async()=>{
for(const [index,f] of selected.files.entries()){
 const svg=fs.readFileSync(path.join(root,'public',f.file),'utf8').trim();
 const header=svg.slice(0,svg.indexOf('>'));
 const body=svg.slice(svg.indexOf('>')+1,svg.lastIndexOf('</svg>'));
 assert.equal(body,selected.shapes[f.shape],`${f.file}: exact approved C geometry and colors`);
 for(const name of ['width','height','viewBox'])assert.equal(attribute(header,name),f[name],`${f.file}: ${name} preserves the approved layout`);
 assert.equal(attribute(header,'stroke'),null,`${f.file}: no inherited legacy outline`);
 assert.notEqual(attribute(header,'preserveAspectRatio'),'none',`${f.file}: no path distortion`);
 const nativeWidth=+(f.width??f.viewBox.split(' ')[2]);
 const nativeHeight=+(f.height??f.viewBox.split(' ')[3]);
 const fit=Math.min(f.displayWidth/nativeWidth,f.displayHeight/nativeHeight);
 const width=nativeWidth*fit,height=nativeHeight*fit;
 const raster=await renderSvg(svg,width*4,height*4);
 const sample=createCanvas(Math.ceil(width*4),Math.ceil(height*4)),sc=sample.getContext('2d');
 sc.drawImage(raster,0,0);const pixels=sc.getImageData(0,0,sample.width,sample.height).data;
 let painted=0;for(let p=3;p<pixels.length;p+=4)if(pixels[p]>0)painted++;
 assert(painted>20,`${f.file}: native SVG raster is visible`);
 const x=20+index%4*245,y=80+Math.floor(index/4)*194;
 ctx.fillStyle='#fff';ctx.fillRect(x,y,235,182);
 ctx.fillStyle='#202124';ctx.font='bold 12px sans-serif';ctx.fillText(f.key,x+12,y+20);
 ctx.fillStyle='#59616e';ctx.font='10px sans-serif';ctx.fillText(f.file.replace('assets/',''),x+12,y+37);
 ctx.drawImage(raster,x+20+(f.displayWidth-width)/2,y+65+(f.displayHeight-height)/2,width,height);
 const detailFit=Math.min(96/nativeWidth,96/nativeHeight);
 const detail=await renderSvg(svg,nativeWidth*detailFit*2,nativeHeight*detailFit*2);
 ctx.drawImage(detail,x+120+(96-nativeWidth*detailFit)/2,y+54+(96-nativeHeight*detailFit)/2,nativeWidth*detailFit,nativeHeight*detailFit);
 ctx.font='11px sans-serif';ctx.fillText(`${f.displayWidth} × ${+f.displayHeight.toFixed(1)}px`,x+12,y+145);ctx.fillText('Detail',x+146,y+166);
}
assert.equal(selected.files.length,14,'all assigned static counterparts are covered');
const out=process.env.STUDY_CITY_QA_OUTPUT||'/tmp/study-city-static-duotone-qa';
fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'contact-sheet.png'),canvas.toBuffer('image/png'));
console.log(`PASS: ${selected.files.length} exact C SVG counterparts, native dimensions, undistorted viewBoxes, dark compact pause, and native rendered contact sheet (${out}/contact-sheet.png).`);
})().catch(error=>{console.error(error);process.exitCode=1;});

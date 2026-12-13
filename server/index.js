import {loadCity,saveCity,validSessionId} from '../db/store.js';
import {validSave,sanitizeNotes} from './validation.js';
const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}});
function readSessionId(request){
 const header=request.headers.get('X-Study-City-Session');
 if(header!==null)return validSessionId(header)?{ok:true,id:header}:{ok:false,id:null};
 const cookie=request.headers.get('Cookie');
 if(cookie){
  for(const part of cookie.split(';')){
   const eq=part.indexOf('=');
   if(eq>0&&part.slice(0,eq).trim()==='study_city_session'){
    try{
     const value=decodeURIComponent(part.slice(eq+1).trim());
     return validSessionId(value)?{ok:true,id:value}:{ok:false,id:null};
    }catch{
     return {ok:false,id:null};
    }
   }
  }
 }
 return {ok:true,id:null};
}
export default {async fetch(request,env){
 const url=new URL(request.url);
 if(url.pathname!=='/api/save')return env.ASSETS?env.ASSETS.fetch(request):new Response('Not found',{status:404});
 try{
  const session=readSessionId(request);
  if(request.method==='GET'){
   if(!session.ok)return json({error:'Invalid session'},400);
   const saved=await loadCity(env.DB,session.id);
   if(saved&&saved.notes!=null)saved.notes=sanitizeNotes(saved.notes);
   return json({save:saved});
  }
  if(request.method!=='PUT')return json({error:'Method not allowed'},405);
  if(request.headers.get('Origin')!==url.origin)return json({error:'Invalid origin'},403);
  if(!session.ok)return json({error:'Invalid session'},400);
  const text=await request.text();if(text.length>500000)return json({error:'Save is too large'},413);
  let payload;try{payload=JSON.parse(text);}catch{return json({error:'Invalid save'},400);}
  if(!validSave(payload))return json({error:'Invalid save'},400);
  if(payload.notes!=null)payload={...payload,notes:sanitizeNotes(payload.notes)};
  await saveCity(env.DB,payload,session.id);return json({saved:true});
 }catch(error){console.error('Study City save failed',error);return json({error:'Your city could not be saved. Please try again.'},503);}
}};

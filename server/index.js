import {loadCity,saveCity} from '../db/store.js';
import {validSave} from './validation.js';
const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}});
export default {async fetch(request,env){
 const url=new URL(request.url);
 if(url.pathname!=='/api/save')return env.ASSETS?env.ASSETS.fetch(request):new Response('Not found',{status:404});
 try{
  if(request.method==='GET')return json({save:await loadCity(env.DB)});
  if(request.method!=='PUT')return json({error:'Method not allowed'},405);
  if(request.headers.get('Origin')!==url.origin)return json({error:'Invalid origin'},403);
  const text=await request.text();if(text.length>500000)return json({error:'Save is too large'},413);
  let payload;try{payload=JSON.parse(text);}catch{return json({error:'Invalid save'},400);}
  if(!validSave(payload))return json({error:'Invalid save'},400);
  await saveCity(env.DB,payload);return json({saved:true});
 }catch(error){console.error('Study City save failed',error);return json({error:'Your city could not be saved. Please try again.'},503);}
}};

import {Readable} from "node:stream";
import {adminDb,videoAndSource,cacheGet,cachePut,eventLog} from "../../packages/core/src/supabase.js";
import {resolveNode} from "../../packages/core/src/mega.js";
import {byteRange,cors,json} from "../../packages/core/src/http.js";
import {sign,verify} from "../../packages/core/src/sign.js";

function originAllowed(origin,env){const a=(env.ALLOWED_ORIGINS||"").split(",").map(x=>x.trim());return a.includes("*")||a.includes(origin);}
async function playback(req,env,id){
 const origin=req.headers.get("Origin")||"", headers=cors(origin,env);
 if(!originAllowed(origin,env))return json({error:"Origin not allowed"},403,headers);
 const db=adminDb(env); await videoAndSource(db,id);
 const exp=Math.floor(Date.now()/1000)+Math.min(3600,Math.max(60,Number(env.PLAYBACK_TOKEN_TTL_SECONDS||900)));
 const sig=await sign(id,String(exp),env.STREAM_SIGNING_SECRET);
 const base=env.PUBLIC_WORKER_URL||new URL(req.url).origin;
 await eventLog(db,id,"playback_requested");
 return json({streamUrl:`${base}/stream/${id}?exp=${exp}&sig=${sig}`,expiresAt:new Date(exp*1000).toISOString()},200,headers);
}
async function stream(req,env,id){
 const u=new URL(req.url),exp=u.searchParams.get("exp")||"",sig=u.searchParams.get("sig")||"",origin=req.headers.get("Origin")||"",headers=cors(origin,env);
 if(!await verify(id,exp,sig,env.STREAM_SIGNING_SECRET))return json({error:"Invalid or expired playback URL"},403,headers);
 if(origin&&!originAllowed(origin,env))return json({error:"Origin not allowed"},403,headers);
 const db=adminDb(env),{video,source}=await videoAndSource(db,id);
 let cached=await cacheGet(db,id), resolved;
 // Cache is metadata-only. MEGA's per-download stream authorization is still opened for each play.
 resolved=await resolveNode(source,video);
 const meta=cached&&cached.source_id===source.id&&String(cached.mega_file_id)===String(video.mega_file_id)
  ?{file_name:video.display_filename||cached.file_name||resolved.meta.file_name,file_size:Number(cached.file_size||resolved.meta.file_size),mime_type:cached.mime_type||resolved.meta.mime_type}
  :{...resolved.meta,file_name:video.display_filename||resolved.meta.file_name};
 if(!cached||cached.source_id!==source.id||String(cached.mega_file_id)!==String(video.mega_file_id)){
  const now=new Date();await cachePut(db,{video_id:id,source_id:source.id,mega_file_id:String(video.mega_file_id),file_name:meta.file_name,file_size:meta.file_size,mime_type:meta.mime_type,resolved_at:now.toISOString(),expires_at:new Date(now.getTime()+Number(env.CACHE_TTL_SECONDS||1800)*1000).toISOString(),status:"ready",updated_at:now.toISOString()});
 }
 const size=Number(meta.file_size);if(!Number.isSafeInteger(size)||size<=0)return json({error:"MEGA returned invalid file size"},502,headers);
 let range;try{range=byteRange(req.headers.get("Range"),size);}catch{return new Response(null,{status:416,headers:{...headers,"content-range":`bytes */${size}`,"accept-ranges":"bytes"}});}
 const nodeStream=resolved.node.download(range?{start:range.start,end:range.end}:{});
 const body=Readable.toWeb(nodeStream);
 const h={...headers,"content-type":meta.mime_type||"application/octet-stream","accept-ranges":"bytes","content-disposition":`inline; filename*=UTF-8''${encodeURIComponent(meta.file_name||"video")}`,"cache-control":"private, no-store"};
 if(range){h["content-length"]=String(range.end-range.start+1);h["content-range"]=`bytes ${range.start}-${range.end}/${size}`;}else h["content-length"]=String(size);
 await eventLog(db,id,"stream_started");
 return new Response(body,{status:range?206:200,headers:h});
}
export default {async fetch(req,env){
 const u=new URL(req.url),origin=req.headers.get("Origin")||"",h=cors(origin,env);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:h});
 if(u.pathname==="/health")return json({ok:true,service:"mega-streaming-worker"},200,h);
 try{
  let m=u.pathname.match(/^\/playback\/([0-9a-f-]{36})$/i);if(req.method==="POST"&&m)return await playback(req,env,m[1]);
  m=u.pathname.match(/^\/stream\/([0-9a-f-]{36})$/i);if(req.method==="GET"&&m)return await stream(req,env,m[1]);
  return json({error:"Not found"},404,h);
 }catch(e){console.error(e);return json({error:e.message||"Internal error"},e.status||500,h);}
}};

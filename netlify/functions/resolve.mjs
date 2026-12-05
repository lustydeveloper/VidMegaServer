import {adminDb} from "../../packages/core/src/supabase.js";
import {resolveMetadata} from "../../packages/core/src/cache-resolve.js";
import {cors,json,internalAuth} from "../../packages/core/src/http.js";
export default async req=>{
 const origin=req.headers.get("origin")||"",h=cors(origin,process.env);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:h});
 if(req.method!=="POST")return json({error:"Method not allowed"},405,h);
 try{internalAuth(req,process.env);const {videoId}=await req.json();if(!videoId)return json({error:"videoId required"},400,h);
 const r=await resolveMetadata(adminDb(process.env),videoId,Number(process.env.CACHE_TTL_SECONDS||1800));
 return json({ok:true,cache:r.cache,videoId:r.video.id,fileName:r.metadata.file_name,fileSize:r.metadata.file_size,mimeType:r.metadata.mime_type,expiresAt:r.metadata.expires_at},200,h);
 }catch(e){return json({error:e.message},e.status||500,h);}
};

import {adminDb} from "../../packages/core/src/supabase.js";
import {resolveMetadata} from "../../packages/core/src/cache-resolve.js";
export default async function handler(req,res){
 const allow=(process.env.ALLOWED_ORIGINS||"").split(",").map(x=>x.trim()),origin=req.headers.origin||"";
 const ok=allow.includes("*")||allow.includes(origin);
 if(ok){res.setHeader("Access-Control-Allow-Origin",allow.includes("*")?"*":origin);res.setHeader("Vary","Origin");}
 res.setHeader("Access-Control-Allow-Methods","POST,OPTIONS");res.setHeader("Access-Control-Allow-Headers","Content-Type,Authorization");
 if(req.method==="OPTIONS")return res.status(204).end();
 if(req.method!=="POST")return res.status(405).json({error:"Method not allowed"});
 if(origin&&!ok)return res.status(403).json({error:"Origin not allowed"});
 if(!process.env.INTERNAL_API_TOKEN||req.headers.authorization!==`Bearer ${process.env.INTERNAL_API_TOKEN}`)return res.status(401).json({error:"Unauthorized"});
 try{const body=typeof req.body==="string"?JSON.parse(req.body):req.body;if(!body?.videoId)return res.status(400).json({error:"videoId required"});
 const r=await resolveMetadata(adminDb(process.env),body.videoId,Number(process.env.CACHE_TTL_SECONDS||1800));
 return res.status(200).json({ok:true,cache:r.cache,videoId:r.video.id,fileName:r.metadata.file_name,fileSize:r.metadata.file_size,mimeType:r.metadata.mime_type,expiresAt:r.metadata.expires_at});
 }catch(e){return res.status(e.status||500).json({error:e.message});}
}

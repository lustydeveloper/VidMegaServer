import http from "node:http";
import {adminDb} from "../../packages/core/src/supabase.js";
import {resolveMetadata} from "../../packages/core/src/cache-resolve.js";
const port=Number(process.env.PORT||8787);
const send=(r,s,d)=>{r.writeHead(s,{"content-type":"application/json"});r.end(JSON.stringify(d));};
http.createServer(async(req,res)=>{
 if(req.url==="/health")return send(res,200,{ok:true});
 if(req.url!=="/resolve"||req.method!=="POST")return send(res,404,{error:"Not found"});
 if(req.headers.authorization!==`Bearer ${process.env.INTERNAL_API_TOKEN}`)return send(res,401,{error:"Unauthorized"});
 try{let b="";for await(const c of req)b+=c;const {videoId}=JSON.parse(b);const r=await resolveMetadata(adminDb(process.env),videoId,Number(process.env.CACHE_TTL_SECONDS||1800));send(res,200,{ok:true,cache:r.cache,metadata:r.metadata});}
 catch(e){send(res,e.status||500,{error:e.message});}
}).listen(port,()=>console.log(`resolver listening on ${port}`));

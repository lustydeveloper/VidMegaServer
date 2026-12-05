import {videoAndSource,cacheGet,cachePut} from "./supabase.js";
import {resolveNode} from "./mega.js";
export async function resolveMetadata(db,videoId,ttl=1800) {
 const {video,source}=await videoAndSource(db,videoId);
 const cached=await cacheGet(db,videoId);
 if(cached&&cached.source_id===source.id&&String(cached.mega_file_id)===String(video.mega_file_id))
   return {video,source,metadata:{...cached,file_name:video.display_filename||cached.file_name},cache:"HIT"};
 const {meta}=await resolveNode(source,video), now=new Date();
 const displayName=video.display_filename||meta.file_name;
 const row={video_id:video.id,source_id:source.id,mega_file_id:String(video.mega_file_id),file_name:displayName,file_size:meta.file_size,mime_type:meta.mime_type,resolved_at:now.toISOString(),expires_at:new Date(now.getTime()+ttl*1000).toISOString(),status:"ready",last_error:null,updated_at:now.toISOString()};
 await cachePut(db,row);
 return {video,source,metadata:row,cache:"MISS"};
}

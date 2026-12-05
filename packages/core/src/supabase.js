import { createClient } from "@supabase/supabase-js";

export function adminDb(env) {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) throw new Error("Supabase server secrets are missing");
  return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {auth:{persistSession:false,autoRefreshToken:false}});
}

export async function videoAndSource(db,id) {
  const {data,error}=await db.from("videos")
    .select(`
      id,
      source_id,
      mega_file_id,
      original_filename,
      display_title,
      file_size,
      mime_type,
      is_active,
      mega_sources:source_id (
        id,
        original_url,
        root_folder_id,
        folder_key,
        starting_folder_id,
        is_enabled
      )
    `)
    .eq("id",id).maybeSingle();
  if(error) throw new Error(error.message);
  if(!data || !data.is_active) { const e=new Error("Video not found or disabled"); e.status=404; throw e; }
  const source=Array.isArray(data.mega_sources)?data.mega_sources[0]:data.mega_sources;
  if(!source?.is_enabled) { const e=new Error("MEGA source is disabled"); e.status=404; throw e; }
  return {video:data,source};
}

export async function cacheGet(db,id) {
  const {data,error}=await db.from("streaming_cache").select("*").eq("video_id",id).eq("status","ready").gt("expires_at",new Date().toISOString()).maybeSingle();
  if(error) throw new Error(error.message);
  if(data) await db.rpc("increment_streaming_cache_hit",{p_video_id:id});
  return data;
}
export async function cachePut(db,row) {
  const {error}=await db.from("streaming_cache").upsert(row,{onConflict:"video_id"});
  if(error) throw new Error(error.message);
}
export async function eventLog(db,videoId,eventType) {
  const {error}=await db.from("streaming_events").insert({video_id:videoId,event_type:eventType,request_id:crypto.randomUUID()});
  if(error) console.error("event log:",error.message);
}

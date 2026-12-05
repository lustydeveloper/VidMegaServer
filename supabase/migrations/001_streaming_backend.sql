-- Compatibility fields used by the Supabase mega-scan Edge Function.
-- The source/video tables are created by the frontend application migration.
alter table public.mega_sources
  add column if not exists selected_subfolder_id text;
alter table public.videos
  add column if not exists display_filename text;

-- Metadata only. No video binary/chunks are stored.
create table if not exists public.streaming_cache (
  video_id uuid primary key references public.videos(id) on delete cascade,
  source_id uuid not null references public.mega_sources(id) on delete cascade,
  mega_file_id text not null,
  file_name text,
  file_size bigint,
  mime_type text,
  resolved_at timestamptz not null default now(),
  expires_at timestamptz not null,
  status text not null default 'ready' check (status in ('ready','failed')),
  last_error text,
  hit_count bigint not null default 0,
  updated_at timestamptz not null default now()
);
create index if not exists streaming_cache_expiry_idx on public.streaming_cache(expires_at);
create table if not exists public.streaming_events (
  id bigserial primary key,
  video_id uuid not null references public.videos(id) on delete cascade,
  event_type text not null check (event_type in ('playback_requested','stream_started','stream_error')),
  created_at timestamptz not null default now(),
  request_id text
);
create index if not exists streaming_events_video_date_idx on public.streaming_events(video_id,created_at desc);
alter table public.streaming_cache enable row level security;
alter table public.streaming_events enable row level security;
revoke all on public.streaming_cache from anon, authenticated;
revoke all on public.streaming_events from anon, authenticated;
grant all on public.streaming_cache to service_role;
grant all on public.streaming_events to service_role;
create or replace function public.increment_streaming_cache_hit(p_video_id uuid)
returns void language sql security definer set search_path=public as $$
 update public.streaming_cache set hit_count=hit_count+1, updated_at=now() where video_id=p_video_id;
$$;
revoke all on function public.increment_streaming_cache_hit(uuid) from public,anon,authenticated;
grant execute on function public.increment_streaming_cache_hit(uuid) to service_role;

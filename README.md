# MEGA Streaming Backend (Scanner-Compatible Revision)

This repository remains the separate streaming backend. The Supabase Edge Function `mega-scan` is a separate scanner service added by the frontend/Supabase implementation; it is **not** part of this repository and does not stream video bytes.

## Architecture

- **Bolt frontend/Admin**: add sources, invoke `mega-scan`, display imported metadata and live Regex filename previews.
- **Supabase Edge Function `mega-scan`**: scans MEGA folders, imports video metadata, and maintains scan cache.
- **Cloudflare Worker**: primary playback URL issuer and video streaming gateway with HTTP Range support.
- **Netlify Function**: internal metadata resolve/cache endpoint only.
- **Vercel Function**: internal metadata resolve/cache endpoint only.
- **Supabase**: shared metadata and stream-event database. Never store video binaries/chunks.

Netlify/Vercel are not large-video streaming gateways. The Cloudflare Worker remains the primary streaming gateway.

## Required database contract

The frontend/scanner migrations must provide these tables/columns (or update `packages/core/src/supabase.js` and the scanner consistently if your existing schema uses different names):

### `mega_sources`
- `id` UUID primary key
- `original_url` text — full submitted MEGA URL
- `root_folder_id` text
- `folder_key` text — secret; never return it to public clients
- `selected_subfolder_id` text nullable — node ID from `/folder/<id>` suffix, if the submitted URL targets a nested folder
- `source_type` text (`genre` or `cast`)
- `source_name` text
- `is_enabled` boolean

### `videos`
- `id` UUID primary key
- `source_id` UUID foreign key to `mega_sources.id`
- `mega_file_id` text — stable MEGA node ID/handle used by the streaming backend
- `original_filename` text
- `display_filename` text nullable — Regex-adjusted presentation name; does not rename the MEGA file
- `file_size` bigint
- `mime_type` text
- `is_active` boolean

The scanner must insert the actual MEGA node identifier into `videos.mega_file_id`. Do not put a filename, array index, or generated random value there.

The streaming backend reads source URLs from `mega_sources.original_url`, and requires `root_folder_id`, `folder_key`, `selected_subfolder_id`, and `is_enabled`. Keep the folder key server-side with RLS enabled. `display_filename` is optional; when present it is used for the HTTP content-disposition filename.

## Supabase migration

Run `supabase/migrations/001_streaming_backend.sql` in the same Supabase project. It adds the optional `selected_subfolder_id` and `display_filename` compatibility columns (if absent), creates:
- `streaming_cache` (metadata only)
- `streaming_events` (playback/stream event records)
- `increment_streaming_cache_hit` RPC

The migration assumes your application has already created `public.mega_sources` and `public.videos` with the required base columns and foreign keys. Review your actual schema before applying it.

## Install and test

Requires Node 20.18.1+ or Node 22.

```bash
npm install
npm test
```

## Cloudflare Worker (primary streaming gateway)

Set `SUPABASE_URL`, `ALLOWED_ORIGINS`, `CACHE_TTL_SECONDS`, `PLAYBACK_TOKEN_TTL_SECONDS`, and `PUBLIC_WORKER_URL` in `cloudflare/wrangler.toml`.

Set secrets:

```bash
npx wrangler login
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
npx wrangler secret put STREAM_SIGNING_SECRET
npx wrangler deploy --config cloudflare/wrangler.toml
```

Endpoints:
- `GET /health`
- `POST /playback/:videoId` returns a short-lived signed `streamUrl`
- `GET /stream/:videoId?exp=...&sig=...` streams the video and supports HTTP Range requests

Frontend playback:

```js
const response = await fetch(`${WORKER_URL}/playback/${videoId}`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({})
});
const { streamUrl } = await response.json();
videoElement.src = streamUrl;
```

The browser must be allowed by `ALLOWED_ORIGINS`.

## Netlify

Functions directory: `netlify/functions`.

Environment variables:
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `INTERNAL_API_TOKEN`
- `CACHE_TTL_SECONDS`
- `ALLOWED_ORIGINS`

Endpoint: `/.netlify/functions/resolve`

Request: `POST` JSON `{ "videoId": "..." }` with `Authorization: Bearer INTERNAL_API_TOKEN`.

This resolves metadata/cache only; it does not proxy video bytes.

## Vercel

Endpoint: `/api/resolve`

Set the same environment variables as Netlify. Request format and behavior are the same.

## Local metadata resolver

```bash
npm run dev:resolver
```

Requires the `.env` values shown in `.env.example`. This is a development utility, not the MEGA scanner.

## Scanner and streaming cache are separate

The `mega-scan` Edge Function owns **folder discovery cache**: it avoids repeatedly traversing MEGA folders and re-importing unchanged metadata.

`streaming_cache` owns **playback metadata cache**: resolved file metadata and expiry information. It does not store video content.

Important: the current Cloudflare stream path still rebuilds the MEGA node tree and locates the requested node for each playback. A metadata cache alone cannot eliminate that traversal because this project does not persist a reusable decrypted MEGA node handle/key. The scanner cache prevents repeated admin scans; it does not by itself remove per-playback MEGA resolution.

## Nested folder playback

This revision reads `mega_sources.selected_subfolder_id`. If it is set, the Worker locates that folder inside the public root and searches for the video's `mega_file_id` only within that selected subtree. This matches the scanner requirement that a nested-folder source represents only the selected folder and its descendants.

The scanner must store the exact MEGA node ID for every imported video. Test with real root and nested-folder links.

## Compatibility and production validation

The Cloudflare Worker uses `megajs` with `nodejs_compat` and converts the Node readable stream to a Web `ReadableStream`. Cloudflare Node compatibility is not a complete Node runtime. This code has not been validated against your real MEGA account/folders or deployed providers.

Before production, test:
- Root public folder and nested subfolder scanning/import
- Matching `mega_file_id` values between scanner and Worker
- Full video GET
- `Range: bytes=0-1048575`
- Browser seeking
- Large files and interrupted connections
- Expired/invalid playback signatures
- Actual Cloudflare compatibility with the installed `megajs` version

If `megajs` uses an unsupported Node API in Workers, use a compatible Node streaming host for the MEGA stream operation; do not assume deployment success.

## Security

- Keep Supabase service-role keys and signing secrets in platform secret stores.
- Keep MEGA folder keys server-side; never expose them to public frontend queries.
- Enable RLS and deny `anon`/`authenticated` access to private cache tables as appropriate.
- Restrict allowed origins.
- Protect Netlify/Vercel resolver endpoints with `INTERNAL_API_TOKEN`.
- Use HTTPS.
"# VidMegaServer" 

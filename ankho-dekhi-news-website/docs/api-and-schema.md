# Ankho Dekhi: database schema and API (proposal)

Status: **Supabase adapter, news, homepage and social-link settings are implemented.** The admin panel uses shared repositories in `assets/ad-data.js`; `assets/ad-supabase.js` keeps their synchronous API over an in-memory cache and syncs changes to Supabase. With an empty `assets/ad-config.js`, repositories use browser localStorage.

## Tables (PostgreSQL)
- `users`(id, display_name, email unique, password_hash, role enum SUPER_ADMIN|EDITOR|REPORTER, active, totp_secret null, created_at)
- `sessions`(id, user_id, ip, user_agent, created_at, expires_at, revoked_at) and `login_events`(id, user_id null, email, ip, success, at)
- `team_members`(id, name, role, bio, photo_media_id, position int, is_owner bool, active bool); partial unique index on `is_owner` where true
- `categories`(id, name, slug unique, description, image_media_id, seo_title, seo_description, kind news|video, active)
- `news_articles`(id, title, slug unique, excerpt, body_html, hero_media_id, category_id, reporter_id, status draft|submitted|approved|scheduled|published|rejected|unpublished, is_breaking, is_featured, is_trending, seo_title, meta_description, og_media_id, published_at, created_at, updated_at) plus `news_tags`, `news_media`
- `media_assets`(id, url, folder, name, alt_text, mime_type, size, uploaded_by, created_at)
- `series`(id, title, slug unique, description, poster_media_id, category_id, status draft|published, position, created_at, updated_at)
- `videos`(id, youtube_video_id unique, youtube_url, title, description, thumbnail_url, channel_title, category_id, series_id null, episode_number, position, tags text[], status draft|published, published_at, created_by, created_at, updated_at); unique `(series_id, position)` optional
- `homepage_slides`(id, title, link, image, news_id null, position, enabled), `homepage_sections`(key, visible, position)
- `site_settings`(key, value jsonb), currently used for multiple social links; comments and full branding settings are not implemented.

## REST API and Supabase

The current app uses Supabase Auth, PostgREST, RLS, Storage, and Edge Functions rather than the proposed `/api/v1` routes below. Run migrations `001_init.sql` through `006_search_and_accounts.sql` in order. Homepage slides and sections are public-read under enabled/visible filters and writable by Super Admin/Editor. Social links are publicly readable and writable by Super Admin/Editor. Migration 006 creates generated full-text search vectors and GIN indexes for news/videos, so search indexing stays current automatically, and stores profile emails for account management.

The public `search_public_content(search_query, result_kind, max_results)` RPC is security-invoker and therefore obeys news/video RLS. The `manage-users` Edge Function verifies the caller's active Super Admin profile before listing accounts, creating email/password accounts, or changing Reporter/Editor roles and active status. It uses the service-role key only server-side; Super Admin accounts and the caller's own account cannot be modified there. Existing email/password login remains unchanged, with no MFA requirement for reporters.

## Proposed REST API `/api/v1` (not implemented)
Auth: `POST /auth/login|logout|refresh|forgot-password|reset-password`, `POST /auth/2fa/verify`, `GET /auth/sessions`, `DELETE /auth/sessions/:id`.
Team: `GET/POST /team`, `GET/PATCH/DELETE /team/:id`, `PATCH /team/reorder` (body `{ids:[...]}`). Public `GET /team` returns active members, owner first then by position.
News: `GET/POST /news`, `GET/PATCH/DELETE /news/:id`, `POST /news/:id/submit|approve|reject|publish|unpublish|schedule`.
Videos: `GET/POST /videos`, `GET/PATCH/DELETE /videos/:id`, `POST /videos/fetch-metadata` (oEmbed first, Data API for description/duration).
Series: `GET/POST /series`, `GET/PATCH/DELETE /series/:id`, `PATCH /series/:id/reorder-episodes`.
Playlists: `POST /youtube/playlists/import-preview`, `POST /youtube/playlists/import` (preview, select, dedupe by `youtube_video_id`, keep order).
Others: `/categories`, `/reporters`, `/media` (multipart, type/size validated), `/homepage/slides`, `/homepage/sections`, `/comments`, `/settings`, `/seo/sitemap.xml`, `/seo/robots`, `/analytics/summary`, `/audit-logs`, `/backups`.

## Security notes for the backend
`YOUTUBE_API_KEY` only in server env. Argon2id or bcrypt hashes, HttpOnly + SameSite cookies, CSRF tokens, server-side HTML sanitising for article bodies, upload MIME sniffing and size caps, rate limits on login, audit-log every publish/delete/role change.

## What works today (local prototype) vs needs backend
Working locally: video add/edit/delete, YouTube URL parsing (watch, youtu.be, Shorts, embed, playlist detection), oEmbed fetch with error handling, duplicate prevention, categories, series, episode ordering and numbering, publish/unpublish, team management, public All videos / Series / Series detail / Watch pages, previous/next and opt-in auto-next.
Works with Supabase: auth login, indexed public news/video search, Super Admin account management, news/video/team repositories, homepage slide/section manager, breaking ticker, and multiple social links. Remaining: full media library and image migration, comments moderation, SEO endpoints/prerendering, analytics, full branding/text settings, MFA/session management and audit-log viewer. Playlist import and extra YouTube metadata need a server-side YouTube Data API key.

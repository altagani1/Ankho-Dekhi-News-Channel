# Ankho Dekhi News Website

Responsive multi-page Hindi news website frontend.

## Brand identity
- Hindi slogan: आँखों देखी — सच्चाई की तस्वीर
- English slogan: PICTURE OF REALITY
- Social links: YouTube, X (@AnkhoDekhi), Facebook (user-provided share link)

## YouTube thumbnails
- Includes a real thumbnail from the publicly indexed Ankho Dekhi News video: https://www.youtube.com/watch?v=wyLqAO4jRQo
- The channel page did not expose a verifiable list of additional uploads during this update, so no extra video titles/thumbnails were fabricated.
- More videos can be populated from YouTube URLs in the future admin panel.

## Run
Open `index.html` or run `python -m http.server 8080`.

## Important
The pages are static HTML/CSS/JavaScript. Supabase mode is available when `assets/ad-config.js` is configured; without it, repositories use this browser's localStorage. Some admin modules still need implementation or additional backend services.


## Confirmed brand details
- Founder / Owner: **Er. Quosar Alam**
- Channel journey: **2007 से**
- Hindi slogan: **आँखों देखी — सच्चाई की तस्वीर**
- English slogan: **PICTURE OF REALITY**
- Contact email: **ankhodekhimediagroup@gmail.com**

## Admin Dashboard — original UI/UX design specification
This is the original design blueprint, not a feature-completion checklist. Implemented behavior and remaining backend requirements are described in the sections below and in `docs/api-and-schema.md`.

### Visual direction
- Desktop-first newsroom dashboard with a compact dark navy sidebar, white workspace, light grey canvas, and restrained red accent for breaking/publish actions.
- Consistent 8px spacing system, 12–14px body text, 20–24px page headings, compact 34–38px controls, and responsive collapse to a mobile drawer.
- Avoid oversized search, subscribe, and action buttons. Keep header controls aligned and compact.

### Sidebar navigation
1. Overview
2. News / Articles
3. Add News
4. YouTube Videos
5. Categories
6. Media Library
7. Pages (About, Contact)
8. Social Links
9. Comments / Moderation
10. SEO Settings
11. Users & Roles
12. Website Settings
13. Activity Log
14. Logout

### Dashboard overview
- KPI cards: Published Articles, Drafts, Total Video Posts, Scheduled Posts.
- Recent activity table with title, category, author, status, and updated date.
- Quick actions: Add Article, Add YouTube Video, Manage Categories.
- Small preview panel for the public homepage and latest published stories.

### Add / edit news workflow
- Fields: Headline, short summary, full article body, category, tags, featured image, author, source/credit, publish date/time, SEO title, meta description, slug.
- Status controls: Draft, Review, Publish Now, Schedule.
- Preview button before publishing.
- Image upload with crop/alt-text fields; clear copyright/source confirmation.

### YouTube video workflow
- Paste a YouTube URL; extract the video ID and show the exact available thumbnail preview.
- Editable headline and summary; category, tags, publish status, featured toggle.
- If YouTube Data API is connected later, fetch title/description/duration; otherwise allow manual entry.
- Handle private/deleted/unavailable videos with a fallback thumbnail and validation message.

### Media library
- Grid/list view, upload, search, filters, file details, alt text, source/credit, and usage indicator.
- Do not hotlink third-party images without rights or permission.

### Roles and safety
- Owner/Admin: full access.
- Editor: create and edit stories, submit for review.
- Author: create drafts and edit own drafts.
- Moderator: manage comments.
- Secure sign-in, server-side authorization, audit logs, backups, and rate limits required before production.

### Important implementation note
This README documents the intended admin design only. The admin panel and all publishing/database functions are not implemented in this front-end package.


## Homepage banner and team section
- Added the user-supplied campaign image as `assets/ankho-dekhi-home-banner.jpg` on the homepage.
- Founder portrait is displayed with `object-fit: contain` so the full portrait remains visible.
- Added `team.html` with responsive member-card frames; names and photos are intentionally blank until supplied.
- `data/team.json` is a starter data structure for verified team-member content.

## Static vs dynamic setup
This package is a **static HTML/CSS/JavaScript website** connected to Supabase when configured. Latest/category/article pages, video/series pages, and team data use the shared data layer; in local mode, repositories use browser localStorage. Homepage content management remains unimplemented. Admin screens marked "Needs backend" are not connected.

## Admin panel (local prototype) — added
- Open `admin/index.html` (serve over HTTP, e.g. `python -m http.server 8080`, then `/admin/`). With an empty config, sign-in only previews a role; with Supabase configured, the admin uses Supabase Auth and profile roles.
- Working locally (saved in this browser's localStorage only): Videos (YouTube URL → ID/thumbnail/oEmbed title), Video series + episode ordering, Our team management, playlist URL validation.
- Super Admins and Editors can check or uncheck Homepage in the Videos list to control which published videos appear on Home. All selected published videos are shown; older video records default to selected.
- Public pages added: `series.html`, `watch.html`, and new sections on `videos.html`. Home and Team pages use admin-managed team data when it exists in the same browser, otherwise `data/team.json`.
- News, videos, series and team can sync to Supabase when configured. Playlist import additionally requires a server-side YouTube Data API key. Reporters, full media library, comments, SEO endpoints, analytics, full website content settings, MFA/session screens and backup tools still need implementation; see `docs/api-and-schema.md`.

## Supabase backend
See `docs/SUPABASE-SETUP.md`. With `assets/ad-config.js` empty the app uses localStorage; when configured, the shared repositories use Supabase Auth, Postgres (RLS), and the `youtube-metadata` Edge Function. Public news and video feeds reuse a browser cache for immediate repeat visits, then refresh from Supabase; first visits keep the page's loading text until data arrives. Single-video metadata uses YouTube oEmbed and does not require Google Cloud credentials. Playlist import requires a server-side `YOUTUBE_API_KEY`; without it, playlist import is unavailable.

The Admin Homepage manager controls slides, ticker flags, section visibility and ordering; homepage video selection is managed with the Homepage checkboxes in the Videos list. The Website settings screen supports multiple social profile links. Supabase mode requires migrations `001_init.sql` through `005_site_settings.sql`; in local mode those settings remain in this browser.

## News CMS
Admin > News: rich-text editor (sanitised), review workflow (Reporter submits, Editor approves), breaking/featured/trending, scheduling, SEO fields. Public: `article.html?s=slug`, `latest.html`, and category pages show published articles; the ticker shows published breaking stories. Empty feeds show an empty state instead of sample headlines. Run migrations `001_init.sql`, `002_news.sql`, and `003_api_grants.sql` in order when using Supabase.

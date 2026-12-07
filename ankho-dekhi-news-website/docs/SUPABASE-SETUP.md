# Supabase setup (Ankho Dekhi)

1. **Project banao** at supabase.com. Region India/Singapore ke paas rakho.
2. **Database:** `supabase/migrations/001_init.sql` se `005_site_settings.sql` tak numbered migrations isi order me run karo, ya authenticated Supabase CLI se `supabase db push --include-all` chalao. API grants migrations browser API access ko RLS ke saath enable karte hain.
3. **Pehla admin user:** Authentication > Users > Add user (email + password). Phir SQL Editor me:
   `update public.profiles set role='SUPER_ADMIN' where id=(select id from auth.users where email='YOUR_EMAIL');`
4. **Sign-ups band karo:** Authentication > Sign In / Providers > "Allow new users to sign up" OFF. Editors/Reporters ko Dashboard se invite karo, phir unka role `profiles` table me set karo (EDITOR / REPORTER).
5. **Site URL / Redirect URL:** Authentication > URL Configuration me apni site ka `/admin/` URL daalo (password reset ke liye).
6. **YouTube metadata function:** `supabase login && supabase link --project-ref <ref>` ke baad `supabase functions deploy youtube-metadata` chalao. Single-video title/channel lookup ke liye Google Cloud key zaroori nahi: function YouTube oEmbed use karta hai. Playlist import aur additional video metadata ke liye `YOUTUBE_API_KEY` Supabase Function secrets me set karo; Google Cloud setup ke bina playlist import available nahi hoga.
7. **Config:** `assets/ad-config.js` me `url` aur `anonKey` (Project Settings > API, **anon/publishable key**) daalo. `service_role` key kabhi nahi.
8. Site HTTP(S) par serve karo (file:// par nahi), `/admin/` kholo, email/password se login karo.

## Pehli baar
Admin me **Our team** kholte hi team seed local mode me `data/team.json` se hota hai. Migration `004_homepage.sql` verified Owner profile ko alag team-page entry ke roop me seed karti hai.

## Security checklist
- RLS har table par ON hai. Public sirf published videos/series aur active team dekh sakta hai. Reporter sirf apne draft bana/edit kar sakta hai, publish nahi.
- Role badalna sirf Super Admin kar sakta hai (`profiles` update policy).
- YouTube Data API key optional hai aur sirf playlist import/extra video details ke liye Edge Function me rakhein. Browser me sirf anon key.
- Storage bucket `media`: sirf JPG/PNG/WebP, 5 MB tak.
- 2FA: Supabase Auth TOTP MFA support karta hai (Dashboard me enable karo), lekin admin UI me enrol screen abhi nahi bani.
- Backups: Free plan par automatic restore nahi. Pro plan par daily backups.

Homepage slides and section settings are in migrations `004` and `005`; writes are limited to Super Admin/Editor by RLS. Public reads only enabled slides and visible sections.

Still not implemented: reporters module, full Media Library, comments moderation, crawler-readable SEO endpoints, analytics, full website text/branding settings, MFA/session screens and audit-log viewer.

# Supabase setup (Ankho Dekhi)

1. **Project banao** at supabase.com. Region India/Singapore ke paas rakho.
2. **Database:** `supabase/migrations/001_init.sql` se `006_search_and_accounts.sql` tak numbered migrations isi order me run karo, ya authenticated Supabase CLI se `supabase db push --include-all` chalao. API grants migrations browser API access ko RLS ke saath enable karte hain. Migration 006 published news/video ke search index ko insert/update par automatically maintain karta hai.
3. **Pehla admin user:** Authentication > Users > Add user (email + password). Phir SQL Editor me:
   `update public.profiles set role='SUPER_ADMIN' where id=(select id from auth.users where email='YOUR_EMAIL');`
4. **Sign-ups band karo:** Authentication > Sign In / Providers > "Allow new users to sign up" OFF. Active Super Admin ab Admin > Accounts me Editor/Reporter account bana sakta hai; email username hota hai aur Super Admin password set karta hai. Wahi screen un accounts ka role/status badal ya account permanently delete kar sakti hai. Account banne ke baad credentials user ko secure tareeqe se dein.
5. **Site URL / Redirect URL:** Authentication > URL Configuration me apni site ka `/admin/` URL daalo (password reset ke liye).
6. **Edge Functions:** `supabase login && supabase link --project-ref <ref>` ke baad `supabase functions deploy youtube-metadata` aur `supabase functions deploy manage-users` chalao. `manage-users` ko Supabase ke server-side `SUPABASE_SERVICE_ROLE_KEY` ki zaroorat hai; ise browser config ya public repository me kabhi mat rakho. Single-video title/channel lookup ke liye Google Cloud key zaroori nahi: function YouTube oEmbed use karta hai. Playlist import aur additional video metadata ke liye `YOUTUBE_API_KEY` Supabase Function secrets me set karo; Google Cloud setup ke bina playlist import available nahi hoga.
7. **Config:** `assets/ad-config.js` me `url` aur `anonKey` (Project Settings > API, **anon/publishable key**) daalo. `service_role` key kabhi nahi.
8. Site HTTP(S) par serve karo (file:// par nahi), `/admin/` kholo, email/password se login karo.

## Pehli baar
Admin me **Our team** kholte hi team seed local mode me `data/team.json` se hota hai. Migration `004_homepage.sql` verified Owner profile ko alag team-page entry ke roop me seed karti hai.

## Security checklist
- RLS har table par ON hai. Public sirf published videos/series aur active team dekh sakta hai. Reporter sirf apne draft bana/edit kar sakta hai, publish nahi.
- Role badalna sirf Super Admin kar sakta hai (`profiles` update policy).
- Reporter/editor accounts email + password se hi sign in karte hain; app unke liye 2-step verification enforce nahi karta. User management Edge Function har request par active Super Admin role verify karta hai.
- Search results published news aur videos ko query karte hain. PostgreSQL GIN index migration 006 se banta hai aur content badalne par khud update hota hai; manual re-index nahi chahiye.
- YouTube Data API key optional hai aur sirf playlist import/extra video details ke liye Edge Function me rakhein. Browser me sirf anon key.
- Storage bucket `media`: sirf JPG/PNG/WebP, 5 MB tak.
- MFA: Reporter/editor login ke liye 2-step verification enforced nahi hai.
- Backups: Free plan par automatic restore nahi. Pro plan par daily backups.

Homepage slides and section settings are in migrations `004` and `005`; writes are limited to Super Admin/Editor by RLS. Public reads only enabled slides and visible sections.

Still not implemented: full Media Library, comments moderation, crawler-readable SEO endpoints, analytics, full website text/branding settings, MFA/session screens and audit-log viewer.

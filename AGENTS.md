# Scholara engineering context

## Product and hard decisions

Scholara is a structured scholarship search and application hub for African and international students. No clickbait or invented awards. Direct official portals, verification timestamps, transparent covered and out-of-pocket costs, and explicit unknown facts are central.

- pnpm workspace: apps/web = Next.js stable App Router + strict TypeScript + Tailwind; apps/api = standalone Express + TypeScript + Prisma REST /api/v1; packages/shared = Zod schemas/enums/types.
- PostgreSQL on Supabase. ALL data access through Prisma. Pooled DATABASE_URL, DIRECT_URL for migrations. RLS enabled without public policies; privileged server connection only. Supabase Storage for banners behind ImageStorage. Never Supabase Auth.
- AdminUser and student User are separate tables. Admin JWT uses scholara_admin, ADMIN_JWT_SECRET, audience scholara-admin, issuer scholara-api, kind admin, 30-minute lifetime. Future students MUST use a separate cookie, secret, audience and middleware.
- Routes -> controllers -> services -> repositories. Validate user inputs with shared Zod; use pino with redaction/request IDs; helmet, strict CORS, rate limits and trusted-Origin checks on cookie mutations (including login). Secure production cookies, argon2id passwords. No secrets or request bodies in logs.
- AI: Google Gemini Flash structured output primary, Groq fallback, behind LlmProvider; env-selectable. Resend behind EmailProvider. Adapters are intentional Phase 3/4 contracts, not implemented functionality.
- GitHub Actions cron invokes secret-protected /jobs endpoints. No in-process cron. DB locks with ownership tokens and expiration. Renew leases if future jobs can exceed 15 minutes.
- Web on Vercel, API on Render (Dockerfile/render.yaml). No deployment without requested scope. Next rewrites /api/v1 to API; direct server fetch + ISR + tags; on-demand revalidation secret shared only server-side.

## Model contract

The complete schema covers Scholarship (provider, country/region, arrays of degrees/fields, funding, markdown, structured JSON costs/documents, English alternatives, GPA/age/work, eligibility/exclusions, nullable deadline/rolling, official link checks, image, tags, status/source/provenance, dedupe, sample/publish timestamps), AdminUser, User, Bookmark, ChecklistProgress, unique DeadlineAlertLog with 14/3-day SQL check, IngestionSource/Run, SiteSetting.autoPublish default false, anonymous ScholarshipEvent, Resource and JobLock. Keep future features compatible with these models. No PII in events; country must be coarse trusted hosting headers only.

## Conventions and verification

Strict TS; avoid any. Shared schema is the write contract; PUT replaces a complete scholarship. Status transitions via full editor; moderation only updates pending items. Recompute dedupeKey from normalized provider/title/intake year; sourceUrl unique. A changed officialUrl clears its verification timestamp. Never mark links verified without an actual successful check. Delete cascades dependent records and is restricted to ADMIN; EDITOR can edit/publish. Secret management must stay out of browser bundles. Re-encode image bytes with sharp before Storage upload (5 MB upload, 20 MP decode cap).

Public React server components by default; isolate client/admin code. Use semantic labels, keyboard focus, system fonts, responsive layouts. Keep pages below 500 KB where practical; measure in Phase 2. Markdown is rendered server-side with react-markdown, raw HTML skipped and inline images disallowed. Financial unknowns must never be rendered as zero. All fake seed data must have isSample=true, obvious titles/badges, no apply button and no search indexing.

Run pnpm lint, pnpm typecheck, pnpm test, pnpm build before handing off. Run Playwright against seeded PostgreSQL for full publishing flow. Commit pnpm-lock.yaml and migrations; don't commit .env or generated build output. Use focused commits. Never reset someone else's checkout or touch unrelated folders.

## Roadmap

1. Foundation + full schema/migration + manual admin publishing + minimal public pages (complete).
2. URL-synced multi-filter/facet UX, readable country/degree landing pages, safe Markdown, anonymous events, web 410/404, metadata and mobile performance (implemented). Country pickers and public names use the shared catalog; keep ISO country codes in Prisma. FELLOWSHIP is an additive enum migration; preserve POSTDOC. Supabase URL configuration strips /rest/v1/ to the project origin. Never provision buckets or change public access as a side effect of uploads or verification.
3. AI Magic Paste: safe public URL fetch (SSRF protection, redirect/address rechecks), Readability/cheerio cleaning, Zod structured output, source attribution, original descriptions, null for unknown facts, no magic-paste auto-publish. RSS/targeted scraping: robots.txt, explicit UA, rate limits and fetch caching. Fuzzy+exact dedupe, intake-year handling, confidence threshold. autoPublish=false sends to PENDING_REVIEW; link verification jobs HEAD/GET and dead-link flags. Implement Gemini/Groq failover and DB-leased job runners.
4. Student auth/bookmarks/checklist sync, Resend deadline emails with unique logs + transactional outbox/idempotency, resources, sharing/Telegram and AdSense slots without heavy public JS.

The user authorized the country UX fixes and Phase 2. Do not begin Phase 3/4, deploy externally, or present sample data as real without further instruction. Keep country code/name mapping in packages/shared; readable public URLs must round-trip to indexed ISO fields. Build/test helpers may set SCHOLARA_DIST_DIR=.next-phase2 to avoid replacing a running dev server’s build output; generated folders must be ignored by Git, ESLint and Prettier.

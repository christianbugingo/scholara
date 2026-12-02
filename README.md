# Scholara

A scholarship publishing foundation for clear eligibility, transparent costs and direct official links. Phase 1 and Phase 2 are implemented locally. Database country values remain ISO codes; all country controls, public labels and country URLs use real names. No hosting deployment was performed.

## Requirements

Node.js 22 LTS (or newer), pnpm 10.24.0, and PostgreSQL 17 (Supabase in production). Enable pnpm with `corepack enable && corepack prepare pnpm@10.24.0 --activate`, or `npm install -g pnpm@10.24.0` if Corepack is unavailable.

## Local setup

```sh
cd /Users/a/Documents/Scholara
pnpm install
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
```

Edit these files locally. Generate three different secrets with `openssl rand -hex 32`; use matching ADMIN_JWT_SECRET and REVALIDATE_SECRET in both apps. Never paste secrets into chat or commit them. Set API DATABASE_URL and DIRECT_URL to your Supabase pool/direct URLs. On IPv4-only machines, use the Supabase session pooler for DIRECT_URL.

For an entirely local database:

```sh
docker compose up -d db
```

Then set both URLs in `apps/api/.env` to `postgresql://scholara:scholara_local_only@localhost:5432/scholara` (local development only).

```sh
pnpm --filter @scholara/shared build
pnpm db:generate
pnpm db:deploy
pnpm db:seed
# Read a password without showing it or writing it in shell history (zsh):
read -s 'ADMIN_CREATE_PASSWORD?New admin password (12+ characters): '
export ADMIN_CREATE_PASSWORD
pnpm admin:create
unset ADMIN_CREATE_PASSWORD
pnpm dev
```

Open http://localhost:3000 and http://localhost:3000/admin/login. API health: http://localhost:4000/health. The CLI prompts for email, refuses duplicate accounts and never creates default credentials. Development cookies omit Secure on HTTP localhost; production cookies always use Secure, HttpOnly, SameSite=Lax.

`pnpm db:migrate --name descriptive_change` creates subsequent development migrations; `pnpm db:deploy` applies committed migrations without prompts. Seeding is idempotent and inserts ten **fictional** records (seven published demos, three drafts), all `isSample=true`, with example.com URLs. They have no apply button, are noindex and excluded from sitemap. Delete them before a public launch.

## Phase 2 update

- Searchable admin host-country combobox and multi-country pickers with keyboard navigation, country-name chips and overlap prevention. ISO codes remain internal; existing scholarship records need no country conversion.
- Homepage and `/scholarships` share server-rendered, simultaneous country/degree/funding/English-proof/deadline/nationality/African-eligibility filters. URLs use readable values such as `hostCountry=united-kingdom&degreeLevel=masters`; pagination and the one-click African toggle preserve the other criteria. Facets are computed from the remaining criteria so switching countries gives meaningful counts.
- Country and degree landing pages use readable slugs, metadata and canonical URLs. Legacy country-code path aliases redirect to full names. Filtered variants are noindex/follow; indexed sitemaps include active non-sample scholarships and their country/degree pages.
- Detail pages render safe server-side Markdown, show verified badges only for successful link checks with no newer failure, compare covered and hidden costs, show full country eligibility, and save document checklists in localStorage. Unspecified documents are clearly labeled as preparation suggestions.
- Expired detail URLs return HTTP 410 before page streaming; missing or unpublished items return HTTP 404. OpenGraph, Twitter metadata and escaped JSON-LD accompany scholarship details. Anonymous view/outbound events contain no student identity.
- Fixed banner uploads when a Supabase Data API URL ending in `/rest/v1/` is pasted into configuration: API configuration normalizes to the project origin. The web image allowlist needs the same non-secret `SUPABASE_URL`; **never copy the service key to web configuration**. Real upload/read/delete and browser-to-Next-image checks passed against the already existing bucket.

### Apply after pulling this update

```sh
pnpm install --frozen-lockfile
pnpm --filter @scholara/shared build
pnpm db:generate
pnpm db:deploy
pnpm dev
```

The only new migration is `20261202010000_fellowship`, adding `FELLOWSHIP` to the existing PostgreSQL `DegreeLevel` enum. It preserves POSTDOC and all existing scholarship data. No country migration, data conversion or reseed is needed. Apply it before using the Fellowship filter or publishing Fellowship listings. Restart existing web/API dev processes to reload image configuration.

To verify configured banner storage again:

```sh
pnpm storage:verify
```

This reads existing bucket metadata, uploads one tiny generated raster, verifies public WebP read-back and deletes only that new verification object. It creates no bucket or access policy and never prints credentials.

For expired/Fellowship browser fixtures, use only a disposable localhost PostgreSQL database. With DATABASE_URL/DIRECT_URL pointing to that local database, run:

```sh
pnpm db:deploy
pnpm db:seed
ALLOW_TEST_FIXTURES=true pnpm --filter @scholara/api exec tsx scripts/seed-discovery-fixtures.ts
E2E_DISCOVERY_FIXTURES=true pnpm test:e2e
```

The fixture script refuses remote database hosts. All inserted awards are explicitly fake and isSample=true. Supply synthetic E2E_ADMIN_EMAIL/E2E_ADMIN_PASSWORD for the admin browser test. Public discovery tests assume the sample seed is available; never run destructive publishing tests against production.

## Implemented

- Full future-ready Prisma schema and initial PostgreSQL migration, indexes, private RLS tables, SQL checks and sample seed.
- Express routes/controllers/services/repositories, validated environment/requests, structured redacted logs, request IDs, security headers, strict CORS/Origin checks, global/login/AI rate limiting, argon2id admin JWT auth and CLI.
- Scholarship CRUD, pending moderation / bulk approval, settings, analytics summaries and banner upload via `ImageStorage`. Prisma alone accesses application data; Storage uses server-side REST upload.
- Next admin session checks in proxy and server layout, login/dashboard/list/full editor/draft/publish/delete, moderation/settings/analytics. Costs and documents use labeled add/remove form rows; blank amounts remain unknown. Multi-select degrees/regions, comma-separated tags/countries and country suggestions keep dependencies small.
- Lightweight server-rendered public list and detail, query/degree/African toggle, transparent costs, eligibility snapshot, local checklist, metadata, canonical URLs, sitemap/robots/JSON-LD, shared-secret on-demand revalidation. A failed revalidation does not lose a successful save; 60-second ISR is the fallback.
- AI/email interfaces and protected job/AI endpoint placeholders. **Unimplemented jobs return 501**, never pretend to ingest or send mail. GitHub schedule is commented out and gated until Phase 3/4.

## API

All routes below start with `/api/v1` except `/health`.

| Route                                                                | Purpose                                                 |
| -------------------------------------------------------------------- | ------------------------------------------------------- |
| POST /admin/auth/login, /logout; GET /admin/auth/me                  | Own scoped admin cookie                                 |
| GET /scholarships, /scholarships/:slug                               | Published, unexpired public data                        |
| GET /meta/filters, /sitemap-data                                     | Basic facets and indexable URLs                         |
| GET/POST /admin/scholarships; GET/PUT/DELETE /admin/scholarships/:id | Validated full-object CRUD                              |
| POST /admin/banners                                                  | Multipart `image`, JPEG/PNG/WebP, 5 MB, re-encoded WebP |
| GET /admin/moderation; POST /admin/moderation/:id/approve or /reject | Pending queue / publish / return to draft               |
| POST /admin/moderation/bulk-approve                                  | `{ "ids": ["cuid"] }`                                   |
| GET/PUT /admin/settings                                              | `{ "autoPublish": false }` (ADMIN writes only)          |
| GET /admin/analytics                                                 | Status counts and anonymous event totals, last 30 days  |
| POST /admin/ai/magic-paste                                           | Authenticated 501 placeholder, Phase 3                  |
| POST /jobs/ingest, /jobs/deadline-alerts, /jobs/verify-links         | X-Cron-Secret; locked placeholders                      |

Filters: `q`, `nationality` (ISO alpha-2), `region`, `degreeLevel`, `hostCountry`, `fundingType`, `englishRequirement`, `openToAfricanStudents=true`, `deadlineWindow=closing-soon|next-3-months`, `sort=newest|deadline`, `page`, `limit` (max 100). Nationality uses the shared ISO country-to-region map for country and regional eligibility. Exclusions always take precedence. Admin list accepts `status`. Both API and web return 410 for closed detail items; missing and unpublished items return 404.

All browser mutations require an allowed Origin, including login/logout. CLI/API clients must set `Origin: <WEB_URL>` for admin writes. Job calls use only X-Cron-Secret and do not use cookies. Editors may publish; settings, moderation and permanent deletion require ADMIN. JWTs expire after 30 minutes; logout clears the current cookie, no server-side token revocation store exists yet. Account deletion immediately blocks sessions.

## Supabase transaction pooler compatibility

Prisma 6 connections through Supavisor on port 6543 must use `pgbouncer=true`; otherwise concurrent requests can fail with PostgreSQL `42P05` (prepared statement already exists), including the admin dashboard after login. The shared API Prisma client now recognizes Supabase transaction-pooler hosts and supplies that option plus a default `connection_limit=5`. Explicit connection limits are preserved. Direct/session/local/other-provider URLs and DIRECT_URL are unchanged. The seed and admin CLI use the same client. Keep these parameters in deployed DATABASE_URL values as shown in the environment example.

## Banner storage

Create a **public** Supabase Storage bucket named `scholarship-banners`, restricted to 5 MB and JPEG/PNG/WebP. Set SUPABASE_URL and SUPABASE_SERVICE_KEY only on API; put SUPABASE_URL on web for the `next/image` allowlist. Keep anonymous uploads disabled. Server-only service key uploads re-encoded WebP with random names. Application tables have RLS enabled without anon/authenticated policies; use a trusted PostgreSQL connection with sufficient database privileges for Prisma. Supabase Auth and Data API are unused.

## Checks

The web scripts explicitly select the supported webpack bundler because Turbopack worker port binding is blocked in this managed local environment. The framework remains Next.js 16.4.6 App Router.

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

For the real publishing browser test, start API against a migrated database, create a dedicated test admin and provide E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD in your shell. That test creates/publishes/edits/deletes a sample; the other smoke tests run without a database. `BASE_URL` can select an already running web server; `PLAYWRIGHT_CHROME_PATH` optionally points at installed Chrome. Never target a production account/database with test credentials. See `VERIFICATION.md` for the checks actually run in this workspace.

## Deploy

**Supabase:** create a project, put pooled URL (transaction pooler, `pgbouncer=true`) in DATABASE_URL and direct/session URL in DIRECT_URL; run `pnpm db:deploy` from a trusted terminal. Create the Storage bucket above. Do not grant browser access to database tables. Seed only isolated staging/local environments.

**Render:** create a Blueprint from `render.yaml` using the repo root Dockerfile. Configure DATABASE_URL, DIRECT_URL, WEB_URL, CORS_ORIGINS (comma-separated exact trusted web origins), Storage credentials and shared secrets. Generated Render secrets must be copied securely into matching Vercel variables; do not log them. Apply migrations via `pnpm db:deploy` from a trusted terminal or a migration job before deploying the API (free hosting may not support pre-deploy commands). Set TRUST_PROXY_HOPS to the actual trusted reverse-proxy count; Blueprint uses 1 for Render. Health path `/health`. The image keeps build dependencies for simplicity; production pruning can follow later.

**Vercel:** import repository, select Next.js and Root Directory `apps/web`, enable access to workspace files outside Root Directory, use install `pnpm install --frozen-lockfile`, build `pnpm --filter @scholara/shared build && pnpm --filter @scholara/web build`, output `.next`. Configure API_URL as the Render origin, WEB_URL as the canonical HTTPS web origin, ADMIN_JWT_SECRET / REVALIDATE_SECRET matching the API, and SUPABASE_URL for images. Restrict preview origins; never wildcard credentialed CORS. No secrets have a NEXT_PUBLIC_ prefix. Prefer Vercel for App Router; Cloudflare needs an appropriate Next.js server adapter rather than a static Pages export.

**Cron:** after real Phase 3/4 jobs are implemented, uncomment schedule, set SCHOLARA_JOBS_ENABLED=true and SCHOLARA_API_URL repository variables plus SCHOLARA_CRON_SECRET Actions secret. Health wake-up retries tolerate sleeping hosts. DB locks prevent overlaps; future long jobs must renew leases. No active cron is shipped.

## Assumptions and boundaries

- Phase 1 and Phase 2 are implemented. Gemini/Groq extraction, Resend delivery, automatic link checking, student accounts/resources and production deployment remain later work.
- Unknown facts remain null/unspecified; manual admins enter authoritative data. Links remain unverified until a successful Phase 3 checker updates them.
- Manual posting uses complete-object PUT. Deduplication normalizes provider/title and deadline year (`rolling` if absent); explicit intake year and fuzzy matching are Phase 3 work.
- Markdown renders on the server with raw HTML skipped and inline images disallowed. API and web closed-detail URLs return HTTP 410.
- Target page budget is <500 KB; server-rendered filters and Markdown add no public client libraries. Representative mobile pages are measured in VERIFICATION.md; broader device/network audits remain ongoing quality work.
- Sample award descriptions and financial data are fictional, never real recommendations.

## Next: Phase 3

AI Magic Paste, guarded source fetching, Gemini/Groq structured extraction, confidence checks, ingestion, fuzzy deduplication and scheduled link verification. Student accounts and email delivery remain Phase 4.

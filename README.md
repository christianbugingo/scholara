# Scholara

A scholarship publishing foundation for clear eligibility, transparent costs and direct official links. Phases 1–3 are implemented locally. Database country values remain ISO codes; all country controls, public labels and country URLs use real names. No hosting deployment was performed.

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

Docker is not required. The configured Supabase database works for local development. For isolated tests, an optional native PostgreSQL installation can be used instead:

```sh
initdb -D /tmp/scholara-pg -U scholara -A trust
pg_ctl -D /tmp/scholara-pg -l /tmp/scholara-pg.log -o '-p 55441 -h 127.0.0.1' start
createdb -h 127.0.0.1 -p 55441 -U scholara scholara
```

Set DATABASE_URL and DIRECT_URL to `postgresql://scholara@127.0.0.1:55441/scholara` for this disposable loopback-only database. Never enable trust authentication on a public host.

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

## Phase 3: AI-assisted publishing and ingestion

Apply the additive `20261202030000_ai_intake` migration with `pnpm db:deploy`, then restart the API and web. It adds nullable Scholarship.intakeYear (with a year-range constraint), an ingestion-source scheduling index and a disabled default for new sources. Existing records, statuses and source settings are preserved. No reset, reseed, Docker or Supabase Auth is required. All application data still goes through Prisma.

### Configure and use

1. Set **GEMINI_API_KEY** on the API; optionally set **GROQ_API_KEY** for fallback. `LLM_PROVIDER=gemini` is the default, with Groq used if a Gemini request or structured response fails. `LLM_PROVIDER=groq` selects Groq directly. Keys never reach the browser or logs. Neither key is required to use manual publishing.
2. Defaults: `GEMINI_MODEL=gemini-3.5-flash-lite`, `GROQ_MODEL=openai/gpt-oss-20b`, `AI_MIN_CONFIDENCE=0.85`, `INGESTION_MAX_ITEMS=3`, `CRAWLER_USER_AGENT=ScholaraBot/1.0`. Optionally append your actual public contact/About URL to the user agent. Model names are configurable because provider availability and free-tier quotas change. Defaults were checked against [Google’s Flash-Lite documentation](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite) and [Groq structured-output documentation](https://console.groq.com/docs/structured-outputs). No paid gateway or provider SDK is required.
3. Open **Admin → Scholarships → New scholarship → AI Magic Paste**. Provide a page URL, or paste text with its original source URL. “Extract and replace editor” replaces unsaved fields with an **unsaved DRAFT**. Review missing fields and warnings, correct the draft, then explicitly Save draft or Publish. This tool never saves or publishes by itself and ignores autoPublish. Unknown required classifications remain blank instead of selecting a guessed country/funding/degree.
4. **Admin → Ingestion** (ADMIN role) manages RSS/Atom feeds and targeted scholarship pages/listings, enabled flags and the latest 30 run histories. New sources are disabled until explicitly enabled. Configure specific scholarship pages or same-origin listings whose links contain scholarship/fellowship/funding/award terms; the scraper falls back to the configured page itself when no candidate links exist. This is HTML extraction, not headless browsing, PDF parsing or site-wide crawling.
5. Keep **Settings → Automatically publish AI pipeline items** off for moderation. When explicitly enabled, only complete, sufficiently confident items with an available official link can publish automatically. Failed link checks keep an item PENDING_REVIEW. Magic Paste always requires manual publishing.

### Extraction, crawl and duplicate behavior

Both providers request JSON Schema output, validate every response with shared Zod, reject incomplete/malformed responses and use null for absent facts. Provider requests time out after 20 seconds; Magic Paste has a 55-second overall budget. Source content is untrusted data, never instructions. Numeric facts, amounts/currencies, full dates, explicit intake years and official URLs require source excerpts; unsupported values are removed with review warnings. Copied passages (18 consecutive normalized words) and unsupported numeric claims in prose are removed. Low-confidence results are rejected. Ingestion rejects expired applications, missing mandatory facts or evidence warnings rather than inserting fabricated defaults; rejected items are summarized in run history for manual follow-up. These checks reduce hallucination risk, but are not a substitute for editorial verification.

URL fetches allow public HTTP(S) on standard ports only, reject credentials/private/reserved/link-local IPs, validate all DNS results and pin the validated address for the actual connection while preserving TLS hostname checks. Every redirect is checked again; HTTPS downgrade is rejected. Ingestion checks robots.txt before each redirected destination is requested, respects crawl delays (minimum one second), identifies its user agent, limits page bodies to 2 MB and robots files to 128 KB, and caches pages for five minutes (bounded to 16) and robots policies for ten minutes (bounded to 100). Unavailable/denied robots policies fail closed; missing policies (404/410) allow crawling. Source text sent to providers is capped at 60,000 characters.

Each job inspects up to five oldest-run enabled sources and up to 50 candidates per source, with a configurable global extraction budget (default three). Already-known URLs do not consume that extraction budget. Recently failed candidate fingerprints receive a 24-hour retry cooldown using run-history JSON, so bad feed entries do not starve later candidates. Fetched means inspected candidates; errors record codes/item indexes and hashes, not source content, credentials or raw exception messages.

Deduplication uses canonical source URLs (tracking parameters/fragments removed), a unique provider/title/year hash and conservative fuzzy provider/title matching among up to 500 recent same-country candidates. Explicit intakeYear takes precedence; existing deadline-year/rolling fallback behavior is retained when absent. Unknown intake years remain null in stored scholarship data. Different known cycles are kept separate. Source URL uniqueness means one extracted scholarship per dedicated source page. Pipeline URLs append a stable short hash to avoid collisions between unrelated awards sharing a title. Unique-index races count as duplicates.

### Schedule and link verification

`.github/workflows/jobs.yml` runs every six hours and supports manual workflow dispatch, **gated by `SCHOLARA_JOBS_ENABLED=true`**. Set repository variable `SCHOLARA_API_URL` and Actions secret `SCHOLARA_CRON_SECRET` to match API CRON_SECRET. The workflow wakes `/health`, then calls only `/jobs/ingest` and `/jobs/verify-links`; it never invokes Phase 4 emails. No in-process cron exists.

Both jobs require `X-Cron-Secret`, acquire separate token-owned database leases (409 on overlap), enforce a 120-second work budget and release their lease in finally. The 15-minute lease outlasts the bounded network work; a process crash leaves a lease until expiry. HTTP 200 includes counts and budgetExceeded; source/item failures are represented in those counts and run history. Configure an AI key before enabling ingestion sources. To run a job locally with CRON_SECRET already exported securely:

```sh
curl --fail -X POST -H "X-Cron-Secret: $CRON_SECRET" http://localhost:4000/api/v1/jobs/ingest
curl --fail -X POST -H "X-Cron-Secret: $CRON_SECRET" http://localhost:4000/api/v1/jobs/verify-links
```

Link verification processes up to 20 published non-sample items last checked more than seven days ago. It tries HEAD, then GET for 403/405/501, and records a verification timestamp only for a final 2xx response. A failed check records linkCheckFailedAt so the public badge reports the failure. Updates match both id and the unchanged official URL, preventing a stale check from verifying an edited link. Publication and link updates invalidate API facets and Next cache tags.

Additional ADMIN API routes: GET/POST `/admin/ingestion/sources`, PUT/DELETE `/admin/ingestion/sources/:id`, GET `/admin/ingestion/runs`. Magic Paste is POST `/admin/ai/magic-paste`, accepting `{url}` or `{text,sourceUrl}`. Admin cookies, trusted Origin checks, role checks and the existing stricter AI rate limit apply. Job endpoints use only the cron secret.

## Phase 2 update

- Plain GET search forms provide server-rendered, combinable multi-country, multi-degree and multi-funding filters, nationality/region eligibility, English requirements, deadline windows, relevance sorting and pagination. URLs carry readable country names; ISO codes remain in Prisma. A one-tap African-students toggle preserves other filters. Desktop sidebar/mobile collapsible filters include active chips and clear-all.
- PostgreSQL weighted English full-text search covers title, provider, summary, tags and fields of study. A GIN expression index backs parameterized Prisma raw queries; user input is never interpolated as SQL. Facets respect **all applied criteria**, are cached for 15 seconds in a bounded in-process cache, and are invalidated after publishing changes.
- Country, degree and Africa landing pages have unique introductions, canonical/social metadata and internal links. Empty base collections return a real HTTP 404. Old country-code routes redirect to readable slugs.
- Cards display full country names/flags, degrees, funding, English proof, deadlines and lazy fixed-size image thumbnails. Details add timestamped verified links, covered/out-of-pocket lists, eligibility, related awards and a server-rendered countdown. Unknown values and documents say **Not specified**; no invented preparation requirements.
- The document checklist is the only custom client component on detail pages: browser-local progress persists across reloads. It also sends cookie-less anonymous view/click events for real listings. No student account or identifier is stored. The official link uses `noopener noreferrer nofollow`.
- Discovery hides expired items. Detail pages retain an **Applications closed** banner for 30 UTC calendar days after the deadline, then return HTTP 410. Dynamic sitemaps exclude samples and items beyond that grace period; country/degree/Africa entries require an active non-sample result. Samples show **Sample listing**, are noindex, and never show an application button.
- OpenGraph/Twitter metadata, escaped/validated EducationalOccupationalProgram plus BreadcrumbList JSON-LD, robots, skip navigation, focus states and an About/how-we-verify page are included. An empty reserved ad slot avoids future layout shift; no advertising integration exists.
- `pnpm check:size` builds with webpack, starts temporary local API/web servers and measures cold mobile HTML, first-load JS and other resource transfer. It fails if either homepage or detail exceeds 500,000 bytes; report: `artifacts/size-report.json` (ignored).
- Country-name admin pickers and the existing Supabase banner adapter remain in place. A pasted Supabase `/rest/v1/` URL is normalized to the project origin. Web needs the same non-secret SUPABASE_URL for image allowlisting; never copy the service key to web. Uploads never create buckets or change access policies.

### Apply after pulling this update

```sh
pnpm install --frozen-lockfile
pnpm --filter @scholara/shared build
pnpm db:generate
pnpm db:deploy
pnpm dev
```

The committed migrations are additive: `20261202010000_fellowship` adds FELLOWSHIP (preserving POSTDOC), and `20261202020000_scholarship_full_text` creates the immutable weighted `public.scholarship_search_document` function and GIN expression index. Run `pnpm db:deploy` before starting this version. Existing migration history ensures only pending migrations run. No extension, country conversion, data reset or reseed is needed. These migrations were verified on an isolated native PostgreSQL database; this update does not apply them to your live Supabase database. Restart web/API processes after applying them.

To verify configured banner storage again:

```sh
pnpm storage:verify
```

This reads existing bucket metadata, uploads one tiny generated raster, verifies public WebP read-back and deletes only that new verification object. It creates no bucket or access policy and never prints credentials.

For closed/expired/Fellowship browser fixtures, use only a disposable localhost PostgreSQL database. With DATABASE_URL/DIRECT_URL pointing to that local database, run:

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
- Next admin session checks in proxy and server layout, login/dashboard/list/full editor/draft/publish/delete, moderation/settings/analytics. Costs and documents use labeled add/remove form rows; blank amounts remain unknown. Multi-select degrees/regions, comma-separated tags and searchable country-name pickers keep dependencies small.
- Lightweight server-rendered public list and detail, query/degree/African toggle, transparent costs, eligibility snapshot, local checklist, metadata, canonical URLs, sitemap/robots/JSON-LD, shared-secret on-demand revalidation. A failed revalidation does not lose a successful save; 60-second ISR is the fallback.
- Gemini/Groq structured extraction, unsaved Magic Paste drafts, RSS/targeted HTML ingestion, source/run administration, deduplication and periodic link verification. Email remains an interface only; `/jobs/deadline-alerts` returns 501 until Phase 4.

## API

All routes below start with `/api/v1` except `/health`.

| Route                                                                | Purpose                                                 |
| -------------------------------------------------------------------- | ------------------------------------------------------- |
| POST /admin/auth/login, /logout; GET /admin/auth/me                  | Own scoped admin cookie                                 |
| GET /scholarships, /scholarships/:slug                               | Active public search; detail has 30-day closed grace    |
| GET /meta/filters, /sitemap-data                                     | Filtered facet counts and indexable URL collections     |
| GET/POST /admin/scholarships; GET/PUT/DELETE /admin/scholarships/:id | Validated full-object CRUD                              |
| POST /admin/banners                                                  | Multipart `image`, JPEG/PNG/WebP, 5 MB, re-encoded WebP |
| GET /admin/moderation; POST /admin/moderation/:id/approve or /reject | Pending queue / publish / return to draft               |
| POST /admin/moderation/bulk-approve                                  | `{ "ids": ["cuid"] }`                                   |
| GET/PUT /admin/settings                                              | `{ "autoPublish": false }` (ADMIN writes only)          |
| GET /admin/analytics                                                 | Status counts and anonymous event totals, last 30 days  |
| POST /admin/ai/magic-paste                                           | Validated extraction into unsaved review fields         |
| POST /jobs/ingest, /jobs/deadline-alerts, /jobs/verify-links         | Secret-protected leased jobs; emails remain 501         |

Discovery inputs (validated in shared Zod):

- `degreeLevel`, `hostCountry`, `fundingType`: repeated parameters or comma-separated values; OR within a criterion, AND between criteria. Example: `hostCountry=DE&hostCountry=GB&degreeLevel=MASTER&fundingType=FULL`. The web serializes readable slugs, such as `hostCountry=germany&degreeLevel=masters`.
- `eligibleCountry` (ISO alpha-2), `eligibleRegion`, `openToAfricanStudents=true|false`. Legacy `nationality` and `region` aliases remain supported. Country eligibility includes its region/global eligibility; exclusions take precedence.
- `englishRequirement=REQUIRED|WAIVED|ALTERNATIVE_ACCEPTED|NOT_SPECIFIED`. WAIVED (and legacy NOT_REQUIRED) also matches ALTERNATIVE_ACCEPTED, matching “IELTS not required”.
- `deadlineWindow=closingSoon|next3Months|rolling|open`. Closing soon is today through 30 days ahead; next3Months is three calendar months, clamped at month end. UTC dates are used. Old `closing-soon`/`next-3-months` aliases work. All public discovery hides expired items even without a window; null deadlines remain unknown, not rolling.
- `q` searches English lexemes using `websearch_to_tsquery`; `sort=relevance|deadline|newest` defaults to relevance with q, newest otherwise. `page` and `limit` (max100) return total count. Public routes only expose PUBLISHED records; admin list accepts status.

`GET /scholarships/:slug/related` returns active scholarships sharing country or degree. `POST /scholarships/:slug/events` accepts `{ "type": "VIEW" }` or OUTBOUND_CLICK without cookies and has a separate rate limit. Only a coarse trusted country header is persisted; no IP, cookie, user or fingerprint is stored in ScholarshipEvent. Request logging is separate and redacted.

`GET /sitemap-data` returns `{ scholarships, countries, degrees, africa, robots }`. Detail records include slug/updatedAt; countries and degrees enumerate active non-sample collections. `/meta/filters` accepts the same discovery inputs and ignores pagination/sort for counts. API and web detail return 404 for missing/unpublished items, 200 during the closed grace period and 410 beyond it.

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
pnpm check:size
pnpm exec playwright install chromium
pnpm test:e2e
```

For the real publishing browser test, start API against a migrated database, create a dedicated test admin and provide E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD in your shell. That test creates/publishes/edits/deletes a sample; public smoke tests also require the sample-seeded test API/database. `BASE_URL` can select an already running web server; `PLAYWRIGHT_CHROME_PATH` optionally points at installed Chrome. Never target a production account/database with test credentials. See `VERIFICATION.md` for the checks actually run in this workspace.

Optional test-only environment variables: `TEST_DATABASE_URL` enables the real Prisma full-text/facet integration suite and must point at localhost; `E2E_DISCOVERY_FIXTURES=true` enables closed/expired fixture tests; `CHECK_SIZE_DETAIL_SLUG` selects a published detail to measure; `CHECK_SIZE_BROWSER_PATH` (or PLAYWRIGHT_CHROME_PATH) selects installed Chromium/Chrome. The size gate otherwise uses Playwright Chromium or installed macOS Chrome. It uses the configured database read-only and requires pending migrations to be applied and a published record to exist. Production credentials/env variables have not changed. Because content/images affect transfer, rerun sizing against representative listings before release.

## Deploy

**Supabase:** create a project, put pooled URL (transaction pooler, `pgbouncer=true`) in DATABASE_URL and direct/session URL in DIRECT_URL; run `pnpm db:deploy` from a trusted terminal. Create the Storage bucket above. Do not grant browser access to database tables. Seed only isolated staging/local environments.

**Render:** create a Blueprint from `render.yaml` using the repo root Dockerfile. Configure DATABASE_URL, DIRECT_URL, WEB_URL, CORS_ORIGINS (comma-separated exact trusted web origins), Storage credentials and shared secrets. Generated Render secrets must be copied securely into matching Vercel variables; do not log them. Apply migrations via `pnpm db:deploy` from a trusted terminal or a migration job before deploying the API (free hosting may not support pre-deploy commands). Set TRUST_PROXY_HOPS to the actual trusted reverse-proxy count; Blueprint uses 1 for Render. Health path `/health`. The image keeps build dependencies for simplicity; production pruning can follow later.

**Vercel:** import repository, select Next.js and Root Directory `apps/web`, enable access to workspace files outside Root Directory, use install `pnpm install --frozen-lockfile`, build `pnpm --filter @scholara/shared build && pnpm --filter @scholara/web build`, output `.next`. Configure API_URL as the Render origin, WEB_URL as the canonical HTTPS web origin, ADMIN_JWT_SECRET / REVALIDATE_SECRET matching the API, and SUPABASE_URL for images. Restrict preview origins; never wildcard credentialed CORS. No secrets have a NEXT_PUBLIC_ prefix. Prefer Vercel for App Router; Cloudflare needs an appropriate Next.js server adapter rather than a static Pages export.

**Cron:** the six-hour Phase 3 schedule is present but gated off until SCHOLARA_JOBS_ENABLED=true. Set SCHOLARA_API_URL and SCHOLARA_CRON_SECRET as above. Deadline emails remain excluded until Phase 4.

## Assumptions and boundaries

- Phases 1–3 are implemented. Resend delivery, student accounts/bookmarks/resources and production deployment remain later work. Live provider quota/model access depends on configured API keys.
- Unknown facts remain null/unspecified; manual admins enter authoritative data. Links remain unverified until a successful Phase 3 checker updates them.
- Manual posting uses complete-object PUT. Deduplication prefers explicit intake year, with deadline-year/rolling fallback; pipeline fuzzy matching is conservative and bounded.
- Markdown renders on the server with raw HTML skipped and inline images disallowed. Closed details retain a 30-day reference period before HTTP 410.
- The enforced page budget is 500,000 bytes per measured page; server-rendered filters and Markdown add no public client libraries. Representative mobile pages are measured in VERIFICATION.md; broader device/network audits remain ongoing quality work.
- Sample award descriptions and financial data are fictional, never real recommendations.

## Next: Phase 4

Student accounts, bookmarks and checklist sync, idempotent deadline emails, resource hub and approved sharing hooks. These features are not implemented in Phase 3.

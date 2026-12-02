# Phase 3 verification — 2 December 2026

- **156 Vitest tests passed in 21 files**, including real Prisma/PostgreSQL tests. Coverage includes nullable/strict extraction schemas, provider JSON/fallback behavior, source evidence removal, copied/unsupported numeric prose, low confidence, expired applications, unsafe URL/address rejection, DNS pinning/redirect checks, robots rules/caching, RSS parsing, retry cooldown, exact/fuzzy intake-cycle dedupe, pending/auto-publish decisions, HEAD/GET checks, token-owned lock overlap/release and retained run history.
- **18 Playwright tests passed, no skips**, against the isolated production webpack web build and local API. Includes all Phase 2 flows plus mocked Magic Paste autofill (unknown funding/GPA remain blank; no scholarship is saved) and real disabled-source create/edit/delete. Public sample notices, noindex, costs, checklist persistence and admin publishing still pass.
- Lint, strict typecheck, production builds, formatting and `pnpm check:size` passed. The final cold-mobile report measured homepage HTML **28,370 B**, first-load JS **145,081 B**, other resources **4,595 B**, total **178,046 B**; sample detail HTML **7,123 B**, JS **145,938 B**, other **4,595 B**, total **157,656 B**. Both pass the 500,000-byte budget. Fixtures have no banner; remeasure representative images before launch.
- Migration `20261202030000_ai_intake` applied successfully to isolated native PostgreSQL: nullable intakeYear with range check, ingestion scheduling index and disabled default for new sources. It does not convert/reseed scholarships or alter existing source enablement. The connected Supabase database was not migrated.
- Both real secret-protected job endpoints returned HTTP 200 against the isolated database with empty enabled-source/non-sample queues; no source was silently enabled. Job service tests separately exercise extraction, moderation, auto-publish, failures and link updates with controlled network/provider fixtures.
- A real guarded HTTPS HEAD probe to example.com returned HTTP 200, confirming the pinned-address transport works beyond mocks. Private/reserved-address and robots behavior were verified using controlled tests, not probes against private networks.
- **Live Gemini/Groq generation was not exercised**: neither key is configured in the local API environment. Direct provider HTTP contracts were checked against official Google/Groq documentation and tested with deterministic responses. Production model access, quotas, source-specific markup and a deployed GitHub cron run remain environment-dependent checks. No credentials, real sources or production data were changed; Phase 4 emails/accounts/resources remain unimplemented.
- Dependencies added only to API: cheerio (HTML cleaning/target links), rss-parser (RSS/Atom), robots-parser (crawl rules), ipaddr.js (address classification), zod-to-json-schema (shared contract conversion). No public UI dependency was added. Web scripts remain webpack; Dockerfile was untouched.

Run `pnpm install --frozen-lockfile`, `pnpm db:generate`, `pnpm db:deploy`, configure API-only GEMINI_API_KEY (optional GROQ_API_KEY), and `pnpm dev`. Add/review sources under `/admin/ingestion`; scheduled execution stays gated until repository variables/secrets are configured. See README for bounds, configuration and failure behavior.

---

# Complete Phase 2 verification — 2 December 2026

This section supersedes the earlier Phase 2 measurements and immediate-expiry behavior documented below.

- All three committed Prisma migrations applied successfully to an isolated native PostgreSQL database, including the weighted English full-text function and GIN expression index. No Docker was used; no migration or seed was run against the connected Supabase database.
- Vitest: **95 passed in 14 files**, including real Prisma/PostgreSQL tests for indexed text fields, weighted relevance, stable pagination, multi-value filters, exclusions, rolling/30-day windows and filtered facet counts. UTC date/grace boundaries, cache TTL/error handling and JSON-LD escaping/structure have unit coverage.
- Playwright: **16 passed, no skips**, against the isolated production webpack build. Includes combined filtering/shareable URLs, African toggle, multi-value reloads, native GET search with JavaScript disabled, cost columns, sample noindex/sitemap exclusions, real empty-collection 404, recent closed 200, old expired 410, mobile overflow/keyboard collapse, country aliases, and real admin login/create/publish/edit/delete with checklist persistence.
- Production shared/API/web builds, strict typecheck, ESLint and formatting passed. Existing user dev servers on ports 3000/4000 were not replaced. Temporary test servers used 3100/4100; temporary size-check servers used automatic loopback ports.
- Inspected the 375px mobile homepage screenshot; no horizontal overflow. All test fixtures are labeled fictional and isSample=true. Sample event calls are suppressed and no official application button is shown.

## Enforced cold mobile transfer budget

`pnpm check:size` builds with webpack and checks a fresh browser context at 375×812 per page. It measures network transfer for HTML, first-load JavaScript and remaining resources, blocks event POSTs, writes ignored `artifacts/size-report.json`, and fails above **500,000 bytes** per page.

| Page                               |     HTML | First-load JS |   Other |         Total |
| ---------------------------------- | -------: | ------------: | ------: | ------------: |
| Homepage                           | 28,367 B |     145,081 B | 4,595 B | **178,043 B** |
| Sample detail with costs/checklist |  7,124 B |     145,938 B | 4,595 B | **157,657 B** |

These measurements use fictional fixtures without a banner. Real image/content sizes can change transfer; rerun `CHECK_SIZE_DETAIL_SLUG=<published-slug> pnpm check:size` on representative content before launch. This is a transfer-budget check, not a claim about mobile CPU speed, real 3G latency or search-engine rich-result eligibility. JSON-LD uses properties from the [Schema.org EducationalOccupationalProgram definition](https://schema.org/EducationalOccupationalProgram) and BreadcrumbList, validated locally with Zod; no external rich-results submission was made.

## Apply locally / Supabase

Run `pnpm db:generate` and `pnpm db:deploy` before starting this version. The new `20261202020000_scholarship_full_text` migration adds only a function/index, needs no extension or data reset, and preserves records. Existing pending Fellowship migration is applied automatically too. No new production environment variables are required. Read README for optional local integration/browser/size-test variables.

The earlier real Supabase banner read/upload/delete and dashboard checks remain recorded below. This pass verified discovery against disposable PostgreSQL; live production deployment, live-data full-text performance and representative banner-heavy transfer were not exercised. Phase 3/4 adapters/jobs remain unimplemented placeholders.

---

# Admin dashboard login fix — 2 December 2026

The dashboard failed after authentication because the configured Supabase transaction-pooler DATABASE_URL (port 6543) omitted `pgbouncer=true`. Read-only parallel queries reproduced PostgreSQL `42P05` / prepared statement already exists. The same queries passed with the pooler settings enabled.

Updated the ignored local DATABASE_URL with `pgbouncer=true&connection_limit=5` without changing credentials or DIRECT_URL. Added runtime normalization for recognized Supabase transaction-pooler endpoints so the application, seed and admin-create CLI share a compatible Prisma client. Other provider, direct, session and local connections remain unchanged. Failed admin API calls now log only route, HTTP status and request ID, never cookies or credentials.

Verified against the actual configured Supabase database: admin session and analytics endpoints both returned HTTP 200, and an isolated browser session rendered the local dashboard successfully. The browser token existed only in memory and expired after two minutes; no account password or data was changed. All 75 tests passed, including 8 new pooler URL regression cases; typecheck, lint and production build passed. No migration is required for this fix.

---

# Phase 2 verification — 2 December 2026

Implemented country-name pickers and discovery without converting existing ISO country columns. `FELLOWSHIP` is an additive enum migration, tested only on a separate temporary PostgreSQL database; it has not been applied to the connected Supabase database.

## Final checks

| Check                                     | Result                                                                                                                                          |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm typecheck`                          | Passed across shared, API and web                                                                                                               |
| `pnpm lint`                               | Passed                                                                                                                                          |
| `pnpm exec prettier --check .`            | Passed                                                                                                                                          |
| `pnpm test`                               | 67 passed in 9 files                                                                                                                            |
| `pnpm build`                              | Passed using production Node environment and webpack                                                                                            |
| Playwright against final production build | 11 passed, no skips                                                                                                                             |
| Both Prisma migrations                    | Applied successfully to isolated PostgreSQL; Fellowship filtering exercised against the new enum                                                |
| Real Supabase Storage                     | Upload, public WebP read-back and deletion passed against the existing bucket                                                                   |
| Real browser upload                       | File input → first-party proxy → authenticated API → existing bucket → editor URL → Next.js image optimization passed; temporary object removed |
| Existing services                         | User web/API on ports 3000/4000 were left running; test services used 3100/4100 and a separate local database                                   |

The browser suite verifies keyboard host-country selection, multi-country selections saving and displaying full names, all simultaneous discovery filters, African toggle preservation, readable and legacy country routes, degree landing constraints, canonical/OpenGraph/JSON-LD metadata, safe Markdown, financial transparency, checklist persistence, full draft/publish/edit/delete, invalid filter feedback, mobile overflow, true HTTP 410 for expired awards, and Fellowship/closing-soon filtering for Türkiye.

Unit tests additionally cover all-country catalog round trips and unique slugs, aliases, readable API country input, URL serialization/pagination, country exclusions, no-IELTS filter grouping, anonymous event fields/sample exclusion, invalid/unverified/dead-link badge behavior, and Supabase Data API URL normalization.

## Mobile network sample

Cold browser contexts at 375 × 812, using navigation plus resource transfer sizes:

| Page                             | Transferred bytes | Content width | Admin resources |
| -------------------------------- | ----------------: | ------------: | --------------: |
| Homepage                         |           167,720 |         375px |               0 |
| Country + degree filtered search |           166,933 |         375px |               0 |
| Scholarship detail               |           161,785 |         375px |               0 |

All sampled pages were below the 500 KB target and had no horizontal scrolling. Search and detail screenshots were inspected. These measurements use labeled fake sample records without banners; production image/content sizes and real mobile networks will vary. Banners use responsive Next.js image optimization and WebP/AVIF.

## Storage diagnosis and configuration

The supplied `SUPABASE_URL` ended in `/rest/v1/`. Appending Storage routes to that Data API path returned HTTP 404. API configuration now normalizes this setting to its project origin. The non-secret image-host URL was added to the web app's ignored local environment; no service key was copied there.

An initially proposed bucket-creation action was rejected by automatic approval review because it would provision persistent public storage. No bucket or policy was created or changed. Correcting the endpoint allowed the existing public bucket to pass verification, so no approval remains necessary. Each verification upload was deleted by its exact generated object key.

## Apply this update

```sh
pnpm install --frozen-lockfile
pnpm --filter @scholara/shared build
pnpm db:generate
pnpm db:deploy
```

Restart web/API dev processes after migration and image-host configuration reload. There is no country data conversion and no reseed/reset requirement. The only new database command applies `20261202010000_fellowship`, which preserves POSTDOC and existing records.

No hosting deployment, ingestion job, student authentication or email sending was performed. Automatic official-link checks remain Phase 3: Phase 2 badges depend on an actual recorded successful check, and a newer failed check suppresses the verified label. Country/degree facets exclude expired/unpublished records and retain other active criteria. Anonymous events contain no student identity; sample events are ignored.

---

# Phase 1 verification — 2 December 2026

Story verified: an administrator signs in through the web proxy, saves a private scholarship draft through Express/Prisma, publishes it, sees the refreshed public detail, updates it and deletes it.

## Results

| Check                                       | Result                                                                                   |
| ------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `pnpm lint`                                 | Passed                                                                                   |
| `pnpm typecheck`                            | Passed across shared, API and web; web generates Next route types first                  |
| `pnpm exec prettier --check .`              | Passed                                                                                   |
| `pnpm test`                                 | 44 tests passed in 5 files                                                               |
| `pnpm build`                                | Passed; final API and web changes also rebuilt individually                              |
| `pnpm test:e2e` against compiled apps       | 4 passed, no skips; installed Google Chrome used                                         |
| Initial migration on isolated PostgreSQL 17 | Applied successfully; migration history up to date                                       |
| Seed                                        | Exactly 10 fictional samples initially: 7 published, 3 drafts; all isSample=true         |
| RLS                                         | Enabled on all 12 application tables                                                     |
| DB job lock                                 | Concurrent acquisition rejected with 409; lock released after completion                 |
| Alert constraints                           | Invalid daysBefore=7 rejected; duplicate 14-day alert rejected; parent deletion cascaded |
| Mobile homepage / editor                    | Both content widths = viewport width = 375px; screenshots inspected                      |
| Public homepage network sample              | 149,135 transferred bytes (navigation + resource timing), no admin chunks requested      |

The four Playwright tests cover public rendering and protected admin redirect; admin noindex metadata; safe failed-login feedback; and real login → add covered/out-of-pocket costs and documents → save draft → confirm public API 404 → publish → public financial detail → persist a checklist across reload → edit → delete.

Unit/API tests cover input constraints, unknown amounts, GPA consistency, deadline/rolling conflicts, unique document keys, eligibility exclusions, pagination, login success/failure, scoped/expired/incorrect JWT rejection, deleted-admin sessions, cookie clearing, CORS/Origin protection, cron secrets, unpublished and expired records, publication timestamps, link verification reset, banner host restrictions, image format validation/re-encoding and storage failures.

## Environment and limits

Verification used Node 26.12.0, pnpm 10.24.0, a dedicated temporary PostgreSQL database on port 55439 and synthetic test credentials. Existing user databases/accounts were not used. Test credentials are not included in the project. Temporary servers were stopped after verification.

Turbopack failed while binding its internal worker port in this managed environment, including an elevated retry. The supported Next.js webpack option passed; web dev/build scripts select it explicitly. A stalled Sharp Homebrew environment probe was terminated during installation so bundled native binaries could be used. The dependency install completed and the lockfile is committed.

Live Supabase Storage was not exercised because no project credentials were supplied; the image provider was tested with mocked Storage HTTP responses and real raster conversion. Supabase database networking/pooling and Vercel/Render deployments were not provisioned or exercised. Docker image execution was not tested because the Docker daemon was unavailable. The local PostgreSQL migration and Prisma access path were tested directly.

Only the homepage transfer budget was sampled; final detail-page/image budgets and broader device/accessibility audits belong to Phase 2. Full filtering UI, landing pages, rich Markdown rendering, accurate web 410 responses and event collection remain Phase 2. AI/provider execution and job bodies remain Phase 3/4, explicitly return 501 and have no enabled schedule.

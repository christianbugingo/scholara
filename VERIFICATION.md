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

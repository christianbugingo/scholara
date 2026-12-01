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

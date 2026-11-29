# Feature queue

The durable state for the build loop. Each run picks the first unchecked item, builds it to the
same standard as the rest of the repo (migration, RLS, tests, smoke, CI green), ticks it, pushes,
and emails a completion note. Nothing here is "mostly done" — an item is ticked only when CI is
green on `main`.

| # | Feature | Status |
| --- | --- | --- |
| 1 | Anonymous hand-in + accountless claim | [x] done |
| — | Chat system (threads, unread, live delivery) | [x] done |
| 2 | Bulk backlog importer | [x] done — migration 0021, /staff/import, CSV parser with tests |
| 3 | Notifications: web push + WhatsApp click-to-chat | [x] done — migration 0028, `push_subscriptions` + service-role dispatcher, `wa.me` links; push to a real device still unproven (see `docs/notifications.md`) |
| 4 | Photo-similarity matching | [x] done — migration 0029, 64-bit dHash on `item_images.phash`, photo term in `refresh_matches()`, `/staff/matches` queue; see `docs/photo-matching.md` |
| 5 | Claim-proof attachments (redacted) | [ ] needs a product decision — see below |
| 6 | Dispute room + trust signals | [x] done — migration 0030, `disputes` + `/disputes` + `/staff/disputes`, claimant trust for staff and a person-free dispute record on `/safety`; see `docs/disputes.md`. Upholding reopens a claim only while the item is still in custody. Applied to the live project |
| 7 | Institution analytics + monthly PDF | [x] done — migration 0031, `institution_analytics()` + `log_report_export()`, `/staff/analytics` and a hand-written PDF at `/api/staff/report/monthly`; cohort arithmetic and staff-only access proved against a real Postgres, PDF opened with a real parser. Applied to the live project; see `docs/analytics.md` |
| 8 | Custody timeline for the owner | [x] done — migration 0032, `item_custody_timeline(ref)` + `/items/[ref]/timeline`; reporter-or-staff only, a stranger's reference answers `NOT_FOUND` like a missing one, and a claim is a count and a date, never a person. 51 database checks, 23 unit tests; CI green on `824da27`. Applied to the live project (`0032_custody_timeline`, verified in `schema_migrations`); the signed-in render rests on the tested builder, not on the smoke gate (see `docs/custody-timeline.md`) |
| 9 | PWA + offline desk | [x] done — migration 0035, `desk_sheet(limit)` + `/staff/desk` + `/offline.html` + `sw-policy.js`; the saved sheet carries only public-board fields, expires after 24 hours, and the worker caches nothing but build assets, icons and the offline page. 40 database checks, 33 unit tests (258 total), 35-route smoke; CI green on `d9caa5d`, applied to the live project (`0035_offline_desk_sheet`, probed: anon refused, no session `AUTH_REQUIRED`, non-staff `NOT_STAFF`). A real browser running the worker is still unproven; see `docs/offline.md` |

## Standing rules for every run

1. Additive migration only; never edit an applied one.
2. Authorization lives in Postgres, not in the page.
3. Every new route is either public-and-safe or session-guarded, and `scripts/smoke.mjs` says which.
4. `npm test`, `npm run lint`, `npm run typecheck`, `npm run build` and the smoke gate must pass
   before the item is ticked.
5. Email the owner when the item is green: what shipped, what was verified, what was not.
6. If an item cannot be finished honestly in one run, leave it unchecked and say what is missing
   in this file — never tick a half-built feature.
7. Run the lifecycle check in `docs/lifecycle-check.md` after any change to a claim, handover,
   notification or audit function. It is the only test that walks the write path end to end.
8. Apply the migration to the live project in the same run, and tick the item only after both the
   migration and CI are green. "Written but not applied" is not done.

## Item 5 is blocked on a decision, not on code

Claim-proof attachments reverse the promise on `/legal/privacy` that identity documents are never
uploaded. Do not build it until the owner says so in writing; keep it unchecked until then.

## The queue is exhausted — run of 2026-11-29

Items 1–9 are all done. Item 5 is the only unchecked row, and it is blocked on a written decision
rather than on code. So this run had **no next unchecked feature to build**: it shipped nothing,
ticked nothing, and added no migration. Writing a feature that is not in this file would have put
work on `main` that nobody asked for, and that is not what "the next unchecked feature" means.

What the run did check, read-only, on a clean clone of `f784439` with Node 22.23.5:

- `npm run lint`, `npm test` (18 files, 265 tests), `npm run typecheck`, `npm run build` and
  `node scripts/smoke.mjs` (35 routes, all checks passed, no server errors) are green locally, and
  CI was green on `main` for that commit.
- The top entry on `docs/final-audit-2026-11-28.md`'s "Knowingly left" list — forms losing what a
  person typed when the server rejects it — is already shipped, not outstanding:
  `src/components/form-draft.tsx` (`useFormDraft`) is wired into `report-form`, `hand-in-form` and
  `public-claim-form`. That audit document is stale on this point; the code is not.

Candidates for the next row. None of these is started, and none is ticked — each needs a decision
from the owner before it becomes a queue item, because the choice between them is a product choice,
not a build-loop one:

1. **Claim-proof attachments** — the blocked item 5. Needs the privacy-notice decision in writing.
2. **Distinct error states on `/items/[ref]` and `/claims/[ref]`** — a network failure currently
   renders as a 404, which tells the reader the item may have been removed.
3. **A signed-in smoke pass** — a mock session cookie, so the staff and account routes are rendered
   by the gate. This is the gap named at the end of `docs/custody-timeline.md`.
4. **A real browser running the service worker** — `docs/offline.md` says the worker's behaviour on
   a dropped connection is still unproven; Playwright is already a dependency.
5. **Mobile 360px polish and focus restoration** — needs a browser to judge, not code alone.

Until one of these is written into the table above, a run should stop here rather than invent one.

## Run of 2026-11-29, 12:08 IST — still no next item; 0052/0053 are now proved

The table has no unchecked row but item 5, which is blocked on a written decision. This run built no
feature and ticked nothing. Two things were wrong with the state of the file, and both are fixed:

1. **The table was behind `main`.** Commit `83e17e3` ("a reporter can open their own listing while it
   waits for review") landed *after* the note below and added migrations `0052` and `0053`. Both are
   applied to the live project (`schema_migrations`: `20261129061011`, `20261129061108`) and CI was
   green on `83e17e3`. The sentence "added no migration" below is true of the commit that wrote it,
   not of `main`; this paragraph is the correction.
2. **The verification gap `83e17e3` admitted is closed.** Its message said the reporter path "could
   not be proved from the SQL harness — `auth.uid()` inside a SECURITY DEFINER function is resolved
   from the PostgREST JWT, which that harness does not reproduce". That is not so: `00_bootstrap.sql`
   defines `auth.uid()` over `request.jwt.claims`, and `99_assert.sql` already sets that claim for the
   write-path probe. `99_assert.sql` now asserts, on every CI run, that a listing in
   `pending_moderation` is returned to the person who reported it, and is `null` to a signed-in
   stranger and to a caller with no session, and that the quarantine stub still answers with the
   reference and the status only. The same block was run against the live database (the probe item
   created and deleted inside one statement; no residue, confirmed) and passed.

What was **not** verified this run: `npm run build` and `node scripts/smoke.mjs` could not be run in
the build sandbox (2 GB, Node 20 — `next build` dies with a WebAssembly out-of-memory error before
compiling). Lint, `npm test` (18 files, 265 tests) and `npm run typecheck` passed there. The SQL gate
could not run locally either, because the sandbox has no Postgres server with `pgcrypto`/`pg_trgm`;
CI's `postgres:16` job is the proof, and the item stays unticked until it is green.

Still missing, unchanged: item 5 needs the owner's decision in writing, and the five candidates at the
end of this file each need to be chosen before they become a row. Until then a run stops here.

## Run of 2026-11-29, 16:01 IST — head verified, still no next item

No feature was built and nothing was ticked: item 5 is still the only unchecked row and it is
blocked on a written decision. Read-only verification of `main` at `20180ec`:

- Locally: `npm run lint`, `npm test` (18 files, 265 tests) and `npm run typecheck` pass.
  `npm run build` still aborts in this sandbox (`memory allocation of 3640232 bytes failed` while
  `next build` runs its TypeScript pass, 2 GB RAM), so `node scripts/smoke.mjs` cannot be reached
  here; CI remains the proof for both.
- CI on `20180ec` is green: `verify`, `Migrations against a real Postgres` and `e2e` all succeeded.
- No migration drift: the live project lists every migration the repo has, through
  `0056_storage_uploads_through_server`.

Unchanged blocker: item 5 needs the owner's decision on `/legal/privacy` in writing, and the five
candidates above each need to be chosen by the owner before they become a row. A run that invented
one would put unasked-for work on `main`.

## Run of 2026-11-29, 18:00 IST — no next item, and `main` was red: fixed

No feature was built and nothing was ticked. Item 5 is still the only unchecked row and it is
blocked on a written decision, so there was no next unchecked feature to build.

What the run found instead was a red `main`. `d03783d` ("34-request Postman suite") taught
`scripts/mock-supabase.mjs` the rule from migration 0044 — `search_items()` skips `is_sample` — but
every row in the fixture was flagged as a sample, so the board answered zero items. On `d03783d`,
CI failed in `verify` (three smoke checks: board count, home lists an item, `earbuds` search) and in
`e2e` (the two public-board specs that look for the earbuds link, across three projects). Both jobs
were red on `b58c5c0` as well.

The fix, in two commits:

- `4317323` — the fixture carries six genuine listings and two demo rows that must stay hidden, one
  of which contains "earbuds" so the filter has something to remove. The six are not invented:
  `STATS` already counted them as real (4 open found, 1 lost, 1 recovered). The predicate also moved
  into `search()` ahead of `total` and the page slice, where 0044 puts it in the SQL; as a
  post-filter a demo row ate a slot and inflated the count.
- `c30980e` — CI caught the follow-up: the rename to `MOCK_ITEMS` left `get_public_item()` reading
  `ITEMS`, so every `/items/[ref]` render threw and the mock process died. `tests/unit/mock-fixture.test.ts`
  now covers `get_public_item` as well as `search_items`, which is the gap that let it through.

Verified: CI green on `c30980e` — `verify` (lint, 19 files / 271 tests, typecheck, build, smoke
"all checks passed" with no server errors, both guardrails), `e2e` (55 passed) and `Migrations
against a real Postgres`. Locally: lint, typecheck and the unit suite pass; `npm run build` and
`node scripts/smoke.mjs` still cannot run in this sandbox (`next build` dies with a WebAssembly
out-of-memory error in 2 GB, on both Turbopack and webpack), so CI is the proof for those two.

No migration was added or applied this run, so there is no drift to report.

**Not a queue item, but an owner action.** The `Backup` workflow has never produced a backup: the
run on 2026-11-29 failed at its first guard with `SUPABASE_DB_URL is not set`, and
`BACKUP_AGE_RECIPIENT` is unset too. Neither `docs/operations.md` nor `docs/deployment.md` mentions
the workflow or the two secrets, so nothing tells the owner to set them. On the free plan there is
no point-in-time recovery, which makes this the only copy that would exist. It needs a decision and
two repository secrets; it is not something a build run can do.

Unchanged blocker: item 5 needs the owner's decision on `/legal/privacy` in writing, and the five
candidates above each need to be chosen by the owner before they become a row.

## Run of 2026-11-29, 20:05 IST — still no next item, and the sandbox limit was ours, not the machine's

No feature was built and nothing was ticked: item 5 is still the only unchecked row and it is
blocked on a written decision. `main` is `bd7678a`.

Two corrections to earlier runs recorded in this file:

1. **`npm run build` and `node scripts/smoke.mjs` do run in this sandbox.** The runs of 12:08, 16:01
   and 18:00 reported that `next build` dies with a WebAssembly out-of-memory error in "2 GB". The
   real cap is `ulimit -v` = 1536000 kB — a 1.5 GB *address space* limit, not the 2 GB of RAM. With
   `ulimit -v unlimited` the same commands finish: vitest's WASM parser loads and `next build`
   completes in about 1m37s. The image also ships Node 20.20.2 while `package.json` requires >=22,
   so `npm ci` refuses before anything else runs; `npm i node@22` puts 22.23.5 on `PATH`.
2. Because of (1), this run ran the whole gate locally instead of leaning on CI for build and smoke.
   Future runs have no reason to skip either one.

Verified on a clean clone of `bd7678a` (Node 22.23.5, `ulimit -v unlimited`, build against
`scripts/mock-supabase.mjs`):

- `npm run lint` — clean. `npm run typecheck` — clean.
- `npm test` — 19 files, 271 tests, all passing.
- `npm run build` — succeeds; preflight accepts the local mock URL.
- `node scripts/smoke.mjs` — 35 routes, "all checks passed", no server errors.
- CI on `bd7678a`: `verify`, `e2e` and `Migrations against a real Postgres` all succeeded.
- No migration drift: the live project lists 56 applied migrations, the repo carries 56 files, and
  the latest on both sides is `0056_storage_uploads_through_server`.

Not done this run: no feature, no migration, nothing applied to the live project — there was no
queue row to build. Unchanged blocker: item 5 needs the owner's decision on `/legal/privacy` in
writing, and the five candidates above each need to be chosen by the owner before they become a row.

## Run of 2026-11-30, 04:08 IST — no next item; the anon EXECUTE surface, probed

No feature was built and nothing was ticked. Item 5 is the only unchecked row and it is blocked on a
written decision, so there is no next unchecked feature to build. `main` is `314c074`.

Verified on a clean clone of `314c074` (Node 22.23.5, `ulimit -v unlimited`, build against
`scripts/mock-supabase.mjs`): `npm run lint`, `npm test` (19 files, 271 tests), `npm run typecheck`,
`npm run build` and `node scripts/smoke.mjs` (35 routes, "all checks passed", no server errors) all
pass. CI is green on `314c074` — `verify`, `e2e` and `Migrations against a real Postgres`.

New this run, and read-only: the last item on `docs/final-audit-2026-11-28.md`'s "Knowingly left"
list — six functions on default `PUBLIC` EXECUTE — was probed against the live project rather than
guessed at. Of everything `anon` can execute, `handle_new_user()`, `queue_push_for_notification()`
and `touch_updated_at()` are trigger functions and raise when called directly; `is_staff()`,
`is_admin()`, `public_trust()`, `search_items()`, `board_stats()` and the intake functions are meant
to be callable. The one real gap is `next_item_ref()`, `next_claim_ref()` and `next_dispute_ref()`:
plain functions any caller may invoke to burn reference numbers. That is a nuisance, not a
disclosure, and it is deliberately not fixed here — a revoke would be unasked-for work on `main` in
a run that has no queue row to build.

Unchanged blocker: item 5 needs the owner's decision on `/legal/privacy` in writing, and the five
candidates earlier in this file each need to be chosen before they become a row.

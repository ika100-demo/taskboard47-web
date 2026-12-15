# Verification — 001 Task list and create form on the start page

**Result:** pass
**Commit:** 3cd8e77 · **Base:** 6087018 · **Trace:** 7/7 criteria named by tests

Re-check after `3cd8e77` (only `tests/acceptance-task-board.test.tsx` changed since `1e02a09`, +19 lines; no code change).

| Criterion | Verdict | Tests | Implementation | Notes |
|---|---|---|---|---|
| AC-001.1 | met | `tests/acceptance-task-board.test.tsx::AC-001.1 shows one entry per task in API order…`, `…::AC-001.1 shows the create form…`, `e2e/smoke.spec.ts::AC-001.1 the start page shows the Tasks heading…` | `app/page.tsx:8-11`, `app/_components/task-list.tsx:20-34`, `app/_components/task-form.tsx:65-106`, `lib/tasks/api.ts:72-80` | asserts 3 entries in API order, titles, `YYYY-MM-DD` with `<time datetime>`, `No due date`, h2, title field, date input, button |
| AC-001.2 | met | `tests/acceptance-task-board.test.tsx::AC-001.2 shows No tasks yet instead of a list, with the form` | `app/_components/task-list.tsx:17-19` | asserts the text, no list, form present |
| AC-001.3 | met | `tests/acceptance-task-board.test.tsx::AC-001.3 posts {title, due_date}…`, `…::AC-001.3 sends due_date null…`, `tests/actions.test.ts::AC-001.3 sends an empty due_date as null…`, `e2e/smoke.spec.ts::AC-001.3 a added task appears as the last entry @smoke @writes` | `app/_components/task-form.tsx:34-49`, `app/_components/task-board.tsx:16-19`, `app/actions.ts:6-9`, `lib/tasks/api.ts:94-113` | parsed POST body `{title, due_date}` and `null`, appended as 4th/last entry within 5000 ms in client state (no reload), both fields cleared |
| AC-001.4 | met | `tests/acceptance-task-board.test.tsx::AC-001.4 rejects …` (empty, whitespace, 201 chars), `tests/actions.test.ts::AC-001.4 returns a title error…` | `app/_components/task-form.tsx:29-33,77-85`, `lib/tasks/validation.ts:6-12`, `app/actions.ts:7` | message shown and now bound to the title field: `expectTitleMessageOnField` (test lines 47-55) asserts the input's `aria-describedby` resolves to exactly one element containing the message; kept input and zero POST calls asserted |
| AC-001.5 | met | `tests/acceptance-task-board.test.tsx::AC-001.5 shows the title message and keeps what was typed` | `lib/tasks/api.ts:82-92,115`, `app/_components/task-form.tsx:50-52,77-85` | 422 with `loc` ending `title`: message at the field via the same helper, input kept, save message absent |
| AC-001.6 | met | `tests/acceptance-task-board.test.tsx::AC-001.6 shows the load error and the form on …` (connection error, timeout, abort, 503, 500, 418), `tests/task-list.test.tsx` | `lib/tasks/api.ts:17,53-57,72-79`, `app/page.tsx:11`, `app/_components/task-list.tsx:9-15` | each case now asserts `AbortSignal.timeout` called with `3000` and that the GET carries a signal (`expectCalls`); load message, no list, form present |
| AC-001.7 | met | `tests/acceptance-task-board.test.tsx::AC-001.7 shows the save error, keeps the input and the list on …` (7 cases), `tests/actions.test.ts::AC-001.7 returns a save error…` | `lib/tasks/api.ts:53-57,98-115`, `app/_components/task-form.tsx:39-40,53-55,98-103` | each case asserts `AbortSignal.timeout` called twice (GET, POST), every call with `3000`; message, kept input, unchanged list (3 entries), no title message |

Remark (not a gap): the timeout tests do not check that the signal handed to `fetch` is the one `AbortSignal.timeout(3000)` returned (`timeoutSpy.mock.results[i].value === init.signal`). A build that creates a 3000 ms signal and then passes another one is contrived; the code passes the same signal (`lib/tasks/api.ts:53`).

## Non-goals

The spec lists none. Template-owned layout is not changed: `app/layout.tsx`, `site-header.tsx` and `site-footer.tsx` are not in the diff, and `app/globals.css` only adds task styles (the header and footer rules are untouched). The template hero is removed from `app/page.tsx` as the spec asks ("Replace the template start page"); `feature-card.tsx` stays, as design.md says.

## Deviations from the plan

- `contract/001-persistent-tasks-in-postgres-with-a-web.json`: in no task's `files`. Acceptable: `/component:spec --from-plan` writes it, not the build.
- `docs/backlog.md`: in no task's `files`. Acceptable: `cplat spec index` generates it.
- `tests/components-misc.test.tsx`: in no task's `files`. Acceptable: a coverage-only test (FeatureCard, icons) that names no criterion.
- All tasks t1 to t4 are `done: true`. Contract: `lib/tasks/api.ts`, `app/actions.ts` and `lib/tasks/validation.ts` match the design.md signatures and mapping table.
- `ux.md`: every screen and state is built (list, empty, load error with icon, field error, form error `role="alert"`, pending `Adding…` with `aria-disabled`, status region `Task added: <title>`, focus handling). Minor point: the pending state uses `useState` plus a `busy` ref instead of the `useTransition` named in design.md. Acceptable: the behaviour (double submits ignored, `aria-disabled`) is the same.

## Contract

Matches `design.md`. `tests/contract/adapter.ts` is wired (`base`, `validate`, `showResponse`), with path `loc` mapping as CLAUDE.md requires.

## Tightened acceptance tests

| File | Reason | Asserts the criterion as written |
|---|---|---|
| `tests/acceptance-task-board.test.tsx` | AC-001.4/.5 only found the message anywhere on the page; now `expectTitleMessageOnField` asserts the title input's `aria-describedby` points at the message ("next to the title field") | yes |
| `tests/acceptance-task-board.test.tsx` | AC-001.6/.7 simulated a timeout by an immediate rejection and only checked that some signal exists; now spy on `AbortSignal.timeout` and expect `3000` for every call ("does not answer within 3 seconds") | yes (see remark on signal identity above) |

The change only adds assertions (and `vi.restoreAllMocks()` in `afterEach` to undo the spy); no existing assertion was removed or loosened.

## Mutation check (report only)

Skipped: no mutation check for shape web-nextjs yet.

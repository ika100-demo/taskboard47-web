---
spec_id: 001-task-list-and-create-form-on-the-start
shape: web-nextjs
spec_hash: 18e410d63787
summary: Server-rendered task list and a Server Action create form on / backed by taskboard47-api
tasks:
  - id: t1
    title: Title validation shared by form, action and contract check
    files: [lib/tasks/validation.ts, tests/tasks-validation.test.ts]
    covers: [AC-001.4]
    parallel_safe: true
    depends_on: []
    done: true
  - id: t2
    title: Server-side taskboard47-api client with 3 s timeout and response mapping
    files: [lib/tasks/api.ts, tests/tasks-api.test.ts, docs/env-vars.md]
    covers: [AC-001.1, AC-001.2, AC-001.3, AC-001.5, AC-001.6, AC-001.7]
    parallel_safe: true
    depends_on: []
    done: true
  - id: t3
    title: Task list component, warning icon and task styles
    files: [app/_components/task-list.tsx, app/_components/icons.tsx, app/globals.css, tests/task-list.test.tsx]
    covers: [AC-001.1, AC-001.2, AC-001.6]
    parallel_safe: true
    depends_on: []
    done: true
  - id: t4
    title: Replace the start page with task board, create form and Server Action
    files: [app/page.tsx, app/actions.ts, app/_components/task-board.tsx, app/_components/task-form.tsx, tests/page.test.tsx, tests/actions.test.ts, tests/contract/adapter.ts, e2e/home.spec.ts, e2e/smoke.spec.ts]
    covers: [AC-001.1, AC-001.2, AC-001.3, AC-001.4, AC-001.5, AC-001.6, AC-001.7]
    parallel_safe: false
    depends_on: [t1, t2, t3]
    done: true
---

# Plan — 001 Task list and create form on the start page

Design: [design.md](design.md). UX: [ux.md](ux.md). Level 1 (t1, t2, t3) runs in parallel; t4 wires them into the page. `API_URL` is provided by the system's gitops part (spec "Provided by the system"), so there is no gitops task.

## t1 — Title validation shared by form, action and contract check

**Files:** lib/tasks/validation.ts, tests/tasks-validation.test.ts
**Covers:** AC-001.4
**Goal:** One pure function decides whether a title is acceptable, so the browser check, the Server Action and the contract check agree on the boundaries.

**Implementation notes:**
- Export `TITLE_MESSAGE = "Enter a title of 1 to 200 characters."`, `type FieldErrors = Record<string, string>` and `validateTaskInput(body: Record<string, unknown>): FieldErrors` as in design.md.
- Invalid when `title` is absent, not a string, or `title.trim().length` is 0 or greater than 200; then return `{ title: TITLE_MESSAGE }`, else `{}`.
- No imports from `app/` or React; plain TypeScript.
- Unit tests: `""`, `"   "`, missing, non-string, `"x"`, 200 and 201 characters, 200 characters surrounded by spaces (valid).

**Done when:** the unit tests pass and `devbox run typecheck` is clean.

## t2 — Server-side taskboard47-api client with 3 s timeout and response mapping

**Files:** lib/tasks/api.ts, tests/tasks-api.test.ts, docs/env-vars.md
**Covers:** AC-001.1, AC-001.2, AC-001.3, AC-001.5, AC-001.6, AC-001.7
**Goal:** The only module that talks to the API: `listTasks()` and `createTask()` return the discriminated results of design.md and never throw.

**Implementation notes:**
- Read `process.env.API_URL` per call (not at import), build URLs with `new URL("/tasks", API_URL)`; unset or invalid URL is a `config` failure.
- `fetch` with `signal: AbortSignal.timeout(3000)`, `cache: "no-store"`, `Content-Type: application/json` on POST; no retry.
- `isTask`: positive integer `id`, string `title`, `due_date` null or matching `^\d{4}-\d{2}-\d{2}$`.
- `listTasks`: `200` with an array of tasks gives `{ok: true, tasks}` in API order; everything else `{ok: false}`.
- `createTask`: `201` with a task gives `{ok: true, task}`; `422` with `detail[]` containing an item whose `loc` array ends in `"title"` gives `{ok: false, error: "title"}`; everything else `{ok: false, error: "save"}`.
- Wrap JSON parsing in try/catch; a non-JSON body is a `body` failure.
- Log each failure once via `@/lib/logger` `warn("tasks api call failed", {call, status?, reason})`; never log bodies or titles.
- Add `API_URL` to `docs/env-vars.md` under a new "Upstream services" table (server-only, never `NEXT_PUBLIC_`; example `http://taskboard47-api`).
- Unit tests stub `fetch` (`vi.stubGlobal`) and `API_URL` (`vi.stubEnv`): every row of the mapping table, timeout (an abort error), network error, unset `API_URL`, request body and method of `createTask`.

**Done when:** the unit tests pass and `devbox run typecheck` is clean.

## t3 — Task list component, warning icon and task styles

**Files:** app/_components/task-list.tsx, app/_components/icons.tsx, app/globals.css, tests/task-list.test.tsx
**Covers:** AC-001.1, AC-001.2, AC-001.6
**Goal:** A presentational component that renders exactly one of the three list-area states from ux.md, plus the styles every new element of the page uses.

**Implementation notes:**
- `TaskList({ tasks }: { tasks: { id: number; title: string; due_date: string | null }[] | null })`: `null` renders the load-error paragraph with `WarningIcon`, `[]` renders `No tasks yet`, otherwise an `<ol>` with one `<li key={id}>` per task. The prop type is declared structurally here (no import from `lib/tasks/api.ts`) so this task runs in parallel with t2; `Task` is assignable to it.
- Each entry: title as plain text, then `<time dateTime={due_date}>{due_date}</time>` or `No due date`; the date string is shown exactly as given, no `Date` parsing.
- No `"use client"`: it renders inside the client `TaskBoard` and must not use hooks.
- Add `WarningIcon` (Lucide triangle-alert path) to `icons.tsx` using the existing `Icon` wrapper (aria-hidden).
- `globals.css`: `.task-list`, `.task-item` (title with `overflow-wrap: anywhere`, due date in `--muted`, stacks under the title on narrow screens), `.field`, `.field-error`, `.form-error`, `.task-form`, `.input[aria-invalid="true"]` (thicker border), `.visually-hidden`; only existing tokens (`--surface`, `--border`, `--radius`, `--shadow`, `--muted`); fade only under `prefers-reduced-motion: no-preference`.
- Unit tests for the three states, the order, `<time dateTime>` and `No due date`.

**Done when:** the unit tests pass and `devbox run quality` is clean.

## t4 — Replace the start page with task board, create form and Server Action

**Files:** app/page.tsx, app/actions.ts, app/_components/task-board.tsx, app/_components/task-form.tsx, tests/page.test.tsx, tests/actions.test.ts, tests/contract/adapter.ts, e2e/home.spec.ts, e2e/smoke.spec.ts
**Covers:** AC-001.1, AC-001.2, AC-001.3, AC-001.4, AC-001.5, AC-001.6, AC-001.7
**Goal:** `/` loads the tasks on the server and shows the list area and the "Add a task" form; a submit validates in the browser, calls the Server Action and updates the page without a reload, exactly as in ux.md and the design's UI table.

**Implementation notes:**
- `app/page.tsx`: async Server Component, `export const dynamic = "force-dynamic"`, `const result = await listTasks()`, renders `<main id="main-content"><TaskBoard initialTasks={result.ok ? result.tasks : null} /></main>`. The template hero, cards and steps go.
- `app/actions.ts`: `"use server"`, `createTaskAction({title, due_date})`: `validateTaskInput` first (invalid returns `{ok: false, error: "title"}` with no API call), empty `due_date` becomes `null`, then `createTask`.
- `task-board.tsx` (`"use client"`): state `tasks: Task[] | null` from `initialTasks`; `<section aria-labelledby>` with h1 `Tasks` and `TaskList`; `TaskForm` with `onCreated(task)` that appends when `tasks` is not null (load error stays, per ux.md edge case); always-present visually hidden `role="status"` set to `Task added: <title>`.
- `task-form.tsx` (`"use client"`): h2 `Add a task`, `<form noValidate aria-labelledby>`, controlled Title and Due date inputs, `onSubmit` with `preventDefault`; clear messages, run `validateTaskInput` (invalid: field error, focus Title, no action call), else `startTransition(createTaskAction)`; ignore submits while pending.
- Results: `ok` clears fields and messages, focuses Title, calls `onCreated`; `error: "title"` shows `TITLE_MESSAGE` with `aria-invalid`/`aria-describedby`, focuses Title; `error: "save"` shows `The task could not be saved. Please try again.` in `role="alert"`, keeps values, focus stays on the button. A rejected action promise counts as `save`.
- Button `btn btn-primary`, `Add task` / `Adding…`, `aria-disabled="true"` while pending (not `disabled`).
- `tests/contract/adapter.ts`: `base` returns `{ title: "x", due_date: null }`; `validate` calls `validateTaskInput`; `showResponse` stubs `fetch` and `API_URL` to answer with the given response, renders `TaskBoard` with `initialTasks=[]`, types a valid title, submits, waits (`findBy`/`waitFor`) for a message and returns `{fields: {title: <field error text>}, form: <alert text>}`, omitting absent ones.
- Rewrite `tests/page.test.tsx` for the new page (render `await HomePage()` with stubbed `fetch`: main landmark, single h1 `Tasks`, h2 `Add a task`); add `tests/actions.test.ts` (invalid title sends no request, empty due date sent as null). Keep coverage of `app/**` at 80%.
- `e2e/home.spec.ts`: the heading becomes `Tasks`; drop the "Check health" link test (the endpoint check stays as a `request.get`). `e2e/smoke.spec.ts`: add a read-only `@smoke` check that `/` shows h1 `Tasks` and the `Add a task` form, and a `@smoke @writes` test that adds `smoke-<uuid>` via `gotoHydrated` and sees it as the last entry.

**Done when:** all acceptance tests for AC-001.1 to AC-001.7 pass, `tests/contract.test.ts` passes, and `devbox run ci` is green.

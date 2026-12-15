# Design — 001 Task list and create form on the start page

## Decisions

- **The browser talks only to the web; the web's server talks to the API.** `/` is an async Server Component that calls `GET /tasks` while rendering; the form submits through a **Server Action** (`app/actions.ts`) that calls `POST /tasks`. No new route under `app/api/`, no client-side fetch, no `NEXT_PUBLIC_` variable: `API_URL` stays server-only (spec "Notes for this repo"). A Server Action is the App Router's own client-to-server call and needs no extra contract of ours.
- **One server-side API client** (`lib/tasks/api.ts`) owns `API_URL`, the 3 s timeout (`AbortSignal.timeout(3000)`), the response mapping and the logging. Pages and actions never call `fetch` themselves, so the timeout and the "unlisted means error" rule live in one place (AC-001.6, AC-001.7).
- **The API client never throws to its callers.** It returns a discriminated result; every failure (connection error, timeout, 503, unlisted status, body that is not the listed JSON, `API_URL` unset) collapses to one error kind, so the page answers 200 and the form shows the fixed message (AC-001.6, AC-001.7). No retry on `POST` (a retry could create the task twice).
- **Validation is one pure function shared by the form and the contract check** (`lib/tasks/validation.ts`): trim, then 1..200 characters. The browser runs it before any request (AC-001.4); the Server Action runs it again before calling the API (defence in depth: a crafted call sends nothing invalid).
- **The client owns the list after the first render.** `TaskBoard` (client component) receives the server-loaded result and appends the task the API returned on 201, without `router.refresh()` and without a reload (AC-001.3). Load error, then a successful add: the load-error text stays and only the status region announces the add (the UX default; a refresh would hide a still-broken list behind one entry).
- **Pending state uses `useTransition`**; the button uses `aria-disabled` and the submit handler ignores submits while pending, so a double click cannot create two tasks (UX Flow B step 5).
- **`/api/ready` stays independent of the API** (spec note), so the page stays reachable and shows its error messages when the API is down.
- No ADR: the server-side access pattern is the first and only one in this repo; it is recorded here and becomes an ADR when a second backend call follows it.

## Modules

| Module | Responsibility | New / changed |
|---|---|---|
| `lib/tasks/validation.ts` | `TITLE_MESSAGE`, `validateTaskInput(body)`: field errors for the title | new |
| `lib/tasks/api.ts` | server-only client of taskboard47-api: `Task`, `listTasks()`, `createTask()`, 3 s timeout, mapping, logging | new |
| `app/actions.ts` | `"use server"` `createTaskAction(input)`: validates, calls `createTask`, returns a serialisable result | new |
| `app/page.tsx` | async Server Component: `listTasks()`, renders `<main id="main-content">` with `TaskBoard`; `export const dynamic = "force-dynamic"` | changed (template page replaced) |
| `app/_components/task-list.tsx` | presentational: `<ol>` of tasks, `No tasks yet`, or the load-error paragraph | new |
| `app/_components/task-form.tsx` | `"use client"` form: fields, field error, form error, pending button, focus handling | new |
| `app/_components/task-board.tsx` | `"use client"`: holds the task list state, renders heading, `TaskList`, `TaskForm`, status region | new |
| `app/_components/icons.tsx` | adds decorative `WarningIcon` | changed |
| `app/globals.css` | styles for task list, entry, field, field error, form error, visually-hidden status | changed |
| `tests/contract/adapter.ts` | wires the contract check to `validateTaskInput` and the form | changed |
| `docs/env-vars.md` | documents `API_URL` | changed |

`app/_components/feature-card.tsx` and the hero styles become unused; they stay (removing template parts is not this spec's job).

## Contract

### Upstream (binding, from the system plan; this repo is the consumer)

As in the spec's "Contract", "Errors" and "Timeouts": `GET {API_URL}/tasks`, `POST {API_URL}/tasks` with `Content-Type: application/json`, 3 s each, no retry.

### `lib/tasks/api.ts` (server only)

```ts
export interface Task { id: number; title: string; due_date: string | null } // due_date "YYYY-MM-DD"

export type ListResult = { ok: true; tasks: Task[] } | { ok: false };
export type CreateResult =
  | { ok: true; task: Task }
  | { ok: false; error: "title" }   // 422 whose detail[] has an item with loc ending in "title"
  | { ok: false; error: "save" };   // everything else

export function isTask(value: unknown): value is Task; // positive integer id, string title, due_date string matching /^\d{4}-\d{2}-\d{2}$/ or null

export async function listTasks(): Promise<ListResult>;
export async function createTask(input: { title: string; due_date: string | null }): Promise<CreateResult>;
```

Mapping:

| Call | Response | Result |
|---|---|---|
| `listTasks` | `200` and the body is an array whose every item `isTask` | `{ok: true, tasks}` in API order |
| `listTasks` | anything else: other status (incl. 503), non-JSON or wrong shape, connection error, timeout (3 s), `API_URL` unset | `{ok: false}` |
| `createTask` | `201` and the body `isTask` | `{ok: true, task}` |
| `createTask` | `422` and the body is `{detail: [...]}` with an item whose `loc` is an array whose last element is `"title"` | `{ok: false, error: "title"}` |
| `createTask` | anything else: 503, 422 naming another field or not listed JSON, other status, non-JSON, connection error, timeout, `API_URL` unset | `{ok: false, error: "save"}` |

Request: `POST` body is exactly `{"title": <string as typed>, "due_date": "YYYY-MM-DD" | null}`; the API trims the title. URL is `new URL("/tasks", API_URL)`; requests use `cache: "no-store"`.

Logging (`@/lib/logger`): one `warn` line per failure, `msg` `"tasks api call failed"`, fields `{call: "list"|"create", status?: number, reason: "status"|"body"|"timeout"|"network"|"config"}`; never the response body, never the title.

### `app/actions.ts`

```ts
"use server";
export type CreateTaskActionResult = CreateResult; // same union, serialisable
export async function createTaskAction(input: { title: string; due_date: string | null }): Promise<CreateTaskActionResult>;
```

Runs `validateTaskInput`; an invalid title returns `{ok: false, error: "title"}` without calling the API. An empty `due_date` string is sent as `null`.

### `lib/tasks/validation.ts`

```ts
export const TITLE_MESSAGE = "Enter a title of 1 to 200 characters.";
export type FieldErrors = Record<string, string>;
/** {} when valid; {title: TITLE_MESSAGE} when title is missing, not a string, or its trimmed length is 0 or > 200. */
export function validateTaskInput(body: Record<string, unknown>): FieldErrors;
```

Contract-check boundaries: `"x"` and `"x".repeat(200)` valid; `""`, `"x".repeat(201)` and a missing title invalid (rules `title-required`, `title-min`, `title-max`).

### UI texts and structure (binding for tests; details in `ux.md`)

| Element | Text / role |
|---|---|
| h1 | `Tasks`; the list area is a `<section aria-labelledby>` pointing at it |
| list | `<ol>`, one `<li>` per task: title, then `<time dateTime="YYYY-MM-DD">YYYY-MM-DD</time>` or `No due date` (AC-001.1) |
| empty | paragraph `No tasks yet`, no `<ol>` (AC-001.2) |
| load error | paragraph `Tasks could not be loaded. Please try again later.`, no `<ol>` (AC-001.6) |
| h2 | `Add a task`; the `<form noValidate>` has `aria-labelledby` pointing at it |
| title field | label `Title`, `<input name="title" autocomplete="off">`, no `required`, no `maxLength` |
| due date field | label `Due date (optional)`, `<input type="date" name="due_date">` |
| field error | `Enter a title of 1 to 200 characters.` under Title; input gets `aria-invalid="true"` and `aria-describedby` (AC-001.4, AC-001.5) |
| form error | `role="alert"` with `The task could not be saved. Please try again.` above the button (AC-001.7) |
| button | `Add task`; `Adding…` with `aria-disabled="true"` while pending |
| status | visually hidden `role="status"`, always in the DOM; `Task added: <title>` after 201 |

On 201: append the returned task, clear both fields, clear messages, focus Title. On title error: focus Title, keep values. On save error: keep values, list unchanged, focus stays on the button. Each new submit removes the previous message first.

The contract adapter reads what is shown: `fields.title` is the field-error text, `form` is the `role="alert"` text.

## Configuration

| Variable | Default | Description |
|---|---|---|
| `API_URL` | _(unset: task calls fail, the page shows the error messages)_ | Base URL of taskboard47-api, server-only; `http://taskboard47-api` in every environment (set by the system's gitops repo). |

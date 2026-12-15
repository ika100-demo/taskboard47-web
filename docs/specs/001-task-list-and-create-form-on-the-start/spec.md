---
spec_id: 001-task-list-and-create-form-on-the-start
title: Task list and create form on the start page
status: done
priority: P1
shape: web-nextjs
parent: ika100-demo/taskboard47-gitops:001-persistent-tasks-in-postgres-with-a-web
---

# 001 — Task list and create form on the start page

## Problem

The Task API keeps tasks in memory, so every restart, redeploy or second replica loses or splits them: a task recorded today may be gone tomorrow. The web UI is still the template's start page, so people can reach tasks only by calling the API by hand. Moving tasks into a Postgres database of the system and giving the web UI a task list with a create form turns the taskboard into something people can actually use.

## System context

Slice of the system plan `001-persistent-tasks-in-postgres-with-a-web` in `ika100-demo/taskboard47-gitops` for `taskboard47-web` (web-nextjs). The system criteria and the contract below are binding: every criterion of this spec implements one of them and names it: `(system AC-<NNN>.<n>)`.

### System criteria

- **AC-001.4** Given tasks exist, when a user opens the web UI's start page `/`, then it shows a list with one entry per task in creation order, each showing its title and its due date as `YYYY-MM-DD`, or `No due date` when it has none.
- **AC-001.5** Given no task exists, when a user opens the start page `/`, then it shows the text `No tasks yet` instead of a list, together with the create form.
- **AC-001.6** Given the start page is open, when a user enters a title (1 to 200 characters after trimming) and optionally picks a due date, and submits the form, then within 5 seconds the new task appears as the last entry of the list without a full page reload, the form fields are cleared, and `GET /tasks` of the API contains the task.
- **AC-001.7** Given the start page is open, when a user submits the form with an empty or whitespace-only title or a title longer than 200 characters, then the page shows the message `Enter a title of 1 to 200 characters.` next to the title field, keeps what was typed, and no task is created.
- **AC-001.8** Given the database or the API cannot be reached, when a user opens the start page or submits the form, then the page shows `Tasks could not be loaded. Please try again later.` (on opening) or `The task could not be saved. Please try again.` (on submit, keeping what was typed) instead of failing, while the API answers `GET /tasks` and `POST /tasks` with 503 and reports not ready on its readiness check.

### Contract

Provider: `taskboard47-api`. Consumer: `taskboard47-web` (server side), at `API_URL` (`http://taskboard47-api` in
every environment). No authentication (A10). JSON bodies, `Content-Type: application/json`.

**Task object:** `{"id": <positive integer>, "title": <string, 1..200 characters, trimmed>, "due_date": <"YYYY-MM-DD" | null>}`

| Call | Request | Responses |
|---|---|---|
| `GET /tasks` | none | `200` JSON array of every task, ascending creation order (ascending `id`), `[]` when none; `503` `{"detail": "database unavailable"}` |
| `POST /tasks` | `{"title": string, "due_date": "YYYY-MM-DD" \| null}` (`due_date` optional, default null) | `201` the created task; `422` validation error (see Errors), nothing stored; `503` `{"detail": "database unavailable"}`, nothing stored |
| `GET /ready` | none | `200` `{"status": "ready"}` when the database answers; `503` when it does not (Kubernetes stops sending traffic) |
| `GET /health` | none | `200` `{"status": "ok"}` whenever the process runs, database or not |

The API stores the title with leading and trailing whitespace removed and returns it so. Dates in the past are
accepted. No pagination, no other endpoints, no events.

### Rules

```yaml
rules:
  - id: title-required
    endpoint: POST /tasks
    field: title
    kind: required
    value: true
    code: missing
    provider: taskboard47-api
    consumers: [taskboard47-web]
  - id: title-min
    endpoint: POST /tasks
    field: title
    kind: min_length
    value: 1
    code: string_too_short
    provider: taskboard47-api
    consumers: [taskboard47-web]
  - id: title-max
    endpoint: POST /tasks
    field: title
    kind: max_length
    value: 200
    code: string_too_long
    provider: taskboard47-api
    consumers: [taskboard47-web]
```

Prose rules no tool checks: the title length counts after trimming leading and trailing whitespace, so a
whitespace-only title fails `title-min`. `due_date` is null, absent, or a real calendar date `YYYY-MM-DD`
(`2027-02-30` fails, code `value_error`); the web's date picker only produces that form or empty, which it sends as null.

### Errors

`service-python` provider:

```yaml
errors:
  status: 422
  body: {list: detail, field: loc, rule: type, message: msg}
  unlisted: {message: "The task could not be saved. Please try again."}
  shown: {taskboard47-web: fixed}
```

`loc` is `["body", "title"]` or `["body", "due_date"]`; the web maps it by its last part. A 422 naming `title`
shows the web's own message `Enter a title of 1 to 200 characters.` at the title field (`shown: fixed`). `503`
means the database is down. Anything else, a 422 naming another field, a 5xx, another status, a body that is not
the listed JSON, a connection error or a timeout, is treated as unlisted: on submit the web shows `The task could
not be saved. Please try again.` keeping the input; on page load `Tasks could not be loaded. Please try again later.`
The web never shows the API's raw message or a stack trace.

### Timeouts

- web -> API `GET /tasks` (server-side render of `/`): 3 s. On timeout, connection error, 503 or unlisted response,
  the page answers 200 with `Tasks could not be loaded. Please try again later.` and the form.
- web -> API `POST /tasks`: 3 s, no retry (a retry could create the task twice). On failure, `The task could not be
  saved. Please try again.`, input kept. With the 3 s cap a successful submit appears well within the 5 s of AC-001.6.
- API -> Postgres: connect timeout 2 s, statement timeout 2 s, so a task call answers 503 within 3 s when the
  database is down or slow. `/ready` checks the database with a 1 s timeout; it recovers by itself once the database
  answers. The API starts and answers `/health` without a database.

### Contract rules

Copy: `contract/001-persistent-tasks-in-postgres-with-a-web.json`, from plan `001-persistent-tasks-in-postgres-with-a-web` at `ika100-demo/taskboard47-gitops@a0e8aa7`. The repo's contract check reads it.

| Rule | Endpoint | Field | Kind | Value | Status | Code | Role |
|---|---|---|---|---|---|---|---|
| title-max | POST /tasks | title | max_length | 200 | 422 | string_too_long | consumer |
| title-min | POST /tasks | title | min_length | 1 | 422 | string_too_short | consumer |
| title-required | POST /tasks | title | required | True | 422 | missing | consumer |

Errors: status 422; body `detail[]` of objects with `loc`, `type`, `msg`; the message shown: the repo's own message at the field; responses the contract does not list: show "The task could not be saved. Please try again.".

### Provided by the system

The gitops part of this plan wires these for this repo; rely on them, do not ask for them again:

- env `API_URL=http://taskboard47-api`

### Notes for this repo

The browser talks only to the web; the web's server side calls the API at API_URL (server-only env var, never
NEXT_PUBLIC_). /api/ready does not depend on the API, so the page can show the error messages. Replace the
template start page.

## Stories

<!-- As a <persona>, I want <goal>, so that <benefit>. -->

## Acceptance criteria

- **AC-001.1** Given GET /tasks of the API answers 200 with tasks, when a user opens /, then the page shows a list with one entry per task in the order the API returned them, each showing its title and its due_date as YYYY-MM-DD, or No due date when due_date is null, together with the create form (title field, due date picker, submit button) (system AC-001.4)
- **AC-001.2** Given GET /tasks of the API answers 200 with [], when a user opens /, then the page shows the text No tasks yet instead of a list, together with the create form (system AC-001.5)
- **AC-001.3** Given / is open, when a user enters a title of 1 to 200 characters after trimming, optionally picks a due date, and submits, then the web sends POST /tasks to the API with {title, due_date as YYYY-MM-DD or null} and, on 201, within 5 seconds shows the returned task as the last entry of the list without a full page reload and clears both fields (system AC-001.6)
- **AC-001.4** Given / is open, when a user submits an empty or whitespace-only title or one longer than 200 characters, then the page shows Enter a title of 1 to 200 characters. next to the title field, keeps what was typed, and sends no request to the API (system AC-001.7)
- **AC-001.5** Given / is open, when the API answers a submit with 422 naming title, then the page shows Enter a title of 1 to 200 characters. next to the title field and keeps what was typed (system AC-001.7)
- **AC-001.6** Given the API cannot be reached, does not answer within 3 seconds, or answers GET /tasks with 503 or any status the contract does not list, when a user opens /, then the page answers 200 and shows Tasks could not be loaded. Please try again later. instead of the list, with the create form still shown (system AC-001.8)
- **AC-001.7** Given / is open, when the API cannot be reached, does not answer within 3 seconds, or answers POST /tasks with 503, a 422 not naming title, or any status the contract does not list, then the page shows The task could not be saved. Please try again., keeps what was typed, and leaves the list unchanged (system AC-001.8)

## Non-goals

## Assumptions

<!-- Spec 149: decisions taken by default, approved with the spec. One bullet each: - **A1** <the decision> (other option: <…>; affects AC-…). A revised one is struck through (~~…~~), never deleted. -->

## Open questions

<!-- Only what may not be decided by default (spec 149): security or access, money, destroying or migrating data, or a request too ambiguous to build. Approval is refused while any is open. Strike answered ones (~~…~~) and fold the answer into the criteria. -->

<!-- Priority levels (spec 196) for the product-manager's PRIORITY line: P0 an outage, data loss, a security problem, or something that blocks all other work; P1 a normal bug or feature; the fallback when nothing signals urgency; P2 cosmetic, a convenience, or something with an easy workaround. A reason is "P<n>: <phrase>", one of: P0: outage, data loss, security problem, blocks all other work; P1: normal bug or feature; P2: cosmetic, convenience, easy workaround. -->

## Changelog

- 2026-12-15 created from the system plan, with its criteria (spec 147)
- 2026-12-15 approved
- 2026-12-15 building
- 2026-12-15 done

---
spec_id: 001-task-list-and-create-form-on-the-start
spec_hash: 18e410d63787
---

# UX — 001 Task list and create form on the start page

One screen: the start page `/` replaces the template's hero, feature cards and steps with a task list followed by a create form. The root layout (skip link, `SiteHeader`, `SiteFooter`, `HydrationMarker`) stays as it is. The spec has no stories, so the flows below are grouped by what the user does: open the page, then add a task.

## Flows

### Flow A: open the start page

1. The user opens `/` (types the URL or clicks the brand link in `SiteHeader`). The server fetches the tasks before it sends the page, so the first paint already shows the result. There is no client-side loading spinner. (AC-001.1, AC-001.2, AC-001.6)
2. One of three outcomes:
   - a. Tasks exist: the "Tasks" section lists one entry per task in the order the API returned them. Each entry shows the title and the due date as `YYYY-MM-DD`, or `No due date`. (AC-001.1)
   - b. No task exists: the section shows `No tasks yet` instead of a list. (AC-001.2)
   - c. The API is down, slow (over 3 s) or answers something unlisted: the section shows `Tasks could not be loaded. Please try again later.` instead of the list. The page still answers 200. (AC-001.6)
3. In every outcome the "Add a task" form is shown below the section. (AC-001.1, AC-001.2, AC-001.6)

### Flow B: add a task

1. The user tabs or clicks into **Title** and types a title. (AC-001.3)
2. Optionally, the user picks a date in **Due date (optional)**. (AC-001.3)
3. The user presses Enter in a field, or activates **Add task**. (AC-001.3, AC-001.4)
4. The browser checks the title first: it trims the title and counts the characters.
   - Length 0 (empty or whitespace-only) or over 200: the message `Enter a title of 1 to 200 characters.` appears directly under Title. Focus goes to Title. Both fields keep what was typed, and no request is sent. End of flow. The user fixes the title and goes back to step 3. (AC-001.4)
5. If the title is valid, the form goes into its pending state: the button reads `Adding…` and cannot be activated again, so a second click cannot create the task twice. The web's server sends `POST /tasks` with `{title, due_date}`, where `due_date` is `YYYY-MM-DD` or `null` when the picker is empty. (AC-001.3)
6. Outcome by response:
   - a. 201: the returned task appears as the last entry of the list, with no full page reload, within 5 s of submitting. If the page showed `No tasks yet`, that text is replaced by a list with this one entry. Both fields are cleared, any earlier message disappears, and focus returns to Title so the user can add the next task. (AC-001.3)
   - b. 422 naming `title`: `Enter a title of 1 to 200 characters.` appears under Title. Focus goes to Title, both fields keep their values, and the list does not change. (AC-001.5)
   - c. 503, a 422 naming another field, any other status, a body that is not JSON, a connection error or a timeout over 3 s: `The task could not be saved. Please try again.` appears in the form, directly above the button. Both fields keep their values, the list does not change, and focus stays on (or returns to) **Add task** so pressing Enter retries. (AC-001.7)
7. When the user submits again, any message from the previous attempt is removed before the new outcome is shown. (AC-001.3, AC-001.4, AC-001.5, AC-001.7)

## Screens

### Start page — route `/`

Purpose: see every task and add a new one, on one page.

Elements in order, inside `<main id="main-content">`:

```
+------------------------------------------------------------+
| [T] taskboard47-web                Health  Ready  Metrics  |  SiteHeader (unchanged)
+------------------------------------------------------------+
|                                                            |
|  Tasks                                          (h1)       |
|                                                            |
|  +------------------------------------------------------+  |
|  | Buy milk                                 2026-12-20  |  |  list area: one of
|  |------------------------------------------------------|  |  - list (ol)
|  | Call the plumber                        No due date  |  |  - "No tasks yet"
|  +------------------------------------------------------+  |  - load error text
|                                                            |
|  Add a task                                     (h2)       |
|  +------------------------------------------------------+  |
|  | Title                                                |  |
|  | [__________________________________________________] |  |
|  | ! Enter a title of 1 to 200 characters.  (when shown)|  |
|  |                                                      |  |
|  | Due date (optional)                                  |  |
|  | [ yyyy-mm-dd  v ]                                    |  |
|  |                                                      |  |
|  | ! The task could not be saved. Please try again.     |  |
|  |   (when shown)                                       |  |
|  | [ Add task ]                                         |  |
|  +------------------------------------------------------+  |
|                                                            |
+------------------------------------------------------------+
| SiteFooter (unchanged)                                     |
+------------------------------------------------------------+
```

1. **Heading** `Tasks` (h1). It labels the list area through `aria-labelledby`. (AC-001.1, AC-001.2, AC-001.6)
2. **List area**, exactly one of the following (AC-001.1, AC-001.2, AC-001.6):
   - An ordered list (`<ol>`), one `<li>` per task, in API order. Each entry has two parts:
     - the task title as plain text, wrapping long titles (`overflow-wrap: anywhere`) so a 200-character title cannot break the layout;
     - on the right, in muted text, the due date as `YYYY-MM-DD` inside `<time dateTime="YYYY-MM-DD">`, or the plain text `No due date`. On narrow screens it sits under the title.
     The date string is shown exactly as the API returned it, without locale formatting or time-zone conversion.
   - The paragraph `No tasks yet`.
   - The paragraph `Tasks could not be loaded. Please try again later.`, with a leading warning icon that is decorative (`aria-hidden`).
3. **Section heading** `Add a task` (h2). It labels the form. (AC-001.1, AC-001.3)
4. **Form**, `noValidate`. Validation is the page's own, so the browser's native error bubbles never replace the spec's message. (AC-001.1, AC-001.3, AC-001.4)
   - **Title**: a visible `<label>` "Title", then a text input (`name="title"`, `autocomplete="off"`). It has no `required` attribute and no `maxLength`, because a longer title must be typable so the message in AC-001.4 can appear. The field error slot sits directly under the input. (AC-001.3, AC-001.4, AC-001.5)
   - **Due date (optional)**: a visible `<label>`, then `<input type="date" name="due_date">`. Empty means no due date. (AC-001.3)
   - **Form error slot**: above the button. It holds `The task could not be saved. Please try again.` when shown. (AC-001.7)
   - **Submit button**: `Add task`, styled `btn btn-primary`, `type="submit"`. It reads `Adding…` while pending. (AC-001.3)

Reuses: the root layout with `SiteHeader`, `SiteFooter`, `HydrationMarker` and the skip link; the `.section`, `.section-head`, `.section-title`, `.btn` and `.btn-primary` styles and the colour tokens from `app/globals.css`. Card-like surfaces for the list and the form use the existing `--surface`, `--border`, `--radius` and `--shadow` tokens. The new elements (task list, task entry, form field, field error, form error) follow those tokens; there is no new design language. `FeatureCard` and the hero styles are no longer used on this page.

Criteria: AC-001.1, AC-001.2, AC-001.3, AC-001.4, AC-001.5, AC-001.6, AC-001.7.

## States

### Start page `/`, list area

| State | When | What the user reads |
|---|---|---|
| Loading | Never shown on the client. The server renders after `GET /tasks` answers or after the 3 s timeout, so the browser shows its normal navigation progress. | (nothing extra) |
| Success | 200 with tasks | One entry per task: the title, then `YYYY-MM-DD` or `No due date` (AC-001.1) |
| Empty | 200 with `[]` | `No tasks yet` (AC-001.2) |
| Error | unreachable, over 3 s, 503 or unlisted response | `Tasks could not be loaded. Please try again later.` The form below stays usable. (AC-001.6) |

### Start page `/`, form

| State | When | What the user reads |
|---|---|---|
| Empty (idle) | first view, or after a successful add | Empty Title field, empty Due date picker, button `Add task`, no message (AC-001.1, AC-001.3) |
| Loading (pending) | valid submit, waiting for the API (at most 3 s) | Button `Adding…`, which cannot be activated. Fields keep their values and stay visible. (AC-001.3) |
| Success | 201 | The new entry at the end of the list; if the page showed `No tasks yet`, it now shows a list. Fields cleared, no visible message. A screen-reader-only status announces `Task added: <title>`. (AC-001.3) |
| Error, title (browser check) | trimmed title of length 0 or over 200 | `Enter a title of 1 to 200 characters.` under Title, input kept, no request sent (AC-001.4) |
| Error, title (API 422 naming `title`) | API rejects the title | `Enter a title of 1 to 200 characters.` under Title, input kept, list unchanged (AC-001.5) |
| Error, save | unreachable, over 3 s, 503, 422 naming another field, any unlisted response | `The task could not be saved. Please try again.` above the button, input kept, list unchanged (AC-001.7) |

Edge case (load error, then a successful add): the load-error text stays, because the full list is unknown. The page does not pretend the new task is the only one. The fields are cleared and the status announces `Task added: <title>`. The criteria do not specify this case. The architect may instead refresh the list from the server after the add; if that refresh succeeds, the list replaces the error text.

The raw API message, a status code or a stack trace is never shown in any state.

## Accessibility

**Headings:** one h1 `Tasks`, one h2 `Add a task`, with no skipped levels. The page title stays the layout default `taskboard47-web`.

**Landmarks:** the existing skip link targets `<main id="main-content">`. The list area is a `<section aria-labelledby>` pointing at the h1. The form has `aria-labelledby` pointing at the h2 `Add a task`.

**Keyboard order:** skip link, brand link, Health, Ready, Metrics, Title, Due date (with the native date-input segments and picker button), Add task, then the footer links. List entries are not focusable, because they are not interactive. Enter in Title or Due date submits the form.

**Labels:**
- Title: a visible `<label for>` "Title".
- Due date: a visible `<label for>` "Due date (optional)".
- Button: its visible text `Add task`, or `Adding…` while pending, plus `aria-disabled="true"` while pending. Use `aria-disabled` rather than `disabled` so focus is not lost from the button.
- The list is an `<ol>`, so screen readers announce the number of entries and each entry's position.

**Field error (title):**
- The message sits in an element with a stable id. The input gets `aria-invalid="true"` and `aria-describedby` pointing at that id while the message is shown; both are removed when it clears.
- The message starts with a decorative warning icon (`aria-hidden`) and is written in full text, so it does not rely on red colour. The input also gets a thicker border, not only a colour change.
- Focus moves to the Title input, which reads the message through `aria-describedby`.

**Form error (save):** the message is rendered in a `role="alert"` container, so it is announced without moving focus. It has the same icon and full-text treatment as the field error. Focus stays on **Add task**.

**Load error and empty text:** plain paragraphs, readable in reading order, not alerts (they are part of the first render). The load error carries the warning icon and its full text.

**Focus after each action:**
- Invalid title, from the browser check or from an API 422: focus moves to Title.
- 201: fields are cleared and focus returns to Title. A visually hidden `role="status"` (polite) region announces `Task added: <title>`. The region is always in the DOM, so the announcement fires.
- Save failure: focus stays on Add task, and the alert is announced.
- Page load: no focus is moved; the browser default applies.

**Motion and contrast:** the new entry appears without animation, or with a short fade only under `prefers-reduced-motion: no-preference`. Muted due-date text uses `--muted`, which meets 4.5:1 on `--surface` in both themes. Focus rings use the existing `:focus-visible` style.

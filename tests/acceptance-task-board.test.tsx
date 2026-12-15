import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import HomePage from "@/app/page";

const TITLE_MESSAGE = "Enter a title of 1 to 200 characters.";
const SAVE_MESSAGE = "The task could not be saved. Please try again.";
const LOAD_MESSAGE = "Tasks could not be loaded. Please try again later.";

interface Task {
  id: number;
  title: string;
  due_date: string | null;
}

type Responder = () => Response | Promise<Response>;

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

/** Stubs fetch: GET /tasks answers `get`, POST /tasks answers `post`. Returns the mock to inspect the calls. */
function stubApi(get: Responder, post: Responder = () => json(500, {})) {
  const fetchMock = vi.fn(async (_input: unknown, init?: RequestInit) => {
    const method = (init?.method ?? "GET").toUpperCase();
    return method === "POST" ? post() : get();
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

/** Asserts every recorded call went to the tasks endpoint and that each given method sets a timeout signal. */
function expectCalls(fetchMock: ReturnType<typeof stubApi>, methods: string[]) {
  const calls = fetchMock.mock.calls;
  expect(calls.map(([input]) => String(input))).toEqual(calls.map(() => "http://taskboard47-api/tasks"));
  for (const method of methods) {
    const call = calls.find(([, init]) => (init?.method ?? "GET").toUpperCase() === method);
    expect(call, `a ${method} call`).toBeDefined();
    const signal = (call?.[1] as RequestInit).signal;
    expect(signal, `${method} sets a timeout signal`).toBeTruthy();
    expect(typeof signal?.aborted).toBe("boolean");
    expect(typeof signal?.addEventListener).toBe("function");
  }
}

/** Asserts the message is the description of the title field (aria-describedby on the input). */
function expectTitleMessageOnField() {
  const describedBy = titleInput().getAttribute("aria-describedby");
  expect(describedBy, "title input has aria-describedby").toBeTruthy();
  const described = (describedBy ?? "")
    .split(/\s+/)
    .map((id) => document.getElementById(id))
    .filter((el): el is HTMLElement => el !== null);
  expect(described.map((el) => el.textContent)).toEqual([expect.stringContaining(TITLE_MESSAGE)]);
}

function posts(fetchMock: ReturnType<typeof stubApi>) {
  return fetchMock.mock.calls.filter(([, init]) => (init?.method ?? "GET").toUpperCase() === "POST");
}

function postBody(call: unknown[]): unknown {
  const init = call[1] as RequestInit;
  return JSON.parse(String(init.body));
}

async function openHome() {
  render(await HomePage());
}

const titleInput = () => screen.getByLabelText("Title") as HTMLInputElement;
const dueInput = () => screen.getByLabelText("Due date (optional)") as HTMLInputElement;
const submit = () => screen.getByRole("button", { name: "Add task" });
const fill = (input: HTMLInputElement, value: string) => fireEvent.change(input, { target: { value } });

beforeEach(() => {
  vi.stubEnv("API_URL", "http://taskboard47-api");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const TASKS: Task[] = [
  { id: 1, title: "Write spec", due_date: "2026-12-24" },
  { id: 2, title: "Review code", due_date: null },
  { id: 3, title: "Deploy", due_date: "2027-01-02" },
];

describe("AC-001.1 task list with form", () => {
  it("AC-001.1 shows one entry per task in API order with title and due date or No due date", async () => {
    const fetchMock = stubApi(() => json(200, TASKS));
    await openHome();
    expectCalls(fetchMock, ["GET"]);
    expect(screen.getByRole("heading", { level: 1, name: "Tasks" })).toBeInTheDocument();
    const items = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent("Write spec");
    expect(items[0]).toHaveTextContent("2026-12-24");
    expect(items[1]).toHaveTextContent("Review code");
    expect(items[1]).toHaveTextContent("No due date");
    expect(items[2]).toHaveTextContent("Deploy");
    expect(items[2]).toHaveTextContent("2027-01-02");
    expect(items[0].querySelector("time")).toHaveAttribute("datetime", "2026-12-24");
  });

  it("AC-001.1 shows the create form with title field, date picker and submit button", async () => {
    stubApi(() => json(200, TASKS));
    await openHome();
    expect(screen.getByRole("heading", { level: 2, name: "Add a task" })).toBeInTheDocument();
    expect(titleInput()).toHaveAttribute("name", "title");
    expect(dueInput()).toHaveAttribute("type", "date");
    expect(submit()).toBeInTheDocument();
  });
});

describe("AC-001.2 empty list", () => {
  it("AC-001.2 shows No tasks yet instead of a list, with the form", async () => {
    stubApi(() => json(200, []));
    await openHome();
    expect(screen.getByText("No tasks yet")).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toBeInTheDocument();
    expect(submit()).toBeInTheDocument();
  });
});

describe("AC-001.3 create a task", () => {
  it("AC-001.3 posts {title, due_date}, appends the returned task last and clears the fields", async () => {
    const created: Task = { id: 4, title: "Ship it", due_date: "2026-12-31" };
    const fetchMock = stubApi(
      () => json(200, TASKS),
      () => json(201, created),
    );
    await openHome();
    fill(titleInput(), "Ship it");
    fill(dueInput(), "2026-12-31");
    fireEvent.click(submit());

    await waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(4), { timeout: 5000 });
    const items = screen.getAllByRole("listitem");
    expect(items[3]).toHaveTextContent("Ship it");
    expect(items[3]).toHaveTextContent("2026-12-31");
    await waitFor(() => expect(titleInput().value).toBe(""));
    expect(dueInput().value).toBe("");

    const calls = posts(fetchMock);
    expect(calls).toHaveLength(1);
    const init = calls[0][1] as RequestInit;
    expect(new Headers(init.headers).get("content-type")).toMatch(/application\/json/);
    const body = postBody(calls[0]) as { title: string; due_date: string | null };
    expect(body.title).toBe("Ship it");
    expect(body.due_date).toBe("2026-12-31");
    expectCalls(fetchMock, ["GET", "POST"]);
  }, 10000);

  it("AC-001.3 sends due_date null when no date is picked", async () => {
    const fetchMock = stubApi(
      () => json(200, []),
      () => json(201, { id: 1, title: "No date", due_date: null }),
    );
    await openHome();
    fill(titleInput(), "No date");
    fireEvent.click(submit());

    await waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(1), { timeout: 5000 });
    expect(screen.getByRole("listitem")).toHaveTextContent("No due date");
    expect(postBody(posts(fetchMock)[0])).toEqual({ title: "No date", due_date: null });
    expectCalls(fetchMock, ["GET", "POST"]);
  }, 10000);
});

describe("AC-001.4 client-side title validation", () => {
  const cases: [string, string][] = [
    ["an empty title", ""],
    ["a whitespace-only title", "   "],
    ["a title of 201 characters", "x".repeat(201)],
  ];
  for (const [name, value] of cases) {
    it(`AC-001.4 rejects ${name} without calling the API and keeps what was typed`, async () => {
      const fetchMock = stubApi(() => json(200, TASKS));
      await openHome();
      if (value) fill(titleInput(), value);
      fireEvent.click(submit());

      expect(await screen.findByText(TITLE_MESSAGE)).toBeInTheDocument();
      expectTitleMessageOnField();
      expect(titleInput().value).toBe(value);
      expect(posts(fetchMock)).toHaveLength(0);
      expectCalls(fetchMock, ["GET"]);
      expect(screen.getAllByRole("listitem")).toHaveLength(3);
    });
  }
});

describe("AC-001.5 API 422 naming title", () => {
  it("AC-001.5 shows the title message and keeps what was typed", async () => {
    const fetchMock = stubApi(
      () => json(200, TASKS),
      () => json(422, { detail: [{ loc: ["body", "title"], type: "string_too_short", msg: "too short" }] }),
    );
    await openHome();
    fill(titleInput(), "Valid looking");
    fireEvent.click(submit());

    expect(await screen.findByText(TITLE_MESSAGE)).toBeInTheDocument();
    expectTitleMessageOnField();
    expect(titleInput().value).toBe("Valid looking");
    expect(screen.queryByText(SAVE_MESSAGE)).not.toBeInTheDocument();
    expectCalls(fetchMock, ["GET", "POST"]);
  });
});

describe("AC-001.6 list cannot be loaded", () => {
  const failures: [string, Responder][] = [
    ["a connection error", () => Promise.reject(new TypeError("fetch failed"))],
    ["a timeout", () => Promise.reject(new DOMException("timed out", "TimeoutError"))],
    ["an abort", () => Promise.reject(new DOMException("aborted", "AbortError"))],
    ["a 503", () => json(503, { detail: "database unavailable" })],
    ["an unlisted 500", () => json(500, {})],
    ["an unlisted 418", () => json(418, {})],
  ];
  for (const [name, responder] of failures) {
    it(`AC-001.6 shows the load error and the form on ${name}`, async () => {
      const timeoutSpy = vi.spyOn(AbortSignal, "timeout");
      const fetchMock = stubApi(responder);
      await openHome();
      expectCalls(fetchMock, ["GET"]);
      expect(timeoutSpy).toHaveBeenCalledWith(3000);
      expect(screen.getByText(LOAD_MESSAGE)).toBeInTheDocument();
      expect(screen.queryByRole("list")).not.toBeInTheDocument();
      expect(screen.getByLabelText("Title")).toBeInTheDocument();
      expect(submit()).toBeInTheDocument();
    });
  }
});

describe("AC-001.7 task cannot be saved", () => {
  const failures: [string, Responder][] = [
    ["a connection error", () => Promise.reject(new TypeError("fetch failed"))],
    ["a timeout", () => Promise.reject(new DOMException("timed out", "TimeoutError"))],
    ["an abort", () => Promise.reject(new DOMException("aborted", "AbortError"))],
    ["a 503", () => json(503, { detail: "database unavailable" })],
    ["a 422 not naming title", () => json(422, { detail: [{ loc: ["body", "due_date"], type: "x", msg: "bad" }] })],
    ["an unlisted 500", () => json(500, {})],
    ["an unlisted 418", () => json(418, {})],
  ];
  for (const [name, responder] of failures) {
    it(`AC-001.7 shows the save error, keeps the input and the list on ${name}`, async () => {
      const timeoutSpy = vi.spyOn(AbortSignal, "timeout");
      const fetchMock = stubApi(() => json(200, TASKS), responder);
      await openHome();
      fill(titleInput(), "Keep me");
      fireEvent.click(submit());

      expect(await screen.findByText(SAVE_MESSAGE)).toBeInTheDocument();
      expect(titleInput().value).toBe("Keep me");
      expect(screen.getAllByRole("listitem")).toHaveLength(3);
      expect(screen.queryByText(TITLE_MESSAGE)).not.toBeInTheDocument();
      expectCalls(fetchMock, ["GET", "POST"]);
      expect(timeoutSpy).toHaveBeenCalledTimes(2);
      expect(timeoutSpy.mock.calls.every(([ms]) => ms === 3000)).toBe(true);
    });
  }
});

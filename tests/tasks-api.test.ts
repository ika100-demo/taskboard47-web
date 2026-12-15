import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTask, isTask, listTasks } from "@/lib/tasks/api";

const fetchMock = vi.fn();

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status });
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("API_URL", "http://api.test");
  vi.spyOn(process.stdout, "write").mockImplementation(() => true);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const task = { id: 1, title: "a", due_date: "2026-01-02" };

describe("isTask", () => {
  it("accepts valid and rejects invalid shapes", () => {
    expect(isTask(task)).toBe(true);
    expect(isTask({ ...task, due_date: null })).toBe(true);
    expect(isTask({ ...task, id: 0 })).toBe(false);
    expect(isTask({ ...task, id: 1.5 })).toBe(false);
    expect(isTask({ ...task, title: 3 })).toBe(false);
    expect(isTask({ ...task, due_date: "2026-1-2" })).toBe(false);
    expect(isTask(null)).toBe(false);
  });
});

describe("listTasks", () => {
  it("returns tasks in API order", async () => {
    const two = { id: 2, title: "b", due_date: null };
    fetchMock.mockResolvedValue(json(200, [two, task]));
    expect(await listTasks()).toEqual({ ok: true, tasks: [two, task] });
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("http://api.test/tasks");
    expect(init.cache).toBe("no-store");
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it("accepts an empty list", async () => {
    fetchMock.mockResolvedValue(json(200, []));
    expect(await listTasks()).toEqual({ ok: true, tasks: [] });
  });

  it.each([503, 404, 500, 201])("fails on status %i", async (s) => {
    fetchMock.mockResolvedValue(json(s, []));
    expect(await listTasks()).toEqual({ ok: false });
  });

  it("fails on a non-array, bad item or non-JSON body", async () => {
    fetchMock.mockResolvedValueOnce(json(200, { a: 1 }));
    expect(await listTasks()).toEqual({ ok: false });
    fetchMock.mockResolvedValueOnce(json(200, [task, { id: "x" }]));
    expect(await listTasks()).toEqual({ ok: false });
    fetchMock.mockResolvedValueOnce(new Response("nope", { status: 200 }));
    expect(await listTasks()).toEqual({ ok: false });
  });

  it("fails on timeout and network error", async () => {
    fetchMock.mockRejectedValueOnce(new DOMException("t", "TimeoutError"));
    expect(await listTasks()).toEqual({ ok: false });
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    expect(await listTasks()).toEqual({ ok: false });
  });

  it("fails without calling fetch when API_URL is unset or invalid", async () => {
    vi.stubEnv("API_URL", "");
    expect(await listTasks()).toEqual({ ok: false });
    vi.stubEnv("API_URL", "not a url");
    expect(await listTasks()).toEqual({ ok: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("createTask", () => {
  const input = { title: "  Milk ", due_date: "2026-01-02" };

  it("posts the body as typed and returns the created task", async () => {
    fetchMock.mockResolvedValue(json(201, task));
    expect(await createTask(input)).toEqual({ ok: true, task });
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("http://api.test/tasks");
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({ "Content-Type": "application/json" });
    expect(JSON.parse(init.body)).toEqual({ title: "  Milk ", due_date: "2026-01-02" });
    expect(init.cache).toBe("no-store");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("sends a null due date", async () => {
    fetchMock.mockResolvedValue(json(201, { ...task, due_date: null }));
    await createTask({ title: "x", due_date: null });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ title: "x", due_date: null });
  });

  it("maps 422 naming title to the title error", async () => {
    fetchMock.mockResolvedValue(
      json(422, { detail: [{ loc: ["body", "due_date"] }, { loc: ["body", "title"] }] }),
    );
    expect(await createTask(input)).toEqual({ ok: false, error: "title" });
  });

  it("maps 422 not naming title, or malformed, to the save error", async () => {
    fetchMock.mockResolvedValueOnce(json(422, { detail: [{ loc: ["body", "due_date"] }] }));
    expect(await createTask(input)).toEqual({ ok: false, error: "save" });
    fetchMock.mockResolvedValueOnce(json(422, { detail: "x" }));
    expect(await createTask(input)).toEqual({ ok: false, error: "save" });
    fetchMock.mockResolvedValueOnce(new Response("nope", { status: 422 }));
    expect(await createTask(input)).toEqual({ ok: false, error: "save" });
  });

  it.each([503, 500, 400, 200])("maps status %i to the save error", async (s) => {
    fetchMock.mockResolvedValue(json(s, task));
    expect(await createTask(input)).toEqual({ ok: false, error: "save" });
  });

  it("maps a 201 with a bad body, timeout, network error and no config to save", async () => {
    fetchMock.mockResolvedValueOnce(json(201, { id: 1 }));
    expect(await createTask(input)).toEqual({ ok: false, error: "save" });
    fetchMock.mockRejectedValueOnce(new DOMException("t", "TimeoutError"));
    expect(await createTask(input)).toEqual({ ok: false, error: "save" });
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    expect(await createTask(input)).toEqual({ ok: false, error: "save" });
    vi.stubEnv("API_URL", "");
    fetchMock.mockClear();
    expect(await createTask(input)).toEqual({ ok: false, error: "save" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

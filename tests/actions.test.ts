import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createTaskAction } from "@/app/actions";

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

beforeEach(() => {
  vi.stubEnv("API_URL", "http://taskboard47-api");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("createTaskAction", () => {
  it.each([["", "empty"], ["   ", "whitespace"], ["x".repeat(201), "too long"]])(
    "AC-001.4 returns a title error and sends no request for an invalid title (%#)",
    async (title) => {
      const fetchMock = vi.fn();
      vi.stubGlobal("fetch", fetchMock);
      expect(await createTaskAction({ title, due_date: null })).toEqual({ ok: false, error: "title" });
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it("AC-001.3 sends an empty due_date as null and returns the created task", async () => {
    const created = { id: 7, title: "A task", due_date: null };
    const fetchMock = vi.fn(async () => json(201, created));
    vi.stubGlobal("fetch", fetchMock);
    expect(await createTaskAction({ title: "A task", due_date: "" })).toEqual({ ok: true, task: created });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [unknown, RequestInit];
    expect(String(url)).toBe("http://taskboard47-api/tasks");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({ title: "A task", due_date: null });
  });

  it("AC-001.7 returns a save error when the API is unreachable", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("fetch failed"))));
    expect(await createTaskAction({ title: "A task", due_date: null })).toEqual({ ok: false, error: "save" });
  });
});

import { logger } from "@/lib/logger";

export interface Task {
  id: number;
  title: string;
  due_date: string | null;
}
export type ListResult = { ok: true; tasks: Task[] } | { ok: false };
export type CreateResult =
  | { ok: true; task: Task }
  | { ok: false; error: "title" }
  | { ok: false; error: "save" };

type Reason = "status" | "body" | "timeout" | "network" | "config";
type Outcome = { ok: true; body: unknown } | { ok: false };

const TIMEOUT_MS = 3000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isTask(value: unknown): value is Task {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === "number" &&
    Number.isInteger(v.id) &&
    v.id > 0 &&
    typeof v.title === "string" &&
    (v.due_date === null || (typeof v.due_date === "string" && DATE_RE.test(v.due_date)))
  );
}

function fail(call: "list" | "create", reason: Reason, status?: number): { ok: false } {
  logger.warn("tasks api call failed", status === undefined ? { call, reason } : { call, status, reason });
  return { ok: false };
}

/** Calls the API; body is parsed only when the status equals `expected` or is 422 (create). */
async function request(
  call: "list" | "create",
  init: RequestInit,
  expected: number,
  parseOn: number[] = [expected],
): Promise<(Outcome & { status?: number }) | { ok: false; status?: number }> {
  let url: URL;
  try {
    url = new URL("/tasks", process.env.API_URL);
  } catch {
    fail(call, "config");
    return { ok: false };
  }
  let res: Response;
  try {
    res = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (err) {
    const name = err instanceof Error ? err.name : "";
    fail(call, name === "TimeoutError" || name === "AbortError" ? "timeout" : "network");
    return { ok: false };
  }
  if (!parseOn.includes(res.status)) {
    fail(call, "status", res.status);
    return { ok: false, status: res.status };
  }
  try {
    const body: unknown = await res.json();
    return { ok: true, body, status: res.status };
  } catch {
    fail(call, "body", res.status);
    return { ok: false, status: res.status };
  }
}

export async function listTasks(): Promise<ListResult> {
  const r = await request("list", { method: "GET" }, 200);
  if (!r.ok) return { ok: false };
  if (Array.isArray(r.body) && r.body.every(isTask)) {
    return { ok: true, tasks: r.body as Task[] };
  }
  fail("list", "body", 200);
  return { ok: false };
}

function namesTitle(body: unknown): boolean {
  if (typeof body !== "object" || body === null) return false;
  const detail = (body as { detail?: unknown }).detail;
  return (
    Array.isArray(detail) &&
    detail.some((item) => {
      const loc = (item as { loc?: unknown } | null)?.loc;
      return Array.isArray(loc) && loc[loc.length - 1] === "title";
    })
  );
}

export async function createTask(input: {
  title: string;
  due_date: string | null;
}): Promise<CreateResult> {
  const r = await request(
    "create",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: input.title, due_date: input.due_date }),
    },
    201,
    [201, 422],
  );
  if (!r.ok) return { ok: false, error: "save" };
  if (r.status === 201) {
    if (isTask(r.body)) return { ok: true, task: r.body };
    fail("create", "body", 201);
    return { ok: false, error: "save" };
  }
  // 422: the status was already parsed; only a title error is distinguishable.
  return namesTitle(r.body) ? { ok: false, error: "title" } : { ok: false, error: "save" };
}

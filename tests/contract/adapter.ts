// Project-owned: wire this to your form so the contract check (tests/contract.test.ts) can drive it (spec 110).
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createElement } from "react";
import { vi } from "vitest";

import { TaskBoard } from "@/app/_components/task-board";
import type { ContractAdapter } from "@/lib/contract/engine";
import { validateTaskInput } from "@/lib/tasks/validation";

function withPathLoc(body: unknown): unknown {
  const detail = (body as { detail?: unknown } | null)?.detail;
  if (!Array.isArray(detail)) return body;
  return {
    detail: detail.map((item: { loc?: unknown }) =>
      typeof item?.loc === "string" ? { ...item, loc: ["body", ...item.loc.split(".")] } : item,
    ),
  };
}

export const adapter: ContractAdapter = {
  base: () => ({ title: "x", due_date: null }),
  validate: (_endpoint, body) => validateTaskInput(body),
  showResponse: async (_endpoint, response) => {
    // The engine feeds the plain field name; the API names it as a path (["body", "title"]).
    const body = withPathLoc(response.body);
    vi.stubEnv("API_URL", "http://taskboard47-api");
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify(body), {
            status: response.status,
            headers: { "content-type": "application/json" },
          }),
      ),
    );
    try {
      const { unmount } = render(createElement(TaskBoard, { initialTasks: [] }));
      fireEvent.change(screen.getByLabelText("Title"), { target: { value: "A valid title" } });
      fireEvent.click(screen.getByRole("button", { name: "Add task" }));
      await waitFor(() => {
        if (!document.querySelector(".field-error, [role='alert']")) throw new Error("no message yet");
      });
      const fields: Record<string, string> = {};
      const fieldError = document.querySelector(".field-error");
      if (fieldError?.textContent) fields.title = fieldError.textContent;
      const alert = document.querySelector("[role='alert']");
      const result: { fields: Record<string, string>; form?: string } = { fields };
      if (alert?.textContent) result.form = alert.textContent;
      unmount();
      return result;
    } finally {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
    }
  },
};

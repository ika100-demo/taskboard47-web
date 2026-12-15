"use server";

import { createTask, type CreateResult } from "@/lib/tasks/api";
import { validateTaskInput } from "@/lib/tasks/validation";

export async function createTaskAction(input: { title: string; due_date: string | null }): Promise<CreateResult> {
  if (Object.keys(validateTaskInput({ title: input.title })).length > 0) return { ok: false, error: "title" };
  const due = typeof input.due_date === "string" && input.due_date !== "" ? input.due_date : null;
  return createTask({ title: input.title, due_date: due });
}

"use client";

import { useRef, useState, type FormEvent } from "react";

import type { Task } from "@/lib/tasks/api";
import { TITLE_MESSAGE, validateTaskInput } from "@/lib/tasks/validation";

import { createTaskAction } from "../actions";
import { WarningIcon } from "./icons";

export type TaskFormProps = { onCreated: (task: Task) => void };

const SAVE_MESSAGE = "The task could not be saved. Please try again.";

export function TaskForm({ onCreated }: TaskFormProps) {
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [titleError, setTitleError] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [pending, setPending] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const busy = useRef(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    setTitleError(false);
    setSaveError(false);
    if (Object.keys(validateTaskInput({ title })).length > 0) {
      setTitleError(true);
      titleRef.current?.focus();
      return;
    }
    busy.current = true;
    setPending(true);
    let result: Awaited<ReturnType<typeof createTaskAction>>;
    try {
      result = await createTaskAction({ title, due_date: dueDate });
    } catch {
      result = { ok: false, error: "save" };
    } finally {
      busy.current = false;
      setPending(false);
    }
    if (result.ok) {
      setTitle("");
      setDueDate("");
      titleRef.current?.focus();
      onCreated(result.task);
    } else if (result.error === "title") {
      setTitleError(true);
      titleRef.current?.focus();
    } else {
      setSaveError(true);
    }
  }

  return (
    <section className="section" aria-labelledby="add-task-title">
      <div className="section-head">
        <h2 id="add-task-title" className="section-title">
          Add a task
        </h2>
      </div>
      <form className="task-form" noValidate aria-labelledby="add-task-title" onSubmit={onSubmit}>
        <div className="field">
          <label htmlFor="task-title">Title</label>
          <input
            ref={titleRef}
            id="task-title"
            className="input"
            type="text"
            name="title"
            autoComplete="off"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            aria-invalid={titleError ? "true" : undefined}
            aria-describedby={titleError ? "task-title-error" : undefined}
          />
          {titleError ? (
            <p id="task-title-error" className="field-error">
              <WarningIcon />
              <span>{TITLE_MESSAGE}</span>
            </p>
          ) : null}
        </div>
        <div className="field">
          <label htmlFor="task-due-date">Due date (optional)</label>
          <input
            id="task-due-date"
            className="input"
            type="date"
            name="due_date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
        </div>
        {saveError ? (
          <p role="alert" className="form-error">
            <WarningIcon />
            <span>{SAVE_MESSAGE}</span>
          </p>
        ) : null}
        <button type="submit" className="btn btn-primary" aria-disabled={pending ? "true" : undefined}>
          {pending ? "Adding…" : "Add task"}
        </button>
      </form>
    </section>
  );
}

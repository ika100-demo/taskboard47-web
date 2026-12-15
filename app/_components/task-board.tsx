"use client";

import { useState } from "react";

import type { Task } from "@/lib/tasks/api";

import { TaskForm } from "./task-form";
import { TaskList } from "./task-list";

export type TaskBoardProps = { initialTasks: Task[] | null };

export function TaskBoard({ initialTasks }: TaskBoardProps) {
  const [tasks, setTasks] = useState<Task[] | null>(initialTasks);
  const [status, setStatus] = useState("");

  function onCreated(task: Task) {
    setTasks((current) => (current === null ? null : [...current, task]));
    setStatus(`Task added: ${task.title}`);
  }

  return (
    <>
      <section className="section" aria-labelledby="tasks-title">
        <div className="section-head">
          <h1 id="tasks-title" className="section-title">
            Tasks
          </h1>
        </div>
        <TaskList tasks={tasks} />
      </section>
      <TaskForm onCreated={onCreated} />
      <div role="status" className="visually-hidden">
        {status}
      </div>
    </>
  );
}

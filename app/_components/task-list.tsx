import { WarningIcon } from "./icons";

export type TaskListProps = {
  tasks: { id: number; title: string; due_date: string | null }[] | null;
};

/** Renders exactly one of: load error (null), empty state ([]) or the ordered task list. */
export function TaskList({ tasks }: TaskListProps) {
  if (tasks === null) {
    return (
      <p className="form-error">
        <WarningIcon />
        <span>Tasks could not be loaded. Please try again later.</span>
      </p>
    );
  }
  if (tasks.length === 0) {
    return <p className="muted">No tasks yet</p>;
  }
  return (
    <ol className="task-list">
      {tasks.map((task) => (
        <li key={task.id} className="task-item">
          <span className="task-title">{task.title}</span>
          {task.due_date ? (
            <time className="task-due" dateTime={task.due_date}>
              {task.due_date}
            </time>
          ) : (
            <span className="task-due">No due date</span>
          )}
        </li>
      ))}
    </ol>
  );
}

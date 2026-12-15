import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { TaskList } from "@/app/_components/task-list";

describe("TaskList", () => {
  it("renders tasks in order with due dates", () => {
    const { container } = render(
      <TaskList
        tasks={[
          { id: 2, title: "Second", due_date: "2026-01-05" },
          { id: 1, title: "First", due_date: null },
        ]}
      />,
    );
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent("Second");
    const time = within(items[0]).getByText("2026-01-05");
    expect(time.tagName).toBe("TIME");
    expect(time).toHaveAttribute("datetime", "2026-01-05");
    expect(items[1]).toHaveTextContent("First");
    expect(within(items[1]).getByText("No due date")).toBeInTheDocument();
    expect(container.querySelector("time[datetime='']")).toBeNull();
  });

  it("renders the empty state without a list", () => {
    render(<TaskList tasks={[]} />);
    expect(screen.getByText("No tasks yet")).toBeInTheDocument();
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("renders the load error with a decorative icon", () => {
    const { container } = render(<TaskList tasks={null} />);
    expect(screen.getByText("Tasks could not be loaded. Please try again later.")).toBeInTheDocument();
    expect(screen.queryByRole("list")).toBeNull();
    expect(container.querySelector("svg[aria-hidden='true']")).not.toBeNull();
  });
});

import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

import { gotoHydrated } from "./hydration";

test.skip(!process.env.SMOKE_BASE_URL, "SMOKE_BASE_URL not set");

// Read-only, so it runs in every environment. A smoke test that creates or changes data also carries
// @writes in its title (or { tag: "@writes" }) and then runs only in dev (#474). Open pages with gotoHydrated
// before filling or clicking: an input before hydration does a native submit and creates nothing.

test("the root page loads at the base URL @smoke", async ({ page }) => {
  await gotoHydrated(page, "/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("AC-001.1 the start page shows the Tasks heading and the create form @smoke", async ({ page }) => {
  await gotoHydrated(page, "/");
  await expect(page.getByRole("heading", { level: 1, name: "Tasks" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Add a task" })).toBeVisible();
  await expect(page.getByLabel("Title")).toBeVisible();
  await expect(page.getByLabel("Due date (optional)")).toBeVisible();
  await expect(page.getByRole("button", { name: "Add task" })).toBeVisible();
});

test("AC-001.3 a added task appears as the last entry @smoke @writes", async ({ page }) => {
  const title = `smoke-${randomUUID()}`;
  await gotoHydrated(page, "/");
  await page.getByLabel("Title").fill(title);
  await page.getByRole("button", { name: "Add task" }).click();
  await expect(page.getByRole("list").getByRole("listitem").last()).toContainText(title, { timeout: 5000 });
  await expect(page.getByLabel("Title")).toHaveValue("");
});

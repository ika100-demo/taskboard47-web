import { describe, expect, it } from "vitest";
import { TITLE_MESSAGE, validateTaskInput } from "@/lib/tasks/validation";

const invalid = { title: TITLE_MESSAGE };

describe("validateTaskInput", () => {
  it("rejects an empty title", () => {
    expect(validateTaskInput({ title: "" })).toEqual(invalid);
  });
  it("rejects a whitespace-only title", () => {
    expect(validateTaskInput({ title: "   " })).toEqual(invalid);
  });
  it("rejects a missing title", () => {
    expect(validateTaskInput({})).toEqual(invalid);
  });
  it("rejects a non-string title", () => {
    expect(validateTaskInput({ title: 5 })).toEqual(invalid);
  });
  it("accepts 1 character", () => {
    expect(validateTaskInput({ title: "x" })).toEqual({});
  });
  it("accepts 200 characters", () => {
    expect(validateTaskInput({ title: "x".repeat(200) })).toEqual({});
  });
  it("rejects 201 characters", () => {
    expect(validateTaskInput({ title: "x".repeat(201) })).toEqual(invalid);
  });
  it("accepts 200 characters surrounded by spaces", () => {
    expect(validateTaskInput({ title: ` ${"x".repeat(200)} ` })).toEqual({});
  });
});

export const TITLE_MESSAGE = "Enter a title of 1 to 200 characters.";

export type FieldErrors = Record<string, string>;

/** {} when valid; {title: TITLE_MESSAGE} when title is missing, not a string, or its trimmed length is 0 or > 200. */
export function validateTaskInput(body: Record<string, unknown>): FieldErrors {
  const title = body.title;
  if (typeof title !== "string") return { title: TITLE_MESSAGE };
  const length = title.trim().length;
  if (length === 0 || length > 200) return { title: TITLE_MESSAGE };
  return {};
}

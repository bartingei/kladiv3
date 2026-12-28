export const RECENT_COOKIE = "recent";
/** Product numbers the visitor looked at, newest first. Kept only in their own browser. */
export const parseRecent = (value: string | undefined) =>
  (value ?? "").split(".").map(Number).filter((n) => Number.isInteger(n) && n > 0 && n < 2_000_000_000).slice(0, 8);

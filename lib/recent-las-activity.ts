export const activityPeriods = [
  { key: "hour", label: "Last 1 hour" },
  { key: "day", label: "Last 24 hours" },
  { key: "yesterday", label: "Yesterday" },
  { key: "month", label: "Last month" },
  { key: "year", label: "Last year" },
] as const;
export type ActivityPeriod = typeof activityPeriods[number]["key"];

export function recentActivityRange(period: string, now = new Date()) {
  if (!activityPeriods.some((entry) => entry.key === period)) throw new Error("Invalid activity period.");
  const end = now.getTime();
  // Manila is UTC+8 year round. UTC components of this shifted date are Manila components.
  const local = new Date(end + 8 * 60 * 60 * 1000);
  const year = local.getUTCFullYear(), month = local.getUTCMonth(), day = local.getUTCDate();
  const midnight = (y: number, m: number, d: number) => Date.UTC(y, m, d) - 8 * 60 * 60 * 1000;
  let startMs: number, endMs = end;
  if (period === "hour") startMs = end - 60 * 60 * 1000;
  else if (period === "day") startMs = end - 24 * 60 * 60 * 1000;
  else if (period === "yesterday") { startMs = midnight(year, month, day - 1); endMs = midnight(year, month, day); }
  else if (period === "month") { startMs = midnight(year, month - 1, 1); endMs = midnight(year, month, 1); }
  else { startMs = midnight(year - 1, 0, 1); endMs = midnight(year, 0, 1); }
  return { start: Math.floor(startMs / 1000), end: Math.ceil(endMs / 1000), label: activityPeriods.find((entry) => entry.key === period)!.label };
}

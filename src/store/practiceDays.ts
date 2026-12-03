/** A completed local day, or the XP accumulated toward that day's goal. */
export type PracticeDays = Record<string, true | number>;
export const DAILY_XP_GOAL = 50;
export const VISIT_INTERVAL = 5;

export function goalXp(entry: PracticeDays[string] | undefined) {
  return entry === true ? DAILY_XP_GOAL : entry ?? 0;
}

/** Older saves kept one or two distinct short questions toward a goal of three. */
export function readPracticeDays(raw: unknown, format: "questions" | "xp" | "either" = "either"): PracticeDays | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return;
  const days: PracticeDays = {};
  for (const [day, value] of Object.entries(raw)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
    if (value === true) days[day] = true;
    else if (format !== "questions" && Number.isInteger(value) && value > 0 && value < DAILY_XP_GOAL) days[day] = value;
    else if (format !== "xp" && Array.isArray(value) && value.length > 0 && value.length < 3 &&
      value.every((id) => typeof id === "string" && id.length > 0) && new Set(value).size === value.length) {
      days[day] = Math.floor(DAILY_XP_GOAL * value.length / 3);
    } else return;
  }
  return days;
}

export const completedDays = (days: PracticeDays = {}) => Object.values(days).filter((entry) => entry === true).length;

export const dateKey = (date) => date.toISOString().slice(0, 10);
export function periodStart(period, now) {
  const start = new Date(now);
  if (period === "week") start.setUTCDate(start.getUTCDate() - (start.getUTCDay() + 6) % 7);
  if (period === "month") start.setUTCDate(1);
  return dateKey(start);
}

export function boardWindow(period, now, previous) {
  const start = periodStart(period, now);
  if (!previous) return { start, day: dateKey(now) };
  // The day before this period began belongs to the last complete period.
  const lastDay = new Date(start + "T00:00:00Z");
  lastDay.setUTCDate(lastDay.getUTCDate() - 1);
  return { start: periodStart(period, lastDay), day: dateKey(lastDay) };
}

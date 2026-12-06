import { expect, it } from "vitest";
import { boardWindow, periodStart } from "../leaderboard/period.mjs";

it.each([
  ["2027-01-03T23:59:59Z", "2027-01-03", "2026-12-28", "2027-01-01"],
  ["2027-01-04T00:00:00Z", "2027-01-04", "2027-01-04", "2027-01-01"],
  ["2028-03-01T01:00:00+02:00", "2028-02-29", "2028-02-28", "2028-02-01"],
])("computes UTC ranking windows at %s", (timestamp, day, week, month) => {
  for (const [period, expected] of Object.entries({ day, week, month })) {
    expect(periodStart(period, new Date(timestamp))).toBe(expected);
  }
});

it.each([
  ["day", "2027-01-01", "2026-12-31", "2026-12-31"],
  ["week", "2027-01-04", "2026-12-28", "2027-01-03"],
  ["week", "2027-01-03", "2026-12-21", "2026-12-27"],
  ["month", "2028-03-01", "2028-02-01", "2028-02-29"],
  ["month", "2027-01-31", "2026-12-01", "2026-12-31"],
])("finds the previous complete %s at %s", (period, today, start, day) => {
  expect(boardWindow(period, new Date(today), true)).toEqual({ start, day });
});

it("keeps the leaderboard token and queued awards out of exported and imported backups", async () => {
  const { fromBackup, toBackup } = await import("../src/store/backup");
  const { empty } = await import("../src/store/storage");
  const board = { api: "https://example.test", token: "private", nickname: "Базилик", pending: [] };
  const backup = toBackup({ ...empty(), board });
  expect(backup).not.toHaveProperty("board");
  const restored = fromBackup(JSON.stringify({ ...backup, board }));
  expect(restored.ok).toBe(true);
  expect(restored.saved).not.toHaveProperty("board");
});

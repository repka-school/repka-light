import type { Lesson } from "../src/content/types";
import { expect, goToCard, isQuestion, solve, stored, STORAGE_KEY, test } from "./support";

test("the fifth 50 XP goal brings the first bird and a fresh goal opens the next day", async ({ page }) => {
  const lesson: Lesson = await (await page.request.get("content/lessons/english-2/hello.json")).json();
  const questions = lesson.cards.filter(isQuestion).slice(0, 3);
  const oldId = questions[0].id.slice("english-2/".length);
  await page.clock.install({ time: new Date("2026-03-12T12:00:00Z") });
  await page.goto("courses");
  await page.evaluate(({ key, oldId }) => localStorage.setItem(key, JSON.stringify({
    version: 2, profile: {}, // Enough experience for the level that gives the birdhouse.
    courses: { "english-2": { xp: { [oldId]: 10 } }, math: { xp: { earlier: 1000 } } },
    practiceDays: { "2026-03-01": true, "2026-03-05": true, "2026-03-07": true, "2026-03-08": true, "2026-03-12": 40 },
  })), { key: STORAGE_KEY, oldId });
  await page.goto("homestead#birdhouse");
  const goal = page.getByRole("progressbar", { name: "Дневная цель" });
  await expect(goal).toHaveAttribute("aria-valuetext", "40 из 50 XP");
  await page.goto("course/english-2/lesson/hello");
  for (const [index, card] of questions.entries()) {
    await expect(page.locator(".lesson-title-line")).toHaveText(lesson.title);
    await goToCard(page, lesson, lesson.cards.indexOf(card));
    await expect(page.locator(".xp-tag")).toContainText(card.practice === "recognition" ? "+2" : "+8");
    await solve(page, card);
    await expect(page.locator(".birdhouse-notice")).toContainText(`${[40, 42, 50][index]} из 50 XP`);
    if (index === 1) {
      await page.reload();
      await expect(page.locator(".birdhouse-notice")).toContainText("42 из 50 XP");
    }
  }
  expect((await stored(page)).courses["english-2"].xp[oldId]).toBe(10);
  await page.locator(".birdhouse-notice").click();
  await expect(page.locator("#birdhouse-heading")).toBeFocused();
  await expect(goal).toHaveAttribute("aria-valuenow", "50");
  await expect(page.getByText("Дневная цель выполнена!")).toBeVisible();
  await expect(page.locator(".birdhouse-days [data-earned]")).toHaveCount(5);
  await expect(page.locator(".birdhouse-visitors li")).toHaveText(["Большая синица"]);
  await page.mouse.move(0, 0);
  await page.getByRole("button", { name: "Выбрать место" }).press("Enter");
  const garden = page.getByRole("grid");
  await expect(garden).toBeFocused();
  await garden.press("Enter");
  await expect(page.locator("[data-thing=birdhouse] .garden-songbird")).toBeVisible();
  await page.reload();
  await expect(page.locator("[data-thing=birdhouse] [data-birdhouse-stage='5']")).toBeVisible();
  await page.clock.fastForward(24 * 60 * 60 * 1000);
  await expect(goal).toHaveAttribute("aria-valuenow", "0");
  await expect(page.locator(".birdhouse-visitors li")).toHaveText(["Большая синица"]);
});

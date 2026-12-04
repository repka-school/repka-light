import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import type { Lesson } from "../src/content/types";
import { stored } from "./support";

const doubling = "course/sequences/lesson/double";
const tiles = (page: Page) => page.locator(".drill-sequence .sequence-tile");
const status = (page: Page, text: string | RegExp) => page.getByRole("status").filter({ hasText: text });

// Let route loading finish before freezing time for the game itself.
async function pauseGameClock(page: Page) {
  const now = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(now + 60_000);
}

/** The row on the screen with its answer, read from the lesson's published file as the page reads it. */
async function question(page: Page, lesson: Lesson) {
  await expect(tiles(page).filter({ hasText: "?" })).toHaveCount(1);
  const shown = await tiles(page).allTextContents();
  const prompt = shown.map((text) => (text === "?" ? "□" : text)).join(", ");
  const drill = lesson.cards.find((card) => card.kind === "drill")!;
  const fact = drill.facts.find((item) => item.prompt === prompt)!;
  const group = page.getByRole("group", { name: "Варианты ответа" });
  const values = await group.getByRole("button").locator("span").allTextContents();
  expect(new Set(values).size).toBe(3);
  const wrong = values.find((value) => value !== String(fact.answer))!;
  return {
    fact,
    prompt,
    // A solved tile reads its arc's step before its number.
    solved: shown.map((text, index) => (fact.hops?.[index - (fact.rows ?? 1)] ?? "") + (text === "?" ? String(fact.answer) : text)),
    right: group.getByRole("button", { name: String(fact.answer), exact: true }),
    wrong: group.getByRole("button", { name: wrong, exact: true }),
  };
}

test("a sequence lesson shows solved rows, plays without a countdown and waits after a wrong answer", async ({ page, hasTouch }) => {
  await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
  await page.goto("courses");
  await page.getByRole("link", { name: "Продолжи ряд", exact: true }).click();
  await expect(page.locator(".lesson-item")).toHaveCount(31);
  await expect(page.locator(".lesson-meta").first()).toHaveText("Примеры и игра");

  await page.goto(doubling);
  const lesson: Lesson = await (await page.request.get("content/lessons/sequences/double.json")).json();
  await expect(page.getByText("Карточка 1 из 2")).toBeVisible();
  const examples = page.locator(".sequence-examples li");
  await expect(examples).toHaveCount(4);
  await expect(examples.first().locator(".sequence-hop")).toHaveText(["×2", "×2", "×2", "×2"]);
  await expect(examples.first()).toContainText("Каждое число в 2 раза больше предыдущего.");

  await page.getByRole("button", { name: "К игре" }).click();
  await pauseGameClock(page);
  await expect(page.getByText("время не ограничено")).toBeVisible();
  await page.getByRole("button", { name: "Начать игру" }).click();
  await expect(page.getByRole("heading", { name: "Игра", exact: true })).toBeFocused();
  await expect(page.getByRole("timer")).toHaveCount(0);
  const onward = page.getByRole("button", { name: "Дальше" });

  const seen = new Set<string>();
  for (let i = 0; i < 10; i++) {
    const row = await question(page, lesson);
    seen.add(row.prompt);
    await expect(page.locator(".drill-sequence .sequence-hop")).toHaveCount(0);
    await expect(onward).toBeHidden();
    // However long the learner thinks, the row waits.
    if (i === 0) await page.clock.runFor(120_000);
    await expect(tiles(page).filter({ hasText: "?" })).toHaveCount(1);

    if (i === 1 || i === 2) {
      if (hasTouch) await row.wrong.tap();
      else await row.wrong.click();
      await expect(status(page, `Верный ответ — ${row.fact.answer}. ${row.fact.rule}`)).toBeVisible();
      await expect(page.locator(".drill-card")).toHaveAttribute("data-mark", "wrong");
      await expect(tiles(page)).toHaveText(row.solved);
      await expect(page.locator(".drill-sequence .sequence-hop")).toHaveText(row.fact.hops!);
      // The rule stays until the learner goes on, by the button or the Enter key.
      await page.clock.runFor(60_000);
      await expect(tiles(page)).toHaveText(row.solved);
      await expect(onward).toBeVisible();
      if (i === 1) await onward.click();
      else await page.keyboard.press("Enter");
      continue;
    }
    if (i === 0) await page.keyboard.press((await row.right.getAttribute("aria-keyshortcuts"))!);
    else await row.right.click();
    await expect(status(page, `Верно! ${row.fact.rule}`)).toBeVisible();
    await expect(page.locator(".drill-card")).toHaveAttribute("data-mark", "correct");
    await expect(onward).toBeHidden();
    await page.clock.runFor(1999);
    await expect(tiles(page)).toHaveText(row.solved);
    await page.clock.runFor(1);
  }
  expect(seen.size).toBe(10);
  await expect(page.getByText("Верных ответов — 8 из 10")).toBeVisible();
  await expect(page.getByText("+8 XP", { exact: true })).toBeVisible();
  await expect(page.getByText("Первый рекорд!")).toBeVisible();
  await expect(page.getByText("Время на ответы")).toHaveCount(0);
  await expect.poll(async () => (await stored(page)).courses.sequences).toMatchObject({ drills: { "double/game": 8 }, xp: { "double/game": 8 } });
  expect((await stored(page)).courses.sequences.bestAnswerTimeTenths).toBeUndefined();

  await page.clock.resume();
  await page.reload();
  await page.locator("#to-course").click();
  await expect(page.getByText("Лучший результат — 8 из 10", { exact: true })).toBeVisible();
});

test("the solved rows and an answered row pass axe and fit a phone", async ({ page }) => {
  // Seven tiles and arcs on both sides: the widest row of the course.
  await page.goto("course/sequences/lesson/two-rows");
  const lesson: Lesson = await (await page.request.get("content/lessons/sequences/two-rows.json")).json();
  await expect(page.locator(".sequence-examples li")).toHaveCount(4);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole("button", { name: "К игре" }).click();
  await page.getByRole("button", { name: "Начать игру" }).click();
  const row = await question(page, lesson);
  await row.wrong.click();
  await expect(page.getByRole("button", { name: "Дальше" })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  // Nothing of the row reaches past the card: no tile, no arc and no label.
  const card = (await page.locator(".drill-card").boundingBox())!;
  for (const part of await page.locator(".drill-sequence .sequence-tile, .drill-sequence .sequence-hop > span").all()) {
    const box = (await part.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(card.x);
    expect(box.x + box.width).toBeLessThanOrEqual(card.x + card.width);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

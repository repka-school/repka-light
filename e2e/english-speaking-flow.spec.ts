import type { Lesson } from "../src/content/types";
import { amount, expect, feedback, isQuestion, onCard, primary, questionsOf, solve, summary, test, xpOf } from "./support";

test("finishes a grade 2 lesson through the speaking turn without requesting a model", async ({ page }) => {
  const lesson: Lesson = await (await page.request.get("content/lessons/english-2/play.json")).json();
  const closing = lesson.cards.at(-1);
  expect(closing?.kind === "theory" && closing.speakingModel).toBeTruthy();
  await page.goto("course/english-2/lesson/play");

  for (const [index, card] of lesson.cards.slice(0, -1).entries()) {
    await onCard(page, lesson, index);
    if (isQuestion(card)) {
      if (card.answerKind === "order") {
        const tiles = page.locator(".word-bank-tiles button");
        for (const id of card.correct) await tiles.nth(card.choices.findIndex((choice) => choice.id === id)).click();
        await primary(page).click();
        await expect(feedback(page)).toBeVisible();
      } else {
        await solve(page, card);
      }
    }
    await primary(page).click();
  }

  await onCard(page, lesson, lesson.cards.length - 1);
  const speaking = page.locator(".speaking-practice");
  await expect(speaking.getByRole("button", { name: "Послушать образец" })).toHaveAttribute("aria-expanded", "false");
  await expect(speaking.locator('[lang="en"]')).toHaveCount(0);
  expect(await speaking.locator("audio").evaluate((audio: HTMLAudioElement) => audio.currentSrc)).toBe("");
  await expect(primary(page)).toContainText("Посмотреть результат");
  await primary(page).click();

  const questions = questionsOf(lesson);
  const earned = questions.reduce((sum, card) => sum + xpOf(card, "first"), 0);
  await expect(summary(page)).toBeVisible();
  await expect(page.locator(".score-ring-value strong")).toHaveText(`${questions.length} из ${questions.length}`);
  await expect(page.locator("#lesson-xp")).toContainText(`За урок: +${amount(earned)} опыта`);
  await page.reload();
  await expect(summary(page)).toBeVisible();
});

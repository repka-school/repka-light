import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { test } from "@playwright/test";
import type { Course, CourseIndex, Lesson } from "../src/content/types";
import { expect, expectNumber, goToCard, isQuestion, solve, STORAGE_KEY, xpOf } from "./support";

const origin = "http://127.0.0.1:4174";
const slug = "graph-theory";
const coursePath = `courses/packs/${slug}/courses/${slug}.yaml`;

async function startLauncher(progressFile: string) {
  const child = spawn(process.execPath, ["scripts/local.mjs", coursePath, progressFile], {
    env: { ...process.env, BROWSER: "none" },
  });
  const exited = once(child, "exit");
  const stop = async () => {
    child.kill("SIGTERM");
    await exited;
  };
  let output = "";
  child.stdout.on("data", (text) => { output += text; });
  child.stderr.on("data", (text) => { output += text; });
  try {
    await expect.poll(() => output, { timeout: 15_000 }).toContain(`Repka: ${origin}/course/${slug}`);
    return stop;
  } catch (error) {
    await stop();
    throw error;
  }
}

test("the local launcher saves a lesson to disk and restores it in a fresh browser @desktop", async ({ browser, page, request }, testInfo) => {
  test.setTimeout(60_000);
  const progressFile = testInfo.outputPath("progress file.json");
  let stop = await startLauncher(progressFile);
  try {
    const index: CourseIndex = await (await request.get(`${origin}/content/index.json`)).json();
    expect(index.courses.map((course) => course.slug)).toEqual([slug]);
    const course: Course = await (await request.get(`${origin}/content/courses/${slug}.json`)).json();
    const outline = course.modules.flatMap((module) => module.lessons).find((lesson) => lesson.questions.length);
    if (!outline) throw new Error("The graph theory course needs a question for the launcher test");
    const lesson: Lesson = await (await request.get(`${origin}/content/lessons/${slug}/${outline.slug}.json`)).json();
    const question = lesson.cards.find(isQuestion)!;
    const indexInLesson = lesson.cards.indexOf(question);
    const lessonUrl = `${origin}/course/${slug}/lesson/${lesson.slug}`;

    await page.goto(origin + "/profile");
    await expect(page.locator("#nickname")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Рейтинг по опыту" })).toHaveCount(0);
    await page.goto(lessonUrl);
    await goToCard(page, lesson, indexInLesson);
    await solve(page, question);
    const task = question.id.slice(slug.length + 1);
    expect(JSON.parse(await readFile(progressFile, "utf8"))).toMatchObject({
      format: "repka-light-backup",
      courses: { [slug]: { results: { [task]: ["f", ...question.correct] }, xp: { [task]: xpOf(question, "first") } } },
    });
    expect(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBeNull();

    await stop();
    stop = await startLauncher(progressFile);
    const fresh = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    try {
      await fresh.goto(lessonUrl);
      await expectNumber(fresh, indexInLesson, "first");
    } finally {
      await fresh.close();
    }
  } finally {
    await stop();
  }
});

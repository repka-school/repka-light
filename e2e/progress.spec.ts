// What the learner has done, as the rest of the site shows it: the index
// page, the course list, the course, the level in the header; and what is
// already saved in a browser, read by the page as it loads.
import type { QuestionCard } from "../src/content/types";
import { standingOf } from "../src/store/xp";
import { amount, coursePath, expect, expectNumber, feedback, goToCard, heading, inCourse, isQuestion, lessonPath, openLesson, passLesson, questionsOf, solve, STORAGE_KEY, stored, test, xpOf } from "./support";

test("the index page leads into the courses, and back into a started one", async ({ page, site, baseURL }) => {
  const only = site.index.courses.length === 1;
  await page.goto("");
  await expect(page.locator("#landing-start")).toHaveText("Начать заниматься");
  await expect(page.locator(".landing-reach")).toContainText(String(site.index.courses.reduce((sum, course) => sum + course.questions.length, 0)));
  await page.locator("#landing-start").click();
  // The only course is opened at once; several are chosen from the list.
  await expect(page).toHaveURL(`${baseURL}${only ? coursePath(site) : "courses"}`);

  const lesson = site.lessons[0];
  const index = lesson.cards.findIndex(isQuestion);
  await openLesson(page, site, lesson);
  await goToCard(page, lesson, index);
  await solve(page, lesson.cards[index] as QuestionCard, "wrong");

  await page.locator("#brand").click();
  await expect(page.locator("#landing-start")).toHaveText("Продолжить");
  await expect(page.locator(".landing-line")).toHaveText(`Начатый курс: «${site.course.title}»`);
  // «Продолжить» leads straight into the lesson that is not finished yet.
  await page.locator("#landing-start").click();
  await expect(page).toHaveURL(`${baseURL}${lessonPath(site, lesson)}`);
});

test("the course list and the course count what is answered", async ({ page, site }) => {
  const lesson = site.lessons[0];
  const questions = questionsOf(lesson);
  const total = site.index.courses[0].questions.length;
  await page.goto("courses");
  // A started course gets a row on top and keeps its card on the shelf.
  const row = page.locator(`.started-row[data-course="${site.course.slug}"]`);
  const card = page.locator(`.catalog-card[data-course="${site.course.slug}"]`);
  await expect(card).not.toHaveClass(/is-started/);
  await expect(row).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Начатые курсы" })).toHaveCount(0);

  await openLesson(page, site, lesson);
  await passLesson(page, lesson, (question) => (question === questions[0] ? "second" : "first"));

  await page.locator("#nav-courses").click();
  await expect(page.getByRole("heading", { name: "Начатые курсы" })).toBeVisible();
  await expect(card).toHaveClass(/is-started/);
  const counted = new RegExp(`^${questions.length} из ${total} .* · ${questions.length - 1} с первого раза$`);
  for (const place of [row, card]) {
    await expect(place.getByRole("progressbar")).toHaveAttribute("aria-valuetext", counted);
    // The lesson is not finished while one task took two tries, so «Продолжить» leads back into it.
    await expect(place.getByRole("link", { name: /^Продолжить/ })).toHaveAttribute("href", new RegExp(`/${lessonPath(site, lesson)}$`));
  }
  await row.getByRole("link", { name: site.course.title, exact: true }).click();

  // In the course it stays the next thing to do.
  await expect(heading(page)).toHaveText(site.course.title);
  await expect(page.locator(".course-next-title")).toHaveText("Твой прогресс");
  const outline = page.locator(`[data-lesson="${lesson.slug}"]`);
  await expect(outline).toHaveClass(/is-partial/);
  await expect(outline.getByRole("progressbar")).toHaveAttribute("aria-valuetext", `${questions.length} из ${questions.length}`);
  await expect(page.locator("#course-primary-start")).toContainText(lesson.title);
});

test("the level in the header grows with the experience earned", async ({ page, site }) => {
  const lesson = site.lessons[0];
  const earned = questionsOf(lesson).reduce((sum, question) => sum + xpOf(question, "first"), 0);
  const standing = standingOf(earned);
  await openLesson(page, site, lesson);
  await expect(page.locator("#nav-level")).toHaveText("1");
  await passLesson(page, lesson);

  await expect(page.locator("#nav-level")).toHaveText(String(standing.level));
  if (standing.level > 1) await expect(page.locator("#lesson-xp")).toContainText(`Новый уровень: ${standing.level}`);
  await page.locator("#nav-level").click();
  const details = page.locator(".level-details");
  await expect(details.locator(".level-total")).toHaveText(`${amount(earned)} опыта`);
  await expect(details).toContainText(`До следующего уровня — ${amount(standing.remaining)} опыта.`);
});

test("what an earlier version of the site saved is read, and its tasks get their experience", async ({ page, site }) => {
  const [solved, second, missed] = questionsOf(site.lessons[0]);
  // The first shape the site wrote: every id in full, a time on every result, no experience yet.
  const old = {
    profile: { name: "Маша", avatar: "kitten", frame: "sea" },
    results: {
      [solved.id]: { outcome: "first", choices: solved.correct, at: "2026-01-01T10:00:00.000Z" },
      [second.id]: { outcome: "second", choices: second.correct, at: "2026-01-02T10:00:00.000Z" },
      [missed.id]: { outcome: "wrong", choices: [missed.choices.find((c) => !missed.correct.includes(c.id))!.id], at: "2026-01-03T10:00:00.000Z" },
    },
  };
  await page.addInitScript(([key, value]) => localStorage.getItem(key) ?? localStorage.setItem(key, value), [STORAGE_KEY, JSON.stringify(old)]);

  await page.goto(coursePath(site));
  await expect(page.locator("#nav-profile")).toHaveAccessibleName("Маша, профиль");
  await expect(page.locator(`[data-lesson="${site.lessons[0].slug}"]`)).toHaveClass(/is-partial/);
  const earned = xpOf(solved, "first") + xpOf(second, "second");
  await page.locator("#nav-level").click();
  await expect(page.locator(".level-details .level-total")).toHaveText(`${amount(earned)} опыта`);

  // It is kept in the short form from then on, the course's last practice taken from the latest result.
  const now = await stored(page);
  expect(now).toMatchObject({ version: 2, profile: old.profile });
  expect(now.courses[site.course.slug].last).toBe("2026-01-03T10:00:00.000Z");
  expect(Object.keys(now.courses[site.course.slug].results)).toHaveLength(3);
});

test("a second tab of the site follows what the first one saves", async ({ page, context, site }) => {
  const lesson = site.lessons[0];
  const index = lesson.cards.findIndex(isQuestion);
  const card = lesson.cards[index] as QuestionCard;
  await page.goto(coursePath(site));
  const other = await context.newPage();
  await openLesson(other, site, lesson);
  await goToCard(other, lesson, index);
  await solve(other, card);
  await expect(feedback(other)).toContainText("Верно!");

  // No reload in the first tab.
  await expect(page.locator(`[data-lesson="${lesson.slug}"]`)).toHaveClass(/is-partial/);
  await expect(page.locator(".course-next-title")).toHaveText("Твой прогресс");
});

test("two tabs settling different questions keep both answers in the same lesson run", async ({ page, context, site }, testInfo) => {
  const lesson = site.lessons.find((candidate) => questionsOf(candidate).length >= 2);
  if (!lesson) throw new Error("the published course needs a lesson with two questions");
  const [first, second] = questionsOf(lesson);
  const firstIndex = lesson.cards.indexOf(first);
  const secondIndex = lesson.cards.indexOf(second);

  // Exercise the IndexedDB fallback in phone Chromium and native Web Locks in the other projects.
  if (testInfo.project.name === "phone") {
    await context.addInitScript(() => Object.defineProperty(navigator, "locks", { value: undefined }));
  }
  // Both tabs keep their original view until reload, as when a storage notification arrives late.
  await context.addInitScript((key) => {
    window.addEventListener("storage", (event) => {
      if (event.key === key) event.stopImmediatePropagation();
    }, true);
  }, STORAGE_KEY);
  const other = await context.newPage();
  await Promise.all([openLesson(page, site, lesson), openLesson(other, site, lesson)]);
  await goToCard(page, lesson, firstIndex);
  await goToCard(other, lesson, secondIndex);
  await Promise.all([solve(page, first), solve(other, second, "second")]);

  const firstId = inCourse(site, first.id);
  const secondId = inCourse(site, second.id);
  await expect.poll(async () => (await stored(page))?.courses[site.course.slug]).toMatchObject({
    results: { [firstId]: ["f", ...first.correct], [secondId]: ["s", ...second.correct] },
    xp: { [firstId]: xpOf(first, "first"), [secondId]: xpOf(second, "second") },
  });

  await goToCard(page, lesson, secondIndex);
  await expectNumber(page, secondIndex, "second");
  await page.reload();
  await expect(page.locator(".lesson-title-line")).toHaveText(lesson.title);
  await expectNumber(page, firstIndex, "first");
  await expectNumber(page, secondIndex, "second");
});

// The course list: a shelf per subject, a choice of subject and grade that
// the page address keeps, and the courses of one pack folded under its title.
import { gradesOf, inFilter, subjectsOf } from "../src/content/catalog";
import { expect, test } from "./support";

test("the course list narrows to a subject and a grade, and the address keeps the choice", async ({ page, site, baseURL }) => {
  const courses = site.index.courses;
  const subjects = subjectsOf(courses);
  const grades = gradesOf(courses).map(Number);
  test.skip(grades.length < 3, "a partial grade range needs three grades");
  await page.goto("courses");
  await expect(page.locator(".courses-section[data-subject]")).toHaveCount(subjects.length);

  const low = page.getByRole("slider", { name: "Минимальный класс" });
  const high = page.getByRole("slider", { name: "Максимальный класс" });
  const grade = grades.at(-1)!;
  await low.focus();
  await page.evaluate(() => window.scrollBy(0, 40));
  const before = await page.evaluate(() => window.scrollY);
  await low.press("ArrowRight");
  await expect(page).toHaveURL(`${baseURL}courses?grade=${grades[1]}-${grade}`);
  const ranged = courses.filter((c) => inFilter(c, { subject: null, grade: [grades[1], grade] }));
  await expect(page.locator(".catalog-card")).toHaveCount(ranged.length);
  // A shorter list may pull the page up to its new bottom, never back to the top.
  const { y, bottom } = await page.evaluate(() => ({ y: window.scrollY, bottom: document.documentElement.scrollHeight - window.innerHeight }));
  expect(y).toBe(Math.min(before, Math.max(bottom, 0)));
  await page.reload();
  await expect(low).toHaveAttribute("aria-valuenow", String(grades[1]));
  await expect(high).toHaveAttribute("aria-valuenow", String(grade));
  await low.press("End");
  await expect(page).toHaveURL(`${baseURL}courses?grade=${grade}`);
  const shown = courses.filter((c) => inFilter(c, { subject: null, grade: [grade, grade] }));
  await expect(page.locator(".catalog-card")).toHaveCount(shown.length);
  await page.reload();
  await expect(low).toHaveAttribute("aria-valuenow", String(grade));
  await expect(high).toHaveAttribute("aria-valuenow", String(grade));
  await page.getByRole("button", { name: "Сбросить" }).click();
  await expect(page).toHaveURL(`${baseURL}courses`);
  await expect(page.locator(".catalog-card")).toHaveCount(courses.length);

  await high.press("ArrowLeft");
  await expect(page).toHaveURL(`${baseURL}courses?grade=${grades[0]}-${grades.at(-2)}`);

  if (subjects.length > 1) {
    const last = subjects.at(-1)!;
    await page.locator(`#filter-subject a[href$="subject=${last}"]`).click();
    await expect(page.locator(".courses-section[data-subject]")).toHaveCount(1);
    await expect(page.locator(`.courses-section[data-subject="${last}"] .catalog-card`)).toHaveCount(courses.filter((c) => (c.subject ?? "") === last).length);
  }
});

test("the courses of one pack open from under its title", async ({ page, site }) => {
  const group = site.index.courses.find((course) => course.group && site.index.courses.filter((c) => c.group === course.group).length > 1)?.group;
  test.skip(!group, "no pack of several courses");
  const members = site.index.courses.filter((course) => course.group === group);
  await page.goto("courses");
  const folded = page.locator(`.catalog-group[data-group="${group}"]`);
  await expect(folded.locator(".catalog-card").first()).toBeHidden();
  await folded.locator("summary").click();
  await expect(folded.locator(".catalog-card")).toHaveCount(members.length);
  await expect(folded.locator(".catalog-card").first()).toBeVisible();
});

test("the compact grade slider responds to a tap or click on the track", async ({ page, site, hasTouch }) => {
  const grades = gradesOf(site.index.courses);
  test.skip(grades.length < 4, "needs multiple slider steps");
  await page.goto("courses");
  const track = page.locator(".grade-slider");
  await track.scrollIntoViewIfNeeded();
  const bounds = await track.boundingBox();
  const row = await page.locator("#filter-grade").boundingBox();
  expect(row!.height).toBeLessThanOrEqual(44);
  const step = Math.max(1, Math.floor((grades.length - 1) / 3));
  const position = { x: bounds!.width * step / (grades.length - 1), y: bounds!.height / 2 };
  if (hasTouch) await track.tap({ position });
  else await track.click({ position });
  await expect(page.getByRole("slider", { name: "Минимальный класс" })).toHaveAttribute("aria-valuetext", `${grades[step]} класс`);
});

test("the index page names the subjects, each leading to its courses", async ({ page, site, baseURL }) => {
  const subjects = subjectsOf(site.index.courses);
  test.skip(subjects.length < 2, "one subject");
  await page.goto("");
  const links = page.locator(".landing-subjects a");
  await expect(links).toHaveCount(subjects.length);
  await links.last().click();
  await expect(page).toHaveURL(`${baseURL}courses?subject=${subjects.at(-1)}`);
});

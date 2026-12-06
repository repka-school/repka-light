// The course list: a shelf per subject, a choice of subject and grade that
// the page address keeps, the grade remembered for the next visit, and the
// courses of one pack folded under its title.
import { gradesOf, inFilter, readFilter, subjectsOf } from "../src/content/catalog";
import { expect, heading, test } from "./support";

test("the course list narrows to a subject and a grade; the address keeps the choice and the grade is remembered", async ({ page, site, baseURL }) => {
  const courses = site.index.courses;
  const subjects = subjectsOf(courses);
  const grades = gradesOf(courses).map(Number);
  test.skip(grades.length < 2, "a choice of grade needs two grades");
  const within = (search: string) => courses.filter((c) => inFilter(c, readFilter(courses, new URLSearchParams(search)))).length;
  await page.goto("courses");
  await expect(page.locator(".courses-section[data-subject]")).toHaveCount(subjects.length);

  const select = page.locator("#filter-grade");
  const grade = grades.at(-1)!;
  await select.focus();
  await page.evaluate(() => window.scrollBy(0, 40));
  const before = await page.evaluate(() => window.scrollY);
  await select.selectOption(String(grade));
  await expect(page).toHaveURL(`${baseURL}courses?grade=${grade}`);
  await expect(page.locator(".catalog-card")).toHaveCount(within(`grade=${grade}`));
  // A shorter list may pull the page up to its new bottom, never back to the top.
  const { y, bottom } = await page.evaluate(() => ({ y: window.scrollY, bottom: document.documentElement.scrollHeight - window.innerHeight }));
  expect(y).toBe(Math.min(before, Math.max(bottom, 0)));

  // The grade is the learner's own now: the list opens narrowed to it, whatever the address.
  await page.goto("courses");
  await expect(select).toHaveValue(String(grade));
  await expect(page.locator(".catalog-card")).toHaveCount(within(`grade=${grade}`));

  // A range from a shared address shows as a choice of its own, and does not replace the learner's grade.
  if (grades.length > 2) {
    const range = `${grades[0]}-${grades[1]}`;
    await page.goto(`courses?grade=${range}`);
    await expect(select).toHaveValue(range);
    await expect(page.locator(".catalog-card")).toHaveCount(within(`grade=${range}`));
    await page.goto("courses");
    await expect(select).toHaveValue(String(grade));
  }

  // A subject keeps the grade the address names.
  if (subjects.length > 1) {
    await page.goto(`courses?grade=${grades[0]}`);
    const last = subjects.at(-1)!;
    await page.locator(`#filter-subject a[href*="subject=${last}"]`).click();
    await expect(page).toHaveURL(`${baseURL}courses?subject=${last}&grade=${grades[0]}`);
    await expect(page.locator(".courses-section[data-subject]")).toHaveCount(1);
    await expect(page.locator(".catalog-card")).toHaveCount(within(`subject=${last}&grade=${grades[0]}`));
    await page.goto("courses");
  }

  // «Все классы» forgets the grade.
  await select.selectOption("");
  await expect(page).toHaveURL(`${baseURL}courses`);
  await expect(page.locator(".catalog-card")).toHaveCount(courses.length);
  await page.reload();
  await expect(select).toHaveValue("");
});

test("the courses of one pack open from under its title, and are still open after a look into one", async ({ page, site }) => {
  const group = site.index.courses.find((course) => course.group && site.index.courses.filter((c) => c.group === course.group).length > 1)?.group;
  test.skip(!group, "no pack of several courses");
  const members = site.index.courses.filter((course) => course.group === group);
  await page.goto("courses");
  const folded = page.locator(`.catalog-group[data-group="${group}"]`);
  await expect(folded.locator(".catalog-card").first()).toBeHidden();
  await folded.locator("summary").click();
  await expect(folded.locator(".catalog-card")).toHaveCount(members.length);
  await expect(folded.locator(".catalog-card").first()).toBeVisible();

  const link = folded.locator(".catalog-card .course-title").last();
  const title = await link.innerText();
  const scrollY = () => page.evaluate(() => window.scrollY);
  // Opened from the keyboard: focus brings the link into view, and Enter leaves the page where it is.
  await link.focus();
  const position = await scrollY();
  expect(position).toBeGreaterThan(0);
  await link.press("Enter");
  await expect(heading(page)).toHaveText(title);
  await page.goBack();
  await expect(folded.locator(".catalog-card").last()).toBeVisible();
  await expect.poll(scrollY).toBeCloseTo(position, 0);
  // Closing is kept the same way.
  await folded.locator("summary").click();
  await expect(folded.locator(".catalog-card").first()).toBeHidden();
  await page.reload();
  await expect(folded.locator(".catalog-card").first()).toBeHidden();
});

test("a pack is open under a chosen grade", async ({ page, site }) => {
  const member = site.index.courses.find((course) => course.group && course.grades.length && site.index.courses.filter((c) => c.group === course.group && c.grades.includes(course.grades[0])).length > 1);
  test.skip(!member, "no pack with two courses for one grade");
  await page.goto(`courses?grade=${member!.grades[0]}`);
  await expect(page.locator(`.catalog-group[data-group="${member!.group}"] .catalog-card`).first()).toBeVisible();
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

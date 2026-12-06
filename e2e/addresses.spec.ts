// The site's addresses, on a host that only has files: every screen opens by
// its own address under the sub-path and is found there, links stay inside
// it, and the page asks for nothing outside its origin.
import { coursePath, expect, findCard, heading, isQuestion, lessonPath, test } from "./support";

test("every screen opens by its address, and again after a reload", async ({ page, site, baseURL }) => {
  const lesson = site.lessons[0];
  const screens: [address: string, shows: () => Promise<void>][] = [
    ["", () => expect(heading(page)).toContainText("тренажёр для школьников")],
    ["courses", () => expect(heading(page)).toHaveText("Все курсы")],
    ["programs", () => expect(heading(page)).toHaveText("Программы")],
    ...site.index.programs.slice(0, 1).map((program): [string, () => Promise<void>] => [`program/${program.slug}`, () => expect(heading(page)).toHaveText(program.title)]),
    [coursePath(site), () => expect(heading(page)).toHaveText(site.course.title)],
    [lessonPath(site, lesson), () => expect(page.locator(".lesson-title-line")).toHaveText(lesson.title)],
    ["events", () => expect(heading(page)).toHaveText("События")],
    ["profile", () => expect(heading(page)).toHaveText("Мой профиль")],
    ["homestead", () => expect(heading(page)).toHaveText("Мой огород")],
    ["about", () => expect(heading(page)).toHaveText("Данные и лицензии")],
  ];
  for (const [address, shows] of screens) {
    const response = await page.goto(address);
    // Every address the site has is a file of its own, so the host finds it.
    expect(response?.status(), address).toBe(200);
    await shows();
    await page.reload();
    await shows();
    expect(page.url()).toBe(`${baseURL}${address}`);
  }
});

test("every address is named in its file as its screen names it in the tab", async ({ page, site, request, baseURL }) => {
  const lesson = site.lessons[0];
  const program = site.index.programs[0];
  const addresses = ["", "courses", "programs", ...(program ? [`program/${program.slug}`] : []), coursePath(site), lessonPath(site, lesson), "profile", "events", "homestead"];
  await page.goto("");
  // What a search engine or a messenger reads: the file of the address, before any script runs.
  const written: Record<string, { title: string; canonical: string | null; robots: string | null; picture: string | null }> = {};
  for (const address of addresses) {
    const html = await (await request.get(address)).text();
    written[address] = await page.evaluate((source) => {
      const file = new DOMParser().parseFromString(source, "text/html");
      const meta = (selector: string) => file.querySelector(selector)?.getAttribute("content") ?? null;
      return { title: file.title, canonical: file.querySelector('link[rel="canonical"]')?.getAttribute("href") ?? null, robots: meta('meta[name="robots"]'), picture: meta('meta[property="og:image"]') };
    }, html);
  }
  const titles = addresses.map((address) => written[address].title);
  expect(new Set(titles).size, titles.join(" | ")).toBe(titles.length);
  expect(written[coursePath(site)].title).toContain(site.course.title);
  expect(written[lessonPath(site, lesson)].title).toContain(lesson.title);
  // Each file names its own address, but for the visitor's own screen, which is kept out of search.
  for (const address of addresses) {
    expect(written[address].canonical, address).toBe(address === "profile" ? null : `${baseURL}${address}`);
    expect(written[address].robots, address).toBe(address === "profile" ? "noindex" : null);
  }

  // A shared link shows a picture: the course's own for the course and its lessons, the site's for the rest.
  for (const address of addresses) {
    const own = address.startsWith(coursePath(site)) ? `share/${site.course.slug}.png` : "share.png";
    expect(written[address].picture, address).toBe(address === "profile" ? null : `${baseURL}${own}`);
  }
  for (const picture of new Set(addresses.map((address) => written[address].picture).filter((url): url is string => !!url))) {
    const response = await request.get(picture);
    expect(response.status(), picture).toBe(200);
    expect(response.headers()["content-type"], picture).toBe("image/png");
  }

  // Moving between screens loads no file, so the tab's title is the screen's doing.
  const tab = (address: string) => expect.poll(() => page.title(), address).toBe(written[address].title);
  await tab("");
  await page.locator("#nav-courses").click();
  await tab("courses");
  await page.locator(`[data-course="${site.course.slug}"] a.course-title`).click();
  await tab(coursePath(site));
  await page.locator("#course-primary-start").click();
  await tab(lessonPath(site, lesson));
  await page.locator("#nav-profile").click();
  await tab("profile");
  await page.locator("#nav-events").click();
  await expect(page.getByRole("heading", { name: "События" })).toBeVisible();
  await tab("events");
  await expect(page.getByRole("link", { name: "Рейтинг" })).toHaveCount(0);
  await page.getByRole("link", { name: "Огород", exact: true }).click();
  await tab("homestead");
  await page.locator("#brand").click();
  await tab("");
  // The rest are opened by their address: the title is the file's and stays so once the screen is up.
  for (const address of ["programs", ...(program ? [`program/${program.slug}`] : [])]) {
    await page.goto(address);
    await expect(heading(page)).toBeVisible();
    await expect(page.locator("#app")).toHaveAttribute("aria-busy", "false");
    await tab(address);
  }
});

test("the sitemap lists the addresses a search engine may keep", async ({ request, site, baseURL }) => {
  const sitemap = await (await request.get("sitemap.xml")).text();
  const listed = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  const lessons = site.index.courses.reduce((n, course) => n + course.lessons, 0);
  // The index, the course list, the programs, the homestead, the events, «Данные и лицензии», then every program, course and lesson.
  expect(listed).toHaveLength(6 + site.index.programs.length + site.index.courses.length + lessons);
  expect(listed).toEqual(expect.arrayContaining([baseURL!, `${baseURL}courses`, `${baseURL}${coursePath(site)}`, `${baseURL}${lessonPath(site, site.lessons[0])}`]));
  expect(listed).not.toContain(`${baseURL}profile`);
  for (const address of listed.slice(0, 12)) expect((await request.get(address)).status(), address).toBe(200);
});

test("an address the site does not have says so and leads to the courses", async ({ page, site, baseURL }) => {
  const unusedCourses = ["course/no-such-course"];
  if (!site.index.courses.some((course) => course.slug === "index")) unusedCourses.push("course/index");
  // The last three are folders of the built site with no page of their own.
  for (const address of ["no/such/page", ...unusedCourses, "program/no-such-program", `${coursePath(site)}/lesson/no-such-lesson`, "course/no-such-course/lesson/none", "course", `${coursePath(site)}/lesson`, "program"]) {
    const response = await page.goto(address);
    // The host answers with its «not found» page, which is the site.
    expect(response?.status(), address).toBe(404);
    await expect(heading(page)).toHaveText("Такой страницы нет.");
    await expect(page).toHaveTitle(/^Страница не найдена/);
  }
  await page.getByRole("link", { name: "Ко всем курсам" }).click();
  await expect(page).toHaveURL(`${baseURL}courses`);
  await expect(heading(page)).toHaveText("Все курсы");
});

test("links lead from the index to a lesson and back, all inside the sub-path", async ({ page, site, baseURL }) => {
  const lesson = site.lessons[0];
  await page.goto("");
  await page.locator("#nav-courses").click();
  await expect(page).toHaveURL(`${baseURL}courses`);
  await page.locator(`[data-course="${site.course.slug}"] a.course-title`).click();
  await expect(page).toHaveURL(`${baseURL}${coursePath(site)}`);
  await page.locator("#course-primary-start").click();
  await expect(page).toHaveURL(`${baseURL}${lessonPath(site, lesson)}`);
  await page.locator("#to-course").click();
  await expect(page).toHaveURL(`${baseURL}${coursePath(site)}`);
  await page.locator("#nav-profile").click();
  await expect(page).toHaveURL(`${baseURL}profile`);
  await page.locator("#brand").click();
  await expect(page).toHaveURL(baseURL!);
  // The browser's Back goes through the same screens.
  await page.goBack();
  await expect(heading(page)).toHaveText("Мой профиль");
});

for (const chunkName of ["ProfileScreen", "dialog"]) {
  test(`secondary screen code loads on demand and a failed ${chunkName} download can be retried`, async ({ page }) => {
    const chunk = new RegExp(`/assets/${chunkName}-[^/]+\\.js$`);
    const requests: string[] = [];
    page.on("request", (request) => requests.push(request.url()));
    await page.goto("");
    await expect(heading(page)).toContainText("тренажёр для школьников");
    expect(requests.some((url) => chunk.test(url))).toBe(false);

    let unavailable = true;
    await page.route(chunk, (route) => unavailable ? route.fulfill({ status: 503, body: "" }) : route.continue());
    await page.locator("#nav-profile").click();
    await expect(heading(page)).toHaveText("Не удалось загрузить страницу.");
    await expect(heading(page)).toBeFocused();
    unavailable = false;
    await page.getByRole("button", { name: "Попробовать снова" }).click();
    await expect(heading(page)).toHaveText("Мой профиль");
  });
}

test("opening a course starts at the top and Back restores the catalog position", async ({ page }) => {
  await page.goto("courses");
  const link = page.locator(".catalog-card .course-title").last();
  await link.scrollIntoViewIfNeeded();
  const title = await link.innerText();
  const scrollY = () => page.evaluate(() => window.scrollY);
  const catalogPosition = await scrollY();
  expect(catalogPosition).toBeGreaterThan(0);

  await link.click();
  await expect(heading(page)).toHaveText(title);
  await expect(heading(page)).toBeInViewport();
  await expect.poll(scrollY).toBe(0);

  await page.goBack();
  await expect(heading(page)).toHaveText("Все курсы");
  await expect.poll(scrollY).toBeCloseTo(catalogPosition, 0);
});

test("moving to another screen puts focus on its heading, also when the screen has to load first", async ({ page, site }) => {
  await page.goto("");
  await page.locator("#nav-courses").click();
  await expect(heading(page)).toBeFocused();
  // The course is fetched on this click: its heading is not there yet when the screen changes.
  await page.locator(`[data-course="${site.course.slug}"] a.course-title`).click();
  await expect(heading(page)).toHaveText(site.course.title);
  await expect(heading(page)).toBeFocused();
  await page.locator("#course-primary-start").click();
  await expect(page.locator(".lesson-title-line")).toBeVisible();
  await expect(heading(page)).toBeFocused();

  await page.goto("course/no-such-course");
  await expect(heading(page)).toHaveText("Такой страницы нет.");
  await expect(heading(page)).toBeFocused();
});

test("the page asks for nothing outside its own address, and every picture it shows loads", async ({ page, site, baseURL }) => {
  const asked: string[] = [];
  const failed: string[] = [];
  page.on("request", (request) => asked.push(request.url()));
  page.on("response", (response) => {
    if (response.status() >= 400 && response.request().resourceType() !== "document") failed.push(`${response.status()} ${response.url()}`);
  });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  const pictured = site.lessons.find((lesson) => lesson.cards.some((card) => card.kind !== "drill" && card.body.includes("<img"))) ?? site.lessons[0];
  for (const address of ["", "courses", "programs", ...site.index.programs.slice(0, 1).map((program) => `program/${program.slug}`), coursePath(site), lessonPath(site, pictured), "profile"]) {
    await page.goto(address);
    await expect(page.locator("#app")).toBeVisible();
    await page.waitForLoadState("networkidle");
    const broken = await page.locator("img").evaluateAll((images: HTMLImageElement[]) => images.filter((img) => img.complete && img.naturalWidth === 0).map((img) => img.src));
    expect(broken, `pictures that did not load on «${address}»`).toEqual([]);
  }
  expect(asked.filter((url) => !url.startsWith(baseURL!) && !url.startsWith("data:") && !url.startsWith("blob:"))).toEqual([]);
  expect(failed).toEqual([]);
  expect(errors).toEqual([]);
});

test("a course's cover is shown in the course list", async ({ page, site }) => {
  test.skip(!site.course.cover, "the first course has no cover");
  await page.goto("courses");
  const cover = page.locator(`[data-course="${site.course.slug}"] .course-cover img`);
  await expect.poll(() => cover.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
});

test("the course outline loads without card bodies and opening a lesson loads only that lesson", async ({ page, site }) => {
  const requested: string[] = [];
  page.on("request", (request) => {
    const pathname = new URL(request.url()).pathname;
    if (pathname.includes("/content/lessons/")) requested.push(pathname);
  });
  await page.goto(coursePath(site));
  await expect(heading(page)).toHaveText(site.course.title);
  expect(requested).toEqual([]);
  const lesson = site.lessons[0];
  await page.locator("#course-primary-start").click();
  await expect(page.locator(".lesson-title-line")).toHaveText(lesson.title);
  expect(requested).toEqual([expect.stringContaining(`/content/lessons/${site.course.slug}/${lesson.slug}.json`)]);
});

test("missing or malformed data for a listed lesson can be repaired and retried", async ({ page, site }) => {
  const lesson = site.lessons[0];
  const file = `**/content/lessons/${site.course.slug}/${lesson.slug}.json`;
  await page.route(file, (route) => route.fulfill({ json: { ...lesson, cards: [null] } }), { times: 1 });
  await page.route(file, (route) => route.fulfill({ status: 404, body: "" }), { times: 1 });
  await page.goto(lessonPath(site, lesson));
  await expect(heading(page)).toHaveText("Не удалось загрузить страницу.");
  const malformed = page.waitForResponse((response) => response.url().endsWith(`/${lesson.slug}.json`) && response.ok());
  await page.getByRole("button", { name: "Попробовать снова" }).click();
  await malformed;
  await expect(heading(page)).toHaveText("Не удалось загрузить страницу.");
  await page.getByRole("button", { name: "Попробовать снова" }).click();
  await expect(page.locator(".lesson-title-line")).toHaveText(lesson.title);
});

test("the footer leads to «Данные и лицензии», and in a lesson reports the task shown", async ({ page, site }) => {
  await page.goto("courses");
  const footer = page.locator(".site-footer");
  await expect(footer.getByRole("link")).toHaveText(["Данные и лицензии", /Сообщить об ошибке/]);
  await footer.getByRole("link", { name: "Данные и лицензии" }).click();
  await expect(heading(page)).toHaveText("Данные и лицензии");
  await expect(page.getByRole("link", { name: "CC BY-NC-SA 4.0" })).toHaveAttribute("rel", "license");

  const { lesson, index } = findCard(site, isQuestion);
  await page.goto(lessonPath(site, lesson));
  for (let i = 0; i < index; i++) await page.locator("#primary-action").click();
  await expect(page.locator(".question-heading h1")).toBeVisible();
  const report = page.locator("#report-mistake");
  await expect.poll(async () => decodeURIComponent((await report.getAttribute("href")) ?? "")).toContain(`(${lesson.cards[index].id})`);
  // The lesson scrolls as a page: no box inside it has a scroll of its own, and the footer comes after the action bar.
  expect(await page.locator(".solving-scroll").evaluate((box) => box.scrollHeight - box.clientHeight)).toBe(0);
  const action = (await page.locator(".solving-action").boundingBox())!;
  const below = (await page.locator(".site-footer").boundingBox())!;
  expect(below.y).toBeGreaterThanOrEqual(action.y + action.height - 1);
});

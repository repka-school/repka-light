import fs from "node:fs";
import path from "node:path";
import type { Page } from "@playwright/test";
import { test, expect, goToCard, openLesson, findCard, isQuestion, rightLetters, answer, xpOf } from "../e2e/support";

const membership = (page: Page) => page.getByRole("switch", { name: "Участвовать в рейтинге" });
/** Turns the switch off through its question: «Выйти из рейтинга» for a named learner, «Не участвовать» before the name. */
async function stopTakingPart(page: Page, confirm: string) {
  await membership(page).click();
  await page.getByRole("dialog").getByRole("button", { name: confirm, exact: true }).click();
  await expect(membership(page)).not.toBeChecked();
}

test("Events shows both illustrated destinations side by side on a narrow phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("profile");
  await page.getByRole("link", { name: "События", exact: true }).click();
  const events = page.getByRole("navigation", { name: "События" });
  const tiles = events.getByRole("link");
  await expect(tiles).toHaveText(["Огород", "Рейтинг"]);
  const bounds = await tiles.evaluateAll((links) => links.map((link) => {
    const { top, left, right } = link.getBoundingClientRect();
    return { top, left, right };
  }));
  expect(bounds[0].top).toBe(bounds[1].top);
  expect(bounds[0].right).toBeLessThan(bounds[1].left);
  expect(bounds[1].right).toBeLessThanOrEqual(320);
  await expect.poll(() => events.locator("img").evaluateAll((images) => images.every((img) => img instanceof HTMLImageElement && img.naturalWidth > 0))).toBe(true);
  await events.getByRole("link", { name: "Огород" }).click();
  await expect(page).toHaveURL(/\/homestead$/);
  await expect(page.getByRole("heading", { name: "Мой огород", exact: true })).toBeVisible();
  await page.goBack();
  await events.getByRole("link", { name: "Рейтинг" }).click();
  await expect(page).toHaveURL(/\/leaderboard$/);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Рейтинг по опыту" })).toBeVisible();
});

test("the address printed by Wrangler opens the local leaderboard", async ({ page, request }) => {
  const api = "http://127.0.0.1:8787";
  await page.goto(api);
  await expect(page.getByRole("heading", { name: "Рейтинг по опыту" })).toBeVisible();
  await expect(page.locator(".board-rows li").filter({ hasText: "Ромашка" }).locator(".picture[data-avatar=bunny]")).toHaveAttribute("data-frame", "forest");
  for (const path of ["/repka-light", "/repka-light/"]) {
    const response = await request.get(api + path, { maxRedirects: 0 });
    expect(response.status()).toBe(302);
    expect(response.headers().location).toBe(page.url());
  }
  expect((await request.get(api + "/favicon.ico")).status()).toBe(204);
});

test("the date arrows show completed standings, shared medals and the way back", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("leaderboard");
  const calendar = page.getByRole("group", { name: "Выбор результатов" });
  const back = calendar.getByRole("button").first();
  const forward = calendar.getByRole("button").last();
  await expect(forward).toBeDisabled();
  await expect(page.getByRole("img", { name: "2-е место, Серебряная медаль" }).first()).toBeVisible();
  await back.click();
  await expect(back).toBeDisabled();
  await expect(calendar).toContainText("Вчера");
  await expect(calendar).toContainText("UTC");
  for (const nickname of ["Мята", "Ромашка"]) {
    const winner = page.getByRole("listitem").filter({ hasText: nickname });
    await expect(winner.getByRole("img", { name: "1-е место, Золотая медаль" })).toBeVisible();
  }
  // A shared first place has its gold medals and no winner's caption.
  await expect(page.locator(".board-winner")).toHaveCount(0);
  await expect(page.getByRole("img", { name: "3-е место, Бронзовая медаль" }).first()).toBeVisible();
  for (const [period, previous] of [["Неделя", "Прошлая неделя"], ["Месяц", "Прошлый месяц"]]) {
    await page.getByRole("button", { name: period, exact: true }).click();
    await expect(calendar).toContainText(previous);
    await expect(page.locator(".board-winner").first()).toBeVisible();
  }
  await forward.click();
  await expect(calendar).toContainText("Этот месяц");
  await expect(forward).toBeDisabled();
  await expect(page.locator(".board-winner")).toHaveCount(0);
  expect(await page.locator(".board-toolbar").evaluate(el => el.getBoundingClientRect().right)).toBeLessThanOrEqual(320);
});

test("new XP survives a lost acknowledgement and appears once in all three rankings", async ({ page, context, browser, site, request }) => {
  await page.goto("profile");
  await expect(page.getByRole("heading", { name: "Рейтинг по опыту" })).toHaveCount(0);
  await page.locator("#nickname").fill("Только локальное имя");
  await page.locator('label.picture-choice:has(input[value="kitten"])').click();
  await page.locator('label.picture-choice:has(input[value="sea"])').click();
  await page.getByRole("link", { name: "События", exact: true }).click();
  await expect(page.getByRole("link", { name: "Огород", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Рейтинг", exact: true }).click();
  await expect(page.getByText("Ромашка", { exact: true })).toBeVisible();
  // A learner takes part without asking: the board names them with their first XP.
  await expect(membership(page)).toBeChecked();
  let joins = 0;
  page.on("request", (req) => { if (req.url().endsWith("/join") && req.method() === "POST") joins++; });
  const pictureSent = page.waitForRequest((req) => req.url().endsWith("/picture") && req.method() === "POST");

  const { lesson, index, card } = findCard(site, isQuestion);
  if (!isQuestion(card)) throw new Error("expected a question");
  await openLesson(page, site, lesson);
  await goToCard(page, lesson, index);

  let submitted = 0;
  let event: string | undefined;
  await page.route("**/award", async (route) => {
    const response = await route.fetch();
    expect(response.status()).toBe(204);
    const sent = route.request().postDataJSON().event;
    if (submitted++) {
      expect(sent).toBe(event);
      await route.fulfill({ response });
    } else {
      event = sent;
      await route.abort("connectionreset");
    }
  });
  await context.setOffline(true);
  await answer(page, rightLetters(card));
  expect(submitted).toBe(0);
  expect(joins).toBe(0);
  await context.setOffline(false);
  await expect.poll(() => submitted).toBe(1);
  expect(joins).toBe(1);
  // A new document retries its durable queue even without another XP gain.
  await page.goto("leaderboard");
  await expect.poll(() => submitted).toBe(2);
  expect((await pictureSent).postDataJSON()).toEqual({ avatar: "kitten", frame: "sea", version: 1 });
  expect(joins).toBe(1);
  for (const period of ["День", "Неделя", "Месяц"]) {
    await page.getByRole("button", { name: period, exact: true }).click();
    await expect(page.locator(".board-self strong")).toHaveText(xpOf(card, "first") + " XP");
  }
  // The learner's own row carries their profile name; everyone else sees the board's name.
  await expect(page.locator(".board-self .board-name")).toHaveText("Только локальное имя (ты)");
  const nickname = (await page.locator("#board-membership-state").innerText()).match(/именем (.+ №\d+)\./)![1];
  const visitor = await browser.newPage();
  try {
    await visitor.goto("http://127.0.0.1:5175/leaderboard");
    const row = visitor.locator(".board-rows li").filter({ hasText: nickname });
    await expect(row.locator(".picture")).toHaveAttribute("data-avatar", "kitten");
    await expect(row.locator(".picture")).toHaveAttribute("data-frame", "sea");
    await expect(visitor.locator(".board-rows")).not.toContainText("Только локальное имя");

    await page.locator("#nav-profile").click();
    await expect(page.locator("#nickname")).toBeVisible();
    await context.setOffline(true);
    await page.locator('label.picture-choice:has(input[value="bunny"])').click();
    await page.locator('label.picture-choice:has(input[value="forest"])').click();
    const updated = page.waitForResponse((response) => response.url().endsWith("/picture") && response.status() === 204);
    await context.setOffline(false);
    await updated;
    for (const period of ["Неделя", "Месяц", "День"]) {
      await visitor.getByRole("button", { name: period, exact: true }).click();
      await expect(row.locator(".picture")).toHaveAttribute("data-avatar", "bunny");
      await expect(row.locator(".picture")).toHaveAttribute("data-frame", "forest");
      await expect(row.locator("strong")).toHaveText(xpOf(card, "first") + " XP");
    }
  } finally {
    await visitor.close();
  }
  await page.goto("leaderboard");
  await stopTakingPart(page, "Выйти из рейтинга");
  const board = await request.get("http://127.0.0.1:8787/board?period=week");
  expect((await board.json()).entries.map((row: { nickname: string }) => row.nickname)).not.toContain(nickname);
});

test("the Worker checks the site origin, token and per-card XP limit", async ({ request, site }) => {
  const api = "http://127.0.0.1:8787";
  const origin = "http://127.0.0.1:5175";
  expect((await request.post(api + "/join", { headers: { Origin: "http://localhost:5173" } })).status()).toBe(403);
  const joined = await request.post(api + "/join", { headers: { Origin: origin }, data: { nickname: "Произвольное имя" } });
  expect(joined.status()).toBe(201);
  const { token, nickname } = await joined.json();
  expect(nickname).toMatch(/^(Клевер|Укроп|Базилик|Росток|Щавель|Тимьян) №\d+$/);
  const headers = { Origin: origin, Authorization: "Bearer " + token };
  const { card } = findCard(site, isQuestion);
  if (!isQuestion(card)) throw new Error("expected a question");
  const award = { event: crypto.randomUUID(), card: card.id, xp: xpOf(card, "first") };
  const standing = async () => (await request.get(api + "/standing?period=day", { headers })).json();
  try {
    expect((await request.post(api + "/award", { headers: { Origin: origin }, data: award })).status()).toBe(401);
    expect((await request.get(api + "/standing?period=day", { headers: { Origin: origin } })).status()).toBe(401);
    expect((await request.post(api + "/award", { headers, data: { ...award, xp: award.xp + 1 } })).status()).toBe(400);
    expect((await request.post(api + "/award", { headers, data: { ...award, card: "missing" } })).status()).toBe(409);
    expect((await request.post(api + "/picture", { headers, data: { avatar: "free text", frame: "none", version: 1 } })).status()).toBe(409);
    expect((await request.post(api + "/picture", { headers, data: { avatar: null, frame: "free text", version: 1 } })).status()).toBe(409);
    expect((await request.post(api + "/picture", { headers, data: { avatar: 7, frame: "none", version: 1 } })).status()).toBe(400);
    expect(await standing()).toEqual({ xp: 0, place: null });

    // A card pays its XP once, however many events claim it.
    for (let claim = 0; claim < 3; claim++) {
      expect((await request.post(api + "/award", { headers, data: { ...award, event: crypto.randomUUID() } })).status()).toBe(204);
    }
    const first = await standing();
    expect(first.xp).toBe(award.xp);
    expect(first.place).toBeGreaterThan([15, 8, 3].filter((xp) => xp > award.xp).length);

    // A second-try half and its later improvement add up to the card's XP and no more.
    const next = site.lessons.flatMap((lesson) => lesson.cards).filter(isQuestion).find((other) => other.id !== card.id && xpOf(other, "first") % 2 === 0)!;
    const half = xpOf(next, "first") / 2;
    for (let claim = 0; claim < 3; claim++) {
      expect((await request.post(api + "/award", { headers, data: { event: crypto.randomUUID(), card: next.id, xp: half } })).status()).toBe(204);
    }
    expect((await standing()).xp).toBe(award.xp + 2 * half);

    // A timed game pays at most two games' rounds in one UTC day.
    const [game, rounds] = Object.entries<number>(JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "limits.json"), "utf8")).drills)[0];
    for (let claim = 0; claim < 3; claim++) {
      expect((await request.post(api + "/award", { headers, data: { event: crypto.randomUUID(), card: game, xp: rounds - 1 } })).status()).toBe(204);
    }
    expect((await request.post(api + "/award", { headers, data: { event: crypto.randomUUID(), card: game, xp: rounds + 1 } })).status()).toBe(400);
    expect((await standing()).xp).toBe(award.xp + 2 * half + 2 * rounds);
  } finally {
    expect((await request.post(api + "/leave", { headers })).status()).toBe(204);
  }
});

test("a learner who declines sends nothing, and takes part again with the next XP", async ({ page, site }) => {
  const calls: string[] = [];
  page.on("request", (req) => { if (req.method() === "POST" && req.url().startsWith("http://127.0.0.1:8787/")) calls.push(new URL(req.url()).pathname); });
  await page.goto("leaderboard");
  // One tap does not opt out: the switch asks first, and «Остаться» changes nothing.
  await membership(page).click();
  await expect(page.getByRole("dialog")).toContainText("Не участвовать в рейтинге?");
  await page.getByRole("dialog").getByRole("button", { name: "Остаться", exact: true }).click();
  await expect(membership(page)).toBeChecked();
  await expect(membership(page)).toBeFocused();
  await stopTakingPart(page, "Не участвовать");
  const first = findCard(site, isQuestion);
  const second = findCard(site, (card) => isQuestion(card) && card.id !== first.card.id && xpOf(card, "first") > 0);
  if (!isQuestion(first.card) || !isQuestion(second.card)) throw new Error("expected two questions");
  await openLesson(page, site, first.lesson);
  await goToCard(page, first.lesson, first.index);
  await answer(page, rightLetters(first.card));
  // The choice outlives the visit, and the XP earned under it is never sent.
  await page.goto("leaderboard");
  await expect(membership(page)).not.toBeChecked();
  await expect(page.locator(".board-self")).toHaveCount(0);
  expect(calls).toEqual([]);
  // Taking part again loses nothing, so it asks nothing.
  await membership(page).click();
  await expect(membership(page)).toBeChecked();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(calls).toEqual([]);
  try {
    const sent = page.waitForResponse((response) => response.url().endsWith("/award") && response.status() === 204);
    await openLesson(page, site, second.lesson);
    await goToCard(page, second.lesson, second.index);
    await answer(page, rightLetters(second.card));
    await sent;
    expect(calls.slice(0, 2)).toEqual(["/join", "/award"]);
    await page.goto("leaderboard");
    await expect(page.locator(".board-self strong")).toHaveText(xpOf(second.card, "first") + " XP");
  } finally {
    await page.goto("leaderboard");
    await stopTakingPart(page, "Выйти из рейтинга");
  }
});

test("a member below the listed rows sees their own place, and an award for an unknown card waits", async ({ page, site }) => {
  await page.goto("leaderboard");
  try {
    const { lesson, index, card } = findCard(site, isQuestion);
    if (!isQuestion(card)) throw new Error("expected a question");
    let refused = 0;
    // The demo's save has its own key when it runs with a preview level.
    const pending = () => page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((key) => key.startsWith("repka-light.v1"))!)!).board.pending);
    await page.route("**/award", (route) => (refused++ ? route.continue() : route.fulfill({ status: 409, headers: { "Access-Control-Allow-Origin": "http://127.0.0.1:5175" } })));
    await openLesson(page, site, lesson);
    await goToCard(page, lesson, index);
    await answer(page, rightLetters(card));
    await expect.poll(() => refused).toBe(1);
    await expect.poll(async () => (await pending()).map((award: { held?: string }) => award.held)).toEqual([new Date().toISOString().slice(0, 10)]);

    // The next visit sends it again, and the board now knows the card.
    const sent = page.waitForResponse((response) => response.url().endsWith("/award") && response.status() === 204);
    await page.goto("leaderboard");
    await sent;
    await expect.poll(pending).toEqual([]);

    // A board whose listed rows do not reach this learner.
    await page.route("**/board?*", async (route) => {
      const response = await route.fetch();
      const board = await response.json();
      await route.fulfill({ response, json: { ...board, entries: board.entries.filter((entry: { nickname: string }) => /^(Ромашка|Мята|Лаванда)$/.test(entry.nickname)) } });
    });
    await page.reload();
    const own = page.locator(".board-rows li").last();
    await expect(own).toHaveClass(/board-own/);
    await expect(own).toContainText("(ты)");
    await expect(own.locator("strong")).toHaveText(xpOf(card, "first") + " XP");
    await expect(page.locator(".board-rows li")).toHaveCount(4);
  } finally {
    await page.unrouteAll({ behavior: "ignoreErrors" });
    await page.goto("leaderboard");
    await stopTakingPart(page, "Выйти из рейтинга");
  }
});

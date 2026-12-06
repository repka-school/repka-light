import type { Page } from "@playwright/test";
import { expect, openLesson, passLesson, STORAGE_KEY, summary, test } from "./support";
import { levelStart } from "../src/store/xp";
import { weatherAt } from "../src/homestead/weather";

/** A saved state with experience to spend; the experience is under a course of no name, which the homestead counts all the same. */
const earned = (xp: number, homestead?: object) => JSON.stringify({ version: 2, profile: { name: "", avatar: null, frame: "none" }, courses: { earned: { xp: { task: xp } } }, homestead });
/**
 * A garden with everything in it, as one saved before the levels gave things
 * one by one: the whole ground, every thing open, and a spare bed, two
 * bushes, a hen and the birdhouse in stock.
 */
const settledGarden = {
  spent: 0,
  seeds: { common: 1 },
  things: [
    ["house", 1, 1], ["barn", 6, 1], ...Array.from({ length: 10 }, (_, x) => ["fence", x, 0]),
    ["tree", 9, 3], ["tree", 1, 8], ["bush", 3, 3], ["bush", 4, 3], ["bush", 8, 8], ["bush", 6, 10],
    ["cat", 4, 7], ["dog", 7, 5], ["cow", 10, 3], ["chicken", 6, 4], ["chicken", 8, 5], ["pond", 8, 9],
    ["bed", 2, 5], ["bed", 3, 5], ["bed", 4, 5],
  ],
  harvest: {},
};
/** Starts the page with a saved state, unless one is already there: a reload keeps what the test did. */
const startWith = (page: Page, state: string) => page.addInitScript(([key, value]) => localStorage.getItem(key) ?? localStorage.setItem(key, value), [STORAGE_KEY, state]);
/** Starts the page with the settled garden and some experience. */
const settle = (page: Page, xp = 0) => startWith(page, earned(xp, settledGarden));
/** How far down the page an element starts, wherever the page is scrolled to. */
const topOf = (el: Element) => el.getBoundingClientRect().top + window.scrollY;

test("the free seed leads to planting, then to a lesson when growth needs experience", async ({ page }) => {
  await settle(page);
  await page.goto("homestead");
  await page.getByRole("button", { name: "Посадить первое семечко" }).click();
  const grid = page.getByRole("grid");
  await expect(grid).toBeFocused();
  await expect(grid.locator('[data-thing="bed"].is-target')).toHaveCount(3);
  await grid.press("Enter");
  await expect(page.locator("#homestead-card-title")).toHaveText("обычная репка, посажено");
  await page.getByRole("link", { name: "К заданиям" }).click();
  await expect(page).toHaveURL(/\/courses$/);
});

test("ripening the last crop with the tray leads straight to harvesting", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await settle(page, 150);
  await page.goto("homestead");
  await page.getByRole("button", { name: "Посадить первое семечко" }).click();
  const grid = page.getByRole("grid");
  await grid.press("Enter");
  await page.locator("#homestead-card-close").click();
  await page.locator("#homestead-tray-grow").click();
  for (let i = 0; i < 10; i++) await grid.press("Enter");
  await expect(page.locator("#homestead-tray-grow")).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "Собрать в урожай" }).click();
  await expect(page.locator(".homestead-burst-gather")).toBeVisible();
  await expect(page.locator(".homestead-card")).toContainText("Репка собрана");
  await expect(page.locator(".homestead-harvest")).toContainText("Собрано: 1 репка");
});

test("a bed is planted, grown, gathered and planted again from its own card, which stays on the screen", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await settle(page, 200);
  await page.goto("homestead");
  const title = page.locator("#homestead-card-title");
  const plant = page.getByRole("button", { name: "Посадить обычное семечко" });
  // The cursor starts on the first bed.
  await page.getByRole("grid").press("Enter");
  await expect(title).toHaveText("Грядка");
  await expect(plant).toBeInViewport({ ratio: 1 });
  await plant.click();
  await expect(title).toHaveText("обычная репка, посажено");
  const grow = page.getByRole("button", { name: "Растить +50" });
  await expect(grow).toBeInViewport({ ratio: 1 });
  await grow.click();
  await grow.click();
  await expect(title).toHaveText("обычная репка, созрела");
  const gather = page.getByRole("button", { name: "Собрать в урожай" });
  await expect(gather).toBeInViewport({ ratio: 1 });
  await gather.click();
  await expect(page.locator(".homestead-harvest")).toContainText("Собрано: 1 репка");
  // The bed is empty again and no seed is left: its card leads to the seeds, and comes back when they are closed.
  await expect(title).toHaveText("Грядка");
  await expect(plant).toHaveCount(0);
  await page.locator("#homestead-card-seeds").click();
  await expect(page.locator("#homestead-chooser-title")).toBeFocused();
  await page.locator("#homestead-buy-common").click();
  // «Купить» ignores a double tap's second tap for half a second.
  await page.waitForTimeout(600);
  await page.locator("#homestead-buy-confirm-common").click();
  await expect(page.locator("#homestead-tray-seed-common")).toBeVisible();
  await page.locator("#homestead-chooser-close").click();
  await expect(title).toHaveText("Грядка");
  await expect(plant).toBeFocused();
  await plant.click();
  await expect(title).toHaveText("обычная репка, посажено");
});

test("the tray holds only what is in stock and stays in its place when a tool is picked up", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await settle(page);
  await page.goto("homestead");
  await expect(page.getByRole("gridcell")).toHaveCount(144);
  const tray = page.getByRole("group", { name: "Опыт, семечки и склад" });
  const tools = () => tray.getByRole("button").evaluateAll((buttons) => buttons.map((button) => button.id.replace("homestead-tray-", "")));
  expect(await tools()).toEqual(["grow", "seed-common", "chooser", "bed", "bush", "chicken", "birdhouse"]);
  const before = await tray.evaluate(topOf);
  await page.locator("#homestead-tray-bed").click();
  await expect(page.locator(".homestead-mode")).toContainText("Ставим грядку.");
  expect(await tray.evaluate(topOf)).toBe(before);
  // The last bed goes onto the ground: it is no tool any more.
  const grid = page.getByRole("grid");
  await grid.press("ArrowDown");
  await grid.press("Enter");
  expect(await tools()).toEqual(["grow", "seed-common", "chooser", "bush", "chicken", "birdhouse"]);
});

test("a card never lies over the button the keyboard is on", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await settle(page);
  await page.goto("homestead");
  await page.getByRole("grid").press("Enter");
  await expect(page.locator("#homestead-card-title")).toHaveText("Грядка");
  /** Whether the focused element is the topmost thing at its own centre. */
  const inSight = () =>
    page.evaluate(() => {
      const el = document.activeElement!;
      const box = el.getBoundingClientRect();
      const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      return !!top && el.contains(top);
    });
  // From the scene by its buttons and the card to the tray's last tool.
  const seen: string[] = [];
  for (let presses = 0; presses < 30 && seen.at(-1) !== "homestead-tray-birdhouse"; presses++) {
    await page.keyboard.press("Tab");
    seen.push(await page.evaluate(() => document.activeElement!.id));
    expect(await inSight(), `${seen.at(-1)} is in sight`).toBe(true);
  }
  expect(seen).toContain("homestead-plant");
  expect(seen.at(-1)).toBe("homestead-tray-birdhouse");
});

test("a wide page shows the whole tray without scrolling it sideways @desktop", async ({ page }) => {
  await settle(page);
  await page.goto("homestead");
  await expect(page.getByRole("gridcell")).toHaveCount(144);
  const tray = page.getByRole("group", { name: "Опыт, семечки и склад" });
  // Everything goes to stock, so the tray holds a tool for every kind.
  for (let left = await page.locator("[data-thing]").count(); left > 0; left--) {
    await page.locator("[data-thing]").first().dispatchEvent("click");
    await page.getByRole("button", { name: "Убрать на склад" }).click();
    await expect(page.locator("[data-thing]")).toHaveCount(left - 1);
  }
  await expect(tray.getByRole("button")).toHaveCount(15);
  expect(await tray.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test("pollinators and livestock shelter during a passing shower with reduced motion", async ({ page }) => {
  // Start at a period boundary, before its shower, and advance the browser clock.
  const start = new Date("2026-11-20T10:00:00Z");
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { start: shower, end } = weatherAt(+start);
  await page.clock.install({ time: start });
  await settle(page);
  await page.goto("homestead");
  await expect(page.getByRole("gridcell")).toHaveCount(144);
  await expect(page.locator(".homestead-butterfly svg").first()).toBeVisible();
  await expect(page.locator(".homestead-bee svg").first()).toBeVisible();
  const pets = page.locator(".roaming-pet");
  const livestock = page.locator(".roaming-livestock > svg:visible");
  await expect(livestock).toHaveCount(3);
  const positions = () => pets.evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).transform));
  const yard = await positions();
  const insects = page.locator(".homestead-insect");
  const opacities = () => insects.evaluateAll((nodes) => nodes.map((node) => Number(getComputedStyle(node).opacity)));
  const yardInsectOpacities = await opacities();
  await page.clock.pauseAt(new Date(shower));
  await page.clock.fastForward(4000);
  const partlyVisible = async () => (await opacities()).some((opacity) => opacity > 0 && opacity < 1);
  await expect.poll(partlyVisible).toBe(true);
  expect(new Set(await opacities()).size).toBeGreaterThan(1);
  await page.clock.fastForward(6000);
  await expect.poll(opacities).toEqual(yardInsectOpacities.map(() => 0));
  await expect(livestock).toHaveCount(0);
  await expect.poll(async () => (await positions()).every((position, i) => position !== yard[i])).toBe(true);
  const sheltered = await positions();
  expect(sheltered).toHaveLength(2);
  await page.clock.resume();
  await page.reload();
  await expect(page.locator(".homestead-rain")).toBeVisible();
  await expect(livestock).toHaveCount(0);
  await expect(page.locator("[data-thing=pond] .pond-bird")).toHaveCount(3);
  expect(await positions()).toEqual(sheltered);
  await page.clock.pauseAt(new Date(end - 7000));
  await expect.poll(partlyVisible).toBe(true);
  await page.clock.fastForward(7000);
  await expect(page.locator(".homestead-rain")).toHaveCount(0);
  await expect(livestock).toHaveCount(3);
  await expect.poll(positions).toEqual(yard);
  await expect.poll(opacities).toEqual(yardInsectOpacities);
  await expect(page.locator(".homestead-butterfly svg").first()).toBeVisible();
  await expect(page.locator(".homestead-bee svg").first()).toBeVisible();
});

test("the cat and hens roam while the cow grazes, and the animals walk to shelter for rain @desktop", async ({ page }) => {
  test.setTimeout(65_000);
  const morning = +new Date("2026-11-20T10:00:00Z");
  const shower = weatherAt(morning).next;
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.install({ time: new Date(morning) });
  await page.addInitScript(() => { Math.random = () => .35; });
  await settle(page);
  await page.goto("homestead");
  const cat = page.locator('.roaming-pet[data-pet="cat"]');
  const cow = page.locator('.roaming-livestock[data-thing="cow"]');
  const hens = page.locator('.roaming-livestock[data-thing="chicken"]');
  const henTiles = () => hens.evaluateAll((birds) => birds.map((bird) => bird.getAttribute("data-tile")));
  await expect(cat).toHaveAttribute("data-tile", "4,7");
  const yard = await henTiles();
  await page.getByRole("button", { name: "Показать всё" }).click();
  await page.clock.pauseAt(new Date(morning + 8000));
  await page.clock.runFor(13500);
  await expect(cat).not.toHaveAttribute("data-tile", "4,7");
  expect(await henTiles()).not.toEqual(yard);
  await expect(cow).toHaveAttribute("data-tile", "10,3");
  await expect(cow).not.toHaveAttribute("data-walking");
  await cat.locator("circle.p-cat").click();
  await expect(page.locator("#homestead-card-title")).toHaveText("Кот");
  await page.clock.fastForward(shower - morning - 21500);
  await expect(page.locator(".homestead-rain")).toBeVisible();
  // They can take different paths to the two barn doorsteps as the others move.
  for (let seconds = 0; seconds < 32 && await page.locator("[data-sheltered]").count() < 5; seconds += 4) {
    await page.clock.runFor(4000);
  }
  await expect(page.locator(".roaming-pet[data-sheltered]")).toHaveCount(2);
  await expect(page.locator(".roaming-livestock[data-sheltered]")).toHaveCount(3);
  await expect(cow.locator("svg")).toBeHidden();
  await page.clock.pauseAt(new Date(weatherAt(morning).end));
  await page.clock.runFor(16000);
  await expect(page.locator('.roaming-livestock > svg:visible')).toHaveCount(3);
  await expect(cow).toHaveAttribute("data-tile", "10,3");
});

test("moving an occupied barn in the rain keeps its animals inside until they leave through the new door", async ({ page }) => {
  const { start, end } = weatherAt(+new Date("2026-11-20T10:00:00Z"));
  await page.clock.install({ time: new Date(start + 3000) });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await settle(page);
  await page.goto("homestead");
  const grid = page.getByRole("grid");
  const inside = grid.locator(".roaming-livestock[data-sheltered]");
  await expect(inside).toHaveCount(3);
  // Record every emergence, including a brief flash that could be over before the next assertion.
  const departures = await grid.evaluateHandle((scene) => {
    const tiles: (string | null)[] = [];
    new MutationObserver((changes) => {
      for (const change of changes) {
        const animal = change.target as HTMLElement;
        if (change.oldValue !== null && animal.matches(".roaming-livestock")) tiles.push(animal.getAttribute("data-tile"));
      }
    }).observe(scene, { subtree: true, attributes: true, attributeFilter: ["data-sheltered"], attributeOldValue: true });
    return tiles;
  });

  // Move the starter barn from (6,1) to (3,8) using the garden controls.
  for (let i = 0; i < 4; i++) await grid.press("ArrowRight");
  for (let i = 0; i < 4; i++) await grid.press("ArrowUp");
  await grid.press("Enter");
  await expect(page.locator("#homestead-card-title")).toHaveText("Сарай");
  await page.getByRole("button", { name: "Передвинуть" }).click();
  for (let i = 0; i < 3; i++) await grid.press("ArrowLeft");
  for (let i = 0; i < 7; i++) await grid.press("ArrowDown");
  await grid.press("Enter");
  await expect(grid.locator("#homestead-tile-3-8")).toHaveAttribute("aria-label", /Сарай/);
  await page.clock.runFor(1200);
  await expect(inside).toHaveCount(3);
  await expect(grid.locator(".roaming-livestock > svg:visible")).toHaveCount(0);
  expect(await departures.jsonValue()).toEqual([]);

  await page.clock.pauseAt(new Date(end));
  for (let seconds = 0; seconds < 10 && await inside.count(); seconds += 2) await page.clock.runFor(2000);
  await expect(grid.locator(".roaming-livestock > svg:visible")).toHaveCount(3);
  expect(await departures.jsonValue()).toEqual(Array(3).fill(expect.stringMatching(/^5,[89]$/)));
});

test("both illustrated pets swing diagonal leg pairs and sit for reduced motion", async ({ page }) => {
  const morning = new Date("2026-11-20T10:00:00Z");
  await page.clock.install({ time: morning });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => { Math.random = () => .35; });
  await settle(page);
  await page.goto("homestead");
  await expect(page.locator(".roaming-pet svg")).toHaveCount(2);
  await page.clock.pauseAt(new Date(+morning + 8000));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  // The page hears of the change a moment later, and the pets set off only then: the clock waits for it.
  await page.evaluate(() => new Promise<void>((heard) => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    if (reduced.matches) reduced.addEventListener("change", () => heard(), { once: true });
    else heard();
  }));

  for (const kind of ["cat", "dog"]) {
    const pet = page.locator(`.roaming-pet[data-pet="${kind}"]`);
    // Each pet sets off after its own wait and sits again at the end of its walk, so the
    // clock moves in short steps until this one is on its way, rather than by a fixed time
    // that may land just after the walk is over.
    for (let ms = 0; ms < 15000 && !(await pet.getAttribute("data-walking")); ms += 250) await page.clock.runFor(250);
    await expect(pet).toHaveAttribute("data-walking", "true");
    await expect(pet.locator(".p-leg")).toHaveCount(4);
    const angles = await pet.locator(".p-leg").evaluateAll((legs) => {
      const animations = legs.map((leg) => leg.getAnimations()[0]);
      return [0, 320].map((time) => {
        for (const animation of animations) {
          animation.pause();
          animation.currentTime = time;
        }
        return legs.map((leg) => Math.sign(new DOMMatrix(getComputedStyle(leg).transform).b));
      });
    });
    expect(angles).toEqual([[-1, 1, 1, -1], [1, -1, -1, 1]]);
  }

  // Each diagonal pair lifts together while all four upper joints stay attached to the torso.
  const gait = await page.locator('.roaming-pet[data-pet="dog"]').evaluate((dog) => {
    const torso = dog.querySelector<SVGPathElement>(".p-dog-torso")!;
    const legs = [...dog.querySelectorAll<SVGGElement>(".p-dog-leg")];
    return [160, 480].map((time) => legs.map((leg) => {
      const paw = leg.querySelector<SVGPathElement>(".p-paw")!;
      for (const joint of [leg, paw]) {
        const animation = joint.getAnimations()[0];
        animation.pause();
        animation.currentTime = time;
      }
      const pivot = new DOMPoint().matrixTransform(leg.getCTM()!).matrixTransform(torso.getCTM()!.inverse());
      return { attached: torso.isPointInFill(pivot), lifted: Math.abs(new DOMMatrix(getComputedStyle(paw).transform).b) > 0.2 };
    }));
  });
  expect(gait.flat().every((leg) => leg.attached)).toBe(true);
  expect(gait.map((pose) => pose.map((leg) => leg.lifted))).toEqual([[false, true, true, false], [true, false, false, true]]);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".roaming-pet .p-leg")).toHaveCount(0);
  await expect(page.locator(".roaming-pet .p-tail")).toHaveCount(2);
  for (const tail of await page.locator(".roaming-pet .p-tail").all()) {
    await expect(tail).toHaveCSS("animation-name", "none");
  }
});

test("the illustrated duck family swims and pauses for reduced motion", async ({ page }) => {
  const morning = new Date("2026-11-20T10:00:00Z");
  await page.clock.install({ time: morning });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await settle(page);
  await page.goto("homestead");
  const pond = page.locator('[data-thing="pond"]');
  const ducks = pond.locator("svg .pond-bird");
  await expect(ducks).toHaveCount(3);
  for (const duck of await ducks.all()) await expect(duck).toBeVisible();
  await expect(pond.locator("svg .pond-wake")).toHaveCount(3);
  await expect(pond.locator("canvas")).toHaveCount(0);
  const positions = () => pond.locator(".pond-bird, .pond-wake").evaluateAll((nodes) =>
    nodes.map((node) => node.getAttribute("transform")),
  );
  // WebKit can deliver the preference change after emulateMedia resolves.
  // Wait for that event before advancing the animation's clock.
  async function changeMotion(reducedMotion: "reduce" | "no-preference") {
    await Promise.all([
      page.evaluate((value) => {
        const media = matchMedia(`(prefers-reduced-motion: ${value})`);
        if (media.matches) return;
        return new Promise<void>((resolve) => media.addEventListener("change", () => resolve(), { once: true }));
      }, reducedMotion),
      page.emulateMedia({ reducedMotion }),
    ]);
  }
  await page.clock.pauseAt(new Date(+morning + 1000));
  const still = await positions();
  await page.clock.runFor(600);
  expect(await positions()).toEqual(still);

  await changeMotion("no-preference");
  await page.clock.runFor(600);
  expect((await positions()).every((position, index) => position !== still[index])).toBe(true);

  await changeMotion("reduce");
  await page.clock.runFor(100);
  const paused = await positions();
  await page.clock.runFor(600);
  expect(await positions()).toEqual(paused);
});

test("stocked animals, bushes and the duck pond return to the garden", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-11-20T10:00:00Z"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await settle(page);
  await page.goto("homestead");
  const grid = page.getByRole("grid");
  for (const [kind, name, shape] of [["cat", "Кот", "circle.p-cat"], ["dog", "Пёс", ".p-dog"], ["bush", "Куст", ".g-berry"], ["cow", "Корова", ".cow-head ellipse"], ["chicken", "Курица", ".hen-body circle"], ["pond", "Пруд с утками", "path[fill^=url]"]]) {
    await page.getByRole("button", { name: "Показать всё" }).click();
    await expect(page.locator(".homestead-pan")).toBeHidden();
    const items = page.locator(`[data-thing="${kind}"]`);
    const count = await items.count();
    // A tap on the actual drawing selects the item, including on a touch screen.
    const drawing = kind === "cat" || kind === "dog" ? page.locator(`.roaming-pet[data-pet="${kind}"]`) : items.first();
    const shapeBox = await drawing.locator(shape).first().boundingBox();
    if (!shapeBox) throw new Error(`Missing drawing for ${kind}`);
    await page.mouse.click(shapeBox.x + shapeBox.width / 2, shapeBox.y + shapeBox.height / 2);
    await expect(page.locator("#homestead-card-title")).toHaveText(name);
    await page.getByRole("button", { name: "Убрать на склад" }).click();
    await expect(items).toHaveCount(count - 1);
    await page.reload();
    await expect(items).toHaveCount(count - 1);
    await page.locator(`#homestead-tray-${kind}`).click();
    // From the first bed (2,5), place each item at (0,9), then put it away.
    await grid.press("ArrowLeft");
    await grid.press("ArrowLeft");
    for (let i = 0; i < 4; i++) await grid.press("ArrowDown");
    await grid.press("Enter");
    await expect(items).toHaveCount(count);
    await grid.press("Enter");
    await page.getByRole("button", { name: "Убрать на склад" }).click();
  }
});

test("the birdhouse stays out of sight below its level, even with practice days counted earlier", async ({ page }) => {
  await startWith(page, JSON.stringify({ ...JSON.parse(earned(250)), practiceDays: { "2026-03-01": true, "2026-03-02": true } }));
  await page.goto("homestead#birdhouse");
  await expect(page.getByRole("gridcell")).toHaveCount(36);
  await expect(page.locator(".homestead-growth li").first()).toContainText("Уровень 4");
  await expect(page.locator("#birdhouse")).toHaveCount(0);
  await expect(page.locator("#homestead-tray-birdhouse")).toHaveCount(0);
  await expect(page.getByText("Скворечник")).toHaveCount(0);
});

test("a first garden is small, and the levels and the land open by degrees", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("homestead");
  await expect(page.getByRole("gridcell")).toHaveCount(36);
  await expect(page.locator("[data-thing]")).toHaveCount(3);
  const tray = page.getByRole("group", { name: "Опыт, семечки и склад" });
  const tools = () => tray.getByRole("button").evaluateAll((buttons) => buttons.map((button) => button.id.replace("homestead-tray-", "")));
  expect(await tools()).toEqual(["grow", "seed-common", "chooser", "land"]);
  const next = page.locator(".homestead-growth li");
  await expect(next).toHaveCount(3);
  await expect(next.first()).toHaveText("Уровень 2дерево");
  // No birdhouse yet: neither its panel nor its tool.
  await expect(page.locator("#birdhouse")).toHaveCount(0);
  // The plot is not on sale at this level: its card says from which one, and leads to the tasks.
  await page.locator("#homestead-tray-land").click();
  await expect(page.locator("#homestead-land-title")).toBeFocused();
  await expect(page.locator(".homestead-land-card")).toContainText("на 5 уровне");
  await expect(page.locator("#homestead-expand")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.locator("#homestead-tray-land")).toBeFocused();
});

test("a level gives its things to the tray, and the ground grows for experience", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  // Level 7 and 20 experience over it: enough for the first plot, not for a second.
  await startWith(page, earned(levelStart(7) + 20));
  await page.goto("homestead");
  await expect(page.getByRole("gridcell")).toHaveCount(36);
  const tray = page.getByRole("group", { name: "Опыт, семечки и склад" });
  const tools = () => tray.getByRole("button").evaluateAll((buttons) => buttons.map((button) => button.id.replace("homestead-tray-", "")));
  expect(await tools()).toEqual(["grow", "seed-common", "chooser", "land", "bed", "fence", "bush", "tree", "barn"]);
  // The tree goes onto the ground from the tray; none is left there.
  await page.locator("#homestead-tray-tree").click();
  const grid = page.getByRole("grid");
  await grid.press("ArrowDown");
  await grid.press("Enter");
  await expect(page.locator('[data-thing="tree"]')).toHaveCount(1);
  expect(await tools()).not.toContain("tree");
  // A tap on the signpost opens the plot's card, as the tray's button does.
  await page.locator(".homestead-sign").click();
  const expand = page.getByRole("button", { name: "Расширить за 400 опыта" });
  await expect(page.locator(".homestead-land-card")).toContainText("Свободно: 650 опыта");
  // «Расширить» ignores a double tap's second tap for half a second.
  await page.waitForTimeout(600);
  await expand.click();
  await expect(page.getByRole("gridcell")).toHaveCount(64);
  await expect(grid).toBeFocused();
  await expect(page.locator(".homestead-land-card")).toHaveCount(0);
  await expect(page.locator("#homestead-tray-grow")).toContainText("250 опыта");
  await expect(page.locator("#homestead-tray-land")).toContainText("с 12 уровня");
  // The larger ground takes a thing where there was none before, and all of it is kept.
  await page.locator("#homestead-tray-barn").click();
  for (let i = 0; i < 3; i++) await grid.press("ArrowRight");
  await grid.press("Enter");
  await expect(page.locator('[data-thing="barn"]')).toHaveCount(1);
  await page.reload();
  await expect(page.getByRole("gridcell")).toHaveCount(64);
  await expect(page.locator('[data-thing="barn"]')).toHaveCount(1);
  await expect(page.locator('[data-thing="tree"]')).toHaveCount(1);
});

test("a plot that costs more than there is says what is missing", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  // Level 5, with 100 experience already spent on the first garden: less is free than the plot costs.
  await startWith(page, earned(levelStart(5), { spent: 100, land: 0, seeds: {}, things: [["house", 1, 1], ["bush", 4, 1], ["bed", 3, 4]], harvest: {} }));
  await page.goto("homestead");
  await page.locator("#homestead-tray-land").click();
  await expect(page.locator(".homestead-land-card")).toContainText(`Не хватает ${400 - (levelStart(5) - 100)} опыта`);
  await page.waitForTimeout(600);
  // The button stays in the Tab order and says what is missing; a tap on it buys nothing.
  await expect(page.locator("#homestead-expand")).toHaveAttribute("aria-disabled", "true");
  await page.locator("#homestead-expand").dispatchEvent("click");
  await expect(page.getByRole("gridcell")).toHaveCount(36);
  await expect(page.getByRole("link", { name: "К заданиям" })).toBeVisible();
});

test("a lesson that brings a level says what the level gave the homestead, and leads there", async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const lesson = site.lessons[0];
  await openLesson(page, site, lesson);
  await passLesson(page, lesson);
  // The first lesson brings level 2, which gives the tree.
  await expect(page.locator("#lesson-xp")).toContainText("Новый уровень");
  const news = summary(page).locator(".homestead-news");
  await expect(news).toContainText("Новое в огороде");
  await expect(news).toContainText("дерево");
  await news.click();
  await expect(page).toHaveURL(/\/homestead$/);
  await expect(page.locator("#homestead-tray-tree")).toBeVisible();
});

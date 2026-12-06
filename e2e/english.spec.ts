import AxeBuilder from "@axe-core/playwright";
import { type Page } from "@playwright/test";
import { expect, test } from "./support";

test("each English lesson has its own thumbnail and clicking it opens the lesson", async ({ page }) => {
  await page.goto("course/english-2");
  const rows = page.locator(".lesson-item");
  await expect(rows.first()).toBeVisible();
  const thumbnails = rows.locator(".lesson-thumbnail");
  await expect(thumbnails).toHaveCount(await rows.count());
  const sources = await thumbnails.evaluateAll((images) => images.map((image) => image.getAttribute("src")));
  expect(new Set(sources).size).toBe(sources.length);
  for (const thumbnail of await thumbnails.all()) {
    await thumbnail.scrollIntoViewIfNeeded();
    await expect.poll(() => thumbnail.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  }
  // The row's stretched link receives the pointer event at the image's position.
  await rows.filter({ hasText: "Что в рюкзаке?" }).locator(".lesson-thumbnail").click({ force: true });
  await expect(page).toHaveURL(/\/course\/english-2\/lesson\/school$/);
});

// Navigate by the authored key so adding practice before a card does not move the test.
async function goToTask(page: Page, key: string) {
  const slug = key.split("/")[0];
  const response = await page.request.get("content/lessons/english-2/" + slug + ".json");
  const lesson = await response.json();
  const index = lesson.cards.findIndex((card: {id: string}) => card.id === "english-2/" + key);
  expect(index).toBeGreaterThan(0);
  await page.locator("#primary-action").waitFor();
  const jump = page.locator("#question-jump");
  if (await jump.isVisible()) await jump.click();
  await page.locator("#question-number-" + index).click();
}

test("plays a recorded word and restores a sentence across both attempts", async ({ page }) => {
  await page.goto("course/english-2/lesson/hello");
  const replay = page.getByRole("button", { name: /^Повторить / });
  await expect(replay).toHaveCount(0);
  await goToTask(page, "hello/at-the-door");
  await expect(page.locator(".question-body strong")).toHaveText("Как Ане поздороваться?");
  await expect(page.locator(".question-body img")).toHaveAttribute("src", /classroom-greeting/);
  const audio = page.locator(".question-card audio");
  await page.getByRole("radio", { name: /Bye!/ }).click();
  await page.locator("#primary-action").click();
  await expect(page.locator(".hint")).toBeVisible();
  await expect(replay).toHaveCount(0);
  expect(await audio.evaluate((el: HTMLAudioElement) => el.currentSrc)).toBe("");
  await page.getByRole("radio", { name: /Hello!/ }).click();
  await page.locator("#primary-action").click();
  await expect(replay).toHaveText(/Hello/i);
  await expect.poll(() => audio.evaluate((el: HTMLAudioElement) => el.currentTime)).toBeGreaterThan(0);
  await page.reload();
  await expect(replay).toBeVisible();
  expect(await audio.evaluate((el: HTMLAudioElement) => el.currentSrc)).toBe("");
  await replay.click();
  await expect.poll(() => audio.evaluate((el: HTMLAudioElement) => el.currentTime)).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Послушать Goodbye" }).click();
  await expect.poll(() => audio.evaluate((el: HTMLAudioElement) => el.currentSrc)).toMatch(/goodbye.mp3$/);
  await goToTask(page, "hello/introduce-kim");
  const bank = page.locator(".word-bank");
  const pick = (word: string) => bank.getByRole("button", { name: word, exact: true }).click();
  const submit = page.locator("#primary-action");
  await pick("name");
  await expect(bank.getByRole("button", { name: "name", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(submit).toBeDisabled();
  await page.reload();
  await expect(bank.locator(".word-bank-sentence")).toContainText("name");
  for (const word of ["My", "is", "Kim."]) await pick(word);
  await submit.click();
  await expect(page.locator(".hint")).toBeVisible();
  for (const word of ["My", "name", "is", "Kim."]) await pick(word);
  await submit.click();
  await expect(page.locator("#task-feedback")).toContainText("Верно со второй попытки");
  await expect(replay).toHaveText(/My name is Kim\./);
  await expect.poll(() => audio.evaluate((el: HTMLAudioElement) => el.currentSrc)).toMatch(/phrase-my-name-is-kim.mp3$/);
  await page.reload();
  await expect(page.locator("#task-feedback")).toContainText("My name is Kim.");
});

test("all word and phrase clips decode, with a complete recording for every assembled answer", async ({ page }) => {
  await page.goto("course/english-2");
  await page.locator("#audio-credits summary").click();
  await expect(page.locator("#audio-credits").getByRole("link", { name: /Kokoro/ })).toHaveAttribute("href", /Kokoro-82M/);
  const stats = await page.evaluate(async () => {
    const base = document.querySelector<HTMLScriptElement>("script[src][type=module]")!.src.split("/assets/")[0];
    const course = await (await fetch(base + "/content/courses/english-2.json")).json();
    const urls = new Set<string>();
    let listening = 0;
    for (const module of course.modules) {
      for (const { slug } of module.lessons) {
        const lesson = await (await fetch(base + "/content/lessons/english-2/" + slug + ".json")).json();
        const questions = lesson.cards.filter((card: { kind: string }) => card.kind === "question");
        if (questions.length < 16 || questions.length > 17 || questions.filter((q: {id: string}) => q.id.includes("/quick-")).length !== 6 || questions.some((q: { id: string; focusWord?: string; body: string }) => !q.focusWord || !q.body.includes("<strong>") || q.body.includes("<img ") === q.id.includes("/quick-meaning-"))) throw new Error("Incomplete lesson: " + slug);
        const intro = lesson.cards.find((c: {kind: string}) => c.kind === "theory");
        if (!intro?.audioModels?.length || !questions.some((q: {listening?: unknown}) => q.listening)) throw new Error("Missing model or listening task in " + slug);
        const speaking = lesson.cards.filter((c: {speakingModel?: unknown}) => c.speakingModel);
        const last = lesson.cards.at(-1);
        if (speaking.length !== 1 || !last.speakingModel || last.audioModels || last.kind !== "theory") throw new Error("Missing final speaking practice in " + slug);
        urls.add(last.speakingModel.src);
        for (const model of intro.audioModels) urls.add(model.src);
        for (const q of questions) {
          if (q.listening) { urls.add(q.listening.src); listening++; }
          if (q.answerKind === "order" && !q.answerAudio) throw new Error("Missing ordered answer audio: " + q.id);
          if (q.answerAudio) urls.add(q.answerAudio.src);
          if (q.id === "english-2/food/banana-taste" && q.answerAudio?.text !== "I like bananas.") throw new Error("Incomplete banana sentence");
        }
        if (!lesson.audio?.length) throw new Error("Missing audio for " + slug);
        for (const item of lesson.audio) urls.add(item.src);
      }
    }
    if (listening < 26) throw new Error("Missing listening practice");
    const audio = new AudioContext();
    try {
      for (const url of urls) {
        const response = await fetch(url);
        if (!response.ok) throw new Error(url);
        const clip = await audio.decodeAudioData(await response.arrayBuffer());
        if (clip.duration < 0.1 || !clip.getChannelData(0).some((sample) => Math.abs(sample) > 0.01)) {
          throw new Error("Empty recording " + url);
        }
      }
    } finally {
      await audio.close();
    }
    return urls.size;
  });
  expect(stats).toBeGreaterThanOrEqual(300);
});

test("replays the whole banana sentence and offers a transcript only on request during listening", async ({ page }) => {
  await page.goto("course/english-2/lesson/food");
  await page.getByRole("button", { name: "I like milk.", exact: true }).click();
  const model = page.locator(".practice-audio audio");
  await expect.poll(() => model.evaluate((el: HTMLAudioElement) => el.currentTime)).toBeGreaterThan(0);
  await goToTask(page, "food/banana-taste");
  const bank = page.locator(".word-bank");
  for (const word of ["I", "like", "bananas."]) await bank.getByRole("button", { name: word, exact: true }).click();
  await page.locator("#primary-action").click();
  const replay = page.getByRole("button", { name: "Повторить I like bananas.", exact: true });
  const answer = page.locator(".question-card audio");
  await expect.poll(() => answer.evaluate((el: HTMLAudioElement) => el.currentSrc)).toMatch(/phrase-i-like-bananas.mp3$/);
  await replay.click();
  await expect.poll(() => answer.evaluate((el: HTMLAudioElement) => el.currentTime)).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Послушать bananas", exact: true }).first().click();
  await expect.poll(() => answer.evaluate((el: HTMLAudioElement) => el.currentSrc)).toMatch(/\/bananas.mp3$/);
  await goToTask(page, "food/listen-message");
  const panel = page.locator(".practice-audio");
  await expect(panel.locator("details p")).toBeHidden();
  await panel.getByRole("button", { name: "Послушать реплику" }).click();
  await expect.poll(() => panel.locator("audio").evaluate((el: HTMLAudioElement) => el.currentTime)).toBeGreaterThan(0);
  await panel.locator("summary").click();
  await expect(panel.locator("details p")).toHaveText("I like bananas.");
  await page.getByRole("radio", { name: /Банан/ }).click();
  await page.locator("#primary-action").click();
  await expect(replay).toBeVisible();
});

test("distinguishes English phrases inside Russian lesson text", async ({ page }) => {
  await page.goto("course/english-2/lesson/home-trail");
  const bubble = page.locator(".theory-bubble").first();
  const examples = bubble.locator('[lang="en"]');
  await expect(examples).toHaveText(["I am nine", "I get up in the morning", "morning"]);
  const styles = await bubble.evaluate((el) => {
    const example = el.querySelector('[lang="en"]')!;
    return [el, example].map((node) => [getComputedStyle(node).color, getComputedStyle(node).fontWeight]);
  });
  expect(styles[1][0]).not.toBe(styles[0][0]);
  expect(Number(styles[1][1])).toBeGreaterThan(Number(styles[0][1]));
  expect(await bubble.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await page.locator(".theory-reveal").click();
  await expect(page.locator('.theory-answer [lang="en"]')).toHaveText(["I get up in the morning.", "Good morning!"]);
});

test("English answer text stays readable when selecting and grading a choice", async ({ page }) => {
  await page.goto("course/english-2/lesson/home-trail");
  await goToTask(page, "home-trail/morning-or-night");
  const goodbye = page.getByRole("radio", { name: /Goodbye!/ });
  const morning = page.getByRole("radio", { name: /Good morning!/ });
  async function checkChoices() {
    const faces = page.locator("label.choice > span");
    await expect(faces).toHaveCount(3);
    for (const face of await faces.all()) {
      const foreground = await face.evaluate((el) => getComputedStyle(el).color);
      await expect(face.locator('[lang="en"]')).toHaveCSS("color", foreground);
    }
    const result = await new AxeBuilder({ page }).include(".answer-fieldset").withRules(["color-contrast"]).analyze();
    expect(result.violations).toEqual([]);
  }

  await checkChoices();
  await goodbye.click();
  await expect(goodbye).toBeChecked();
  await checkChoices();
  await page.locator("#primary-action").click();
  await expect(page.locator("label.choice.is-wrong")).toContainText("Goodbye!");
  await checkChoices();
  await morning.click();
  await page.locator("#primary-action").click();
  await expect(page.locator("label.choice.is-correct")).toContainText("Good morning!");
  await checkChoices();
});

test("recognises swim from the picture and chooses its Russian meaning", async ({ page }) => {
  await page.goto("course/english-2/lesson/play");
  await goToTask(page, "play/quick-pic-swim");
  await expect(page.locator(".question-body img")).toBeVisible();
  const answer = page.locator(".question-card audio");
  const submit = page.locator("#primary-action");
  const replay = page.getByRole("button", { name: /^Повторить swim$/i });
  await page.getByRole("radio", { name: /swim/i }).click();
  await submit.click();
  await expect(replay).toBeVisible();
  await expect.poll(() => answer.evaluate((el: HTMLAudioElement) => el.currentSrc)).toMatch(/\/swim.mp3$/);
  await goToTask(page, "play/quick-meaning-swim");
  await expect(page.locator(".question-body img")).toHaveCount(0);
  await expect(page.locator('.question-body [lang="en"]')).toHaveText(/swim/i);
  await page.getByRole("radio", { name: /плавать/i }).click();
  await submit.click();
  await replay.click();
  await expect.poll(() => answer.evaluate((el: HTMLAudioElement) => el.currentTime)).toBeGreaterThan(0);
});

test("says a sentence before revealing Emma's model and can retry from the picture", async ({ page }) => {
  await page.goto("course/english-2/lesson/play");
  await goToTask(page, "play/speak");
  const card = page.locator(".theory-card");
  await expect(card.getByRole("heading", { name: "Скажи сам" })).toBeVisible();
  await expect(card.locator("img")).toHaveAttribute("src", /pool-friend/);
  const model = card.getByText("I can swim.", { exact: true });
  const player = card.locator("audio");
  await expect(model).toHaveCount(0);
  expect(await player.evaluate((el: HTMLAudioElement) => el.currentSrc)).toBe("");
  await card.getByRole("button", { name: "Послушать образец" }).click();
  await expect(model).toBeVisible();
  await expect.poll(() => player.evaluate((el: HTMLAudioElement) => el.currentTime)).toBeGreaterThan(0);
  expect(await player.evaluate((el: HTMLAudioElement) => el.currentSrc)).toMatch(/phrase-i-can-swim.mp3$/);
  await card.getByRole("button", { name: "Послушать ещё раз" }).click();
  await card.getByRole("button", { name: "Сказать ещё раз" }).click();
  await expect(model).toHaveCount(0);
  await expect(card.getByRole("button", { name: "Послушать образец" })).toBeFocused();
  expect(await player.evaluate((el: HTMLAudioElement) => el.paused)).toBe(true);
});

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { Transformer } from "@napi-rs/image";
import { basePath, buildContent, buildLocalContent, textToHtml, THEORY_PICTURES } from "./build-content.mjs";
import { parseMarkup, renderMarkup } from "./content-markup.mjs";
import { theoryPictureIds } from "../src/ui/pictures/TheoryPicture.tsx";
import { isCourse, isIndex, isLesson, isProgram } from "../src/content/validate";
import { taskXp } from "../src/store/xp";
import { DRILL_ROUNDS, drillQuestions } from "../src/lesson/drill";

const readJson = (out, ...parts) => JSON.parse(fs.readFileSync(path.join(out, ...parts), "utf8"));
const readOutline = (out, slug) => readJson(out, "courses", `${slug}.json`);
const readLesson = (out, course, lesson) => readJson(out, "lessons", course, `${lesson}.json`);
const readLessons = (out, slug) => readOutline(out, slug).modules.flatMap((module) => module.lessons.map((lesson) => readLesson(out, slug, lesson.slug)));

const courses = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "courses");
const pixel = Transformer.fromRgbaPixels(Buffer.from([32, 64, 128, 255]), 1, 1);
const png = pixel.pngSync();
const checkedHtml = (source, where) => renderMarkup(parseMarkup(source, where), { where }).html;
const temps = [];
const temp = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "content-"));
  temps.push(dir);
  return dir;
};
afterEach(() => temps.splice(0).forEach((dir) => fs.rmSync(dir, { recursive: true, force: true })));

/** A one-task pack in a temporary directory; `task`, `lessonTasks` and `course` (the course file's text) override the valid defaults. */
function fixture({ task, lessonTasks = ["a/one"], course, files = {} } = {}) {
  const root = temp();
  const pack = path.join(root, "packs", "demo");
  fs.mkdirSync(path.join(pack, "tasks", "a"), { recursive: true });
  fs.mkdirSync(path.join(pack, "courses"), { recursive: true });
  fs.writeFileSync(path.join(root, "bundle.yaml"), "format: 6\npacks:\n  - demo\n");
  fs.writeFileSync(path.join(pack, "pack.yaml"), "id: demo\ntitle: Demo\n");
  fs.writeFileSync(path.join(pack, "courses", "demo.yaml"), course ?? `title: Demo\nmodules:\n  - slug: m\n    title: M\n    lessons:\n      - slug: l\n        title: L\n        tasks:\n${lessonTasks.map((t) => `          - ${t}`).join("\n")}\n`);
  fs.writeFileSync(
    path.join(pack, "tasks", "a", "one.yaml"),
    task ?? "status: active\nquestion:\n  text: Сколько?\nanswer:\n  kind: single\n  options:\n    - id: 1\n      text: один\n    - id: 2\n      text: два\n      correct: true\n",
  );
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(pack, name), text);
  return root;
}

/** A question's text: `options` as [id, text, right?] rows, then any `more` lines of the task. */
const question = (options, { kind = "single", hide = false, more = "" } = {}) =>
  `status: active\nquestion:\n  text: Q\nanswer:\n  kind: ${kind}\n${hide ? "  hide: true\n" : ""}  options:\n${options.map(([id, text, right]) => `    - id: ${id}\n      text: ${text}\n${right ? "      correct: true\n" : ""}`).join("")}${more}`;
const lessonOf = (slug) => `      - slug: ${slug}\n        title: L\n        tasks:\n          - a/one\n`;
/** The first card of the fixture's lesson, built. */
function builtCard(options) {
  const out = temp();
  buildContent({ root: fixture(options), out });
  return readLesson(out, "demo", "l").cards[0];
}

describe("an editorial note", () => {
  it("stops the build, whatever the task's status", () => {
    const task = question([[1, "a"], [2, "b", true]], { more: "note: Вариант 1 считает лишнее ребро.\n" });
    expect(() => builtCard({ task })).toThrow("demo/a/one: an editorial note");
    expect(() => builtCard({ task: task.replace("status: active", "status: draft") })).toThrow("an editorial note");
  });

  it("allows local course and bundle previews without showing the note to learners", () => {
    const task = question([[1, "a"], [2, "b", true]], { more: "note: Revise this example.\n" });
    const root = fixture({ task });
    for (const input of [path.join(root, "packs", "demo"), root]) {
      const out = temp();
      buildLocalContent(input, out);
      const card = readLesson(out, "demo", "l").cards[0];
      expect(card).toMatchObject({ id: "demo/a/one", correct: [2] });
      expect(JSON.stringify(card)).not.toContain("Revise this example.");
    }
  });
});

describe("local course sources", () => {
  it("builds one named course with its cross-pack tasks without building unrelated courses", () => {
    const root = fixture({ lessonTasks: ["other:a:one"], files: { "courses/unrelated.yaml": "title: A course without lessons" } });
    const pack = path.join(root, "packs", "demo");
    const other = path.join(root, "packs", "other");
    fs.cpSync(pack, other, { recursive: true });
    fs.writeFileSync(path.join(other, "pack.yaml"), "id: other\ntitle: Other\n");
    fs.appendFileSync(path.join(root, "bundle.yaml"), "  - other\n");
    const out = temp();
    const index = buildLocalContent(path.join(pack, "courses", "demo.yaml"), out);
    expect(index.courses.map(({ slug }) => slug)).toEqual(["demo"]);
    expect(readLesson(out, "demo", "l").cards[0].id).toBe("other/a/one");
  });

  it("builds a standalone pack from a directory whose name differs from its manifest id", () => {
    const root = fixture();
    const pack = path.join(temp(), "my courses");
    fs.cpSync(path.join(root, "packs", "demo"), pack, { recursive: true });
    const out = temp();
    expect(buildLocalContent(pack, out).courses[0].questions).toEqual(["demo/a/one"]);
  });
});

describe("the bundled courses", () => {
  it("publish matching course outlines and lesson files, with card bodies only in lessons", () => {
    const out = temp();
    const index = buildContent({ root: courses, out });
    expect(isIndex(index)).toBe(true);
    expect(index.courses.length).toBeGreaterThan(0);
    for (const summary of index.courses) {
      const course = readOutline(out, summary.slug);
      expect(isCourse(course), summary.slug).toBe(true);
      const outlines = course.modules.flatMap((module) => module.lessons);
      const lessons = readLessons(out, summary.slug);
      expect(JSON.stringify(course)).not.toMatch(/"(?:cards|body|facts)":/);
      for (const [index, lesson] of lessons.entries()) {
        expect(isLesson(lesson), lesson.slug).toBe(true);
        const questions = lesson.cards.filter((c) => c.kind === "question").map(({ id, points, practice }) => ({ id, points, ...(practice && { practice }) }));
        expect(outlines[index]).toMatchObject({ slug: lesson.slug, title: lesson.title, questions, theoryCount: lesson.cards.filter((c) => c.kind === "theory" && !c.speakingModel).length });
        expect(outlines[index].drill).toBe(lesson.cards.find((c) => c.kind === "drill")?.id);
      }
      const text = JSON.stringify([course, ...lessons]);
      const questions = lessons.flatMap((l) => l.cards).filter((c) => c.kind === "question");
      expect(questions.map((q) => q.id)).toEqual(summary.questions);
      expect(text).not.toMatch(/"note"|"classification"|"origin"/);
      for (const src of text.matchAll(/src=\\"([^"\\]+)\\"/g)) expect(fs.existsSync(path.join(out, src[1].replace(/^\/content\//, "")))).toBe(true);
      if (course.cover) expect(fs.existsSync(path.join(out, course.cover.replace(/^\/content\//, "")))).toBe(true);
    }
  });

  it("keeps all English lessons within their practice budget", () => {
    const out = temp();
    buildLocalContent(path.join(courses, "packs", "english-2"), out);
    for (const { lessons } of readOutline(out, "english-2").modules) {
      for (const { questions } of lessons) {
        expect(questions.filter((q) => q.practice === "recognition")).toHaveLength(6);
        expect(questions.every((q) => ["recognition", "applied"].includes(q.practice))).toBe(true);
        const firstTry = questions.reduce((sum, q) => sum + taskXp(q.points, "first", q.practice), 0);
        expect([92, 100]).toContain(firstTry);
      }
    }
  });

  it("build every program into a file with as many topics as the index says", () => {
    const out = temp();
    const index = buildContent({ root: courses, out });
    for (const summary of index.programs) {
      const program = JSON.parse(fs.readFileSync(path.join(out, "programs", `${summary.slug}.json`), "utf8"));
      expect(isProgram(program), summary.slug).toBe(true);
      expect(program.topics).toHaveLength(summary.topics);
      expect(program).toMatchObject({ slug: summary.slug, title: summary.title, grades: summary.grades });
    }
  });

  it("publishes replayable algebra lessons with symbolic answers and exact roots", () => {
    const out = temp();
    const index = buildContent({ root: courses, out });
    const course = readOutline(out, "mental-algebra");
    const lessons = readLessons(out, course.slug);
    const summary = index.courses.find(({ slug }) => slug === course.slug);
    expect(summary.grades).toEqual(["7", "8"]);
    expect(summary.drills).toEqual(lessons.map(({ cards }) => cards[1].id));

    for (const { cards: [theory, drill] } of lessons) {
      const pool = [...drill.facts, ...drill.alternateFacts];
      expect(new Set(pool.map(({ prompt }) => prompt)).size).toBe(pool.length);
      const game = drillQuestions(drill);
      expect(game).toHaveLength(DRILL_ROUNDS);
      for (const family of [drill.facts, drill.alternateFacts]) {
        const prompts = new Set(family.map(({ prompt }) => prompt));
        expect(prompts.size).toBeGreaterThan(DRILL_ROUNDS / 2);
        expect(game.filter(({ prompt }) => prompts.has(prompt))).toHaveLength(DRILL_ROUNDS / 2);
      }
      for (const { options, answer } of game) {
        const labels = options.map((value) => drill.answerLabels ? drill.answerLabels[value] : value);
        expect(labels).not.toContain(undefined);
        expect(new Set(labels).size).toBe(3);
        expect(options).toContain(answer);
      }
      for (const { prompt, answer } of drill.facts) {
        if (drill.equation) {
          const [, factor, sign, offset, right] = prompt.match(/^(\d+)x(?: ([+−]) (\d+))? = (−?\d+)$/);
          expect(Number(factor) * answer + (sign === "−" ? -1 : 1) * Number(offset ?? 0)).toBe(Number(right.replace("−", "-")));
        } else if (prompt.startsWith("√")) {
          const [radicand, divisor = "1"] = prompt.slice(1).split("/");
          expect(answer * Number(divisor)).toBe(Math.sqrt(Number(radicand.replace(/[()]/g, ""))));
        }
      }
      expect(theory.body).toContain("<p>");
    }

    for (const [slug, prompt, value, label] of [
      ["cancel-factors", "(x·4)/2", 2, "2x"],
      ["cancel-factors", "(x·3·6)/3", 6, "6x"],
      ["like-terms", "3x − 5x", -2, "−2x"],
      ["like-terms", "3x − (x + 5x)", -3, "−3x"],
      ["square-roots", "√(4·9)", 6, "6"],
      ["root-quotients", "√(4)/2", 1, "1"],
      ["root-quotients", "8/√(4)", 4, "4"],
      ["one-step", "2x = 8", 4, "x = 4"],
      ["one-step", "2 = x − 2", 4, "x = 4"],
      ["two-step", "3x + 2 = 14", 4, "x = 4"],
      ["two-step", "3(x + 2) = 18", 4, "x = 4"],
    ]) {
      const drill = lessons.find((lesson) => lesson.slug === slug).cards[1];
      expect([...drill.facts, ...drill.alternateFacts]).toContainEqual(expect.objectContaining({ prompt, answer: value }));
      expect(drill.answerLabels?.[value] ?? String(value)).toBe(label);
    }
  });

  it("builds arithmetic tables and games whose every example and wrong answer fits its lesson", () => {
    const out = temp();
    const index = buildContent({ root: courses, out });
    const lessonCounts = { addition: 9, subtraction: 9, "addition-subtraction": 8, "order-of-operations": 2, multiplication: 16, division: 15 };
    // The answer a prompt asks for: a value, the box in an equation, or quotient · 100 + remainder.
    const js = (text) => text.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/(\d+)²/, "$1**2");
    const solve = (prompt, remainder) => {
      if (remainder) {
        const [a, b] = prompt.split(" ÷ ").map(Number);
        return Math.floor(a / b) * 100 + a % b;
      }
      if (!prompt.includes("□")) return Function(`return ${js(prompt)}`)();
      const [left, right] = prompt.split(" = ");
      return Array.from({ length: 1001 }, (_, n) => n).find((n) => Function(`return ${js(left.replace("□", String(n)))}`)() === Number(right));
    };
    for (const [slug, lessonCount] of Object.entries(lessonCounts)) {
      const lessons = readLessons(out, slug);
      expect(lessons, slug).toHaveLength(lessonCount);
      const gameIds = [];
      for (const { slug: lessonSlug, cards } of lessons) {
        const where = `${slug}/${lessonSlug}`;
        expect(cards.map((card) => card.kind)).toEqual(["theory", "drill"]);
        const [theory, drill] = cards;
        gameIds.push(drill.id);
        expect(theory.body, where).toMatch(/^<p>/);
        expect(drill.seconds, where).toBeGreaterThanOrEqual(5);
        const remainder = lessonSlug.startsWith("remainder");
        const facts = [...drill.facts, ...(drill.alternateFacts ?? [])];
        expect(new Set(facts.map(({ prompt }) => prompt)).size, where).toBe(facts.length);
        for (const { prompt, answer, near = [], trap } of facts) {
          expect(solve(prompt, remainder), `${where}: ${prompt}`).toBe(answer);
          expect(near, `${where}: ${prompt}`).not.toContain(answer);
          expect(trap, `${where}: ${prompt}`).not.toBe(answer);
        }
        const label = (value) => drill.answerLabels ? drill.answerLabels[value] : String(value);
        const tableRows = [...theory.body.matchAll(/<th scope="row">([^<]+)<\/th><td>([^<]+)<\/td>/g)];
        expect(tableRows.length, where).toBeGreaterThan(0);
        for (const [, prompt, answer] of tableRows) expect(label(facts.find((fact) => fact.prompt === prompt)?.answer)).toBe(answer);
        for (let round = 0; round < 20; round++) {
          const game = drillQuestions(drill);
          expect(game).toHaveLength(DRILL_ROUNDS);
          expect(new Set(game.map((question) => question.prompt)).size).toBe(DRILL_ROUNDS);
          for (const { answer, options, prompt } of game) {
            expect(new Set(options).size).toBe(3);
            expect(options).toContain(answer);
            for (const option of options) expect(label(option), `${where}: ${prompt}`).toBeDefined();
            const trap = facts.find((fact) => fact.prompt === prompt).trap;
            if (trap !== undefined) expect(options).toContain(trap);
          }
          if (drill.alternateFacts) {
            const alternates = new Set(drill.alternateFacts.map(({ prompt }) => prompt));
            expect(game.filter(({ prompt }) => alternates.has(prompt)), where).toHaveLength(DRILL_ROUNDS / 2);
          }
        }
      }
      expect(index.courses.find((summary) => summary.slug === slug).drills).toEqual(gameIds);
    }
  });

  it("fills the gaps between the arithmetic steps and asks for more than the units digit", () => {
    const out = temp();
    buildContent({ root: courses, out });
    const pool = (course, lesson) => {
      const drill = readLesson(out, course, lesson).cards[1];
      return [...drill.facts, ...(drill.alternateFacts ?? [])];
    };
    const prompts = (course, lesson) => pool(course, lesson).map(({ prompt }) => prompt);
    expect(prompts("addition", "within-20-no-carry")).toEqual(expect.arrayContaining(["12 + 5", "10 + 7"]));
    expect(prompts("addition", "within-20-carry")).not.toContain("12 + 5");
    for (const prompt of prompts("subtraction", "ones-borrow")) {
      const [minuend, subtrahend] = prompt.split(" − ").map(Number);
      expect(minuend).toBeGreaterThan(10);
      expect(subtrahend).toBeLessThan(10);
      expect(minuend % 10).toBeLessThan(subtrahend);
    }
    expect(prompts("addition", "tens").every((prompt) => /^\d0 \+ \d0$/.test(prompt))).toBe(true);
    expect(prompts("multiplication", "times-7")).toEqual(expect.arrayContaining(["7 × 8", "8 × 7"]));
    // Two of the likely wrong answers to a two-digit sum end in the same digit as the answer.
    for (const { answer, near } of pool("addition", "within-100-carry")) {
      expect(near.filter((value) => value % 10 === answer % 10).length).toBeGreaterThanOrEqual(1);
    }
    // Without brackets the trap works from left to right; with them it ignores the brackets.
    for (const { prompt, trap } of pool("order-of-operations", "multiply-first")) {
      const match = prompt.match(/^(\d+) \+ (\d+) × (\d+)$/);
      if (match) expect(trap).toBe((Number(match[1]) + Number(match[2])) * Number(match[3]));
    }
    const brackets = pool("order-of-operations", "multiply-first").filter(({ prompt }) => prompt.startsWith("("));
    expect(brackets.filter(({ trap }) => trap !== undefined).length).toBeGreaterThan(brackets.length / 2);
    const remainders = readLesson(out, "division", "remainder-2-5").cards[1];
    expect(remainders.answerLabels[302]).toBe("3 (ост. 2)");
    for (const { prompt, answer, trap } of remainders.facts) {
      const divisor = Number(prompt.split(" ÷ ")[1]);
      expect(answer % 100).toBeLessThan(divisor);
      if (trap !== undefined) expect(trap % 100).toBeGreaterThanOrEqual(divisor);
    }
  });
});

describe("a pack", () => {
  const imageCourse = (name, bytes) => ({
    course: `title: Demo\ncover: {file: ${name}}\ntasks: [a/one]\n`,
    files: { [name]: bytes },
  });
  it.each([["one.png", png], ["one.jpeg", pixel.jpegSync()], ["one.webp", pixel.webpLosslessSync()],
  ])("publishes the decoded raster %s", (name, bytes) => {
    const out = temp();
    buildContent({ root: fixture(imageCourse(name, bytes)), out });
    expect(fs.readFileSync(path.join(out, "media", "demo", name))).toEqual(bytes);
  });

  it.each([["one.html", Buffer.from("ordinary text"), /unsupported picture format/],
    ["one.jpg", png, /invalid jpeg picture/], ["one.png", png.subarray(0, 25), /invalid png picture/],
  ])("rejects %s before publishing it", (name, bytes, error) => {
    const out = temp();
    expect(() => buildContent({ root: fixture(imageCourse(name, bytes)), out })).toThrow(error);
    expect(fs.existsSync(path.join(out, "media", "demo", name))).toBe(false);
  });

  it("builds a question with lettered options and its right answer", () => {
    const out = temp();
    buildContent({ root: fixture(), out });
    const [card] = readLesson(out, "demo", "l").cards;
    expect(card).toMatchObject({ id: "demo/a/one", kind: "question", answerKind: "single", correct: [2], body: "<p>Сколько?</p>" });
    expect(card.choices.map((c) => c.label)).toEqual(["А", "Б"]);
  });

  it("leaves out what a question does not have", () => {
    expect(builtCard()).toMatchObject({ hideOptions: false, points: null, hint: null, explanation: null });
  });

  it("builds a question's points, hint and explanation, and that its options stay hidden", () => {
    const more = "points: 3\nlearning:\n  hint:\n    text: Подумай\nexplanation:\n  html: <p>Потому что <b>так</b></p>\n";
    expect(builtCard({ task: question([[1, "a", true], [2, "b"]], { hide: true, more }) })).toMatchObject({ hideOptions: true, points: 3, hint: "<p>Подумай</p>", explanation: "<p>Потому что <b>так</b></p>" });
  });

  it("keeps inline pictures in place and appends the remaining pictures", () => {
    const task = question([[1, "a", true], [2, "b"]], {
      more: `explanation:
  html: |-
    <p>Before</p><p><img src="images/graph.png" alt='Vertices "A" &amp; B'></p><p>After</p>
  images:
    - file: images/graph.png
    - file: images/extra.png
      alt: Extra graph
`,
    });
    const root = fixture({ task });
    const images = path.join(root, "packs", "demo", "images");
    fs.mkdirSync(images);
    for (const file of ["graph.png", "extra.png"]) fs.writeFileSync(path.join(images, file), png);
    const out = temp();
    buildContent({ root, out, base: "/site/" });
    const [card] = readLesson(out, "demo", "l").cards;
    expect(card.explanation).toBe(
      '<p>Before</p><p><img src="/site/content/media/demo/images/graph.png" alt="Vertices &quot;A&quot; &amp; B" loading="lazy"></p><p>After</p>' +
      '<img src="/site/content/media/demo/images/extra.png" alt="Extra graph" loading="lazy">',
    );
    expect(fs.readdirSync(path.join(out, "media", "demo", "images")).sort()).toEqual(["extra.png", "graph.png"]);
  });

  it.each([{}, { alt: "  " }, { alt: "Иллюстрация к заданию" }])("requires a description for every question image", (metadata) => {
    const task = {
      status: "active", question: { text: "Сколько точек?", images: [{ file: "dots.png", ...metadata }] },
      answer: { kind: "single", options: [{ id: 1, text: "2" }, { id: 2, text: "3", correct: true }] },
    };
    expect(() => builtCard({ task: JSON.stringify(task), files: { "dots.png": png } })).toThrow("demo/a/one: picture dots.png needs alt text");
  });

  it("uses reviewed image descriptions in imported packs and accepts an inline description when needed", () => {
    const task = {
      status: "active",
      question: {
        html: '<img src="first.png" alt="Фото"><img src="second.png" alt="От B к C проведена дуга.">',
        images: [{ file: "first.png", alt: "Точки A и B соединены отрезком." }, { file: "second.png" }],
      },
      answer: { kind: "single", options: [{ id: 1, text: "A", correct: true }, { id: 2, text: "B" }] },
    };
    const files = { "pack.yaml": "id: demo\norigin: scraped", "first.png": png, "second.png": png };
    const card = builtCard({ task: JSON.stringify(task), files });
    expect(card.body).toContain('alt="Точки A и B соединены отрезком."');
    expect(card.body).toContain('alt="От B к C проведена дуга."');
  });

  it("builds a multi answer with every right option", () => {
    expect(builtCard({ task: question([[1, "a", true], [2, "b"], [3, "c", true]], { kind: "multi" }) })).toMatchObject({ answerKind: "multi", correct: [1, 3] });
  });

  it("escapes an option's text for the page and keeps it plain beside", () => {
    expect(builtCard({ task: question([[1, '"a < b"', true], [2, "b"]]) }).choices[0]).toEqual({ id: 1, label: "А", text: "a < b", html: "a &lt; b" });
  });

  it("lifts Repka's formatted options by label, preserving reordered ids and inline formulas", () => {
    const formula = '<math display="block"><semantics><mfrac><mn>1</mn><mn>2</mn></mfrac><annotation encoding="application/x-tex">source</annotation></semantics></math>';
    const card = builtCard({ task: JSON.stringify({
      status: "active",
      question: { html: `<p>Сравни.</p><p><strong>A)</strong>&nbsp;${formula}</p><p><b>Б)</b> x<sup>2</sup></p>` },
      answer: { kind: "single", hide: true, options: [{ id: 9, label: "Б", text: "x2" }, { id: 3, label: "А", text: "1 / 2", correct: true }] },
      learning: { hint: { html: formula } },
      explanation: { html: "<div><span><u>Числитель</u></span><hr><s>Делитель</s></div>" },
    }) });
    expect(card).toMatchObject({
      body: "<p>Сравни.</p>",
      correct: [3],
      hideOptions: true,
      choices: [
        { id: 9, label: "Б", text: "x2", html: "x<sup>2</sup>" },
        { id: 3, label: "А", text: "1/2", html: `<span class="formula">${formula.replace(' display="block"', "")}</span>` },
      ],
      hint: formula,
      explanation: "<div><span><u>Числитель</u></span><hr><s>Делитель</s></div>",
    });
  });

  it("keeps unliftable option lines in the question and gives the tiles letters", () => {
    const html = "<p>Выбери.</p><p>А) 1 Б) 2</p>";
    const task = {
      status: "active",
      question: { html },
      answer: { kind: "single", options: [{ id: 1, text: "1", correct: true }, { id: 2, text: "2" }] },
    };
    expect(builtCard({ task: JSON.stringify(task) })).toMatchObject({
      body: html, choices: [{ label: "А", text: "", html: "" }, { label: "Б", text: "", html: "" }],
    });
    task.answer.hide = true;
    expect(() => builtCard({ task: JSON.stringify(task) })).toThrow(/options cannot be hidden/);
  });

  it("places a Repka answer picture by its original URL and writes its local copy once", () => {
    const task = {
      status: "active",
      source: { url: "https://example.test/contest/problem" },
      question: { html: '<p>Выбери рисунок.</p><img width="32" src="/photos/choices.gif"><p>Продолжение.</p>' },
      answer: {
        kind: "multi", picture: { file: "options.png", alt: "А — круг, Б — квадрат.", original_url: "https://example.test/photos/choices.gif" },
        options: [{ id: 5, label: "Б", correct: true }, { id: 1, label: "А" }],
      },
      explanation: {},
    };
    const out = temp();
    const root = fixture({ task: JSON.stringify(task), files: { "options.png": png } });
    buildContent({ root, out, base: "/site/" });
    const [card] = readLesson(out, "demo", "l").cards;
    expect(card).toMatchObject({
      body: '<p>Выбери рисунок.</p><img src="/site/content/media/demo/options.png" alt="А — круг, Б — квадрат." loading="lazy"><p>Продолжение.</p>',
      answerKind: "multi", correct: [5], hideOptions: false, explanation: null,
      choices: [{ id: 5, label: "Б", text: "", html: "" }, { id: 1, label: "А", text: "", html: "" }],
    });
    expect(fs.readFileSync(path.join(out, "media", "demo", "options.png"))).toEqual(png);
    delete task.answer.picture.alt;
    expect(() => builtCard({ task: JSON.stringify(task), files: { "options.png": png } })).toThrow(/options.png needs alt text/);
    task.answer.hide = true;
    expect(() => builtCard({ task: JSON.stringify(task) })).toThrow(/options cannot be hidden/);
    task.answer.hide = false;
    task.answer.options[0].text = "extra";
    expect(() => builtCard({ task: JSON.stringify(task) })).toThrow(/text beside an answer picture/);
  });

  it("imports course files with top-level lessons and skips voided questions", () => {
    const course = "title: Demo\nlessons:\n  - slug: exam\n    title: Exam\n    tasks: [a/voided, a/one]\n";
    const out = temp();
    const root = fixture({ course, files: { "tasks/a/voided.yaml": "status: voided" } });
    expect(buildContent({ root, out }).courses[0]).toMatchObject({ lessons: 1, questions: ["demo/a/one"] });
    const [{ lessons }] = readOutline(out, "demo").modules;
    expect(lessons[0]).toMatchObject({ slug: "exam", title: "Exam" });
  });

  it("accepts an untitled module and a zero-point question", () => {
    const root = fixture({
      course: `title: Demo\nmodules:\n  - slug: m\n    lessons:\n${lessonOf("l")}`,
      task: question([[1, "a", true], [2, "b"]], { more: "points: 0\n" }),
    });
    const out = temp();
    buildContent({ root, out });
    const course = readOutline(out, "demo");
    expect(isCourse(course)).toBe(true);
    expect(course.modules[0].title).toBe("");
    expect(course.modules[0].lessons[0]).toMatchObject({ theoryCount: 0, questions: [{ id: "demo/a/one", points: 0 }] });
    expect(isLesson(readLesson(out, "demo", "l"))).toBe(true);
  });

  it("preserves a course named index alongside the catalog", () => {
    const root = fixture();
    const dir = path.join(root, "packs", "demo", "courses");
    fs.renameSync(path.join(dir, "demo.yaml"), path.join(dir, "index.yaml"));
    const out = temp();
    const catalog = buildContent({ root, out });
    expect(readJson(out, "index.json")).toEqual(catalog);
    const outline = readOutline(out, "index");
    expect(isCourse(outline)).toBe(true);
    expect(outline.slug).toBe("index");
    expect(readLesson(out, "index", "l").cards[0].kind).toBe("question");
  });

  it("builds the course index with each course's lessons and questions", () => {
    const index = buildContent({ root: fixture(), out: temp() });
    expect(index).toEqual({ courses: [{ slug: "demo", title: "Demo", description: "", cover: null, grades: [], lessons: 1, questions: ["demo/a/one"], path: [{ lesson: "l", questions: 1 }] }], programs: [] });
  });

  it("files a course under the first of its topics, and a pack of several courses as a group under its title", () => {
    const course = (topic) => `title: Demo\ntags:\n  topic: [${topic}]\n  grade: [2]\ntasks: [a/one]\n`;
    const index = buildContent({ root: fixture({ course: course("math"), files: { "courses/more.yaml": course("english, math") } }), out: temp() });
    expect(index.courses.map(({ slug, subject, group }) => ({ slug, subject, group }))).toEqual([
      { slug: "demo", subject: "math", group: "Demo" },
      { slug: "more", subject: "english", group: "Demo" },
    ]);
    expect(isIndex(index)).toBe(true);
    expect(() => buildContent({ root: fixture({ course: course("'Math'") }), out: temp() })).toThrow(/the subject Math is not a plain name/);
  });

  it.each([
    ["an answer of a kind the site does not ask", { task: question([[1, "a", true], [2, "b"]], { kind: "text" }) }, /unknown answer kind text/],
    ["a question with one option", { task: question([[1, "a", true]]) }, /1 options/],
    ["a question with more options than letters", { task: question([1, 2, 3, 4, 5, 6, 7].map((id) => [id, "a", id === 1])) }, /7 options/],
    ["two options with one id", { task: question([[1, "a", true], [1, "b"]]) }, /repeated option id/],
    ["an option id that is not a whole number", { task: question([["a", "a", true], ["b", "b"]]) }, /option id that is not a whole number/],
    ["an option without text", { task: question([[1, "a", true], [2, '""']]) }, /an option without text/],
    ["a multi answer with no right option", { task: question([[1, "a"], [2, "b"]], { kind: "multi" }) }, /0 right options for a multi answer/],
    ["a question with nothing to show", { task: "status: active\nquestion:\n  text: ' '\nanswer:\n  kind: single\n  options:\n    - id: 1\n      text: a\n      correct: true\n    - id: 2\n      text: b\n" }, /nothing to show/],
    ["a lesson slug used twice in a course", { course: `title: Demo\nmodules:\n  - slug: m\n    title: M\n    lessons:\n${lessonOf("l")}  - slug: n\n    title: N\n    lessons:\n${lessonOf("l")}` }, /repeated lesson l/],
    ["a course without lessons", { course: "title: Demo\nmodules: []\n" }, /a course without lessons/],
    ["a pack whose file names another pack", { files: { "pack.yaml": "id: other\n" } }, /pack.yaml names the pack other/],
    ["a bundle without packs", { files: { "../../bundle.yaml": "format: 6\npacks: []\n" } }, /no courses to build/],
    ["a task the lesson names but the pack lacks", { lessonTasks: ["a/one", "a/missing"] }, /missing task a\/missing/],
    ["a question with no right option", { task: "status: active\nquestion:\n  text: Q\nanswer:\n  kind: single\n  options:\n    - id: 1\n      text: a\n    - id: 2\n      text: b\n" }, /0 right options/],
    ["a single answer with two right options", { task: "status: active\nquestion:\n  text: Q\nanswer:\n  kind: single\n  options:\n    - id: 1\n      text: a\n      correct: true\n    - id: 2\n      text: b\n      correct: true\n" }, /2 right options/],
    ["a picture that is not in the pack", { task: "status: active\nquestion:\n  text: Q\n  images:\n    - file: images/none.png\nanswer:\n  kind: single\n  options:\n    - id: 1\n      text: a\n      correct: true\n    - id: 2\n      text: b\n" }, /missing picture/],
    ["an inline picture without an image reference", { task: question([[1, "a", true], [2, "b"]], { more: 'explanation:\n  html: <img src="images/missing.png">\n' }) }, /missing from images/],
    ["a lesson whose only question is a draft", { task: "status: draft\nquestion:\n  text: Q\n" }, /without questions/],
    ["a lesson of theory only", { task: "kind: theory\nstatus: active\nquestion:\n  text: T\n" }, /without questions/],
  ])("refuses %s", (_, options, message) => {
    expect(() => buildContent({ root: fixture(options), out: temp() })).toThrow(message);
  });
});

describe("a program", () => {
  const plan = "title: Plan\ndescription: The year.\ntags:\n  grade: [8]\nsections:\n  - slug: algebra\n    title: Algebra\n    picture: variable\n  - slug: geometry\n    title: Geometry\ntopics:\n  - slug: roots\n    title: Roots\n    section: algebra\n    covers:\n      - Square roots\n      - Real numbers\n  - slug: circle\n    title: Circle\n";
  /** The fixture with the programs the bundle lists: each `programs` entry is a slug and its file's text, or null for no file. */
  function withPrograms(programs) {
    const root = fixture();
    fs.mkdirSync(path.join(root, "programs"));
    fs.appendFileSync(path.join(root, "bundle.yaml"), `programs:\n${Object.keys(programs).map((slug) => `  - ${slug}\n`).join("")}`);
    for (const [slug, text] of Object.entries(programs)) if (text !== null) fs.writeFileSync(path.join(root, "programs", `${slug}.yaml`), text);
    return root;
  }

  it("builds into a file of its own and a line of the index", () => {
    const out = temp();
    const index = buildContent({ root: withPrograms({ plan }), out });
    expect(index.programs).toEqual([{ slug: "plan", title: "Plan", description: "The year.", grades: ["8"], topics: 2 }]);
    expect(JSON.parse(fs.readFileSync(path.join(out, "programs", "plan.json"), "utf8"))).toEqual({
      slug: "plan",
      title: "Plan",
      description: "The year.",
      grades: ["8"],
      sections: [
        { slug: "algebra", title: "Algebra", picture: "variable" },
        { slug: "geometry", title: "Geometry" },
      ],
      topics: [
        { slug: "roots", title: "Roots", section: "algebra", covers: ["Square roots", "Real numbers"] },
        { slug: "circle", title: "Circle", covers: [] },
      ],
    });
  });

  it("may share its slug with a course", () => {
    const out = temp();
    buildContent({ root: withPrograms({ demo: plan }), out });
    expect(readOutline(out, "demo").modules).toHaveLength(1);
    expect(JSON.parse(fs.readFileSync(path.join(out, "programs", "demo.json"), "utf8")).topics).toHaveLength(2);
  });

  it("is removed from the built files when the bundle no longer lists it", () => {
    const out = temp();
    buildContent({ root: withPrograms({ plan }), out });
    buildContent({ root: fixture(), out });
    expect(fs.readdirSync(out).sort()).toEqual(["courses", "index.json", "lessons"]);
  });

  it.each([
    ["a program the bundle lists but has no file for", { plan: null }, /plan: missing program file/],
    ["a slug that is not a plain name", { "../up": plan }, /the slug is not a plain name/],
    ["a program without topics", { plan: "title: Plan\ntopics: []\n" }, /plan: a program without topics/],
    ["a program without a title", { plan: plan.replace("title: Plan\n", "") }, /plan: the title is empty/],
    ["a field it does not know", { plan: `${plan}lessons: []\n` }, /plan: unknown field lessons/],
    ["a topic with a field it does not know", { plan: `${plan}    lessons:\n      - demo/l\n` }, /plan\/circle: unknown field lessons/],
    ["a topic without a title", { plan: plan.replace("    title: Circle\n", "") }, /plan\/circle: the title is empty/],
    ["a topic in a section the program does not have", { plan: plan.replace("section: algebra", "section: physics") }, /plan\/roots: an unknown section physics/],
    ["a section used twice", { plan: plan.replace("slug: geometry", "slug: algebra") }, /plan: a repeated section/],
    ["a section without a title", { plan: plan.replace("    title: Geometry\n", "") }, /plan\/section geometry: the title is empty/],
    ["a section with a drawing the site does not have", { plan: plan.replace("picture: variable", "picture: unicorn") }, /plan\/section algebra: an unknown picture unicorn/],
    ["a topic slug used twice", { plan: plan.replace("slug: circle", "slug: roots") }, /plan: repeated topic roots/],
    ["a topic slug that is not a plain name", { plan: plan.replace("slug: circle", "slug: The Circle") }, /the slug is not a plain name/],
    ["an empty point", { plan: plan.replace("- Real numbers", '- " "') }, /plan\/roots: point 2 of covers is empty/],
    ["a point written twice", { plan: plan.replace("- Real numbers", "- Square roots") }, /plan\/roots: a point of covers is repeated/],
    ["covers that is not a list", { plan: plan.replace("    title: Circle\n", "    title: Circle\n    covers: all of it\n") }, /plan\/circle: covers is not a list/],
  ])("refuses %s", (_, programs, message) => {
    expect(() => buildContent({ root: withPrograms(programs), out: temp() })).toThrow(message);
  });

  it("is refused when the bundle lists it twice", () => {
    const root = withPrograms({ plan });
    fs.appendFileSync(path.join(root, "bundle.yaml"), "  - plan\n");
    expect(() => buildContent({ root, out: temp() })).toThrow(/two programs share a slug/);
  });
});

describe("two packs", () => {
  /** The fixture's pack, and a copy of it under another id. */
  function twoPacks(courseFile) {
    const root = fixture();
    fs.cpSync(path.join(root, "packs", "demo"), path.join(root, "packs", "more"), { recursive: true });
    fs.writeFileSync(path.join(root, "packs", "more", "pack.yaml"), "id: more\n");
    fs.renameSync(path.join(root, "packs", "more", "courses", "demo.yaml"), path.join(root, "packs", "more", "courses", courseFile));
    fs.writeFileSync(path.join(root, "bundle.yaml"), "format: 6\npacks:\n  - demo\n  - more\n");
    return root;
  }

  it("build into one index, each task under its own pack", () => {
    const index = buildContent({ root: twoPacks("other.yaml"), out: temp() });
    expect(index.courses.map((c) => [c.slug, c.questions])).toEqual([["demo", ["demo/a/one"]], ["other", ["more/a/one"]]]);
  });

  it("are refused when their courses share a slug", () => {
    expect(() => buildContent({ root: twoPacks("demo.yaml"), out: temp() })).toThrow(/two courses share a slug/);
  });

  it("resolves a flat course's cross-pack question using the question's media", () => {
    const root = twoPacks("other.yaml");
    fs.writeFileSync(path.join(root, "packs", "demo", "courses", "demo.yaml"), "title: Demo\ntasks: [more:a:one]\n");
    fs.writeFileSync(path.join(root, "packs", "more", "tasks", "a", "one.yaml"), question([[1, "a", true], [2, "b"]], {
      more: "explanation:\n  images: [{file: graph.png}]\n",
    }));
    fs.writeFileSync(path.join(root, "packs", "more", "graph.png"), png);
    const out = temp();
    expect(buildContent({ root, out }).courses[0]).toMatchObject({ lessons: 1, questions: ["more/a/one"] });
    const [lesson] = readLessons(out, "demo");
    expect(lesson.cards[0].explanation).toContain('src="/content/media/more/graph.png"');
  });
});

describe("a theory card", () => {
  const head = "kind: theory\nstatus: active\nlearning:\n  title: T\n";
  /** The first card of a lesson that goes on to the fixture's question. */
  const built = (theory) => {
    const out = temp();
    buildContent({ root: fixture({ lessonTasks: ["a/theory", "a/one"], files: { "tasks/a/theory.yaml": theory } }), out });
    return readLesson(out, "demo", "l").cards[0];
  };

  it("keeps a plain body and has no blocks", () => {
    expect(built(`${head}question:\n  text: Читай\n`)).toEqual({ id: "demo/a/theory", kind: "theory", title: "T", body: "<p>Читай</p>", blocks: [] });
  });

  it("keeps the rules between a body's screens and a task frame that opens one", () => {
    const html = "<blockquote><p><strong>Задача.</strong> Сколько?</p></blockquote><p>Два.</p><hr><p>Правило.</p>";
    expect(built(`${head}question:\n  text: T\n  html: '${html}'\n`).body.replace(/\n/g, "")).toBe(html);
  });

  it.each([
    ["an empty screen", "<p>Раз.</p><hr><hr><p>Два.</p>", /screen 2 is empty/],
    ["a rule that ends the body", "<p>Раз.</p><hr>", /screen 2 is empty/],
    ["a rule inside a frame", "<blockquote><p>Раз.</p><hr><p>Два.</p></blockquote>", /inside a frame/],
    ["a task frame in the middle of a screen", "<p>Раз.</p><blockquote><p><strong>Задача.</strong> Сколько?</p></blockquote>", /must open its screen/],
  ])("refuses %s", (_, html, message) => {
    expect(() => built(`${head}question:\n  text: T\n  html: '${html}'\n`)).toThrow(message);
  });

  it("builds blocks alone, with an empty body", () => {
    const blocks = [
      "blocks:",
      "  - kind: says",
      "    text: Привет",
      "  - kind: steps",
      "    items:",
      "      - picture: book",
      "        title: Читай",
      "        text: Два раза",
      "  - kind: tiles",
      "    items:",
      "      - picture: pencil",
      "        title: Рисуй",
      "  - kind: try",
      "    text: Сколько?",
      "    answer: Два",
      "  - kind: tip",
      "    picture: cup",
      "    text: Отдохни",
    ].join("\n");
    expect(built(`${head}${blocks}\n`)).toMatchObject({
      body: "",
      blocks: [
        { kind: "says", text: "Привет" },
        { kind: "steps", title: "", items: [{ picture: "book", title: "Читай", text: "Два раза" }] },
        { kind: "tiles", title: "", items: [{ picture: "pencil", title: "Рисуй", text: "" }] },
        { kind: "try", title: "", text: "Сколько?", answer: "Два", picture: null },
        { kind: "tip", picture: "cup", text: "Отдохни" },
      ],
    });
  });

  it.each([
    ["with neither a body nor blocks", "", /nothing to show/],
    ["with a block of an unknown kind", "blocks:\n  - kind: video\n    text: x\n", /unknown kind video/],
    ["with a picture the site does not draw", "blocks:\n  - kind: tip\n    picture: dragon\n    text: x\n", /unknown picture dragon/],
    ["with steps that have no items", "blocks:\n  - kind: steps\n    items: []\n", /has no items/],
    ["with a picture file the pack lacks", "blocks:\n  - kind: image\n    file: images/none.png\n", /missing picture images\/none.png/],
    ["with a riddle that has no answer", "blocks:\n  - kind: try\n    text: Сколько?\n", /answer of block 1 \(try\) is empty/],
  ])("is refused %s", (_, blocks, message) => {
    expect(() => built(`${head}${blocks}`)).toThrow(message);
  });

  it("may name exactly the pictures the site draws", () => {
    expect([...THEORY_PICTURES].sort()).toEqual([...theoryPictureIds].sort());
  });
});

describe("rebuilding into the same directory", () => {
  it("leaves unchanged files untouched and removes only what is no longer built", () => {
    const out = temp();
    buildContent({ root: fixture(), out });
    const kept = path.join(out, "courses", "demo.json");
    const stale = path.join(out, "media", "old", "gone.png");
    fs.mkdirSync(path.dirname(stale), { recursive: true });
    fs.writeFileSync(stale, "x");
    const long = new Date(2000, 0, 1);
    fs.utimesSync(kept, long, long);

    buildContent({ root: fixture(), out });
    expect(fs.statSync(kept).mtime).toEqual(long);
    expect(fs.existsSync(stale)).toBe(false);
    expect(fs.existsSync(path.join(out, "media"))).toBe(false);
    expect(fs.readdirSync(out).sort()).toEqual(["courses", "index.json", "lessons"]);
  });

  it("rewrites a file whose content changed", () => {
    const out = temp();
    buildContent({ root: fixture(), out });
    const changed = "status: active\nquestion:\n  text: Иначе?\nanswer:\n  kind: single\n  options:\n    - id: 1\n      text: один\n      correct: true\n    - id: 2\n      text: два\n";
    buildContent({ root: fixture({ task: changed }), out });
    expect(fs.readFileSync(path.join(out, "lessons", "demo", "l.json"), "utf8")).toContain("Иначе?");
  });
});

describe("markup", () => {
  it("escapes plain text and keeps its line breaks", () => {
    expect(textToHtml("a < b\nc & d\n")).toBe("<p>a &lt; b<br>c &amp; d</p>");
  });

  it("frames a table and rebuilds HTML using Repka's allowed tags and attributes", () => {
    expect(checkedHtml('<script>alert(1)</script><p style="color:red"><a href="/a">x</a></p><table border="1"><tr><td>1</td></tr></table>', "t")).toBe(
      '<p>x</p><div class="scroll-frame"><table><tbody><tr><td>1</td></tr></tbody></table></div>',
    );
  });

  it("keeps the attributes a table cell may have", () => {
    const table = '<table><tbody><tr><td colspan="2" rowspan="2">1</td></tr></tbody></table>';
    expect(checkedHtml(table, "t")).toBe(`<div class="scroll-frame">${table}</div>`);
  });

  it("keeps additional HTML tags and applies a MathML table's alignment and lines to its cells", () => {
    const html = '<div><span><u>Underline</u> <s>Strike</s></span><hr><table><tfoot><tr><td>Total</td></tr></tfoot></table></div>';
    expect(checkedHtml(html, "t")).toBe(html.replace("<table>", '<div class="scroll-frame"><table>').replace("</table>", "</table></div>"));
    const table = '<math display="block"><mtable columnalign="right left" columnlines="solid"><mtr><mtd><mi>x</mi></mtd><mtd><mn>1</mn></mtd></mtr></mtable></math>';
    expect(checkedHtml(table, "t")).toContain('<mtd columnalign="right"><mi>x</mi></mtd><mtd columnalign="left" class="ml-l-solid"><mn>1</mn></mtd>');
  });

  it.each([
    ["a MathML token outside a formula", "<mi>x</mi>"],
    ["a nested formula", "<math><math><mi>x</mi></math></math>"],
    ["an HTML integration point", "<math><mtext><strong>x</strong></mtext></math>"],
    ["HTML that closes the formula early", "<math><div>x</div></math>"],
    ["an unsupported MathML element", "<math><annotation-xml>source</annotation-xml></math>"],
    ["an unsupported attribute", '<math><mi href="https://example.test/">x</mi></math>'],
    ["an unsupported attribute value", '<math><mi mathvariant="double-struck">R</mi></math>'],
    ["an annotation of the wrong encoding", '<math><annotation encoding="text/html">source</annotation></math>'],
  ])("refuses %s with the source location", (_, source) => {
    expect(() => checkedHtml(source, "pack/task explanation")).toThrow(/pack\/task explanation:/);
  });

  it("keeps a definition blockquote and strips its attributes", () => {
    const definition = "<blockquote><p><strong>Определение.</strong> Степень вершины.</p></blockquote>";
    expect(checkedHtml(definition, "t")).toBe(definition);
    expect(checkedHtml('<blockquote cite="/a"><p>Definition</p></blockquote>', "t")).toBe("<blockquote><p>Definition</p></blockquote>");
  });

  it("escapes a literal comparison, strips comments, and reports incomplete tags", () => {
    expect(checkedHtml("<p>a < b</p><!-- note -->", "t")).toBe("<p>a &lt; b</p>");
    // A tag never closed would swallow whatever the page puts after it.
    expect(() => checkedHtml("<p>a</p><img src=x onerror=alert(1) ", "t")).toThrow(/stray "<"/);
  });

  it("strips active attributes from authored task HTML", () => {
    const task = "status: active\nquestion:\n  html: <p onclick=\"x()\">Q</p>\nanswer:\n  kind: single\n  options:\n    - id: 1\n      text: a\n      correct: true\n    - id: 2\n      text: b\n";
    expect(builtCard({ task }).body).toBe("<p>Q</p>");
  });
});

describe("the base path", () => {
  it("has a slash at each end, whatever was given", () => {
    expect([undefined, "", "/", "/site", "site/", "/a/b/"].map(basePath)).toEqual(["/", "/", "/", "/site/", "/site/", "/a/b/"]);
  });

  it("starts every picture address", () => {
    const out = temp();
    const index = buildContent({ root: courses, out, base: "/site/" });
    const covers = index.courses.map((course) => course.cover).filter(Boolean);
    expect(covers.length).toBeGreaterThan(0);
    for (const cover of covers) expect(cover.startsWith("/site/content/media/")).toBe(true);
    for (const { slug } of index.courses) {
      const text = JSON.stringify(readLessons(out, slug));
      for (const [, src] of text.matchAll(/src=\\"([^"\\]+)/g)) expect(src.startsWith("/site/content/media/")).toBe(true);
    }
  });
});

describe("an ordered sentence", () => {
  const task = question([[3, "am"], [8, "I"], [1, "Ben."]], { kind: "order" });
  it("keeps the word bank scrambled and the ordered key separate", () => {
    const card = builtCard({ task: task + "  order: [8, 3, 1]\n" });
    expect(card.choices.map((word) => word.text)).toEqual(["am", "I", "Ben."]);
    expect(card.correct).toEqual([8, 3, 1]);
  });
  it.each(["[3, 3, 1]", "[8, 3]", "[8, 3, 9]"])("rejects an incomplete permutation %s", (key) => {
    expect(() => builtCard({ task: task + `  order: ${key}\n` })).toThrow("every option id exactly once");
  });
});

describe("recorded vocabulary", () => {
  it("reports missing words from a hint or explanation before publishing", () => {
    const task = question([[1, "a", true], [2, "a"]], { more: "explanation:\n  text: Read.\n" }).replace("text: Q", "text: Кто?");
    const root = fixture({ task });
    const audio = path.join(root, "packs/demo/audio");
    fs.mkdirSync(audio);
    const example = path.join(courses, "packs/english-2/audio");
    const { voice, words } = readJson(example, "words.json");
    const a = { ...voice, file: words.a };
    fs.copyFileSync(path.join(example, a.file), path.join(audio, a.file));
    fs.writeFileSync(path.join(audio, "words.json"), JSON.stringify({ a }));
    expect(() => buildContent({ root, out: temp() })).toThrow("demo/a/one: missing pronunciation for Read");
  });
});

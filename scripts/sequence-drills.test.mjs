import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildContent } from "./build-content.mjs";
import { continuations, sequenceContent } from "./sequence-drills.mjs";
import { isLesson } from "../src/content/validate";
import { DRILL_ROUNDS, drillQuestions } from "../src/lesson/drill";

const row = (text) => text.split(", ").map((term) => (term === "□" ? null : Number(term)));
const answers = (text) => [...continuations(row(text))].sort((a, b) => a - b);

describe("the readings of a row", () => {
  it.each([
    ["13, 19, 25, 31, □", [37]],
    ["6, 9, □, 15, 18", [12]],
    ["□, 14, 21, 28, 35", [7]],
    ["52, 45, 38, 31, □", [24]],
    ["3, 6, 12, 24, □", [48]],
    ["96, 48, 24, 12, □", [6]],
    ["7, 70, 700, □", [7000]],
    ["2, 3, 5, 8, 12, □", [17]],
    ["5, 14, 22, 29, 35, □", [40]],
    ["3, 4, 6, 10, 18, □", [34]],
    ["1, 3, 4, 6, 7, 9, □", [10]],
    ["5, 9, 7, 11, 9, 13, □", [11]],
    ["1, 2, 3, 6, 7, 14, □", [15]],
    ["2, 30, 4, 40, 6, 50, □", [8]],
    ["2, 3, 5, 8, 13, □", [21]],
    ["1, 3, 7, 15, 31, □", [63]],
    ["1, 4, 9, 16, □", [25]],
  ])("gives %s one answer", (text, expected) => {
    expect(answers(text)).toEqual(expected);
  });

  it.each([
    // Doubling, or a step that grows by one.
    ["1, 2, 4, □", [7, 8]],
    // A step of one, or the sum of the two before.
    ["1, 2, 3, □", [4, 5]],
    // A step that grows by one, or the sum of the two before.
    ["2, 3, 5, 8, □", [12, 13]],
    // The primes, or a step of two.
    ["3, 5, 7, □", [9]],
  ])("finds every reading of %s", (text, expected) => {
    expect(answers(text)).toEqual(expected);
  });

  it("does not take one multiplication for a rule of two steps in turn", () => {
    // ×2, +6, ×2 would go on with +6 to 30, but its +6 is seen only once.
    expect(answers("3, 6, 12, 24, □")).not.toContain(30);
  });
});

describe("the settings", () => {
  it.each([
    { sequence: "step", steps: [2], limit: 50 },
    { sequence: "step", steps: [0], limit: 20 },
    { sequence: "step", steps: [2], limit: 20, pair: "add-add" },
    { sequence: "ratio", ratios: [1], limit: 100 },
    { sequence: "growing", by: "triple" },
    { sequence: "twin", gap: "first" },
    { sequence: "list", rows: [{ terms: [1, 2, 3], rule: "Счёт" }] },
    { sequence: "mixed", of: ["one"] },
    { sequence: "spiral" },
  ])("refuse $sequence with what it does not take", (drill) => {
    expect(() => sequenceContent("course/lesson", drill)).toThrow(/unsupported sequence drill/);
  });

  it("refuse to mix a lesson that is not a sequence of its own rule", () => {
    const lessons = { table: { factor: 2 }, both: { sequence: "mixed", of: ["a", "b"] } };
    for (const slug of ["table", "both", "absent"]) {
      expect(() => sequenceContent("course/all", { sequence: "mixed", of: [slug, "other"] }, (name) => lessons[name])).toThrow(new RegExp(`${slug} is not a sequence lesson`));
    }
  });

  it("build the same rows on every build", () => {
    const drill = { sequence: "step", steps: [2, 3, 4, 5, 6, 7, 8, 9], limit: 100 };
    expect(sequenceContent("course/lesson", drill)).toEqual(sequenceContent("course/lesson", drill));
  });
});

describe("the course «Продолжи ряд»", () => {
  const courses = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "courses");
  let out;
  let lessons;
  beforeAll(() => {
    out = fs.mkdtempSync(path.join(os.tmpdir(), "repka-sequences-"));
    buildContent({ root: courses, out });
    const course = JSON.parse(fs.readFileSync(path.join(out, "courses", "sequences.json"), "utf8"));
    lessons = course.modules.flatMap((module) => module.lessons).map((summary) => ({
      summary,
      lesson: JSON.parse(fs.readFileSync(path.join(out, "lessons", "sequences", `${summary.slug}.json`), "utf8")),
    }));
  });
  afterAll(() => fs.rmSync(out, { recursive: true, force: true }));

  it("has 31 untimed lessons, each a card of solved rows and a game", () => {
    expect(lessons).toHaveLength(31);
    for (const { summary, lesson } of lessons) {
      expect(isLesson(lesson), summary.slug).toBe(true);
      expect(summary.untimed, summary.slug).toBe(true);
      const [theory, drill] = lesson.cards;
      expect(theory.body, summary.slug).toMatch(/^<p>/);
      expect(theory.body, summary.slug).not.toContain("<table");
      expect(drill).toMatchObject({ kind: "drill", untimed: true });
      expect(drill.seconds).toBeUndefined();
      expect(drill.examples.length, summary.slug).toBeGreaterThanOrEqual(3);
      expect(drill.facts.length, summary.slug).toBeGreaterThan(DRILL_ROUNDS * 2);
    }
  });

  it("asks only rows with one answer, drawn within what a phone shows", () => {
    for (const { summary, lesson } of lessons) {
      const { facts } = lesson.cards[1];
      expect(new Set(facts.map(({ prompt }) => prompt)).size, summary.slug).toBe(facts.length);
      for (const { prompt, answer, terms, hops, rows, marks = [], rule, near, trap } of facts) {
        const where = `${summary.slug}: ${prompt}`;
        expect(terms.filter((term) => term === null), where).toHaveLength(1);
        expect(prompt, where).toBe(terms.map((term) => term ?? "□").join(", "));
        // No rule a learner may read in the row gives another number. The primes are a row no reading explains.
        const read = [...continuations(terms)];
        expect(read.every((value) => value === answer), `${where} reads ${read}`).toBe(true);
        if (summary.slug !== "famous") expect(read, where).toEqual([answer]);
        const whole = terms.map((term) => term ?? answer);
        expect(whole.length, where).toBeLessThanOrEqual(7);
        expect(whole.length * String(Math.max(...whole)).length, where).toBeLessThanOrEqual(18);
        if (hops) expect(hops, where).toHaveLength(whole.length - (rows ?? 1));
        for (const index of marks) expect(whole[index], where).toBeDefined();
        expect(rule, where).toMatch(/[.]$/);
        expect(near.length, where).toBeGreaterThanOrEqual(2);
        for (const wrong of [...near, ...(trap === undefined ? [] : [trap])]) {
          expect(whole, `${where}: ${wrong}`).not.toContain(wrong);
          expect(wrong, where).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });

  it("writes on the arcs the steps that the terms take", () => {
    const apply = (value, hop) => {
      const [, sign, factor, by] = hop.match(/^(?:([×÷])(\d+))?(?:([+−]\d+))?$/);
      const scaled = sign === "×" ? value * Number(factor) : sign === "÷" ? value / Number(factor) : value;
      return scaled + Number((by ?? "0").replace("−", "-"));
    };
    for (const { summary, lesson } of lessons) {
      for (const { prompt, answer, terms, hops, rows = 1 } of lesson.cards[1].facts) {
        const whole = terms.map((term) => term ?? answer);
        for (const [index, hop] of (hops ?? []).entries()) expect(apply(whole[index], hop), `${summary.slug}: ${prompt}`).toBe(whole[index + rows]);
      }
    }
  });

  it("offers three answers and always the lesson's own mistake", () => {
    for (const { summary, lesson } of lessons) {
      const drill = lesson.cards[1];
      for (let round = 0; round < 5; round++) {
        const game = drillQuestions(drill);
        expect(game, summary.slug).toHaveLength(DRILL_ROUNDS);
        for (const { prompt, answer, options, terms } of game) {
          expect(new Set(options).size, `${summary.slug}: ${prompt}`).toBe(3);
          expect(options).toContain(answer);
          for (const option of options) if (option !== answer) expect(terms, `${summary.slug}: ${prompt}`).not.toContain(option);
          const trap = drill.facts.find((fact) => fact.prompt === prompt).trap;
          if (trap !== undefined) expect(options).toContain(trap);
        }
      }
    }
  });

  it("can ask every row its introductions solve", () => {
    for (const [text, answer] of [
      ["7, 9, 11, 13, □", 15], ["15, 20, 25, 30, □", 35], ["23, 33, 43, 53, □", 63], ["4, 8, 12, 16, □", 20], ["27, 34, 41, 48, □", 55],
      ["17, 15, 13, 11, □", 9], ["80, 70, 60, 50, □", 40], ["45, 40, 35, 30, □", 25], ["52, 45, 38, 31, □", 24], ["14, 22, 30, 38, □", 46], ["61, 55, 49, 43, □", 37],
      ["6, 9, □, 15, 18", 12], ["□, 14, 21, 28, 35", 7], ["41, □, 29, 23, 17", 35],
      ["340, 360, 380, 400, □", 420], ["250, 350, 450, 550, □", 650], ["188, 194, 200, 206, □", 212], ["278, 285, 292, 299, □", 306], ["500, 475, 450, 425, □", 400], ["910, 860, 810, 760, □", 710],
      ["3, 6, 12, 24, □", 48], ["2, 6, 18, 54, □", 162], ["7, 70, 700, □", 7000], ["96, 48, 24, 12, □", 6], ["5000, 500, 50, □", 5], ["3, 6, 9, 12, □", 15],
      ["2, 3, 5, 8, 12, □", 17], ["1, 4, 9, 16, 25, □", 36], ["5, 14, 22, 29, 35, □", 40], ["3, 4, 6, 10, 18, □", 34],
      ["1, 3, 4, 6, 7, 9, □", 10], ["5, 9, 7, 11, 9, 13, □", 11], ["1, 2, 3, 6, 7, 14, □", 15], ["2, 30, 4, 40, 6, 50, □", 8],
      ["2, 3, 5, 8, 13, □", 21], ["1, 3, 7, 15, 31, □", 63], ["15, 22, 29, 36, □", 43], ["5, 10, 20, 40, □", 80],
    ]) {
      expect(answers(text), text).toEqual([answer]);
    }
  });
});

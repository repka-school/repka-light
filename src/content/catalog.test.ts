import { describe, expect, it } from "vitest";
import { gradesOf, readFilter, shelves, subjectsOf, type Shelf } from "./catalog";
import { courseProgress, type CourseProgress } from "./progress";
import type { CourseSummary } from "./types";

const course = (slug: string, subject: string | undefined, grades: string[], group?: string): CourseSummary => ({
  slug, title: slug, description: "", cover: null, grades, lessons: 1, questions: [`${slug}/1`], ...(subject && { subject }), ...(group && { group }),
});
const none = { results: {}, last: {} };
const progress = (...courses: CourseSummary[]): CourseProgress[] => courses.map((c) => courseProgress(c, none));
/** A shelf as slugs: a group as its title and its courses. */
const outline = (list: Shelf[]) =>
  list.map(({ subject, entries }) => [subject, entries.map((e) => (e.kind === "course" ? e.progress.course.slug : [e.title, e.courses.map((p) => p.course.slug)]))]);

const olympiad = course("olympiad", "math", ["2"]);
const graphs = course("graphs", "math", ["7", "8", "9"]);
const add = course("add", "math", ["1", "2"], "Арифметика");
const divide = course("divide", "math", ["2", "3"], "Арифметика");
const english = course("english", "english", ["2"]);
const all = [olympiad, graphs, add, divide, english];

describe("subjectsOf and gradesOf", () => {
  it("lists subjects in the order their first course is listed, one without a subject last", () => {
    expect(subjectsOf([course("x", undefined, []), english, olympiad])).toEqual(["english", "math", ""]);
  });

  it("lists every grade once, youngest first, numerically", () => {
    expect(gradesOf([graphs, add, course("y", "math", ["10", "11"])])).toEqual(["1", "2", "7", "8", "9", "10", "11"]);
  });
});

describe("shelves", () => {
  it("puts each subject on its own shelf, the youngest grade first, and folds a pack under its title", () => {
    expect(outline(shelves(progress(...all), { subject: null, grade: null }))).toEqual([
      ["math", [["Арифметика", ["add", "divide"]], "olympiad", "graphs"]],
      ["english", ["english"]],
    ]);
  });

  it("keeps only the courses for the chosen grade and subject", () => {
    expect(outline(shelves(progress(...all), { subject: null, grade: [3, 3] }))).toEqual([["math", ["divide"]]]);
    expect(outline(shelves(progress(...all), { subject: "english", grade: null }))).toEqual([["english", ["english"]]]);
    expect(outline(shelves(progress(...all), { subject: "math", grade: [2, 2] }))).toEqual([["math", [["Арифметика", ["add", "divide"]], "olympiad"]]]);
  });

  it("includes any tagged grade in the inclusive range", () => {
    const sparse = course("sparse", "math", ["1", "9"]);
    expect(outline(shelves(progress(...all, sparse), { subject: "math", grade: [3, 7] }))).toEqual([["math", ["divide", "graphs"]]]);
  });

  it("shows a course that names no grade whatever the grade", () => {
    const any = course("any", "math", []);
    expect(outline(shelves(progress(any, graphs), { subject: null, grade: [8, 8] }))).toEqual([["math", ["graphs", "any"]]]);
  });
});

describe("readFilter", () => {
  const read = (search: string) => readFilter(all, new URLSearchParams(search));

  it("reads the subject and the grade from the address", () => {
    expect(read("subject=math&grade=7")).toEqual({ subject: "math", grade: [7, 7] });
    expect(read("")).toEqual({ subject: null, grade: null });
  });

  it("reads a range and ignores reversed, malformed or unavailable endpoints", () => {
    expect(read("grade=3-8")).toEqual({ subject: null, grade: [3, 8] });
    for (const grade of ["8-3", "3-", "1-5", "2-3-7", "08"]) expect(read("grade=" + grade).grade).toBeNull();
  });

  it("drops a subject the list does not have and a grade no course of the subject is for", () => {
    expect(read("subject=history&grade=2")).toEqual({ subject: null, grade: [2, 2] });
    expect(read("subject=english&grade=7")).toEqual({ subject: "english", grade: null });
    expect(read("grade=5")).toEqual({ subject: null, grade: null });
  });
});

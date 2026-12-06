import { describe, expect, it } from "vitest";
import type { CourseSummary } from "./types";
import { courseProgress, nextLesson, splitCourses, type Practice } from "./progress";
import type { Outcome } from "@/store/storage";

const course = (slug: string, questions: string[]): CourseSummary => ({ slug, title: slug, description: "", cover: null, grades: [], lessons: 1, questions });
/** Saved results, each settled at the given time: a course's last practice is the latest of its own. */
function results(...entries: [id: string, outcome: Outcome, at: string][]): Practice {
  const saved: Practice = { results: {}, last: {} };
  for (const [id, outcome, at] of entries) {
    saved.results[id] = { outcome, choices: [1] };
    const course = id.split("/")[0];
    if (at > (saved.last[course] ?? "")) saved.last[course] = at;
  }
  return saved;
}
const none: Practice = { results: {}, last: {} };

const a = course("a", ["a/1", "a/2"]);
const b = course("b", ["b/1"]);
const c = course("c", ["c/1", "c/2"]);
const slugs = (list: { course: CourseSummary }[]) => list.map((p) => p.course.slug);

describe("splitCourses", () => {
  it("lists every course as not started when nothing is saved", () => {
    const { started, others } = splitCourses([a, b, c], none);
    expect(started).toEqual([]);
    expect(slugs(others)).toEqual(["a", "b", "c"]);
  });

  it("counts a course as started from its first answer, right or wrong", () => {
    const { started, others } = splitCourses([a, b, c], results(["b/1", "wrong", "2026-01-01T10:00:00.000Z"]));
    expect(slugs(started)).toEqual(["b"]);
    expect(slugs(others)).toEqual(["a", "c"]);
  });

  it("puts the most recently practised course first", () => {
    const saved = results(["a/1", "first", "2026-01-01T10:00:00.000Z"], ["c/1", "second", "2026-01-03T10:00:00.000Z"], ["c/2", "first", "2026-01-02T10:00:00.000Z"], ["b/1", "first", "2026-01-02T12:00:00.000Z"]);
    expect(slugs(splitCourses([a, b, c], saved).started)).toEqual(["c", "b", "a"]);
  });

  it("keeps every course in its listed order beside the two parts", () => {
    expect(slugs(splitCourses([a, b, c], results(["b/1", "wrong", "2026-01-01T10:00:00.000Z"])).all)).toEqual(["a", "b", "c"]);
  });

  it("ignores saved answers of tasks no listed course has", () => {
    expect(splitCourses([a], results(["gone/1", "first", "2026-01-01T10:00:00.000Z"])).started).toEqual([]);
  });
});

describe("courseProgress", () => {
  it("counts first-try answers and is finished only when all are", () => {
    expect(courseProgress(a, results(["a/1", "first", "t1"], ["a/2", "second", "t2"]))).toMatchObject({ done: 1, answered: 2, total: 2, finished: false, last: "t2" });
    expect(courseProgress(a, results(["a/1", "first", "t1"], ["a/2", "first", "t2"]))).toMatchObject({ done: 2, finished: true });
    expect(courseProgress(course("empty", []), none)).toMatchObject({ done: 0, total: 0, finished: false, last: "" });
  });
});

describe("nextLesson", () => {
  const listed = { questions: ["q/1", "q/2", "q/3"], drills: ["q/game"], path: [{ lesson: "one", questions: 2 }, { lesson: "game", questions: 0, drills: 1 }, { lesson: "three", questions: 1 }] };

  it("is the first lesson while nothing is saved", () => {
    expect(nextLesson(listed, none)).toBe("one");
  });

  it("stays on a lesson until every question of it is solved on the first try", () => {
    expect(nextLesson(listed, results(["q/1", "first", "t1"], ["q/2", "second", "t2"]))).toBe("one");
    expect(nextLesson(listed, results(["q/1", "first", "t1"], ["q/2", "first", "t2"]))).toBe("game");
  });

  it("passes a game only with a perfect score, and skips to the first lesson left", () => {
    const solved = results(["q/1", "first", "t1"], ["q/2", "first", "t2"]);
    expect(nextLesson(listed, { ...solved, drills: { "q/game": 9 } })).toBe("game");
    expect(nextLesson(listed, { ...solved, drills: { "q/game": 10 } })).toBe("three");
    expect(nextLesson(listed, { ...results(["q/3", "first", "t3"]), drills: { "q/game": 10 } })).toBe("one");
  });

  it("is null when every lesson is finished, and for a course that does not list its lessons", () => {
    expect(nextLesson(listed, { ...results(["q/1", "first", "t1"], ["q/2", "first", "t2"], ["q/3", "first", "t3"]), drills: { "q/game": 10 } })).toBeNull();
    expect(nextLesson(a, none)).toBeNull();
    expect(courseProgress(a, none).next).toBeNull();
  });
});

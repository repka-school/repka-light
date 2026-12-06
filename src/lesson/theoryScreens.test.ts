import { describe, expect, it } from "vitest";
import { hasScreens, theoryScreens } from "./theoryScreens";

describe("theoryScreens", () => {
  it("keeps a body without rules as one plain screen", () => {
    const body = "<p>Граф состоит из вершин и рёбер.</p>\n<blockquote><p><strong>!</strong> Петель нет.</p></blockquote>";
    const screens = theoryScreens(body);
    expect(screens).toEqual([{ html: body }]);
    expect(hasScreens(screens)).toBe(false);
  });

  it("cuts the body at its rules and drops the rules", () => {
    const screens = theoryScreens("<p>Первый.</p>\n<hr>\n<p>Второй.</p><p>Ещё.</p>\n<hr>\n<p>Третий.</p>");
    expect(screens.map((screen) => screen.html)).toEqual(["<p>Первый.</p>", "<p>Второй.</p><p>Ещё.</p>", "<p>Третий.</p>"]);
    expect(hasScreens(screens)).toBe(true);
  });

  it("reads a screen that opens with a task frame as a statement and its solution", () => {
    const [screen, next] = theoryScreens([
      "<blockquote><p><strong>Задача.</strong> Какие числа в квадрате дают 64?</p></blockquote>",
      "<p>Подходит 8.</p>",
      "<p>Подходит и −8.</p>",
      "<hr>",
      "<blockquote><p><strong>Определение.</strong> Квадратный корень.</p></blockquote>",
    ].join("\n"));
    expect(screen.task).toEqual({ title: "Задача", question: "<p>Какие числа в квадрате дают 64?</p>", solution: "<p>Подходит 8.</p>\n<p>Подходит и −8.</p>" });
    expect(next.task).toBeUndefined();
  });

  it("keeps a second paragraph of the statement and names a «Попробуй» task", () => {
    const [screen] = theoryScreens("<blockquote><p><strong>Попробуй.</strong> Найди корни.</p><p>Их два.</p></blockquote><p>−3 и 3.</p>");
    expect(screen.task).toEqual({ title: "Попробуй", question: "<p>Найди корни.</p><p>Их два.</p>", solution: "<p>−3 и 3.</p>" });
  });

  it("shows a lone task as a screen", () => {
    expect(hasScreens(theoryScreens("<blockquote><p><strong>Задача.</strong> Сколько?</p></blockquote><p>Два.</p>"))).toBe(true);
  });

  it("does not take a frame in the middle of a screen for a task", () => {
    const [screen] = theoryScreens("<p>Вступление.</p><blockquote><p><strong>Задача.</strong> Сколько?</p></blockquote>");
    expect(screen.task).toBeUndefined();
  });
});

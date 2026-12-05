import { describe, expect, it } from "vitest";
import { descriptions, lessonName, pageNames, pageTitle, programName, SITE_TITLE } from "./head";

describe("a tab's title", () => {
  it("is the screen's name, then the site's, with the dash kept on the name's line", () => {
    expect(pageTitle(pageNames.courses)).toBe("Все курсы\u00A0— Репка");
    expect(pageTitle(lessonName("Умножение на 7", "Таблица умножения"))).toBe("Умножение на 7 · Таблица умножения\u00A0— Репка");
    expect(pageTitle(programName("Математика, 8 класс"))).toBe("Программа «Математика, 8 класс»\u00A0— Репка");
  });

  it("is the site's own for the index page", () => {
    expect(pageTitle()).toBe(SITE_TITLE);
  });
});

describe("a description", () => {
  it("adds to a course's words how much there is of it", () => {
    expect(descriptions.course({ description: "Учись рассуждать", grades: ["2"], lessons: 35, questions: 195 })).toBe("Учись рассуждать. 2 класс · 35 уроков · 195 заданий.");
    // A course of games has no tasks to count, and a description may end as it likes.
    expect(descriptions.course({ description: "Каждый урок — игра на время!", grades: ["2", "3"], lessons: 1, questions: 0 })).toBe("Каждый урок — игра на время! 2–3 класс · 1 урок.");
    expect(descriptions.course({ description: "", grades: [], lessons: 2, questions: 3 })).toBe("2 урока · 3 задания.");
  });

  it("says which lesson it is, whose, and what it holds", () => {
    expect(descriptions.lesson("Графы", "Вершины и рёбра", { theoryCount: 2, questions: 7 })).toBe("Урок «Вершины и рёбра» курса «Графы»: 2 теории, 7 заданий. Ответ проверяется сразу, после ошибки есть подсказка и вторая попытка.");
    expect(descriptions.lesson("Английский", "Привет!", { theoryCount: 1, questions: 17, speakingCount: 1 })).toContain("1 теория, 17 заданий, 1 устная карточка.");
    expect(descriptions.lesson("Таблица умножения", "Умножение на 7", { theoryCount: 1, questions: 0, drill: true })).toBe("Урок «Умножение на 7» курса «Таблица умножения»: таблица и игра на время.");
    expect(descriptions.lesson("Продолжи ряд", "Шаг 1 и 2", { theoryCount: 1, questions: 0, drill: true, untimed: true })).toBe("Урок «Шаг 1 и 2» курса «Продолжи ряд»: примеры и игра.");
  });

  it("names a program's topics, as many as fit", () => {
    expect(descriptions.program({ description: "Главные темы 8 класса.", topics: ["Корни", "Функции y = k/x, y = x³"] })).toBe("Главные темы 8 класса. Темы: Корни; Функции y = k/x, y = x³.");
    expect(descriptions.program({ description: "План", topics: [] })).toBe("План.");
    const long = descriptions.program({ description: "План.", topics: Array.from({ length: 40 }, (_, i) => `Тема номер ${i + 1}`) });
    expect(long.length).toBeLessThanOrEqual(300);
    // Whole names only: the last one that fits, then the mark that more follow.
    expect(long).toMatch(/Тема номер \d+; …$/);
  });
});

import { describe, expect, it } from "vitest";
import { reportUrl } from "@/report";

const fields = (url: string) => Object.fromEntries(new URL(url).searchParams);

describe("reportUrl", () => {
  it("opens a new issue on the site's repository", () => {
    expect(reportUrl({ page: "https://example.org/" })).toMatch(/^https:\/\/github\.com\/repka-school\/repka-light\/issues\/new\?/);
  });

  it("names the page on a screen without a task", () => {
    const { title, body } = fields(reportUrl({ page: "https://example.org/courses" }));
    expect(title).toBe("Ошибка на сайте");
    expect(body).toBe("Страница: https://example.org/courses\n\nЧто не так:\n");
  });

  it("names the task's number and id on a task", () => {
    const { title, body } = fields(reportUrl({ page: "https://example.org/course/a/lesson/b", task: { number: 3, id: "q-7" } }));
    expect(title).toBe("Ошибка в задании 3");
    expect(body).toBe("Страница: https://example.org/course/a/lesson/b\nЗадание 3 (q-7)\n\nЧто не так:\n");
  });
});

// «Сообщить об ошибке»: a new GitHub issue, filled in with the page and, in a
// lesson, the task, so a report says which task is wrong.
import { t } from "@/strings";

const NEW_ISSUE = "https://github.com/repka-school/repka-light/issues/new";

/** What a report is about: the page's address and, on a task, its number and id. */
export type ReportAbout = { page: string; task?: { number: number; id: string } };

export function reportUrl({ page, task }: ReportAbout): string {
  const where = task ? t.report.taskLine(task.number, task.id) : null;
  const body = [t.report.pageLine(page), where, "", t.report.prompt, ""].filter((line) => line !== null).join("\n");
  const title = task ? t.report.taskTitle(task.number) : t.report.title;
  return `${NEW_ISSUE}?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
}

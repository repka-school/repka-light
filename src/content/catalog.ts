// How the course list is laid out: by subject, narrowed to a grade, with the
// courses of one pack folded under the pack's title. Every course stands on
// its shelf, started or not. Keys only; the screen turns them into words.
import type { CourseProgress } from "./progress";
import type { CourseSummary } from "./types";

/** What the learner narrowed the list to; null is every subject or every grade. */
export type GradeRange = [min: number, max: number];
export type CatalogFilter = { subject: string | null; grade: GradeRange | null };

/** One thing on a shelf: a course on its own, or the courses of a pack under its title. */
export type ShelfEntry = { kind: "course"; progress: CourseProgress } | { kind: "group"; title: string; courses: CourseProgress[] };

/** The courses of one subject. */
export type Shelf = { subject: string; entries: ShelfEntry[] };

/** A course without a subject goes on a shelf of its own at the end. */
export const NO_SUBJECT = "";

const subjectOf = (course: Pick<CourseSummary, "subject">) => course.subject ?? NO_SUBJECT;
const gradeNumbers = (course: Pick<CourseSummary, "grades">) => course.grades.map((grade) => parseInt(grade, 10)).filter((n) => !Number.isNaN(n));
/** The youngest grade a course is for; a course that names none comes last. */
const youngest = (course: Pick<CourseSummary, "grades">) => Math.min(...gradeNumbers(course), Infinity);

/** The subjects in the order their first course is listed, a course without one last. */
export function subjectsOf(courses: Pick<CourseSummary, "subject">[]): string[] {
  const subjects = [...new Set(courses.map(subjectOf))];
  return [...subjects.filter((s) => s !== NO_SUBJECT), ...subjects.filter((s) => s === NO_SUBJECT)];
}

/** Every grade some course is for, youngest first. */
export function gradesOf(courses: Pick<CourseSummary, "grades">[]): string[] {
  return [...new Set(courses.flatMap(gradeNumbers))].sort((a, b) => a - b).map(String);
}

/** Whether a course is in the filter. A course that names no grade is for every grade. */
export function inFilter(course: Pick<CourseSummary, "subject" | "grades">, { subject, grade }: CatalogFilter): boolean {
  if (subject !== null && subjectOf(course) !== subject) return false;
  return grade === null || !course.grades.length || gradeNumbers(course).some((n) => n >= grade[0] && n <= grade[1]);
}

/**
 * The filter a page address asks for, with what the list cannot show dropped:
 * an unknown subject, and a grade no course of the chosen subject is for.
 * When the address names no grade the list can show, the learner's own grade
 * (`mine`) stands in, if the subject has a course for it.
 */
export function readFilter(courses: Pick<CourseSummary, "subject" | "grades">[], params: URLSearchParams, mine: number | null = null): CatalogFilter {
  const askedSubject = params.get("subject");
  const subject = askedSubject !== null && subjectsOf(courses).includes(askedSubject) ? askedSubject : null;
  // Existing grade=8 links select both endpoints. A range uses grade=7-9.
  const match = /^(\d+)(?:-(\d+))?$/.exec(params.get("grade") ?? "");
  const grades = gradesOf(courses.filter((course) => inFilter(course, { subject, grade: null })));
  if (match) {
    const min = match[1];
    const max = match[2] ?? min;
    if (grades.includes(min) && grades.includes(max) && Number(min) <= Number(max)) {
      return { subject, grade: [Number(min), Number(max)] };
    }
  }
  return { subject, grade: mine !== null && grades.includes(String(mine)) ? [mine, mine] : null };
}

/**
 * The courses in the filter, a shelf per subject. On a shelf the youngest
 * grade comes first, and courses for the same grade keep their listed order.
 * The courses of one pack stay together under its title, where the youngest
 * of them would stand; one left alone by the filter stands as a course.
 */
export function shelves(courses: CourseProgress[], filter: CatalogFilter): Shelf[] {
  const shown = courses.filter((progress) => inFilter(progress.course, filter));
  return subjectsOf(shown.map((p) => p.course)).map((subject) => {
    const entries: ShelfEntry[] = [];
    const groups = new Map<string, Extract<ShelfEntry, { kind: "group" }>>();
    for (const progress of shown.filter((p) => subjectOf(p.course) === subject)) {
      const title = progress.course.group;
      if (title === undefined) {
        entries.push({ kind: "course", progress });
        continue;
      }
      const group = groups.get(title);
      if (group) group.courses.push(progress);
      else {
        const created = { kind: "group" as const, title, courses: [progress] };
        groups.set(title, created);
        entries.push(created);
      }
    }
    const coursesOf = (entry: ShelfEntry) => (entry.kind === "course" ? [entry.progress] : entry.courses);
    const age = (entry: ShelfEntry) => Math.min(...coursesOf(entry).map((p) => youngest(p.course)));
    // The sort is stable, so entries for the same grade keep their listed order.
    const sorted = entries
      .map((entry): ShelfEntry => (entry.kind === "group" && entry.courses.length === 1 ? { kind: "course", progress: entry.courses[0] } : entry))
      .sort((a, b) => (age(a) < age(b) ? -1 : age(a) > age(b) ? 1 : 0));
    return { subject, entries: sorted };
  });
}

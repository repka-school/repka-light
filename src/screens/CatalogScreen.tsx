import type { ReactNode } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";
import { BookOpen, ChevronDown, FileText, GraduationCap, Layers, Sprout } from "lucide-react";
import { PageHeading } from "@/ui/components/PageHeading";
import { Badge } from "@/ui/components/ui/badge";
import { Button } from "@/ui/components/ui/button";
import { Progress } from "@/ui/components/ui/progress";
import { TheoryPicture } from "@/ui/pictures/TheoryPicture";
import { KEEP_SCROLL, Page } from "@/components/Chrome";
import { ListSwitch } from "@/components/ListSwitch";
import { LoadError, Loading } from "@/components/LoadState";
import { gradesOf, inFilter, readFilter, shelves, subjectsOf, type CatalogFilter, type ShelfEntry } from "@/content/catalog";
import { pageNames, pageTitle } from "@/content/head";
import { loadIndex, useLoaded } from "@/content/load";
import { coursePath, lessonPath } from "@/content/paths";
import { splitCourses, type CourseProgress } from "@/content/progress";
import type { CourseSummary } from "@/content/types";
import { saveProfile, useSaved } from "@/store/store";
import { t } from "@/strings";

/** How many started courses show before «Показать все начатые». */
const STARTED_SHOWN = 3;

/**
 * What the learner opened and closed on the list. It is kept with the page's
 * place in the browser's history, so Back from a course shows the list as it
 * was left. A new filter starts again from what the list opens by itself.
 */
function useFolds() {
  const { search, state } = useLocation();
  const navigate = useNavigate();
  const kept = (state as { folds?: unknown } | null)?.folds;
  const folds: Record<string, unknown> = kept && typeof kept === "object" ? (kept as Record<string, unknown>) : {};
  return {
    isOpen: (key: string, byItself: boolean): boolean => (typeof folds[key] === "boolean" ? folds[key] : byItself),
    set: (key: string, open: boolean) => void navigate({ search }, { replace: true, state: { ...KEEP_SCROLL, folds: { ...folds, [key]: open } } }),
  };
}

/**
 * The course list. On top are the choice of subject and grade, which the
 * page address keeps, and the grade is remembered for the next visit. Then
 * the courses the learner is in the middle of, a row each, the latest first,
 * with the finished ones folded under them. Then every course on a shelf per
 * subject, the youngest grade first, started or not, so a pack keeps all its
 * courses; the courses of one pack are folded under its title.
 */
export default function CatalogScreen() {
  const index = useLoaded("index", loadIndex);
  const saved = useSaved();
  const [params] = useSearchParams();
  const folds = useFolds();
  const courses = index.data?.courses ?? [];
  const { all, started } = splitCourses(courses, saved);
  const filter = readFilter(courses, params, saved.profile.grade ?? null);
  // The grade says which courses to offer. A started course stays in sight whatever grade it is for.
  const mine = started.filter((progress) => inFilter(progress.course, { subject: filter.subject, grade: null }));
  const current = mine.filter((progress) => !progress.finished);
  const finished = mine.filter((progress) => progress.finished);
  const everyStarted = folds.isOpen("started", false);
  const list = shelves(all, filter);
  // A shelf is named when there is more than one, or the learner's own courses stand above it.
  const named = list.length > 1 || mine.length > 0;
  return (
    <Page focusKey="catalog" busy={index.loading} title={pageTitle(pageNames.courses)}>
      <section className="courses-page">
        {/* The way to the programs; left out while there are none. */}
        {!!index.data?.programs.length && <ListSwitch />}
        <div className="courses-heading">
          <PageHeading>{t.catalogTitle}</PageHeading>
          <p className="courses-intro">{t.catalogIntro}</p>
        </div>
        {index.loading && <Loading />}
        {index.error && <LoadError onRetry={index.retry} />}
        {courses.length > 0 && <CatalogFilters courses={courses} filter={filter} />}
        {current.length > 0 && (
          <section className="courses-section" aria-labelledby="started-courses">
            <h2 id="started-courses">{t.startedCourses}</h2>
            <ul className="started-list" id="started-list">
              {(everyStarted ? current : current.slice(0, STARTED_SHOWN)).map((progress, i) => (
                <StartedRow key={progress.course.slug} progress={progress} lead={i === 0} />
              ))}
            </ul>
            {current.length > STARTED_SHOWN && (
              <button type="button" className="started-more" aria-expanded={everyStarted} aria-controls="started-list" onClick={() => folds.set("started", !everyStarted)}>
                {everyStarted ? t.startedFewer : t.startedAll(current.length)}
                <ChevronDown aria-hidden="true" />
              </button>
            )}
          </section>
        )}
        {finished.length > 0 && (
          <Fold className="finished-fold" open={folds.isOpen("finished", false)} onToggle={(open) => folds.set("finished", open)}>
            <summary>
              {t.finishedCourses}
              <span className="finished-count">{finished.length}</span>
              <ChevronDown className="fold-chevron" aria-hidden="true" />
            </summary>
            <ul className="started-list">
              {finished.map((progress) => (
                <StartedRow key={progress.course.slug} progress={progress} lead={false} />
              ))}
            </ul>
          </Fold>
        )}
        {list.map(({ subject, entries }) => (
          <section key={subject} className="courses-section" data-subject={subject} aria-labelledby={named ? `subject-${subject}` : undefined}>
            {named && <h2 id={`subject-${subject}`}>{t.subject(subject)}</h2>}
            <ul className="catalog-cards">
              {entries.map((entry) =>
                entry.kind === "course" ? (
                  <CatalogCard key={entry.progress.course.slug} progress={entry.progress} />
                ) : (
                  // Under a chosen grade the list is short and a pack's courses are what was asked for, so the pack opens by itself.
                  <Group key={`group:${entry.title}`} entry={entry}
                    open={folds.isOpen(`group:${entry.title}`, filter.grade !== null)}
                    onToggle={(open) => folds.set(`group:${entry.title}`, open)} />
                ),
              )}
            </ul>
          </section>
        ))}
      </section>
    </Page>
  );
}

/** A `details` whose state the screen keeps. The browser opens and closes it; the screen hears of it and remembers. */
function Fold({ open, onToggle, className, children }: { open: boolean; onToggle: (open: boolean) => void; className?: string; children: ReactNode }) {
  return (
    <details className={className} open={open} onToggle={(event) => event.currentTarget.open !== open && onToggle(event.currentTarget.open)}>
      {children}
    </details>
  );
}

/**
 * The subject and the grade above the list. The chosen subject sets the
 * grades on offer. Both update the address in place.
 */
function CatalogFilters({ courses, filter }: { courses: CourseSummary[]; filter: CatalogFilter }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const subjects = subjectsOf(courses);
  const grades = gradesOf(courses.filter((course) => inFilter(course, { subject: filter.subject, grade: null })));
  const search = (subject: string | null, grade: string | null) => {
    const next = new URLSearchParams();
    if (subject !== null) next.set("subject", subject);
    if (grade) next.set("grade", grade);
    const query = next.toString();
    return query ? `?${query}` : "";
  };
  // A subject keeps the grade the address names, also one it has no course for: the next subject may have.
  const asked = params.get("grade");
  const choice = (key: string, label: string, subject: string | null) => (
    <Link key={key} to={{ search: search(subject, asked) }} replace state={KEEP_SCROLL} aria-current={filter.subject === subject ? "true" : undefined}>
      {label}
    </Link>
  );
  /** A chosen grade is remembered as the learner's own; «Все классы» forgets it. The address changes once the grade is saved, so the list never shows the old one. */
  const chooseGrade = async (grade: number | null) => {
    await saveProfile({ grade: grade ?? undefined });
    void navigate({ search: search(filter.subject, grade === null ? null : String(grade)) }, { replace: true, state: KEEP_SCROLL });
  };
  if (subjects.length < 2 && grades.length < 2) return null;
  return (
    <div className="catalog-filters">
      {subjects.length > 1 && (
        <nav className="catalog-filter" id="filter-subject" aria-label={t.filterSubject}>
          {choice("all", t.allSubjects, null)}
          {subjects.map((subject) => choice(subject, t.subject(subject), subject))}
        </nav>
      )}
      {grades.length > 1 && <GradeSelect grades={grades} range={filter.grade} onChange={(grade) => void chooseGrade(grade)} />}
    </div>
  );
}

/** One grade or all of them. A range from a shared address shows as a choice of its own until another is made. */
function GradeSelect({ grades, range, onChange }: { grades: string[]; range: CatalogFilter["grade"]; onChange: (grade: number | null) => void }) {
  const span = range && range[0] !== range[1] ? `${range[0]}-${range[1]}` : null;
  const value = span ?? (range ? String(range[0]) : "");
  return (
    <label className="grade-filter">
      <span>{t.filterGrade}</span>
      <span className="grade-select">
        <select id="filter-grade" value={value} onChange={(event) => /^\d*$/.test(event.target.value) && onChange(event.target.value ? Number(event.target.value) : null)}>
          <option value="">{t.allGrades}</option>
          {span && range && <option value={span}>{t.grades(range.map(String))}</option>}
          {grades.map((grade) => (
            <option key={grade} value={grade}>
              {t.gradeName(grade)}
            </option>
          ))}
        </select>
        <ChevronDown aria-hidden="true" />
      </span>
    </label>
  );
}

const progressText = ({ course, answered, total, done }: CourseProgress) => (!course.questions.length && course.drills?.length ? t.drill.progress(answered, total, done) : t.progressLine(answered, total, done));
/** Where a course's button leads: into the next lesson of a course in progress, otherwise to the course. */
const resumePath = ({ course, answered, finished, next }: CourseProgress) => (answered > 0 && !finished && next ? lessonPath(course.slug, next) : coursePath(course.slug));
const FinishedBadge = () => (
  <Badge variant="secondary" className="course-finished">
    <span aria-hidden="true">✓</span> {t.courseFinished}
  </Badge>
);

/**
 * A started course as a row: its cover, title and progress, and a button
 * into its next lesson. The first row carries the filled button.
 */
function StartedRow({ progress, lead }: { progress: CourseProgress; lead: boolean }) {
  const { course, done, answered, total, finished } = progress;
  const action = finished ? t.openCourse : t.continueCourse;
  return (
    <li className={`started-row${finished ? " is-finished" : ""}`} data-course={course.slug}>
      <span className="started-cover">
        <CourseCover course={course} size={64} />
      </span>
      <span className="started-body">
        <span className="catalog-card-title">
          {/* Its ::after stretches over the whole row, so the row leads to the course. */}
          <Link className="course-title" to={coursePath(course.slug)}>
            {course.title}
          </Link>
          {finished && <FinishedBadge />}
        </span>
        <Progress className="catalog-card-progress" value={answered} strong={done} max={total} label={t.progressLabel(course.title)} text={progressText(progress)} />
      </span>
      <Button asChild variant={lead ? "default" : "outline"} className={`started-action ${lead ? "primary" : "secondary"}`}>
        <Link to={resumePath(progress)} aria-label={`${action}: ${course.title}`}>
          {action}
        </Link>
      </Button>
    </li>
  );
}

function Group({ entry, open, onToggle }: { entry: Extract<ShelfEntry, { kind: "group" }>; open: boolean; onToggle: (open: boolean) => void }) {
  const courses = entry.courses.map((p) => p.course);
  const covered = courses.filter((course) => course.cover || coverPictureOf(course)).slice(0, 4);
  const started = entry.courses.filter((p) => p.answered > 0).length;
  return (
    <li className="catalog-group" data-group={entry.title}>
      <Fold open={open} onToggle={onToggle}>
        <summary>
          <span className="course-cover catalog-group-cover">
            {covered.length ? (
              <span className={`catalog-group-mosaic is-${covered.length}`}>
                {covered.map((course) => (
                  <CourseCover key={course.slug} course={course} size={64} />
                ))}
              </span>
            ) : (
              <Layers aria-hidden="true" />
            )}
          </span>
          <span className="catalog-card-body">
            <span className="catalog-group-title">{entry.title}</span>
            <span className="catalog-card-meta">
              <span className="catalog-card-item">
                <GraduationCap aria-hidden="true" />
                {t.groupMeta(courses.length, gradeRange(courses))}
              </span>
              {started > 0 && (
                <span className="catalog-card-item">
                  <Sprout aria-hidden="true" />
                  {t.groupStarted(started, courses.length)}
                </span>
              )}
            </span>
            <span className="catalog-group-courses">{courses.map((course) => course.title).join(" · ")}</span>
          </span>
          <ChevronDown className="catalog-group-chevron" aria-hidden="true" />
        </summary>
        <ul className="catalog-cards">
          {entry.courses.map((progress) => (
            <CatalogCard key={progress.course.slug} progress={progress} />
          ))}
        </ul>
      </Fold>
    </li>
  );
}

/** The youngest and the oldest grade of some courses, as the grade line wants them. */
function gradeRange(courses: CourseSummary[]): string[] {
  const grades = gradesOf(courses);
  return grades.length > 1 ? [grades[0], grades[grades.length - 1]] : grades;
}

/** A game course without a cover of its own is drawn as a times table. */
const coverPictureOf = (course: CourseSummary) => course.coverPicture ?? (!course.questions.length && course.drills?.length ? "table" : null);

function CourseCover({ course, size }: { course: CourseSummary; size: number }) {
  const picture = coverPictureOf(course);
  if (course.cover) return <img src={course.cover} alt="" width={size} height={size} />;
  return picture ? <TheoryPicture name={picture} size={size} /> : null;
}

/** A course on its shelf. Once started it shows its progress, and its button leads into the next lesson. */
function CatalogCard({ progress }: { progress: CourseProgress }) {
  const { course, done, answered, total, finished } = progress;
  const to = coursePath(course.slug);
  const grades = t.grades(course.grades);
  const started = answered > 0;
  const action = started && !finished ? t.continueCourse : t.openCourse;
  return (
    <li className={`catalog-card${started ? " is-started" : ""}${finished ? " is-finished" : ""}`} data-course={course.slug}>
      <span className="course-cover">
        <CourseCover course={course} size={course.cover ? 192 : 144} />
      </span>
      <span className="catalog-card-body">
        <span className="catalog-card-title">
          {/* Its ::after stretches over the whole card, so the card is one big target. */}
          <Link className="course-title" to={to}>
            {course.title}
          </Link>
          {finished && <FinishedBadge />}
        </span>
        {course.description && <span className="catalog-card-description">{course.description}</span>}
        <span className="catalog-card-meta">
          {grades && (
            <span className="catalog-card-item">
              <GraduationCap aria-hidden="true" />
              {grades}
            </span>
          )}
          <span className="catalog-card-item">
            <BookOpen aria-hidden="true" />
            {t.lessonsCount(course.lessons)}
          </span>
          {!!course.questions.length && (
            <span className="catalog-card-item">
              <FileText aria-hidden="true" />
              {t.tasks(course.questions.length)}
            </span>
          )}
        </span>
        {started && <Progress className="catalog-card-progress" value={answered} strong={done} max={total} label={t.progressLabel(course.title)} text={progressText(progress)} />}
        <Button asChild variant="outline" className="catalog-card-action secondary">
          <Link to={resumePath(progress)} aria-label={`${action}: ${course.title}`}>
            {action}
          </Link>
        </Button>
      </span>
    </li>
  );
}

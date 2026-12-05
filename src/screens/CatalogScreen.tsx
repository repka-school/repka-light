import { Link, useNavigate, useSearchParams } from "react-router";
import { Slider } from "radix-ui";
import { BookOpen, ChevronDown, FileText, GraduationCap, Layers, RotateCcw } from "lucide-react";
import { PageHeading } from "@/ui/components/PageHeading";
import { Badge } from "@/ui/components/ui/badge";
import { Button } from "@/ui/components/ui/button";
import { Progress } from "@/ui/components/ui/progress";
import { TheoryPicture } from "@/ui/pictures/TheoryPicture";
import { KEEP_SCROLL, Page } from "@/components/Chrome";
import { ListSwitch } from "@/components/ListSwitch";
import { LoadError, Loading } from "@/components/LoadState";
import { gradesOf, readFilter, shelves, subjectsOf, type CatalogFilter, type GradeRange, type ShelfEntry } from "@/content/catalog";
import { pageNames, pageTitle } from "@/content/head";
import { loadIndex, useLoaded } from "@/content/load";
import { splitCourses, type CourseProgress } from "@/content/progress";
import type { CourseSummary } from "@/content/types";
import { useSaved } from "@/store/store";
import { t } from "@/strings";

/**
 * The course list. The courses the learner has answered anything in come
 * first, in their own section, each with its progress. The rest stand on a
 * shelf per subject, the youngest grade first, and can be narrowed to a
 * subject and a grade; the page address keeps the choice. The courses of one
 * pack are folded under its title.
 */
export default function CatalogScreen() {
  const index = useLoaded("index", loadIndex);
  const saved = useSaved();
  const [params] = useSearchParams();
  const courses = index.data?.courses ?? [];
  const { started, others } = splitCourses(courses, saved);
  const filter = readFilter(courses, params);
  const list = shelves(others, filter);
  // A shelf is named when there is more than one, or the started courses stand above it.
  const named = list.length > 1 || started.length > 0;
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
        {started.length > 0 && (
          <section className="courses-section" aria-labelledby="started-courses">
            <h2 id="started-courses">{t.startedCourses}</h2>
            <ul className="catalog-cards">
              {started.map((progress) => (
                <CatalogCard key={progress.course.slug} progress={progress} started />
              ))}
            </ul>
          </section>
        )}
        {others.length > 0 && <CatalogFilters courses={courses} filter={filter} />}
        {list.map(({ subject, entries }) => (
          <section key={subject} className="courses-section" data-subject={subject} aria-labelledby={named ? `subject-${subject}` : undefined}>
            {named && <h2 id={`subject-${subject}`}>{t.subject(subject)}</h2>}
            <ul className="catalog-cards">
              {entries.map((entry) => (
                <ShelfItem key={entry.kind === "course" ? entry.progress.course.slug : `group:${entry.title}`} entry={entry} />
              ))}
            </ul>
          </section>
        ))}
        {others.length > 0 && list.length === 0 && <p className="courses-nothing">{t.catalogNothing}</p>}
      </section>
    </Page>
  );
}

/**
 * The chosen subject sets the available grades. Both filters update the address in place.
 */
function CatalogFilters({ courses, filter }: { courses: CourseSummary[]; filter: CatalogFilter }) {
  const navigate = useNavigate();
  const subjects = subjectsOf(courses);
  const grades = gradesOf(courses.filter((course) => filter.subject === null || (course.subject ?? "") === filter.subject));
  const search = (change: Partial<CatalogFilter>) => {
    const next = { ...filter, ...change };
    const params = new URLSearchParams();
    if (next.subject !== null) params.set("subject", next.subject);
    if (next.grade !== null) {
      const [min, max] = next.grade;
      params.set("grade", min === max ? String(min) : `${min}-${max}`);
    }
    const query = params.toString();
    return query ? `?${query}` : "";
  };
  const choice = (key: string, label: string, to: string, current: boolean) => (
    <Link key={key} to={{ search: to }} replace state={KEEP_SCROLL} aria-current={current ? "true" : undefined}>
      {label}
    </Link>
  );
  if (subjects.length < 2 && grades.length < 2) return null;
  return (
    <div className="catalog-filters">
      {subjects.length > 1 && (
        <nav className="catalog-filter" id="filter-subject" aria-label={t.filterSubject}>
          {choice("all", t.allSubjects, search({ subject: null }), filter.subject === null)}
          {subjects.map((subject) => choice(subject, t.subject(subject), search({ subject, grade: null }), filter.subject === subject))}
        </nav>
      )}
      {grades.length > 1 && (
        <GradeSlider grades={grades} range={filter.grade}
          onChange={(grade) => void navigate({ search: search({ grade }) }, { replace: true, state: KEEP_SCROLL })} />
      )}
    </div>
  );
}

function GradeSlider({ grades, range, onChange }: { grades: string[]; range: GradeRange | null; onChange: (range: GradeRange | null) => void }) {
  // Positions are indices so each step selects a grade offered for this subject.
  const last = grades.length - 1;
  const positions = range ? range.map((grade) => grades.indexOf(String(grade))) : [0, last];
  const [low, high] = positions;
  const all = low === 0 && high === last;
  const select = ([from, to]: number[]) => onChange(from === 0 && to === last ? null : [Number(grades[from]), Number(grades[to])]);
  return (
    <div className="grade-filter" id="filter-grade" role="group" aria-labelledby="grade-filter-label">
      <span id="grade-filter-label">{t.filterGrade}</span>
      <Slider.Root className="grade-slider" min={0} max={last} value={positions} onValueChange={select}>
        <Slider.Track className="grade-track"><Slider.Range className="grade-selection" /></Slider.Track>
        {positions.map((position, i) => (
          <Slider.Thumb key={i} className="grade-thumb" aria-label={i === 0 ? t.minGrade : t.maxGrade}
            aria-valuetext={t.gradeName(grades[position])} aria-valuenow={Number(grades[position])}
            aria-valuemin={Number(grades[0])} aria-valuemax={Number(grades[last])}
            onKeyDown={(event) => {
              if (event.key !== "Home" && event.key !== "End") return;
              event.preventDefault();
              const home = event.key === "Home";
              if (i === 0) select([home ? 0 : high, high]);
              else select([low, home ? low : last]);
            }} />
        ))}
      </Slider.Root>
      <span className="grade-filter-value">{low === high ? grades[low] : `${grades[low]}–${grades[high]}`}</span>
      <button type="button" className="grade-filter-reset" disabled={all} onClick={() => onChange(null)}
        aria-label={t.resetGrade} title={t.resetGrade}><RotateCcw size={16} aria-hidden="true" /></button>
    </div>
  );
}

function ShelfItem({ entry }: { entry: ShelfEntry }) {
  if (entry.kind === "course") return <CatalogCard progress={entry.progress} />;
  const courses = entry.courses.map((p) => p.course);
  const covered = courses.filter((course) => course.cover || coverPictureOf(course)).slice(0, 4);
  return (
    <li className="catalog-group" data-group={entry.title}>
      <details>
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
      </details>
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

function CatalogCard({ progress, started = false }: { progress: CourseProgress; started?: boolean }) {
  const { course, done, answered, total, finished } = progress;
  const to = `/course/${encodeURIComponent(course.slug)}`;
  const grades = t.grades(course.grades);
  const drillCourse = !course.questions.length && !!course.drills?.length;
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
          {finished && (
            <Badge variant="secondary" className="course-finished">
              <span aria-hidden="true">✓</span> {t.courseFinished}
            </Badge>
          )}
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
        {started && <Progress className="catalog-card-progress" value={answered} strong={done} max={total} label={t.progressLabel(course.title)} text={drillCourse ? t.drill.progress(answered, total, done) : t.progressLine(answered, total, done)} />}
        <Button asChild variant={started && !finished ? "default" : "outline"} className={`catalog-card-action ${started && !finished ? "primary" : "secondary"}`}>
          <Link to={to} aria-label={`${action}: ${course.title}`}>
            {action}
          </Link>
        </Button>
      </span>
    </li>
  );
}

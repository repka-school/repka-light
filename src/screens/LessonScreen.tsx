import { EnglishLesson } from "@/ui/components/LessonText";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { Announcer, announce } from "@/ui/components/Announcer";
import { useDocumentTitle } from "@/ui/hooks/useDocumentTitle";
import { Button } from "@/ui/components/ui/button";
import { Page, SiteFooter, SiteHeader } from "@/components/Chrome";
import { LoadError, Loading, NotFound } from "@/components/LoadState";
import { lessonName, pageTitle } from "@/content/head";
import { ContentNotFound, loadCourseLesson, useLoaded } from "@/content/load";
import { drillOf, isQuestion, lessonsOf, type Course, type Lesson } from "@/content/types";
import { cardState, countOf, hasMistakes, lessonPick, lessonStep, open, outcomeOf, picked, questionNumber, reduce, type Action, type State } from "@/lesson/session";
import { track } from "@/analytics";
import { spokenVerdict } from "@/lesson/words";
import { lessonPath } from "@/content/paths";
import { QuestionView } from "@/screens/QuestionView";
import { SummaryView } from "@/screens/SummaryView";
import { DrillLesson } from "@/screens/DrillLesson";
import { getSaved, grantXp, saveResult, saveRun } from "@/store/store";
import { t } from "@/strings";

/** A lesson of a course: its cards one at a time, then the summary. */
export default function LessonScreen() {
  const { slug = "", lesson: lessonSlug = "" } = useParams();
  const key = `${slug}/${lessonSlug}`;
  const resource = useLoaded(key, () => loadCourseLesson(slug, lessonSlug));
  // A running lesson has no shared chrome to name it, so the tab is named here, for every kind of lesson.
  useDocumentTitle(resource.data && pageTitle(lessonName(resource.data.lesson.title, resource.data.course.title)));
  if (resource.data) {
    const { course, lesson } = resource.data;
    const drill = drillOf(lesson);
    const theory = lesson.cards.find((card) => card.kind === "theory");
    if (drill && theory) return <DrillLesson key={key} course={course} lesson={lesson} theory={theory} drill={drill} />;
    return <EnglishLesson.Provider value={!!lesson.audio?.length}><LessonRun key={key} course={course} lesson={lesson} /></EnglishLesson.Provider>;
  }
  return (
    <Page focusKey={`lesson:${key}:${resource.loading ? "loading" : "shown"}`} busy={resource.loading}>
      {resource.loading && <Loading />}
      {resource.error && (resource.error instanceof ContentNotFound ? <NotFound /> : <LoadError onRetry={resource.retry} />)}
    </Page>
  );
}

/** What this visit's answers have added: experience by task, and the level the last level-up reached. */
type Reward = { gains: Record<string, number>; level: number | null };
const noReward: Reward = { gains: {}, level: null };
const verdictRegion = "lesson-verdict";
const checkResult = { waiting: "retry", first: "right_first", second: "right_second", wrong: "wrong" } as const;

/** The lesson events a step sends: a restart, a checked task, the summary reached. */
function trackStep(course: Course, lesson: Lesson, before: State, after: State, action: Action) {
  const ids = { course: course.slug, lesson: lesson.slug };
  if (action.type === "restart" || action.type === "retryMistakes") {
    track({ event: "lesson_start", ...ids, lesson_kind: "cards", mode: action.type === "restart" ? "again" : "mistakes" });
  }
  const card = lesson.cards[before.index];
  const cs = cardState(after.entries[before.index]);
  if (action.type === "check" && isQuestion(card) && cs !== "unanswered") {
    track({ event: "task_check", ...ids, task_number: questionNumber(lesson, before.index), task_id: card.id, result: checkResult[cs] });
  }
  if (before.phase === "solving" && after.phase === "summary") {
    const tasks = lesson.cards.filter(isQuestion).length;
    track({ event: "lesson_finish", ...ids, lesson_kind: "cards", tasks, right_first: countOf(lesson, after, "first"), right_second: countOf(lesson, after, "second"), wrong: countOf(lesson, after, "wrong") });
  }
}

function LessonRun({ course, lesson }: { course: Course; lesson: Lesson }) {
  const runKey = `${course.slug}/${lesson.slug}`;
  const [reward, setReward] = useState(noReward);
  // Results saved before experience was counted earn theirs now.
  useEffect(() => {
    void grantXp(lessonsOf(course).flatMap((item) => item.questions));
  }, [course]);
  const readRun = () => {
    const saved = getSaved();
    return open(lesson, saved, saved.runs[runKey]);
  };
  const [state, setState] = useState(readRun);
  const current = useRef(state);
  // Opening a finished lesson shows its summary: that is no start.
  useEffect(() => {
    const opened = current.current;
    if (opened.phase === "summary") return;
    const mode = opened.entries.some((entry) => entry.first || entry.final || entry.seen) ? "resume" : "new";
    track({ event: "lesson_start", course: course.slug, lesson: lesson.slug, lesson_kind: "cards", mode });
  }, [course.slug, lesson.slug]);
  const pending = useRef<Promise<void> | null>(null);
  const mounted = useRef(true);
  const [saving, setSaving] = useState(false);
  const apply = (action: Action, onCorrect?: () => void) => {
    const perform = async () => {
      const before = current.current;
      // A second click on an old card must not advance or answer the following one.
      if (before.index !== state.index || before.phase !== state.phase) return;
      const next = reduce(lesson, before, action);
      if (next === before) return;
      const restart = action.type === "restart" || action.type === "retryMistakes";
      const card = lesson.cards[next.index];
      const entry = next.entries[next.index];
      const change = action.type === "select"
        ? lessonPick(lesson, runKey, next.index, action.id, picked(card, entry).includes(action.id))
        : lessonStep(lesson, runKey, before, next, restart);
      const question = action.type === "check" && isQuestion(card) ? card : null;
      const outcome = question && outcomeOf(entry);
      if (question && entry.final?.correct) onCorrect?.();
      const award = question && outcome && entry.final
        ? await saveResult(question, outcome, entry.final.choices, change)
        : await saveRun(change);
      const committed = readRun();
      current.current = committed;
      trackStep(course, lesson, before, committed, action);
      if (!mounted.current) return;
      setState(committed);
      if (restart) setReward(noReward);
      const { gained = 0, level = null } = award ?? {};
      if (gained > 0) setReward((r) => ({ gains: { ...r.gains, [card.id]: gained }, level: level ?? r.level }));
      if (question && committed.phase === "solving" && committed.index === next.index) {
        announce([spokenVerdict(question, committed.entries[next.index]), gained > 0 && t.xpGain(gained), level && t.levelNew(level)].filter(Boolean).join(". "), verdictRegion);
      }
    };
    const write = pending.current ? pending.current.then(perform) : perform();
    pending.current = write;
    setSaving(true);
    return write.finally(() => {
      if (pending.current === write) {
        pending.current = null;
        if (mounted.current) setSaving(false);
      }
    });
  };
  const summary = state.phase === "summary";
  useEffect(() => {
    if (!summary) return;
    window.scrollTo(0, 0);
    document.getElementById("screen-title")?.focus({ preventScroll: true });
  }, [summary]);
  useLayoutEffect(() => {
    document.getElementById("screen-title")?.focus({ preventScroll: true });
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const coursePath = `/course/${encodeURIComponent(course.slug)}`;
  if (summary) {
    const lessons = lessonsOf(course);
    const next = lessons[lessons.findIndex((item) => item.slug === lesson.slug) + 1];
    return (
      <>
        <SiteHeader />
        <main id="app" aria-busy={saving}>
          <SummaryView
            lesson={lesson}
            state={state}
            xp={Object.values(reward.gains).reduce((sum, n) => sum + n, 0)}
            newLevel={reward.level}
            actions={
              <>
                {next ? (
                  <Button asChild className="primary" id="next-lesson">
                    <Link to={lessonPath(course.slug, next.slug)}>
                      {t.nextLesson}
                      <span aria-hidden="true">→</span>
                    </Link>
                  </Button>
                ) : (
                  <Button asChild className="primary" id="to-course">
                    <Link to={coursePath}>{t.backToCourse}</Link>
                  </Button>
                )}
                {hasMistakes(lesson, state) && (
                  <Button type="button" variant="outline" className="secondary" id="retry-mistakes" onClick={() => apply({ type: "retryMistakes" })}>
                    {t.retryMistakes}
                  </Button>
                )}
                <Button type="button" variant="outline" className="secondary" id="again" onClick={() => apply({ type: "restart" })}>
                  {t.againLesson}
                </Button>
                {next && (
                  <Button asChild variant="outline" className="secondary">
                    <Link to={coursePath}>{t.backToCourse}</Link>
                  </Button>
                )}
              </>
            }
          />
        </main>
        <SiteFooter />
      </>
    );
  }
  const shown = lesson.cards[state.index];
  return (
    <div className="solving-page">
      <SiteHeader />
      <main id="app" aria-busy={saving}>
        <Announcer key={state.index} id={verdictRegion} />
        <QuestionView
          lesson={lesson}
          state={state}
          coursePath={coursePath}
          courseTitle={course.title}
          gained={reward.gains[lesson.cards[state.index].id] ?? 0}
          onGoTo={(index) => apply({ type: "goTo", index })}
          onSelect={(id) => apply({ type: "select", id })}
          onOpenOptions={() => apply({ type: "openOptions" })}
          onCheck={(onCorrect) => apply({ type: "check" }, onCorrect)}
          onNext={() => apply({ type: "next" })}
        />
      </main>
      <SiteFooter task={shown.kind === "question" ? { number: questionNumber(lesson, state.index), id: shown.id } : undefined} />
    </div>
  );
}

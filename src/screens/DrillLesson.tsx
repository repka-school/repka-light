import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Link } from "react-router";
import { Page } from "@/components/Chrome";
import { isSequence, SequenceRow, sequenceText } from "@/components/SequenceRow";
import { TheoryCardView } from "@/components/TheoryCardView";
import type { Course, DrillCard, Lesson, TheoryCard } from "@/content/types";
import { lessonsOf } from "@/content/types";
import { DRILL_ROUNDS, DRILL_SECONDS, drillQuestions, type DrillQuestion } from "@/lesson/drill";
import { lessonPath } from "@/content/paths";
import { saveDrillResult, type DrillSaved } from "@/store/store";
import { track } from "@/analytics";
import { bodyLabels, t } from "@/strings";
import { PageHeading } from "@/ui/components/PageHeading";
import { RichBody } from "@/ui/components/RichBody";
import { BirdhouseNotice } from "@/components/BirdhouseNotice";
import { Button } from "@/ui/components/ui/button";

type Run = {
  questions: DrillQuestion[];
  cardStartedAt: number;
  totalAnswerMs: number;
  index: number;
  deadline: number;
  /** The answer given, whether it came after the deadline, and the whole seconds the timer showed then. */
  selected: { value: number; late: boolean; seconds: number } | null;
  score: number;
};

const feedbackMs = 2000;

export function DrillLesson({ course, lesson, theory, drill }: { course: Course; lesson: Lesson; theory: TheoryCard; drill: DrillCard }) {
  // A game without a countdown has no deadline: a turn lasts until its answer.
  const untimed = drill.untimed === true;
  const turnSeconds = drill.seconds ?? DRILL_SECONDS;
  const turnTime = untimed ? Infinity : turnSeconds * 1000;
  const [showGame, setShowGame] = useState(false);
  const [run, setRun] = useState<Run | null>(null);
  const [seconds, setSeconds] = useState(turnSeconds);
  const [outcome, setOutcome] = useState<({ tenths?: number } & DrillSaved) | null>(null);
  const savedRun = useRef<Run | null>(null);
  /** Moves on from the answered question; the «Дальше» of an untimed game calls it. */
  const onward = useRef(() => {});
  const index = run?.index;
  const deadline = run?.deadline;
  const selected = run?.selected;
  const question = run?.questions[run.index];
  const answerText = (value: number) => drill.answerLabels?.[value] ?? String(value);
  const displayedSeconds = selected?.seconds ?? seconds;
  const mark = question && selected ? (selected.value === question.answer ? "correct" : "wrong") : undefined;
  let feedback = seconds === 0 ? t.drill.timeUp : "";
  if (question && selected) {
    feedback = mark === "correct" ? t.drill.correct : t.drill.wrong(answerText(question.answer));
    if (selected.late) feedback += ` ${t.drill.lateAnswer}`;
  }
  // After a wrong answer an untimed game waits for the learner, who is reading the rule.
  const waiting = !!selected && deadline === Infinity;
  const finished = !!run && !question;
  const phase = showGame ? finished ? "result" : run ? "playing" : "ready" : "theory";
  const coursePath = `/course/${encodeURIComponent(course.slug)}`;
  const lessons = lessonsOf(course);
  const next = lessons[lessons.findIndex((item) => item.slug === lesson.slug) + 1];

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [phase]);

  useEffect(() => {
    track({ event: "lesson_start", course: course.slug, lesson: lesson.slug, lesson_kind: "drill", mode: "new" });
  }, [course.slug, lesson.slug]);

  useEffect(() => {
    if (!question || deadline === undefined) return;
    const advance = () => {
      const cardStartedAt = performance.now();
      setRun((current) => current && current.index === index && current.deadline === deadline
        ? { ...current, index: current.index + 1, cardStartedAt, deadline: cardStartedAt + turnTime, selected: null }
        : current);
      setSeconds(turnSeconds);
    };
    onward.current = advance;
    if (selected) {
      if (deadline === Infinity) return;
      const timer = window.setTimeout(advance, deadline - performance.now());
      return () => window.clearTimeout(timer);
    }
    if (untimed) return;
    let timer: number;
    const tick = () => {
      const timeLeft = deadline - performance.now();
      if (timeLeft <= 0) {
        setSeconds(0);
        return;
      }
      const remaining = Math.ceil(timeLeft / 1000);
      setSeconds(remaining);
      timer = window.setTimeout(tick, timeLeft - (remaining - 1) * 1000);
    };
    tick();
    return () => window.clearTimeout(timer);
  }, [question, index, deadline, selected, turnSeconds, turnTime, untimed]);

  useEffect(() => {
    if (!finished || savedRun.current === run) return;
    savedRun.current = run;
    track({ event: "lesson_finish", course: course.slug, lesson: lesson.slug, lesson_kind: "drill", tasks: run.questions.length, score: run.score });
    const tenths = untimed ? undefined : Math.round(run.totalAnswerMs / 100);
    void saveDrillResult(drill.id, run.score, tenths).then((result) => {
      if (savedRun.current === run) setOutcome({ tenths, ...result });
    });
    return () => { savedRun.current = null; };
  }, [course.slug, drill.id, finished, lesson.slug, run, untimed]);

  const start = () => {
    if (run) track({ event: "lesson_start", course: course.slug, lesson: lesson.slug, lesson_kind: "drill", mode: "again" });
    const questions = drillQuestions(drill);
    const cardStartedAt = performance.now();
    savedRun.current = null;
    setOutcome(null);
    setSeconds(turnSeconds);
    setRun({ questions, cardStartedAt, totalAnswerMs: 0, index: 0, deadline: cardStartedAt + turnTime, selected: null, score: 0 });
  };

  const choose = (value: number) => {
    if (!question) return;
    const now = performance.now();
    setRun((current) => {
      if (!current || current.index !== index || current.deadline !== deadline || current.selected !== null) return current;
      const late = now >= current.deadline;
      const correct = value === question.answer;
      // A right answer moves on within two seconds; a wrong or late one shows the right answer for at least two.
      let advanceAt = now + feedbackMs;
      if (untimed) advanceAt = correct ? advanceAt : Infinity;
      else if (!late) advanceAt = correct ? Math.min(current.deadline, advanceAt) : Math.max(current.deadline, advanceAt);
      return {
        ...current,
        selected: { value, late, seconds: late || untimed ? 0 : Math.ceil((current.deadline - now) / 1000) },
        totalAnswerMs: current.totalAnswerMs + (now - current.cardStartedAt),
        score: current.score + (correct && !late ? 1 : 0),
        deadline: advanceAt,
      };
    });
  };

  const keyAnswer = (event: KeyboardEvent<HTMLElement>) => {
    if (!question || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.repeat) return;
    if (waiting && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      onward.current();
      return;
    }
    if (event.key !== "1" && event.key !== "2" && event.key !== "3") return;
    event.preventDefault();
    choose(question.options[Number(event.key) - 1]);
  };

  return (
    <Page focusKey={phase} className="drill-page">
      <section className="practice-shell">
        <div className="practice-top">
          <Link className="lesson-course" to={coursePath} id="to-course">{course.title}</Link>
        </div>
        {showGame && <p className="lesson-title-line">{lesson.title}</p>}
        <p className="progress-row progress-position">{t.cardPosition(showGame ? 2 : 1, lesson.cards.length)}</p>
        {!showGame ? (
          <>
            <TheoryCardView card={theory}>
              {drill.examples && (
                <ul className="sequence-examples">
                  {drill.examples.filter(isSequence).map((fact) => (
                    <li key={fact.prompt}>
                      <span className="sr-only">{sequenceText(fact, true)}</span>
                      <SequenceRow fact={fact} solved />
                      <span className="sequence-rule">{fact.rule}</span>
                    </li>
                  ))}
                </ul>
              )}
            </TheoryCardView>
            <div className="drill-actions drill-theory-action">
              <Button type="button" className="primary" onClick={() => setShowGame(true)}>{t.drill.next}</Button>
            </div>
          </>
        ) : (
          <article className="question-card drill-card" data-mark={mark} data-untimed={untimed || undefined} onKeyDown={keyAnswer}>
            <PageHeading>{finished ? t.drill.result : untimed ? t.drill.untimedTitle : t.drill.title}</PageHeading>
            {!run && (
              <>
                <p>{untimed ? t.drill.untimedInstructions(DRILL_ROUNDS) : t.drill.instructions(DRILL_ROUNDS, turnSeconds)}</p>
                <p className="muted">{t.drill.controls}</p>
                <div className="drill-actions">
                  <Button type="button" className="primary" onClick={start}>{t.drill.start}</Button>
                  <Button type="button" variant="outline" className="secondary" onClick={() => setShowGame(false)}>{t.theory}</Button>
                </div>
              </>
            )}
            {run && question && (
              <>
                <div className="drill-round">
                  <span>{t.score(run.index + 1, run.questions.length)}</span>
                  {!untimed && <span role="timer" aria-label={t.drill.remaining}>{t.drill.time(displayedSeconds)}</span>}
                </div>
                {!untimed && (
                  <div className="drill-clock" aria-hidden="true">
                    <span style={{ width: `${displayedSeconds / turnSeconds * 100}%` }} />
                  </div>
                )}
                {isSequence(question) ? (
                  <div className="drill-sequence" aria-live="polite" aria-atomic="true">
                    <span className="sr-only">{sequenceText(question, !!selected)}</span>
                    <SequenceRow fact={question} solved={!!selected} />
                  </div>
                ) : (
                  <p className="drill-prompt" aria-live="polite" aria-atomic="true">
                    {question.promptHtml ? <RichBody as="span" html={question.promptHtml} {...bodyLabels} /> : question.prompt}
                    {drill.equation
                      ? selected && <span className="block">{answerText(question.answer)}</span>
                      : ` = ${selected ? answerText(question.answer) : "?"}`}
                  </p>
                )}
                <div className="drill-options" role="group" aria-label={t.optionsLabel}>
                  {question.options.map((value, i) => (
                    <Button
                      type="button"
                      key={i}
                      variant="outline"
                      className="drill-option"
                      aria-keyshortcuts={String(i + 1)}
                      aria-disabled={run.selected !== null}
                      data-mark={run.selected === null ? undefined : value === question.answer ? "correct" : value === run.selected.value ? "wrong" : undefined}
                      onClick={() => choose(value)}
                    >
                      <kbd aria-hidden="true">{i + 1}</kbd><span>{answerText(value)}</span>
                    </Button>
                  ))}
                </div>
                <p className="drill-verdict" role="status">
                  {feedback}
                  {selected && question.rule && <> <span className="sequence-rule">{question.rule}</span></>}
                </p>
                {untimed && (
                  <div className="drill-actions drill-onward" data-waiting={waiting || undefined}>
                    <Button type="button" className="primary" aria-keyshortcuts="Enter" onClick={() => onward.current()}>{t.drill.onward}</Button>
                  </div>
                )}
              </>
            )}
            {finished && (
              <>
                <p className="drill-score">{t.drill.score(run.score, run.questions.length)}</p>
                {outcome && (
                  <p>
                    {outcome.tenths !== undefined && <>{t.drill.totalTime(outcome.tenths)}<br /></>}
                    {t.drill.record(run.score, run.questions.length, outcome.tenths, outcome.previous)}
                  </p>
                )}
                {outcome && <BirdhouseNotice />}
                {outcome && <p className="xp-gain">{t.drill.xp(outcome.gained, outcome.paidToday, run.questions.length)}</p>}
                <div className="drill-actions">
                  <Button type="button" className="primary" onClick={start}>{t.drill.replay}</Button>
                  <Button asChild variant="outline" className="secondary">
                    <Link to={next ? lessonPath(course.slug, next.slug) : coursePath}>{next ? t.nextLesson : t.backToCourse}</Link>
                  </Button>
                </div>
              </>
            )}
          </article>
        )}
      </section>
    </Page>
  );
}

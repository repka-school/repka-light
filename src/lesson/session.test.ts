import { describe, expect, it } from "vitest";
import type { Lesson, QuestionCard } from "@/content/types";
import { empty } from "@/store/storage";
import { allAnswered, cardState, checkable, countOf, doneCount, hasAnswers, hasMistakes, lessonPick, lessonState, lessonStep, marksOf, open, outcomeOf, picked, primaryAction, questionNumber, reduce, restore, sameAsFirst, setsOf, snapshot, start, type Action, type State } from "./session";

const question = (id: string, correct: number[], answerKind: QuestionCard["answerKind"] = "single"): QuestionCard => ({
  id,
  kind: "question",
  answerKind,
  body: "",
  hideOptions: false,
  points: 1,
  choices: [1, 2, 3, 4].map((n) => ({ id: n, label: "АБВГ"[n - 1], text: String(n), html: String(n) })),
  correct,
  hint: null,
  explanation: null,
});

const lesson: Lesson = {
  slug: "l",
  title: "L",
  cards: [{ id: "th", kind: "theory", title: "T", body: "", blocks: [] }, question("q1", [2]), question("q2", [1, 3], "multi")],
};

const run = (state: State, ...actions: Action[]) => actions.reduce((s, a) => reduce(lesson, s, a), state);
const selected = (state: State) => picked(lesson.cards[state.index], state.entries[state.index]);
const fresh = () => start(lesson, {}, "fresh");
const saved = (outcome: "first" | "second" | "wrong") => ({ outcome, choices: [2] });

describe("saving an open lesson", () => {
  it("keeps checked answers and pending retries when questions are appended", () => {
    const more = { ...lesson, cards: [...lesson.cards, question("q3", [1])] };
    const trying = run(fresh(), { type: "next" }, { type: "select", id: 1 }, { type: "check" });
    const pass = snapshot(lesson, trying);
    expect(restore(more, pass)?.entries.slice(0, 3)).toEqual(trying.entries);
    const finished = run(trying, { type: "select", id: 2 }, { type: "check" }, { type: "next" }, { type: "select", id: 1 }, { type: "select", id: 3 }, { type: "check" }, { type: "next" });
    expect(finished.phase).toBe("summary");
    const extended = restore(more, snapshot(lesson, finished));
    expect(extended?.entries.slice(0, 3)).toEqual(finished.entries);
    expect(extended).toMatchObject({ phase: "solving", index: 3 });
  });

  it("restores older passes by card ID around interleaved English vocabulary checks", () => {
    const earlier = { ...lesson, cards: lesson.cards.map((card) => ({ ...card, id: "english-2/play/" + card.id })) };
    const [intro, first, second] = earlier.cards;
    const expanded = { ...lesson, cards: [intro, question("english-2/play/quick-pic-swim", [1]), first,
      question("english-2/play/quick-meaning-run", [2]), second] };
    const retry = run(fresh(), { type: "next" }, { type: "select", id: 1 }, { type: "check" }, { type: "select", id: 3 });
    const resume = restore(expanded, snapshot(earlier, retry))!;
    expect(resume.index).toBe(2);
    expect(resume.entries[2]).toEqual(retry.entries[1]);
    expect(resume.entries[1]).toEqual(fresh().entries[1]);
    expect(restore(expanded, snapshot(expanded, resume))).toEqual(resume);
    const finished = run(retry, { type: "select", id: 2 }, { type: "check" }, { type: "next" },
      { type: "select", id: 1 }, { type: "select", id: 3 }, { type: "check" }, { type: "next" });
    expect(finished.phase).toBe("summary");
    const reopened = restore(expanded, snapshot(earlier, finished))!;
    expect(reopened).toMatchObject({ phase: "solving", index: 1 });
    expect(reopened.entries[2]).toEqual(finished.entries[1]);
    expect(reopened.entries[4]).toEqual(finished.entries[2]);
    expect(restore({ ...expanded, cards: [intro, second, first, expanded.cards[1], expanded.cards[3]] }, snapshot(earlier, retry))).toBeNull();
  });

  it("moving on after another tab resets progress keeps the cleared entries", () => {
    const answered = run(fresh(), { type: "next" }, { type: "select", id: 2 }, { type: "check" });
    const move = lessonStep(lesson, "c/l", answered, run(answered, { type: "next" }), false);
    const result = move(empty());
    expect(result.runs["c/l"].index).toBe(2);
    expect(result.runs["c/l"].entries).toEqual(snapshot(lesson, fresh()).entries);
  });

  it("keeps a previously solved question when writing the first pass for older results", () => {
    const existing = { ...empty(), results: { q1: saved("first") } };
    const before = open(lesson, existing, undefined);
    const reveal = lessonStep(lesson, "c/l", before, run(before, { type: "openOptions" }), false);
    const result = reveal(existing);
    expect(result.runs["c/l"].entries[1].final).toEqual([2]);
    expect(result.runs["c/l"].entries[2].opened).toBe(true);
  });
});

describe("unchecked choices", () => {
  const go = (index: number): Action => ({ type: "goTo", index });
  const pick = (id: number): Action => ({ type: "select", id });
  const check: Action = { type: "check" };
  const reload = (state: State) => restore(lesson, snapshot(lesson, state))!;

  it("keeps each card's draft until that attempt is checked", () => {
    const multi = run(fresh(), go(1), pick(1), go(2), pick(1), pick(2));
    expect(selected(reload(multi))).toEqual([1, 2]);
    const single = run(reload(multi), go(1));
    expect(selected(single)).toEqual([1]);
    expect(run(single, pick(1))).toBe(single);
    const retry = run(single, check, pick(2));
    expect(selected(reload(retry))).toEqual([2]);
    expect(run(retry, check).entries[1].draft).toBeUndefined();
    expect(selected(run(retry, go(2)))).toEqual([1, 2]);
  });

  it("distinguishes an intentionally empty retry from a legacy multi attempt", () => {
    const waiting = run(fresh(), go(2), pick(1), pick(2), check);
    expect(waiting.entries[2].draft).toBeUndefined();
    expect(selected(reload(waiting))).toEqual([1, 2]);
    const cleared = run(waiting, pick(1), pick(2));
    expect(snapshot(lesson, cleared).entries[2].draft).toEqual([]);
    expect(selected(run(reload(cleared), go(1), go(2)))).toEqual([]);
  });

  it("discards obsolete or malformed radio drafts while keeping the checked attempt", () => {
    const pass = snapshot(lesson, run(fresh(), go(1), pick(1), check));
    for (const draft of [[99], [2, 3], [2, 2], [1]]) {
      const entries = pass.entries.map((entry, index) => index === 1 ? { ...entry, draft } : entry);
      const state = restore(lesson, { ...pass, entries })!;
      expect(selected(state)).toEqual([]);
      expect(state.entries[1].first).toEqual([1]);
    }
  });

  it("merges individual picks from different tabs and keeps drafts through adjacent checks", () => {
    const key = "c/l";
    const edit = (index: number, id: number, checked = true) => lessonPick(lesson, key, index, id, checked);
    const first = edit(2, 1)(empty());
    expect(edit(2, 1)(first)).toBe(first);
    const both = edit(2, 2)(edit(1, 2)(first));
    expect(both.runs[key].entries.map((entry) => entry.draft)).toEqual([undefined, [2], [1, 2]]);
    const before = run(fresh(), go(1), pick(2));
    const settled = lessonStep(lesson, key, before, run(before, check), false)(both);
    expect(settled.runs[key].entries.map((entry) => entry.draft)).toEqual([undefined, undefined, [1, 2]]);
    expect(edit(1, 3)(settled)).toBe(settled);
    expect(edit(2, 1, false)(settled).runs[key].entries[2].draft).toEqual([2]);
  });
});

describe("start", () => {
  it("opens a new lesson at its theory card", () => {
    const state = fresh();
    expect(state.index).toBe(0);
    expect(primaryAction(lesson, state)).toBe("theoryNext");
  });

  it("continues after the questions already solved on the first try", () => {
    const state = start(lesson, { q1: saved("first") }, "continue");
    expect(state.index).toBe(2);
    expect(cardState(state.entries[1])).toBe("first");
    expect(doneCount(lesson, state)).toBe(2);
  });

  it("asks again for a question that was not solved on the first try", () => {
    const state = start(lesson, { q1: saved("second") }, "continue");
    expect(cardState(state.entries[1])).toBe("unanswered");
  });

  it("starts over when asked to, whatever is saved", () => {
    const state = start(lesson, { q1: saved("first") }, "fresh");
    expect(state.entries.every((e) => !e.final)).toBe(true);
  });
});

describe("a single answer", () => {
  it("is right on the first try", () => {
    const state = run(fresh(), { type: "next" }, { type: "select", id: 2 }, { type: "check" });
    expect(cardState(state.entries[1])).toBe("first");
    expect(outcomeOf(state.entries[1])).toBe("first");
    expect(primaryAction(lesson, state)).toBe("next");
  });

  it("gets one more try, with the wrong letter locked", () => {
    const wrong = run(fresh(), { type: "next" }, { type: "select", id: 1 }, { type: "check" });
    expect(cardState(wrong.entries[1])).toBe("waiting");
    expect(outcomeOf(wrong.entries[1])).toBeNull();
    expect(selected(wrong)).toEqual([]);
    expect(checkable(lesson.cards[wrong.index], wrong)).toBe(false);
    expect(selected(run(wrong, { type: "select", id: 1 }))).toEqual([]);
    expect(primaryAction(lesson, wrong)).toBe("checkAgain");

    const second = run(wrong, { type: "select", id: 2 }, { type: "check" });
    expect(cardState(second.entries[1])).toBe("second");
    expect(setsOf(second.entries[1])).toEqual([[1], [2]]);
    expect(marksOf(lesson.cards[1] as QuestionCard, second.entries[1])).toEqual({ correct: [2], wrong: [1], mine: [1, 2] });
  });

  it("is wrong after two wrong tries, and takes no third", () => {
    const state = run(fresh(), { type: "next" }, { type: "select", id: 1 }, { type: "check" }, { type: "select", id: 3 }, { type: "check" });
    expect(cardState(state.entries[1])).toBe("wrong");
    expect(run(state, { type: "select", id: 2 }, { type: "check" })).toEqual(state);
  });

  it("cannot be checked with nothing picked", () => {
    const state = run(fresh(), { type: "next" });
    expect(run(state, { type: "check" })).toBe(state);
  });

  it("ignores an option the card does not have", () => {
    const state = run(fresh(), { type: "next" });
    expect(run(state, { type: "select", id: 9 })).toBe(state);
  });

  it("shows its hidden options once they are asked for", () => {
    const state = run(fresh(), { type: "next" });
    expect(state.entries[1].opened).toBe(false);
    expect(run(state, { type: "openOptions" }).entries[1].opened).toBe(true);
  });
});

describe("a multi answer", () => {
  const atMulti = () => run(fresh(), { type: "goTo", index: 2 });

  it("needs every right option and no other", () => {
    const state = run(atMulti(), { type: "select", id: 1 }, { type: "select", id: 3 }, { type: "check" });
    expect(cardState(state.entries[2])).toBe("first");
  });

  it("toggles a tile and refuses the same set twice", () => {
    const wrong = run(atMulti(), { type: "select", id: 1 }, { type: "select", id: 2 }, { type: "select", id: 2 }, { type: "select", id: 4 }, { type: "check" });
    expect(cardState(wrong.entries[2])).toBe("waiting");
    expect(selected(wrong)).toEqual([1, 4]);
    expect(sameAsFirst(lesson.cards[2] as QuestionCard, wrong)).toBe(true);
    expect(checkable(lesson.cards[wrong.index], wrong)).toBe(false);
    const second = run(wrong, { type: "select", id: 4 }, { type: "select", id: 3 }, { type: "check" });
    expect(cardState(second.entries[2])).toBe("second");
  });

  it("keeps its first set ticked when the learner comes back to it", () => {
    const wrong = run(atMulti(), { type: "select", id: 2 }, { type: "check" });
    expect(selected(run(wrong, { type: "goTo", index: 1 }, { type: "goTo", index: 2 }))).toEqual([2]);
  });

  it("marks nothing wrong between its tries, then the wrong tiles of the last set only", () => {
    const card = lesson.cards[2] as QuestionCard;
    const waiting = run(atMulti(), { type: "select", id: 1 }, { type: "select", id: 4 }, { type: "check" });
    expect(marksOf(card, waiting.entries[2])).toEqual({ correct: [], wrong: [], mine: [1, 4] });
    const settled = run(waiting, { type: "select", id: 1 }, { type: "select", id: 4 }, { type: "select", id: 2 }, { type: "select", id: 3 }, { type: "check" });
    expect(cardState(settled.entries[2])).toBe("wrong");
    expect(marksOf(card, settled.entries[2])).toEqual({ correct: [1, 3], wrong: [2], mine: [2, 3] });
  });
});

describe("moving through the lesson", () => {
  it("numbers questions without the theory card", () => {
    expect(questionNumber(lesson, 1)).toBe(1);
    expect(questionNumber(lesson, 2)).toBe(2);
  });

  it("marks a theory card as seen once the learner moves on", () => {
    const state = run(fresh(), { type: "next" });
    expect(state.index).toBe(1);
    expect(state.entries[0].seen).toBe(true);
    expect(doneCount(lesson, state)).toBe(1);
  });

  it("stays where it is when sent to a card the lesson does not have", () => {
    const state = fresh();
    expect(run(state, { type: "goTo", index: 3 })).toBe(state);
    expect(run(state, { type: "goTo", index: -1 })).toBe(state);
  });

  it("returns to an unanswered question before the summary", () => {
    const state = run(fresh(), { type: "goTo", index: 2 }, { type: "select", id: 1 }, { type: "select", id: 3 }, { type: "check" }, { type: "next" });
    expect(state.phase).toBe("solving");
    expect(state.index).toBe(1);
  });

  it("ends in the summary once every question is settled", () => {
    const state = run(fresh(), { type: "next" }, { type: "select", id: 2 }, { type: "check" }, { type: "next" }, { type: "select", id: 2 }, { type: "check" }, { type: "select", id: 4 }, { type: "check" });
    expect(allAnswered(lesson, state)).toBe(true);
    expect(primaryAction(lesson, state)).toBe("results");
    const summary = run(state, { type: "next" });
    expect(summary.phase).toBe("summary");
    expect(countOf(lesson, summary, "first")).toBe(1);
    expect(countOf(lesson, summary, "wrong")).toBe(1);
    expect(run(summary, { type: "restart" })).toEqual(fresh());
  });
});

describe("a pass saved and brought back", () => {
  // The pass goes through JSON, as it does through storage.
  const reload = (state: State) => restore(lesson, JSON.parse(JSON.stringify(snapshot(lesson, state))));

  it("keeps a wrong first try waiting, with its letter still locked", () => {
    const waiting = run(fresh(), { type: "next" }, { type: "select", id: 1 }, { type: "check" });
    const back = reload(waiting)!;
    expect(back).toEqual(waiting);
    expect(cardState(back.entries[1])).toBe("waiting");
    expect(selected(run(back, { type: "select", id: 1 }))).toEqual([]);
    expect(cardState(run(back, { type: "select", id: 2 }, { type: "check" }).entries[1])).toBe("second");
  });

  it("keeps a question answered wrong twice as wrong", () => {
    const wrong = run(fresh(), { type: "next" }, { type: "select", id: 1 }, { type: "check" }, { type: "select", id: 3 }, { type: "check" });
    const back = reload(wrong)!;
    expect(cardState(back.entries[1])).toBe("wrong");
    expect(setsOf(back.entries[1])).toEqual([[1], [3]]);
  });

  it("brings a multi card between its tries back with its first set ticked", () => {
    const waiting = run(fresh(), { type: "goTo", index: 2 }, { type: "select", id: 2 }, { type: "check" });
    expect(selected(reload(waiting)!)).toEqual([2]);
  });

  it("keeps the summary", () => {
    const done = run(fresh(), { type: "next" }, { type: "select", id: 2 }, { type: "check" }, { type: "next" }, { type: "select", id: 1 }, { type: "select", id: 3 }, { type: "check" }, { type: "next" });
    expect(done.phase).toBe("summary");
    expect(reload(done)).toEqual(done);
  });

  it("does not show a summary while a question is still unanswered", () => {
    const done = snapshot(lesson, run(fresh(), { type: "next" }, { type: "select", id: 2 }, { type: "check" }, { type: "next" }, { type: "select", id: 1 }, { type: "select", id: 3 }, { type: "check" }, { type: "next" }));
    const unanswered = { ...done, entries: done.entries.map((e, i) => (i === 2 ? { ...e, final: null } : e)) };
    expect(restore(lesson, unanswered)!.phase).toBe("solving");
  });

  it("remembers that hidden options were opened", () => {
    const opened = run(fresh(), { type: "next" }, { type: "openOptions" });
    expect(reload(opened)!.entries[1].opened).toBe(true);
  });

  it("works out again from the lesson whether an answer was right", () => {
    const saved = snapshot(lesson, run(fresh(), { type: "next" }, { type: "select", id: 1 }, { type: "check" }, { type: "select", id: 3 }, { type: "check" }));
    expect(saved.entries[1].final).toEqual([3]);
    expect(cardState(restore(lesson, saved)!.entries[1])).toBe("wrong");
    const fixed = { ...lesson, cards: [lesson.cards[0], question("q1", [3]), lesson.cards[2]] };
    expect(cardState(restore(fixed, saved)!.entries[1])).toBe("second");
  });

  it("asks a question again when its wrong first try has since become the right answer", () => {
    const saved = snapshot(lesson, run(fresh(), { type: "next" }, { type: "select", id: 1 }, { type: "check" }));
    const fixed = { ...lesson, cards: [lesson.cards[0], question("q1", [1]), lesson.cards[2]] };
    const back = restore(fixed, saved)!;
    expect(cardState(back.entries[1])).toBe("unanswered");
    // The letter is free to pick, and picking it is a first try.
    const again = reduce(fixed, reduce(fixed, back, { type: "select", id: 1 }), { type: "check" });
    expect(cardState(again.entries[1])).toBe("first");
  });

  it("asks a multi question again when its first set has since become the right one", () => {
    const saved = snapshot(lesson, run(fresh(), { type: "goTo", index: 2 }, { type: "select", id: 2 }, { type: "select", id: 4 }, { type: "check" }));
    const fixed = { ...lesson, cards: [lesson.cards[0], lesson.cards[1], question("q2", [2, 4], "multi")] };
    const back = restore(fixed, saved)!;
    expect(cardState(back.entries[2])).toBe("unanswered");
    expect(selected(back)).toEqual([]);
  });

  it("is dropped when the lesson's cards or options are no longer the same", () => {
    const saved = snapshot(lesson, run(fresh(), { type: "next" }, { type: "select", id: 1 }, { type: "check" }));
    expect(restore({ ...lesson, cards: lesson.cards.slice(0, 2) }, saved)).toBeNull();
    expect(restore({ ...lesson, cards: [lesson.cards[0], lesson.cards[2], lesson.cards[1]] }, saved)).toBeNull();
    expect(restore(lesson, { ...saved, entries: saved.entries.map((e, i) => (i === 1 ? { ...e, first: [9] } : e)) })).toBeNull();
  });
});

describe("open", () => {
  const unfinished = snapshot(lesson, run(fresh(), { type: "next" }, { type: "select", id: 1 }, { type: "check" }));
  const finishedPass = snapshot(lesson, run(fresh(), { type: "next" }, { type: "select", id: 1 }, { type: "check" }, { type: "select", id: 3 }, { type: "check" }, { type: "next" }, { type: "select", id: 1 }, { type: "select", id: 3 }, { type: "check" }, { type: "next" }));
  const results = { q1: saved("wrong"), q2: { outcome: "first" as const, choices: [1, 3] } };

  it("resumes an unfinished pass however the lesson is opened", () => {
    expect(cardState(open(lesson, { results: {} }, unfinished).entries[1])).toBe("waiting");
  });

  it("shows a finished pass as its summary, mistakes included", () => {
    const state = open(lesson, { results }, finishedPass);
    expect(state.phase).toBe("summary");
    expect(cardState(state.entries[1])).toBe("wrong");
  });

  it("starts from the saved results when no pass is saved or it no longer fits", () => {
    expect(open(lesson, { results: {} }, undefined)).toEqual(fresh());
    expect(open(lesson, { results: {} }, { ...unfinished, cards: "other" })).toEqual(fresh());
    // Without a pass, the questions solved on the first try stay solved.
    const state = open(lesson, { results }, undefined);
    expect(cardState(state.entries[2])).toBe("first");
    expect(state.index).toBe(1);
  });

  it("starts a lesson over once every question is solved on the first try", () => {
    const solved = { q1: saved("first"), q2: { outcome: "first" as const, choices: [1, 3] } };
    expect(open(lesson, { results: solved }, undefined)).toEqual(fresh());
  });

  it("knows a pass with answers from one without", () => {
    expect(hasAnswers(undefined)).toBe(false);
    expect(hasAnswers(snapshot(lesson, run(fresh(), { type: "next" })))).toBe(false);
    expect(hasAnswers(unfinished)).toBe(true);
  });
});

describe("lessonState", () => {
  it("is new, then partial, then finished when every question is solved on the first try", () => {
    const questions = lesson.cards.filter((card) => card.kind === "question");
    expect(lessonState(questions, {})).toBe("new");
    expect(lessonState(questions, { q1: saved("wrong") })).toBe("partial");
    expect(lessonState(questions, { q1: saved("first"), q2: saved("second") })).toBe("partial");
    expect(lessonState(questions, { q1: saved("first"), q2: saved("first") })).toBe("finished");
  });
});

describe("retryMistakes", () => {
  const pick = (...ids: number[]): Action[] => [...ids.map((id): Action => ({ type: "select", id })), { type: "check" }];
  const next: Action = { type: "next" };
  // q1 missed on both tries, q2 right on the first.
  const withMistake = run(fresh(), next, ...pick(1), ...pick(3), next, ...pick(1, 3), next);
  // q1 right on the second try, q2 right on the first.
  const second = run(fresh(), next, ...pick(1), ...pick(2), next, ...pick(1, 3), next);
  const perfect = run(fresh(), next, ...pick(2), next, ...pick(1, 3), next);

  it("knows a pass with something to retry", () => {
    expect(withMistake.phase).toBe("summary");
    expect(hasMistakes(lesson, withMistake)).toBe(true);
    expect(hasMistakes(lesson, second)).toBe(true);
    expect(hasMistakes(lesson, perfect)).toBe(false);
  });

  it("asks again every question not solved on the first try and keeps the rest", () => {
    for (const pass of [withMistake, second]) {
      const state = run(pass, { type: "retryMistakes" });
      expect(state.phase).toBe("solving");
      expect(state.index).toBe(1);
      expect(cardState(state.entries[1])).toBe("unanswered");
      expect(cardState(state.entries[2])).toBe("first");
    }
  });

  it("ends in a summary of the new pass", () => {
    const state = run(withMistake, { type: "retryMistakes" }, ...pick(2), next);
    expect(state.phase).toBe("summary");
    expect(countOf(lesson, state, "first")).toBe(2);
  });

  it("does nothing on a pass without mistakes", () => {
    expect(run(perfect, { type: "retryMistakes" })).toBe(perfect);
  });
});

describe("an ordered sentence", () => {
  const card = question("q", [3, 1, 2, 4], "order");
  const sentence: Lesson = { slug: "words", title: "", cards: [card] };
  const pick = (state: State, ...ids: number[]) =>
    ids.reduce((s, id) => reduce(sentence, s, { type: "select", id }), state);
  const check = (state: State) => reduce(sentence, state, { type: "check" });
  const reload = (state: State) => restore(sentence, snapshot(sentence, state))!;

  it("keeps the order of a partial phrase, supports undo, and grades both tries in sequence", () => {
    const partial = reload(pick(start(sentence, {}, "fresh"), 1, 2));
    expect(picked(card, partial.entries[0])).toEqual([1, 2]);
    expect(checkable(card, partial)).toBe(false);
    const wrong = check(pick(partial, 3, 4));
    expect(cardState(reload(wrong).entries[0])).toBe("waiting");
    expect(checkable(card, pick(wrong, 1, 2, 3, 4))).toBe(false);
    const final = reload(check(pick(wrong, 3, 2, 2, 1, 2, 4)));
    expect(cardState(final.entries[0])).toBe("second");
    expect(setsOf(final.entries[0], "order")).toEqual([[1, 2, 3, 4], [3, 1, 2, 4]]);
  });
});

describe("a lesson with a final speaking turn", () => {
  const spoken: Lesson = { ...lesson, cards: [...lesson.cards, {
    id: "speak", kind: "theory", title: "Скажи сам", body: "", blocks: [], speakingModel: { text: "I can swim.", src: "/swim.mp3" },
  }] };
  const practice = (state: State, ...actions: Action[]) => actions.reduce((s, action) => reduce(spoken, s, action), state);
  const pick = (...ids: number[]): Action[] => [...ids.map((id): Action => ({ type: "select", id })), { type: "check" }];
  const next: Action = { type: "next" };
  const go = (index: number): Action => ({ type: "goTo", index });
  const reload = (state: State) => open(spoken, { results: {} }, snapshot(spoken, state));

  it("offers speaking after the last answer and remembers both sides of the summary button", () => {
    const answered = practice(start(spoken, {}, "fresh"), next, ...pick(2), next, ...pick(1, 3));
    expect(primaryAction(spoken, answered)).toBe("next");
    const speaking = practice(reload(answered), next);
    expect(reload(speaking)).toMatchObject({ index: 3, phase: "solving" });
    expect(primaryAction(spoken, speaking)).toBe("results");
    const summary = practice(speaking, next);
    expect(reload(summary)).toEqual(summary);
    expect(summary.phase).toBe("summary");
    expect(summary.entries[3].seen).toBe(true);
    expect(countOf(spoken, summary, "first")).toBe(2);
  });

  it("wraps to skipped questions before speaking, even when the introduction was skipped", () => {
    const first = practice(start(spoken, {}, "fresh"), go(2), ...pick(1, 3), next);
    expect(first.index).toBe(1);
    const speaking = practice(first, ...pick(2), next);
    expect(speaking.index).toBe(3);
    const summary = practice(speaking, next);
    expect(summary.entries[0].seen).toBe(false);
    expect(reload(summary).phase).toBe("summary");
  });

  it("reopens a formerly completed lesson at its new speaking turn", () => {
    const old = run(fresh(), go(1), ...pick(2), next, ...pick(1, 3), next);
    const results = { q1: saved("first"), q2: { outcome: "first" as const, choices: [1, 3] } };
    for (const pass of [snapshot(lesson, old), undefined]) {
      const current = open(spoken, { results }, pass);
      expect(current).toMatchObject({ index: 3, phase: "solving" });
      expect(countOf(spoken, current, "first")).toBe(2);
    }
  });

  it("keeps a completed speaking turn on a mistakes-only retry and resets it on restart", () => {
    const earlier = practice(start(spoken, {}, "fresh"), go(3), next);
    expect(earlier.index).toBe(1);
    const answered = practice(earlier, ...pick(1), ...pick(2), next, ...pick(1, 3));
    expect(primaryAction(spoken, answered)).toBe("results");
    const retry = practice(answered, next, { type: "retryMistakes" });
    expect(retry.index).toBe(1);
    const summary = practice(retry, ...pick(2), next);
    expect(summary.phase).toBe("summary");
    expect(practice(summary, { type: "restart" })).toEqual(start(spoken, {}, "fresh"));
  });
});
